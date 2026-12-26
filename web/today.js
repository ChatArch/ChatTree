// In-memory candidate decisions. Nothing here persists or starts work.
window.TodayCandidates = (() => {
  'use strict';
  const legacyMachine='本机';

  function machineOf(record){
    return typeof record?.machine==='string'&&record.machine.trim()?record.machine.trim():legacyMachine;
  }

  function machines(records){
    const counts=new Map();
    for(const record of records)counts.set(machineOf(record),(counts.get(machineOf(record))||0)+1);
    return [...counts].sort((a,b)=>a[0].localeCompare(b[0],'zh-CN'));
  }

  function scope(records,machine){
    return machine?records.filter(record=>machineOf(record)===machine):records.slice();
  }

  function labeled(text){
    const value=typeof text==='string'?text.trim():'';
    const matches=[...value.matchAll(/(?:^|\s)(方向|依据|条件|不足|证据)[：:]\s*/g)];
    const result={};
    matches.forEach((match,index)=>{
      const start=match.index+match[0].length;
      const end=index+1<matches.length?matches[index+1].index:value.length;
      result[match[1]]=value.slice(start,end).trim();
    });
    return result;
  }

  function derive(records){
    const items=[];
    for(const record of records){
      const common={sourceId:record.id,sourceTitle:record.title,machine:machineOf(record),
        project:record.project||record.topic,date:record.date,progress:record.outcome||record.summary,
        acceptance:record.acceptance||'未标注'};
      if(record.next_kind==='committed'&&typeof record.next==='string'&&record.next.trim()){
        const note=labeled(record.acceptance_note);
        const blocked=record.status==='受阻';
        items.push({...common,key:record.id+'/committed',kind:'committed',what:record.next.trim(),
          reason:record.outcome||record.summary,prerequisite:blocked?(note.不足||'先解除当前阻塞'):null,
          waiting:blocked});
      }
      if(typeof record.candidate==='string'&&record.candidate.trim()){
        const note=labeled(record.candidate);
        if(!note.方向||!note.依据||!note.条件)continue;
        const waiting=!/^(无|无需|已满足|可直接)/.test(note.条件);
        items.push({...common,key:record.id+'/candidate',kind:'optional',what:note.方向,
          reason:note.依据,prerequisite:note.条件,waiting});
      }
    }
    return items.sort((a,b)=>(a.kind==='committed'?0:1)-(b.kind==='committed'?0:1)||
      b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
  }

  return {machineOf,machines,scope,labeled,derive};
})();

window.createTodayPanel=({$,el,button,icon,onOpenSource,beforeOpen})=>{
  const model=window.TodayCandidates;
  const panel=$('today-panel'),list=$('today-list'),empty=$('today-empty');
  const toggle=$('today-toggle'),host=$('workspace');
  const decisions=new Map();
  let records=[],items=[],open=matchMedia('(min-width:1280px)').matches;

  function count(){
    return [...decisions.values()].filter(value=>value.selected).length;
  }

  function setOpen(value,focus=false){
    open=!!value;
    panel.hidden=!open;
    host.classList.toggle('today-open',open);
    toggle.setAttribute('aria-expanded',open);
    toggle.title=open?'收起今日候选':'打开今日候选';
    if(open&&focus)panel.querySelector('button')?.focus({preventScroll:true});
  }

  function decision(item){
    if(!decisions.has(item.key))decisions.set(item.key,{selected:false,intent:null});
    return decisions.get(item.key);
  }

  function intentButton(item,value,label){
    const state=decision(item);
    const b=button('today-intent',label,()=>{
      state.intent=state.intent===value?null:value;
      render();
    });
    b.setAttribute('aria-pressed',state.intent===value);
    return b;
  }

  function candidate(item){
    const state=decision(item);
    const card=el('article','today-item');
    card.dataset.kind=item.kind;
    const top=el('div','today-item-top');
    const kind=el('span','today-kind',item.kind==='committed'?'已承诺':'可选延伸');
    if(item.waiting)kind.append(el('i','', '等待前提'));
    const source=button('today-source',item.machine+' · '+item.sourceTitle,()=>onOpenSource(item.sourceId));
    source.setAttribute('aria-label','打开来源任务：'+item.sourceTitle+'，'+item.machine);
    top.append(kind,source);
    const title=el('h3','',item.what);
    const reason=el('p','today-reason',item.reason);
    const facts=el('dl','today-facts');
    const fact=(label,value)=>{
      if(!value)return;
      const row=el('div');row.append(el('dt','',label),el('dd','',value));facts.append(row);
    };
    if(item.progress!==item.reason)fact('现状',item.progress);
    fact('验收',item.acceptance);
    if(item.prerequisite){
      fact('前提',item.prerequisite);
    }
    const choose=button('today-pick',state.selected?'取消今天做':'今天做',()=>{
      state.selected=!state.selected;
      if(!state.selected)state.intent=null;
      render();
    });
    choose.setAttribute('aria-pressed',state.selected);
    choose.setAttribute('aria-label',(state.selected?'取消今天做：':'今天做：')+item.what);
    card.append(top,title,reason,facts,choose);
    if(state.selected){
      const assign=el('div','today-assign');
      assign.setAttribute('role','group');
      assign.setAttribute('aria-label','执行意向');
      assign.append(intentButton(item,'self','自己做'),intentButton(item,'agent','交给 Agent'));
      const note=state.intent==='agent'?'仅记录待确认意向，尚未派发。':
        state.intent==='self'?'仅记录自己处理的意向。':'请选择执行意向；不会自动开始。';
      card.append(assign,el('p','today-notice',note));
    }
    return card;
  }

  function render(){
    items=model.derive(records);
    list.replaceChildren(...items.map(candidate));
    empty.hidden=items.length>0;
    const selected=count();
    $('today-count').textContent=String(selected);
    $('today-count').hidden=selected===0;
    $('today-summary').textContent=selected?'已选 '+selected+' 项；刷新后清空':'尚未选择；只显示有依据的候选';
    toggle.setAttribute('aria-label','今日候选，已选 '+selected+' 项');
  }

  toggle.onclick=()=>{
    if(host.hidden||document.body.dataset.view!=='outline'){
      beforeOpen?.();
      setOpen(true,true);
      return;
    }
    if(!open)beforeOpen?.();
    setOpen(!open,true);
  };
  $('today-close').onclick=()=>{setOpen(false);toggle.focus({preventScroll:true});};
  setOpen(open);
  render();
  return {update(data,authorized=data){
    records=data;
    const valid=new Set(model.derive(authorized).map(item=>item.key));
    for(const key of decisions.keys())if(!valid.has(key))decisions.delete(key);
    render();
  },setOpen,selectedCount:count,decisions};
};
