(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const tree = window.MemoryTree;
  const Candidates = window.TodayCandidates;
  const el = (tag, cls, text) => {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text !== undefined) x.textContent = text;
    return x;
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    const use = document.createElementNS(ns,'use');
    use.setAttribute('href','#'+name);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    return svg;
  }
  function button(cls, text, action) {
    const b = el('button',cls,text);
    b.onclick = action;
    return b;
  }
  const clamp = (x,min,max) => Math.max(min,Math.min(x,max));
  const month = event => event.date.slice(0,7);
  const yearOf = event => event.date.slice(0,4);
  const monthName = id => Number(id.slice(5))+'月';
  const unique = a => [...new Set(a)];
  const pretty = date => date.slice(0,4)+' 年 '+Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日';
  const announce = msg => { $('announcement').textContent = msg; };
  let inspections=[],schedules={};
  let allEntries=[],entries=[],activeMachine='',machineTotal=0,year,groups,months,layout,scene,selected,until;
  let mode='time', expanded=true, timer=null, view={x:0,y:0,k:1};
  let detailId=null, panelType=null, refreshSeq=0, lastJSON=null;
  const panel=$('panel'), body=$('body'), events=$('events');
  const machineOf=e=>Candidates.machineOf(e);
  const showMachine=()=>!activeMachine&&machineTotal>1;
  const taskLabel=e=>(showMachine()?machineOf(e)+' · ':'')+e.title;
  const branchOf = e => mode==='time'? month(e) : e.topic;
  const atYear = () => entries.filter(e=>yearOf(e)===year);
  function groupEvents() {
    const all=atYear();
    months=unique(all.map(month));
    groups=unique(all.map(branchOf)).map(id=>{
      const items=all.filter(e=>branchOf(e)===id);
      return {id,items,count:items.length,label:mode==='time'?monthName(id):id};
    });
  }
  function render({resize=false, focus=null}={}) {
    if (!entries.length) return;
    for(const item of ['time','topic'])$('by-'+item).setAttribute('aria-pressed',mode===item);
    if(surface==='checks'){checks.update(inspections,allEntries,schedules);return;}
    if(surface==='pool'){pool.update(entries);return;}
    if(surface!=='tree'){
      index=getIndex();
      if(!current())currentId=entries.at(-1).id;
      if(!opened())reveal();
      renderIndex();
      return;
    }
    if (!scene || resize) {
      scene=tree.scene(innerWidth,innerHeight);
      tree.sky(scene);
    }
    groupEvents();
    layout=tree.layout(groups,scene);
    const live=atYear().filter(e=>month(e)<=until);
    const visible=new Set(expanded?live.map(branchOf):[]);
    tree.paint(scene,layout,visible,selected);
    const container=$('nodes');
    container.replaceChildren();
    container.classList.toggle('dense',groups.length>=8);
    const root=button('year',year,()=>{
      stop();
      expanded=!expanded;
      selected=expanded?branchOf(live.at(-1)):null;
      resetView();
      render({focus:'year'});
    });
    root.setAttribute('aria-label',year+' 年，'+(expanded?'收起':'展开'));
    root.setAttribute('aria-expanded',expanded);
    root.style.left=scene.x+'px';
    root.style.top=scene.project([0,488])[1]+'px';
    container.append(root);
    if(focus==='year')root.focus({preventScroll:true});
    for(const node of layout){
      if(!visible.has(node.id))continue;
      const active=selected===node.id;
      const b=button('bud','',()=>{
        stop();
        selected=active?null:node.id;
        if(selected)pick(node.items.filter(e=>month(e)<=until).at(-1));
        render({focus:node.id});
      });
      b.style.setProperty('--ink',node.color);
      b.style.left=node.xy[0]+'px';
      b.style.top=node.xy[1]+'px';
      b.append(el('i'),document.createTextNode(node.label));
      b.setAttribute('aria-expanded',active);
      b.setAttribute('aria-controls','events');
      b.title=node.items.filter(e=>month(e)<=until).length+' 项任务';
      container.append(b);
      if(node.id===focus)b.focus({preventScroll:true});
    }
    $('stats').replaceChildren(el('em','',live.length+' 项任务'),el('i'),el('span','',unique(live.map(e=>e.date)).length+' 个日子'));
    drawEvents(live);
    drawTrack();
  }
  function drawEvents(live) {
    const node=layout.find(n=>n.id===selected);
    events.replaceChildren();
    $('stems').replaceChildren();
    events.hidden=true;
    if(!node||!expanded)return;
    const items=live.filter(e=>branchOf(e)===node.id);
    if(!items.length)return;
    events.hidden=false;
    events.style.setProperty('--ink',node.color);
    events.setAttribute('aria-label',node.label+'的记忆');
    for (const date of unique(items.map(e=>e.date)).reverse()){
      const card=el('section','event');
      const badge=el('time');
      badge.dateTime=date;
      badge.append(icon('leaf'),date.slice(5,7)+' 月 '+date.slice(8)+' 日');
      card.append(badge);
      for(const e of items.filter(e=>e.date===date)){
        const b=button('',taskLabel(e),()=>read(e.id));
        b.dataset.id=e.id;
        b.append(icon('right'));
        card.append(b);
      }
      events.append(card);
    }
    events.scrollTop=events.scrollLeft=0;
    positionEvents();
  }
  function positionEvents(){
    const stems=$('stems');
    stems.replaceChildren();
    if(events.hidden)return;
    const n=layout.find(item=>item.id===selected);
    if(scene.compact){
      for(const key of ['width','left','top','max-height'])events.style.removeProperty(key);
      return;
    }
    const [x,y]=n.xy.map((v,i)=>v*view.k+(i?view.y:view.x));
    const width=clamp(scene.w*.163,192,248);
    events.style.width=width+'px';
    const bounds=$('track').getBoundingClientRect();
    const edge=18, minY=document.querySelector('header').getBoundingClientRect().bottom+8;
    const maxY=bounds.top-26;
    const obstacles=[...document.querySelectorAll('.bud,.year,.zoom,.heading')]
      .map(b=>b.getBoundingClientRect());
    function choose(height) {
      const right=x>=scene.x;
      const startX=x+(right?81:-81-width);
      const bestY=y-height/2;
      let best;
      const consider=(left,top)=>{
        if(left<edge||left+width>scene.w-edge||top<minY||top+height>maxY)return;
        for(const b of obstacles){
          if(left+width+12>b.left && left<b.right+12 && top+height+12>b.top && top<b.bottom+12)return;
        }
        const dx=Math.min(Math.abs(left-x),Math.abs(left+width-x));
        const sideCost=right===(left>x) ? 0 : 43;
        const cost=Math.hypot(dx-76,(top-bestY)*.85)+sideCost+Math.abs(left-startX)*.1+
          (x>left-43 && x<left+width+43?90:0);
        if(!best||cost<best.cost)best={left,top,cost};
      };
      consider(startX,bestY);
      for(let left=edge;left+width<=scene.w-edge;left+=10){
        for(let top=minY;top+height<=maxY;top+=10)consider(left,top);
      }
      return best;
    }
    events.style.removeProperty('max-height');
    let height=events.offsetHeight, place=choose(height);
    while(!place && height>80){
      height=Math.max(80,height-28);
      events.style.maxHeight=height+'px';
      place=choose(height);
    }
    const {left,top}=place||{left:edge,top:maxY-height};
    events.style.left=left+'px';
    events.style.top=top+'px';
    if(events.scrollHeight>events.clientHeight+1)return;
    const dest=Math.abs(left-x)<Math.abs(left+width-x)?left:left+width;
    for(const row of events.children){
      const rowY=top+row.offsetTop+row.offsetHeight/2;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      const start=x+Math.sign(dest-x)*34;
      path.setAttribute('d','M'+start+','+y+' C'+(start+dest)*.5+','+y+' '+(start+dest)*.5+','+rowY+' '+dest+','+rowY);
      path.setAttribute('stroke',n.color);
      path.setAttribute('stroke-opacity','.65');
      path.setAttribute('stroke-width','1.1');
      stems.append(path);
    }
  }
  function drawTrack(){
    const track=$('track');
    track.replaceChildren();
    const years=unique(entries.map(yearOf));
    $('year-picker')?.remove();
    if(years.length>1){
      const select=el('select');
      select.id='year-picker';
      select.setAttribute('aria-label','年份');
      for(const y of years) select.add(new Option(y,y,false,y===year));
      select.onchange=()=>{ stop(); year=select.value;showLast(); };
      $('replay').after(select);
    }
    months.forEach((id,i)=>{
      const b=button('tick'+(id<=until?' lived':''),monthName(id),()=>{
        stop();seek(i);
      });
      b.setAttribute('aria-current',id===until?'true':'false');
      b.setAttribute('aria-label','生长到 '+year+' 年 '+monthName(id));
      b.title=year+' 年 '+monthName(id);
      track.append(b);
    });
    track.style.setProperty('--frac',(months.indexOf(until)/Math.max(1,months.length-1))*100+'%');
    track.classList.toggle('long',months.length>8);
    const current=track.querySelector('[aria-current=true]');
    if(current && track.scrollWidth>track.offsetWidth){
      track.scrollLeft=current.offsetLeft-track.offsetWidth/2;
    }
  }
  function seek(i){
    until=months[i];
    expanded=true;
    const last=atYear().filter(e=>month(e)<=until).at(-1);
    pick(last);selected=branchOf(last);
    resetView();
    render();
    announce(year+'年'+monthName(until)+'，'+$('stats').textContent);
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      const fresh=$('nodes').querySelector('.bud[aria-expanded=true]');
      fresh?.animate([{opacity:.3,scale:.92},{opacity:1,scale:1}],{duration:420});
      events.animate([{opacity:.1,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:320});
    }
  }
  function showLast(){
    if(!entries.length)return;
    groupEvents();
    seek(months.length-1);
  }
  function stop(){
    clearInterval(timer);
    timer=null;
    $('replay').firstElementChild.replaceChildren(icon('play'));
    $('play-label').textContent='生长回放';
    $('replay').setAttribute('aria-label','生长回放');
    $('replay').title='播放生长历程';
  }
  $('replay').onclick=()=>{
    if(!entries.length)return;
    if(timer){stop();return;}
    let i=months.indexOf(until);
    if(i===months.length-1)i=-1;
    seek(++i);
    $('replay').firstElementChild.replaceChildren(icon('pause'));
    $('play-label').textContent='暂停回放';
    $('replay').setAttribute('aria-label','暂停回放');
    $('replay').title='暂停回放';
    timer=setInterval(()=>{
      if(i<months.length-1)seek(++i);
      if(i===months.length-1)stop();
    },2300);
  };
  $('latest').onclick=()=>{if(entries.length){stop();year=yearOf(entries.at(-1));showLast();}};
  for(const value of ['time','topic']){
    $('by-'+value).onclick=()=>{
      if(!entries.length)return;
      stop();
      if(surface!=='tree'){
        mode=value;
        index=getIndex();
        reveal();
        render();centerSelection();return;
      }
      const event=entries.find(e=>e.id===currentId)||atYear().filter(e=>branchOf(e)===selected && month(e)<=until).at(-1);
      mode=value;
      expanded=true;
      selected=branchOf(event||atYear().filter(e=>month(e)<=until).at(-1));
      resetView();render();
    };
  }
  function dialog(type, heading, symbol){
    stop();
    detailId=null;
    panelType=type;
    body.replaceChildren();
    $('panel-heading').replaceChildren(icon(symbol),heading);
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  const setHash=id=>{
    if(location.protocol==='file:')return;
    const prefix=surface==='tree'&&id?'':'view/'+surface;
    const fragment=[prefix,id?encodeURIComponent(id):''].filter(Boolean).join('/');
    history.replaceState(null,'',location.pathname+location.search+(fragment?'#'+fragment:''));
  };
  const cardBody=window.makeCardBody({el,icon});
  function taskContent(e,meta){
    if(e.status&&e.status!=='未标注')meta.append(pool.status(e));
    return [meta,el('h3','',e.title),pool.tagList(e),el('p','summary',e.summary),
      pool.metadata(e),pool.dates(e),...cardBody(e.body)];
  }
  function read(id){
    const sequence=surface==='pool'?pool.sequence(id):entries;
    const i=sequence.findIndex(e=>e.id===id);
    if(i<0)return;
    const e=sequence[i];
    if(surface==='checks')useSurface('outline');
    if(surface==='outline'){directory.select(id);return;}
    dialog('detail','任务详情','leaf');
    detailId=currentId=id;
    if(surface==='map'){
      reveal();
      openSets[mode==='time'?'topic':'time']=null;
    }
    else openSets.time=openSets.topic=null;
    setHash(id);
    year=yearOf(e);
    groupEvents();
    if(!months.includes(until)||until<month(e))until=month(e);
    selected=branchOf(e);expanded=true;
    resetView();render();
    if(surface==='map')centerSelection();
    if(surface==='pool')pool.focusPage(id);
    const meta=el('div','meta');
    meta.append(el('time','',pretty(e.date)));
    if(e.topic!=='未分类')meta.append('·',e.topic);
    meta.append('·',machineOf(e));
    const footer=el('div','totals');
    const prev=button('','',()=>read(sequence[i-1].id));
    const next=button('','',()=>read(sequence[i+1].id));
    prev.disabled=i===0;next.disabled=i===sequence.length-1;
    prev.append(icon('prev'),'上一条');next.append('下一条',icon('right'));
    footer.append(prev,(i+1)+' / '+sequence.length,next);
    const jump=button('jump','在目录树中查看',()=>{
      panel.close();detailId=null;useSurface('outline');directory.select(e.id);
    });
    jump.id='jump-directory';jump.append(icon('goto'));
    body.append(...taskContent(e,meta),jump,footer);
    $('dismiss').focus({preventScroll:true});
  }
  function row(e){
    const b=button('result','',()=>read(e.id));
    b.append(el('time','',panelType==='search'?e.date:e.date.slice(5).replace('-',' / ')),
      el('small','source-machine',machineOf(e)),el('span','',e.title),icon('right'));
    b.title=pretty(e.date)+' · '+e.topic;
    return b;
  }
  function searchText(e){
    return [machineOf(e),e.title,e.topic,e.project,e.task_type,e.status,e.acceptance,e.goal,e.outcome,
      e.acceptance_note,e.next,e.candidate,e.date,pretty(e.date).replaceAll(' ',''),e.summary,e.body,...e.tags].join(' ').toLowerCase();
  }
  function search(){
    dialog('search','搜索任务','search');
    const input=el('input');
    input.type='search'; input.placeholder='输入任务、主题、日期或关键词';
    input.setAttribute('aria-label',input.placeholder);
    const results=el('div');
    input.oninput=()=>{
      const q=input.value.toLowerCase().trim();
      const filtered=entries.filter(e=>searchText(e).includes(q)).reverse();
      results.replaceChildren();
      let shown=0;
      const more=button('result','',()=>{
        more.remove();
        results.append(...filtered.slice(shown,shown+40).map(row));
        shown+=40;
        if(shown<filtered.length){
          more.textContent='再显示 '+Math.min(40,filtered.length-shown)+' 条';
          results.append(more);
        }
      });
      more.click();
      if(!filtered.length)results.append(el('p','','没有找到相关任务，试试其他词。'));
    };
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();results.querySelector('button')?.click();}};
    body.append(input,results);
    input.oninput();input.focus();
  }
  // The diagram and the directory share both selection and expansion state.
  const Index=window.MemoryIndex;
  const host=$('workspace'),viewport=$('viewport'),diagram=$('diagram'),outline=$('outline');
  const surfaces={tree:'view-tree',map:'view-map',outline:'chronicle',pool:'view-pool',checks:'view-checks'};
  const pool=window.createTaskPool({$,el,button,icon,read,searchText,switchToPool:()=>{
    if(panel.open){detailId=null;panel.close();}
    useSurface('pool');
  }});
  const checks=window.makeChecks({$,el,button,icon,onTask:id=>{
    if(activeMachine&&!entries.some(e=>e.id===id))chooseMachine('');
    useSurface('outline');directory.select(id);
  }});
  let today;
  let surface='tree',currentId=null, index=null, mapScale=1;
  const openSets={time:null,topic:null};
  let controls=new Map(), currentMap=null;
  const caches=new Map();
  function getIndex(){
    if(!caches.has(mode))caches.set(mode,Index.build(entries,mode));
    return caches.get(mode);
  }
  const opened=()=>openSets[mode];
  const current=()=>index.tasks.get(currentId);
  function reveal(only=false){
    if(only||!opened())openSets[mode]=new Set();
    Index.parents(current()).forEach(n=>opened().add(n.key));
  }
  function pick(event) {
    currentId=event.id;
    openSets.time=openSets.topic=null;
  }
  function useSurface(kind){
    if(!entries.length)return;
    stop();
    if(surface==='outline'&&kind!=='outline')directory.leave();
    if(kind!=='outline')today?.setOpen(false);
    surface=kind;
    $('open-all').title='展开全部分支';
    viewport.tabIndex=kind==='map'?0:-1;
    if(surface==='map'&&opened()&&Index.walk(getIndex(),opened()).length>250){
      openSets[mode]=null;
    }
    document.body.dataset.view=kind;
    $('pool').hidden=surface!=='pool';
    $('checks').hidden=surface!=='checks';
    host.hidden=surface==='tree'||surface==='pool'||surface==='checks';
    for(const [key,id] of Object.entries(surfaces)){
      $(id).setAttribute('aria-pressed',key===kind);
    }
    $('sheet').hidden=kind!=='map';
    outline.hidden=kind!=='outline';
    resetView();
    setHash(null);
    if(kind==='checks'){checks.update(inspections,allEntries,schedules);return;}
    if(kind==='pool'){pool.update(entries);return;}
    if(kind==='tree'){
      const e=entries.find(a=>a.id===currentId)||entries.at(-1);
      year=yearOf(e);selected=branchOf(e);expanded=true;
      if(!until.startsWith(year)||until<month(e))until=month(e);
      render({resize:true});
    }else{
      render({resize:true});
      centerSelection();
    }
  }
  for(const [kind,id] of Object.entries(surfaces))$(id).onclick=()=>useSurface(kind);

  function panelHeader(){
    const path=$('pathline');
    path.replaceChildren(el('strong','',activeMachine||'PLAYGROUND'));
    for(const n of Index.parents(current()))path.append(icon('right'),el('span','',n.name));
    path.title=current()?.name||'';
    const state=$('statusbar');
    const left=el('span'),right=el('span','hint');
    const count=index.tasks.size;
    const shown=[...controls.values()].filter(b=>b.classList.contains('task')).length;
    const large=index.branches.size+index.tasks.size>500;
    $('open-all').title=large?'在目录树中展开全部任务':'展开全部分支';
    left.append(el('strong','',count+' 项任务'), '当前展开 '+shown+' 条');
    right.textContent=surface==='map'?'拖动画布平移 · 点击节点展开或收起':'方向键浏览 · 回车打开';
    state.replaceChildren(left,right);
    if(surface==='map'){
      const percentage=button('percent',Math.round(currentMap.scale*100)+'%',()=>resizeMap(1));
      percentage.title='恢复默认缩放';
      state.append(percentage);
    }
  }
  function makeNode(n){
    const isTask=!!n.event;
    let b;
    if(isTask){
      b=button('task','',()=>read(n.event.id));
      b.dataset.id=n.event.id;
      b.setAttribute('aria-current',currentId===n.event.id?'true':'false');
      b.append(icon('leaf'),el('span','label',taskLabel(n.event)));
      b.append(icon('right'));
      b.title=n.event.date+' · '+n.name;
    }else{
      const open=opened().has(n.key);
      b=button('branch','',()=>{
        const rect=b.getBoundingClientRect();
        if(open)opened().delete(n.key);
        else opened().add(n.key);
        renderIndex();
        const target=controls.get(n.key);
        const after=target.getBoundingClientRect();
        viewport.scrollBy(after.x-rect.x,after.y-rect.y);
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest',inline:'nearest'});
      });
      b.dataset.key=n.key;
      b.setAttribute('aria-expanded',open);
      b.setAttribute('aria-label',n.name+'，'+n.count+' 项任务');
      b.title=(open?'收起':'展开')+' · '+n.count+' 项任务';
      if(n.depth===0)b.append(icon('logo'));
      const knob=el('span','knob');
      knob.append(icon(open?'minus':'plus'));
      b.append(el('span','label',n.name),el('small','',n.count),knob);
    }
    b.dataset.depth=n.depth;
    b.style.setProperty('--ink',n.ink);
    if(Index.parents(current()).includes(n))b.classList.add('in-path');
    controls.set(n.key,b);
    b.onkeydown=event=>nodeKeys(event,n,b);
    return b;
  }
  function nodeKeys(event,node,b){
    if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    const list=Array.from(controls.values());
    let target;
    switch(event.key){
      case 'ArrowDown':target=list[list.indexOf(b)+1];break;
      case 'ArrowUp':target=list[list.indexOf(b)-1];break;
      case 'ArrowLeft':
        if(opened().has(node.key))return b.click();
        target=controls.get(node.parent?.key);break;
      case 'ArrowRight':
        if(node.children && !opened().has(node.key))return b.click();
        target=controls.get(node.children?.[0]?.key);break;
      case 'Home':target=list[0];break;
      case 'End':target=list.at(-1);break;
    }
    if(target){
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  // The directory keeps a flat list of open nodes. DOM size is bounded by the
  // visible range plus a few rows on either side, even after "expand all".
  const directory=(() => {
    const filter=$('filter-tree'), reader=$('reader'), reading=$('reading');
    const mobile=()=>matchMedia('(max-width:720px)').matches;
    let rows=[], positions=new Map(), rendered=new Map(), height=38;
    let filtered=null, filterOpen=null, filterMode, query='', rowFocus=null;
    let lastIndex=null, lastId=null, lastMode=null, raf=0;
    const model=()=>filtered||index;
    const keys=()=>filterOpen||opened();
    function match(text){
      query=text.trim().toLowerCase();
      filterMode=mode;
      filtered=null;filterOpen=null;
      if(!query)return;
      const found=entries.filter(e=>searchText(e).includes(query));
      filtered=Index.build(found,mode);
      filterOpen=new Set(filtered.branches.keys());
    }
    function clear(){
      filter.value='';
      match('');
    }
    function toggle(n){
      if(keys().has(n.key))keys().delete(n.key);
      else keys().add(n.key);
      rowFocus=n.key;
      rebuild();
      focus(n.key);
    }
    function make(n,i){
      const task=!!n.event;
      const b=button(task?'task':'branch','',()=>task?select(n.event.id):toggle(n));
      const siblings=n.parent?.children||model().roots;
      b.setAttribute('role','treeitem');
      b.setAttribute('aria-level',n.depth+1);
      b.setAttribute('aria-posinset',n.position);
      b.setAttribute('aria-setsize',siblings.length);
      b.dataset.depth=n.depth;
      b.dataset.key=n.key;
      b.tabIndex=-1;
      b.style.top=(i*height)+'px';
      b.style.setProperty('--ink',n.ink);
      // Continuation lines give the visible rows their filesystem indentation.
      const lineage=Index.parents(n);
      for(let d=0;d<n.depth;d++){
        const ancestor=lineage[d+1]||n;
        const isLast=ancestor.position===ancestor.parent.children.length;
        const guide=el('i','guide'+(isLast?' last':'')+(d===n.depth-1?' joint':''));
        guide.setAttribute('aria-hidden','true');
        b.append(guide);
      }
      if(task){
        b.dataset.id=n.event.id;
        b.title=n.event.date+' · '+n.name;
        b.append(icon('paper'),el('span','label',n.name));
        if(showMachine())b.append(el('small','source-machine',machineOf(n.event)));
      }else{
        const open=keys().has(n.key);
        b.setAttribute('aria-expanded',open);
        b.setAttribute('aria-label',n.name+'，'+n.count+' 项任务');
        b.title=(open?'收起':'展开')+' '+n.name;
        const arrow=el('span','twisty');
        arrow.append(icon('right'));
        b.append(arrow,icon(n.depth===2?'calendar':open?'dir-open':'folder'),
                 el('span','label',n.name),el('small','',n.count));
      }
      b.onkeydown=e=>navigate(e,n);
      b.onfocus=()=>{
        rowFocus=n.key;
        for(const [key,other] of rendered)other.tabIndex=key===rowFocus?0:-1;
      };
      return b;
    }
    function paint(){
      if(surface!=='outline')return;
      const {first,end}=Index.windowRange(rows.length,height,viewport.scrollTop,viewport.clientHeight);
      const focused=document.activeElement;
      const next=new Map();
      const path=new Set(Index.parents(current()).map(n=>n.key));
      let tab;
      for(let i=first;i<end;i++){
        const n=rows[i];
        let b=rendered.get(n.key);
        if(!b){
          b=make(n,i);
          outline.append(b);
        }
        if(n.event){
          const chosen=n.event.id===currentId;
          b.setAttribute('aria-selected',chosen);
          b.setAttribute('aria-current',chosen);
        }else b.classList.toggle('in-path',path.has(n.key));
        next.set(n.key,b);
        if(i===Math.floor(viewport.scrollTop/height))tab=b;
      }
      for(const [key,b] of rendered){
        if(next.has(key))continue;
        if(focused===b && positions.has(key))next.set(key,b);
        else b.remove();
      }
      rendered=next;
      tab=rendered.get(rowFocus)||tab||rendered.values().next().value;
      for(const b of rendered.values())b.tabIndex=b===tab?0:-1;
    }
    function rebuild(){
      if(filterMode!==mode&&query)match(filter.value);
      const saved=outline.contains(document.activeElement)?document.activeElement.dataset.key:null;
      const oldTop=viewport.scrollTop;
      height=mobile()?44:38;
      rows=Index.walk(model(),keys());
      positions=new Map(rows.map((n,i)=>[n.key,i]));
      outline.style.height=(rows.length*height)+'px';
      outline.style.setProperty('--row-height',height+'px');
      outline.replaceChildren();rendered.clear();
      $('no-match').hidden=!!rows.length;
      $('matches').textContent=query?model().tasks.size+' / '+entries.length+' 条':entries.length+' 项任务';
      viewport.scrollTop=oldTop;
      paint();
      if(saved)rendered.get(saved)?.focus({preventScroll:true});
    }
    function bring(key,center=false){
      const i=positions.get(key);
      if(i===undefined)return;
      const y=i*height,h=viewport.clientHeight;
      if(center)viewport.scrollTop=y-(h-height)/2;
      else if(y<viewport.scrollTop)viewport.scrollTop=y;
      else if(y+height>viewport.scrollTop+h)viewport.scrollTop=y+height-h;
      paint();
    }
    function focus(key){
      rowFocus=key;
      bring(key);
      rendered.get(key)?.focus({preventScroll:true});
    }
    function locate(only){
      if(only)clear();
      if(only||!positions.has(current().key)){
        if(filtered&&!filtered.tasks.has(currentId))clear();
        reveal(only);
        if(filtered)Index.parents(filtered.tasks.get(currentId)).forEach(n=>keys().add(n.key));
        rebuild();
      }
      rowFocus=current().key;
      bring(rowFocus,only);
      if(only)focus(rowFocus);
    }
    function navigate(e,n){
      const i=positions.get(n.key);
      const page=Math.max(1,Math.floor(viewport.clientHeight/height)-1);
      const move={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:rows.length-1,PageUp:i-page,PageDown:i+page};
      if(Object.hasOwn(move,e.key)){
        e.preventDefault();focus(rows[clamp(move[e.key],0,rows.length-1)].key);
      }else if(e.key==='ArrowRight'){
        e.preventDefault();
        if(n.children&&!keys().has(n.key))toggle(n);
        else if(n.children)focus(n.children[0].key);
      }else if(e.key==='ArrowLeft'){
        e.preventDefault();
        if(keys().has(n.key))toggle(n);
        else if(n.parent)focus(n.parent.key);
      }
    }
    function drawReader(){
      const e=current()?.event;
      if(!e||lastId===e.id&&lastMode===mode&&lastIndex===index)return;
      const changed=lastId!==e.id;
      lastIndex=index;lastId=e.id;lastMode=mode;
      const i=entries.indexOf(e);
      const trail=$('trail');
      trail.replaceChildren(icon('hierarchy'),el('span','',machineOf(e)));
      for(const n of Index.parents(current()))trail.append(icon('right'),el('span','',n.name));
      $('ordinal').textContent=(i+1)+' / '+entries.length;
      $('older').disabled=i===0;
      $('newer').disabled=i===entries.length-1;
      $('older').onclick=()=>select(entries[i-1].id);
      $('newer').onclick=()=>select(entries[i+1].id);
      const meta=el('div','reader-meta');
      const when=el('time','',pretty(e.date));when.dateTime=e.date;
      meta.append(icon('calendar'),when);
      if(e.topic!=='未分类')meta.append(el('i'),el('span','',e.topic));
      meta.append(el('i'),el('span','source-machine',machineOf(e)));
      $('article-body').replaceChildren(...taskContent(e,meta));
      const nearby=$('nearby');
      nearby.replaceChildren();
      const linked=(Array.isArray(e.related)?e.related:[])
        .map(id=>index.tasks.get(id)?.event).filter(item=>item && item.id!==e.id);
      const others=entries.filter(item=>item.id!==e.id).reverse();
      const related=others.filter(item=>item.tags.some(t=>e.tags.includes(t)));
      const same=e.topic==='未分类'?[]:others.filter(item=>item.topic===e.topic);
      const items=unique([...linked,...related,...same]).slice(0,3);
      if(items.length){
        const title=el('h4');title.append(icon('branches'),'相关任务');
        nearby.append(title);
        for(const item of items){
          const b=button('related','',()=>select(item.id));
          b.append(icon('paper'),el('span','',item.title),el('small','source-machine',machineOf(item)),
            el('time','',item.date.replaceAll('-','.')),icon('right'));
          nearby.append(b);
        }
      }
      if(changed)reading.scrollTop=0;
    }
    function select(id){
      const n=index.tasks.get(id);
      if(!n)return;
      if(panel.open)panel.close();
      currentId=id;
      year=yearOf(n.event);selected=branchOf(n.event);
      if(month(n.event)>until||!until.startsWith(year))until=month(n.event);
      openSets[mode==='time'?'topic':'time']=null;
      if(filtered&&!filtered.tasks.has(id)){clear();rebuild();}
      reveal();
      locate(false);
      drawReader();
      if(mobile()){
        host.classList.add('reading');
        reading.focus({preventScroll:true});
      }
      announce(n.name);
      setHash(id);
    }
    function back(){
      host.classList.remove('reading');
      setHash(null);
      if(positions.has(current().key))focus(current().key);
      else filter.focus();
    }
    function all(open){
      if(open)model().branches.forEach(n=>keys().add(n.key));
      else keys().clear();
      rowFocus=null;
      rebuild();
      viewport.scrollTop=0;
      paint();
    }
    function render(){
      if(lastIndex!==index&&query)match(filter.value);
      rebuild();drawReader();
    }
    function leave(){
      if(raf)cancelAnimationFrame(raf);
      raf=0;
      host.classList.remove('reading');
      rendered.clear();
      clear();
    }
    viewport.addEventListener('scroll',()=>{
      if(surface!=='outline'||raf)return;
      raf=requestAnimationFrame(()=>{raf=0;paint();});
    },{passive:true});
    filter.oninput=()=>{
      match(filter.value);
      rowFocus=null;
      viewport.scrollTop=0;
      rebuild();
    };
    filter.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){
        e.preventDefault();
        const leaf=rows.find(n=>n.event);
        if(leaf)select(leaf.event.id);
      }else if(e.key==='ArrowDown'&&rows.length){
        e.preventDefault();focus(rows[0].key);
      }
    };
    $('reader-back').onclick=back;
    return {render,select,back,leave,locate,all};
  })();
  function updateMachineControls(){
    const select=$('machine-select'),choices=Candidates.machines(allEntries);
    machineTotal=choices.length;
    select.replaceChildren(new Option('全部机器（'+allEntries.length+'）',''));
    for(const [name,count] of choices)select.add(new Option(name+'（'+count+'）',name));
    if(activeMachine&&!choices.some(([name])=>name===activeMachine))activeMachine='';
    select.value=activeMachine;
    $('machine-summary').textContent=activeMachine?entries.length+' 项任务':choices.length+' 台 · '+entries.length+' 项任务';
  }
  function chooseMachine(value){
    if(value===activeMachine)return;
    if(surface==='outline')directory.leave();
    activeMachine=value;
    entries=Candidates.scope(allEntries,activeMachine);
    stop();caches.clear();openSets.time=openSets.topic=null;index=null;mapScale=1;scene=null;
    const currentEvent=entries.find(event=>event.id===currentId)||entries.at(-1);
    currentId=currentEvent.id;
    year=yearOf(currentEvent);groupEvents();until=months.at(-1);
    selected=branchOf(currentEvent);expanded=true;
    if(detailId&&!entries.some(event=>event.id===detailId))panel.close();
    today.update(entries,allEntries);
    updateMachineControls();
    setHash(null);
    render({resize:true});
    if(surface==='outline')centerSelection();
    announce((activeMachine||'全部机器')+'，'+entries.length+' 项任务');
  }
  $('machine-select').onchange=()=>chooseMachine($('machine-select').value);
  today=window.createTodayPanel({$,el,button,icon,
    beforeOpen:()=>{if(surface!=='outline')useSurface('outline');},
    onOpenSource:id=>{
      if(surface!=='outline')useSurface('outline');
      if(matchMedia('(max-width:1279px)').matches)today.setOpen(false);
      directory.select(id);
    }
  });
  function drawDiagram(){
    const narrow=viewport.clientWidth<700;
    const config=narrow?
      {widths:[62,mode==='time'?54:72,mode==='time'?50:69,126],interval:25,step:54}:
      {widths:[148,134,105,248],interval:clamp((viewport.clientWidth-730)/4,47,120),step:72};
    // Compact the row spacing before resorting to vertical scrolling.
    const terminals=Index.walk(index,opened()).filter(n=>!opened().has(n.key)).length;
    if(!narrow){
      config.step=clamp((viewport.clientHeight-36)/Math.max(1,terminals),48,72);
      if(index.roots.length>1) config.step=Math.max(74,config.step);
    }
    const diagramLayout=Index.arrange(index,opened(),config);
    const {rows,width,height}=diagramLayout;
    const fullWidth=config.widths.reduce((sum,w)=>sum+w,0)+3*config.interval;
    const pad=narrow?10:65;
    const fit=clamp((viewport.clientWidth-pad*2)/fullWidth,.76,1);
    const k=fit*mapScale;
    const bottom=narrow?58:0;
    const left=Math.max(pad,(viewport.clientWidth-k*width)/2);
    const top=Math.max(16,(viewport.clientHeight-bottom-k*height)/2);
    diagram.classList.toggle('packed',config.step<57);
    currentMap={...diagramLayout,left,top,scale:k};
    diagram.style.left=left+'px';diagram.style.top=top+'px';
    diagram.style.transform='scale('+k+')';
    diagram.style.width=width+'px';diagram.style.height=height+'px';
    $('sheet').style.width=Math.ceil(2*left+k*width)+'px';
    $('sheet').style.height=Math.ceil(2*top+k*height+bottom)+'px';
    $('bigger').disabled=mapScale>=2;
    $('smaller').disabled=mapScale<=.5;
    const svgNS='http://www.w3.org/2000/svg';
    const edges=document.createElementNS(svgNS,'svg');
    edges.setAttribute('class','edges');
    edges.setAttribute('aria-hidden','true');
    edges.style.width=width+'px';edges.style.height=height+'px';
    diagram.append(edges);
    const coords=new Map();
    for(const pos of rows){
      const {x,y,width:w,node}=pos;
      coords.set(node.key,pos);
      const b=makeNode(node);
      b.style.left=x+'px';b.style.top=y+'px';b.style.width=w+'px';
      diagram.append(b);
      if(!node.parent)continue;
      const start=coords.get(node.parent.key);
      const sx=start.x+start.width,sy=start.y,dx=(x-sx)*.53;
      const edge=document.createElementNS(svgNS,'path');
      edge.setAttribute('d','M'+sx+' '+sy+' C'+(sx+dx)+' '+sy+','+(x-dx)+' '+y+','+x+' '+y);
      edge.setAttribute('stroke',node.ink);
      edge.setAttribute('stroke-opacity',node.depth===1?'.64':'.52');
      edge.setAttribute('stroke-width',narrow?'1.4':'1.7');
      edges.append(edge);
    }
  }
  function renderIndex(){
    controls=new Map();
    diagram.replaceChildren();
    if(surface==='outline'){
      directory.render();
    }else{
      outline.replaceChildren();
      drawDiagram();
      panelHeader();
    }
  }
  function centerSelection(){
    if(!current())return;
    if(surface==='outline'){directory.locate(false);return;}
    const position=controls.get(current().key)||Index.parents(current()).reverse().map(n=>controls.get(n.key)).find(Boolean);
    if(position)position.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function resizeMap(k){
    if(surface!=='map'||!currentMap)return;
    const old=currentMap;
    const x=(viewport.scrollLeft+viewport.clientWidth/2-old.left)/old.scale;
    const y=(viewport.scrollTop+viewport.clientHeight/2-old.top)/old.scale;
    mapScale=clamp(k,.5,2);
    renderIndex();
    viewport.scrollTo(currentMap.left+x*currentMap.scale-viewport.clientWidth/2,
                      currentMap.top+y*currentMap.scale-viewport.clientHeight/2);
  }
  let moveStart;
  viewport.addEventListener('pointerdown',ev=>{
    if(surface!=='map'||ev.button!==0||ev.target.closest('button')||ev.pointerType==='touch')return;
    viewport.setPointerCapture(ev.pointerId);
    viewport.classList.add('dragging');
    moveStart=[ev.clientX+viewport.scrollLeft,ev.clientY+viewport.scrollTop];
  });
  viewport.addEventListener('pointermove',ev=>{
    if(!moveStart)return;
    viewport.scrollTo(moveStart[0]-ev.clientX,moveStart[1]-ev.clientY);
  });
  viewport.addEventListener('lostpointercapture',()=>{
    moveStart=null;viewport.classList.remove('dragging');
  });
  $('fold-all').onclick=()=>{
    if(surface==='outline'){directory.all(false);return;}
    opened().clear();renderIndex();viewport.scrollTo(0,0);
  };
  $('open-all').onclick=()=>{
    if(surface==='map'&&index.tasks.size+index.branches.size>500){
      useSurface('outline');
      announce('节点较多，已在目录树中展开全部任务');
    }
    if(surface==='outline'){directory.all(true);return;}
    openSets[mode]=new Set(index.branches.keys());
    renderIndex();
    centerSelection();
  };
  $('locate').onclick=()=>{
    if(surface==='outline'){directory.locate(true);return;}
    reveal(true);
    mapScale=1;renderIndex();
    centerSelection();
    controls.get(current().key)?.focus({preventScroll:true});
  };
  $('search-open').onclick=search;
  document.body.dataset.view='tree';
  $('dismiss').onclick=()=>panel.close();
  panel.onclick=e=>{
    const r=panel.getBoundingClientRect();
    if(e.target===panel && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close();
  };
  panel.onclose=()=>{
    if(detailId){
      setHash(null);
      const focused=surface==='tree'?
        [...events.querySelectorAll('button')].find(b=>b.dataset.id===currentId):
        surface==='pool'?[...$('pool-rows').querySelectorAll('.pool-row')].find(r=>r.dataset.id===currentId)?.querySelector('.pool-main'):
        controls.get(current()?.key);
      focused?.focus({preventScroll:true});
    }
    detailId=panelType=null;
    body.replaceChildren();
  };
  addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();return;}
    if(panel.open){
      if(detailId && ['ArrowLeft','ArrowRight'].includes(e.key)){
        const choices=surface==='pool'?pool.sequence(detailId):entries;
        const i=choices.findIndex(x=>x.id===detailId);
        read(choices[i+(e.key==='ArrowRight'?1:-1)]?.id);
      }
      return;
    }
    if(e.key==='Escape'&&surface==='outline'&&host.classList.contains('today-open')&&innerWidth<1280){
      today.setOpen(false);$('today-toggle').focus();return;
    }
    if(e.key==='Escape'&&surface==='outline'&&host.classList.contains('reading'))directory.back();
    if(e.key==='Escape' && selected && surface==='tree'){selected=null;stop();render();}
  });
  function transform(){
    const {x,y,k}=view;
    $('world').style.transform='translate('+x+'px,'+y+'px) scale('+k+')';
    $('bigger').disabled=k>=2;
    $('smaller').disabled=k<=.75;
    positionEvents();
  }
  function resetView(){
    view={x:0,y:0,k:1};
    $('world').style.transform='none';
    $('bigger').disabled=$('smaller').disabled=false;
  }
  function zoom(delta){
    if(surface==='map'){resizeMap(mapScale+delta);return;}
    const k=clamp(view.k+delta,.75,2);
    const ratio=k/view.k;
    view={k,x:innerWidth/2*(1-ratio)+ratio*view.x,y:innerHeight/2*(1-ratio)+ratio*view.y};
    transform();
  }
  $('bigger').onclick=()=>zoom(.25);
  $('smaller').onclick=()=>zoom(-.25);
  $('center').onclick=()=>{
    if(surface==='map'){resizeMap(1);centerSelection();return;}
    resetView();positionEvents();
  };
  const garden=$('garden');
  let drag;
  garden.onpointerdown=e=>{
    if(e.target.closest('button,#events') || e.button!==0 || !e.isPrimary)return;
    garden.setPointerCapture(e.pointerId);
    drag=[e.clientX-view.x,e.clientY-view.y];
  };
  garden.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const limit=view.k*.35;
    view.x=clamp(e.clientX-drag[0],innerWidth*(1-view.k-limit),innerWidth*limit);
    view.y=clamp(e.clientY-drag[1],innerHeight*(1-view.k-limit),innerHeight*limit);
    transform();
  };
  garden.onlostpointercapture=garden.onpointercancel=garden.onpointerup=()=>{drag=null;};
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.onfullscreenchange=()=>{
    const full=!!document.fullscreenElement;
    $('full').replaceChildren(icon(full?'exit':'expand'));
    $('full').title=full?'退出全屏':'全屏';
    $('full').setAttribute('aria-label',$('full').title);
  };
  let resizeTimer;
  addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{resetView();render({resize:true});},80);
  });
  window.ChatTreePreferences.setup(()=>{
    if(surface==='tree'||surface==='map')render();
  });
  const standalone=Array.isArray(window.CHATTREE_EVENTS);
  function lock(){
    refreshSeq++;
    stop();
    document.body.hidden=true;
    allEntries=[];entries=[];groups=[];layout=[];lastJSON=null;
    location.replace('/login?next=/chattree/');
  }
  async function load(){
    const seq=++refreshSeq;
    try {
      let data=standalone?{entries:window.CHATTREE_EVENTS,checks:window.CHATTREE_CHECKS,schedules:window.CHATTREE_SCHEDULES}:null;
      if(!standalone){
        const response=await fetch('./memories.json',{cache:'no-store'});
        if(seq!==refreshSeq)return;
        if([401,403].includes(response.status)){lock();return;}
        if(!response.ok)throw Error();
        data=await response.json();
      }
      if(seq!==refreshSeq)return;
      const raw=JSON.stringify(data);
      if(raw===lastJSON)return;
      if(!Array.isArray(data)&&Array.isArray(data?.entries)){
        inspections=Array.isArray(data.checks)?data.checks:[];
        schedules=data.schedules||{};
        data=data.entries;
      }
      if(!Array.isArray(data)||!data.length||data.some(e=>!e||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||
          !Array.isArray(e.tags)||![e.id,e.title,e.topic,e.summary,...e.tags].every(s=>typeof s==='string'&&s.trim())||
          (e.body!==undefined&&typeof e.body!=='string')||
          (e.machine!==undefined&&(typeof e.machine!=='string'||!e.machine.trim())))||
          unique(data.map(e=>e.id)).length!==data.length) throw Error();
      const initial=!allEntries.length;
      const wasLatest=initial||year===yearOf(entries.at(-1)) && until===month(entries.at(-1));
      stop();
      caches.clear();
      allEntries=data.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
      const available=new Set(Candidates.machines(allEntries).map(([name])=>name));
      if(activeMachine&&!available.has(activeMachine))activeMachine='';
      entries=Candidates.scope(allEntries,activeMachine);
      lastJSON=raw;
      $('loading').hidden=true;
      updateMachineControls();
      today.update(entries,allEntries);
      if(wasLatest||!atYear().length)year=yearOf(entries.at(-1));
      groupEvents();
      if(wasLatest||!months.includes(until))until=months.at(-1);
      if(initial||!groups.some(g=>g.id===selected)||wasLatest&&selected!==null)selected=branchOf(atYear().at(-1));
      if(initial||!entries.some(e=>e.id===currentId)||wasLatest && surface==='tree' && !detailId)currentId=entries.at(-1).id;
      let id=detailId;
      if(initial){
        const parts=location.hash.slice(1).split('/');
        const viewLink=parts[0]==='view' && Object.hasOwn(surfaces,parts[1]);
        try{id=decodeURIComponent(parts[viewLink?2:0]||'');}catch{id=null;}
        useSurface(viewLink?parts[1]:(id?'tree':'outline'));
      }else render();
      if(id && entries.some(e=>e.id===id))read(id);
      else if(detailId)panel.close();
      else if(panelType==='search')body.querySelector('input')?.oninput();
      if(!initial)announce('记忆已更新');
    } catch {
      if(!entries.length && $('loading')){
        $('loading').replaceChildren('暂时无法读取记忆。', button('retry','重新加载',load));
      }
    }
  }
  if(!standalone){
    if('BroadcastChannel' in window){
      const bc=new BroadcastChannel('private-session');
      bc.onmessage=e=>{if(e.data==='logout')lock();};
    }
    addEventListener('pagehide',()=>{document.body.hidden=true;});
    addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();else stop();});
    setInterval(()=>{if(!document.hidden)load();},300000);
  }
  if(!/Mac|iPhone/.test(navigator.platform))document.querySelector('kbd').textContent='Ctrl K';
  stop();
  load();
})();
