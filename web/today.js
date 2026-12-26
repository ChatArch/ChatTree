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

  // Classify the proposed action. A single project can suggest very different kinds of work.
  const actionTypes=[
    ['网页测试',/(?:补测|测试|验证|回归).*(?:浏览器|网页|页面|前端)|(?:浏览器|网页|页面|前端).*(?:测试|回归|验收)/],
    ['多机协作',/多机协作|跨机(?:协作|认领|派发)|(?:多台|两台|不同)(?:机器|设备).*(?:认领|协作|接力)/],
    ['视频创作',/样片|剪辑|字幕(?:识别|制作|校对)|视频(?:制作|创作|录制|剪辑)|录制.*视频/],
    ['产品设计',/(?:定义|确定|梳理|设计|明确).*(?:使用场景|待办场景|用户流程|产品需求|产品原型)/],
    ['Infra 更新',/(?:更新|升级|迁移|部署|维护).*(?:基础设施|服务器|集群|网关|容器|\binfra\b)|(?:基础设施|服务器|集群|网关|容器|\binfra\b).*(?:升级|更新|迁移|维护)/i],
  ];
  function action(record,text){
    const what=text.trim();
    const prefix=what.match(/^(?:【([^【】]{1,12})】|\[([^\[\]]{1,12})\])\s*(\S.*)$/u);
    if(prefix){
      const label=(prefix[1]||prefix[2]).trim();
      if(label)return {label,what:prefix[3]};
    }
    const inferred=actionTypes.find(([,pattern])=>pattern.test(what));
    const fallback=[record.task_type,record.topic].find(v=>
      typeof v==='string'&&v.trim()&&v.length<=12&&!['未分类','未标注','其他'].includes(v.trim()));
    return {label:inferred?.[0]||fallback?.trim()||'',what};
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
        items.push({...common,key:record.id+'/committed',kind:'committed',...action(record,record.next),
          reason:record.outcome||record.summary,prerequisite:blocked?(note.不足||'先解除当前阻塞'):null,
          waiting:blocked});
      }
      if(typeof record.candidate==='string'&&record.candidate.trim()){
        const note=labeled(record.candidate);
        if(!note.方向||!note.依据||!note.条件)continue;
        const waiting=!/^(无[。.]?$|无需|已满足|可直接)/.test(note.条件);
        items.push({...common,key:record.id+'/candidate',kind:'optional',...action(record,note.方向),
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
    if(item.waiting)kind.append(el('i','', '条件待确认'));
    const source=button('today-source',item.machine+' · '+item.sourceTitle,()=>onOpenSource(item.sourceId));
    source.setAttribute('aria-label','打开来源任务：'+item.sourceTitle+'，'+item.machine);
    top.append(kind,source);
    const title=el('h3');
    if(item.label)title.append(el('span','today-label','【'+item.label+'】'));
    title.append(item.what);
    const reason=el('p','today-reason',item.reason);
    const facts=el('dl','today-facts');
    const fact=(label,value)=>{
      if(!value)return;
      const row=el('div');row.append(el('dt','',label),el('dd','',value));facts.append(row);
    };


    if(item.prerequisite){
      fact('前提',item.prerequisite);
    }
    const choose=button('today-pick',state.selected?'取消今天做':'今天做',()=>{
      state.selected=!state.selected;
      if(!state.selected)state.intent=null;
      render();
    });
    choose.setAttribute('aria-pressed',state.selected);
    choose.setAttribute('aria-label',(state.selected?'取消今天做：':'今天做：')+title.textContent);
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
    const selected=items.filter(item=>decisions.get(item.key)?.selected).length;
    $('today-count').textContent=String(count());
    $('today-count').hidden=count()===0;
    $('today-summary').textContent='当前范围 '+items.length+' 项 · 已选 '+selected+' 项，刷新后清空';
    toggle.setAttribute('aria-label','今日候选，已选 '+count()+' 项');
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
