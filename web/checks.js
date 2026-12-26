// Only aggregate counts and explicitly indexed IDs may reach this view.
window.makeChecks=({$,el,button,icon,onTask})=>{
  let active='',records=[],tasks=[];
  const fields=[
    ['missing_prd','缺少需求记录'],['missing_progress','缺少进展记录'],
    ['unrecorded','缺少控制文件'],['legacy','旧格式卡片'],
    ['pending','待核对验收'],['candidates','可选建议'],
    ['stale','进展晚于卡片'],['invalid','卡片格式异常'],
    ['broken_links','失效任务关联'],['duplicate_ids','重复标识'],
    ['skipped_links','跳过的软链接'],['temporary','临时文件候选']
  ];
  const reasons={stale:'进展有更新',pending:'核对验收',candidate:'可选建议',invalid:'格式异常',
    duplicate:'标识重复',missing_link:'关联缺失'};
  function maintenance(report){
    const m=report.maintenance;
    if(!m||!Number.isSafeInteger(m.moved)||!Number.isSafeInteger(m.verified)||
        m.verified<0||m.moved<m.verified||typeof m.checked_at!=='string'||
        !Number.isFinite(Date.parse(m.checked_at)))return null;
    return m;
  }
  const summary=({moved,verified})=>'已移入 .trash '+moved+' 项 · 已核对 '+verified+' 项';
  function card(report){
    const box=el('article','check-host');
    const head=el('div','check-top');
    const stamp=new Date(report.checked_at);
    const late=!Number.isFinite(+stamp) || Date.now()-stamp.getTime()>36*3600000;
    head.append(icon('terminal'),el('h2','',report.machine),el('span',late?'check-late':'check-ok',late?'结果待更新':'已检查'));
    const time=el('time','',Number.isFinite(+stamp)?stamp.toLocaleString('zh-CN',{hour12:false}):'时间未知');
    const totals=el('div','check-totals');
    for(const [field,title] of [['projects','项目目录'],['indexed','已收录'],['stale','需复核更新']]){
      const item=el('div');item.append(el('strong','',report.counts[field]??'—'),el('span','',title));totals.append(item);
    }
    const info=el('dl','check-fields');
    for(const [key,title] of fields){
      const row=el('div');
      const n=report.counts[key];
      row.append(el('dt','',title),el('dd',n&&['missing_prd','missing_progress','invalid','broken_links','temporary','duplicate_ids','stale'].includes(key)?'check-attn':'',n??'—'));
      info.append(row);
    }
    box.append(head,time,totals,info);
    const m=maintenance(report);
    if(m){
      const note=el('div','check-maintenance',summary(m));
      const verified=el('time','', '核对时间 '+new Date(m.checked_at).toLocaleString('zh-CN',{hour12:false}));
      verified.dateTime=m.checked_at;
      note.append(verified);
      box.append(note);
    }
    return box;
  }
  function draw(){
    const options=[...new Set(records.map(r=>r.machine))];
    const filtered=records.filter(r=>!active||r.machine===active);
    const menu=$('check-select');
    menu.replaceChildren();
    for(const value of ['',...options]){
      const b=button('',value||'全部机器',()=>{active=value;draw();});
      b.setAttribute('aria-pressed',active===value);menu.append(b);
    }
    const receipts=filtered.map(maintenance).filter(Boolean);
    const total=receipts.reduce((sum,m)=>({moved:sum.moved+m.moved,verified:sum.verified+m.verified}),
      {moved:0,verified:0});
    $('check-mode').textContent=receipts.length?'只读查看':'只读巡检';
    const detail=receipts.length?summary(total):'只读巡检';
    $('check-update').textContent=filtered.length?filtered.length+' 台机器 · '+detail:'尚未收到巡检结果';
    $('check-hosts').replaceChildren(...filtered.map(card));
    const list=$('check-review');
    list.replaceChildren();
    for(const report of filtered){
      const byId=new Map();
      for(const issue of report.issues||[]){
        const e=tasks.find(item=>item.machine===report.machine&&item.id===issue.id);
        if(!e||!reasons[issue.kind])continue;
        if(!byId.has(e))byId.set(e,new Set());
        byId.get(e).add(reasons[issue.kind]);
      }
      for(const [task,labels] of byId){
        const b=button('check-item','',()=>onTask(task.id));
        b.append(el('small','',report.machine),el('strong','',task.title),el('span','',[...labels].join(' · ')),icon('right'));
        list.append(b);
      }
    }
    if(!list.childElementCount)list.append(el('p','',filtered.length?'当前没有关联的验收、候选或更新提示。':'检查结果到达后在此显示。'));
  }
  function plans(schedule){
    const block=$('schedules'),list=$('schedule-list');
    block.hidden=!Array.isArray(schedule?.items);
    if(block.hidden)return;
    list.replaceChildren();
    const row=(name,frequency,source,note)=>{
      const line=el('div','plan');
      line.append(el('strong','',name),el('span','',frequency),el('small','',source),el('span','',note));
      list.append(line);
    };
    row('工作区巡检','本次手动运行','ChatTree','巡检只读，未启用定时清理');
    for(const job of schedule.items){
      row(job.name,job.schedule,job.runner,job.enabled?job.note:'已暂停');
    }
    list.append(el('p','', '现有计划按北京时间显示，状态核对于 '+new Date(schedule.as_of).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+'。'));
  }
  return {update(reports,entries,schedule){
    plans(schedule);
    records=reports;tasks=entries;
    if(!records.some(r=>r.machine===active))active='';
    draw();
  }};
};
