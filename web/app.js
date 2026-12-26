(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const tree = window.MemoryTree;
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
  let entries = [], year, groups, months, layout, scene, selected, until;
  let mode='time', expanded=true, timer=null, view={x:0,y:0,k:1};
  let detailId=null, panelType=null, refreshSeq=0, lastJSON=null;
  const panel=$('panel'), body=$('body'), events=$('events');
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
        render({focus:node.id});
      });
      b.style.setProperty('--ink',node.color);
      b.style.left=node.xy[0]+'px';
      b.style.top=node.xy[1]+'px';
      b.append(el('i'),document.createTextNode(node.label));
      b.setAttribute('aria-expanded',active);
      b.setAttribute('aria-controls','events');
      b.title=node.items.filter(e=>month(e)<=until).length+' 条记忆';
      container.append(b);
      if(node.id===focus)b.focus({preventScroll:true});
    }
    $('stats').replaceChildren(el('em','',live.length+' 条记忆'),el('i'),el('span','',unique(live.map(e=>e.date)).length+' 个日子'));
    for(const item of ['time','topic'])$('by-'+item).setAttribute('aria-pressed',mode===item);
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
        const b=button('',e.title,()=>read(e.id));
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
    const edge=18, minY=$('by-time').getBoundingClientRect().bottom+12;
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
    selected=branchOf(atYear().filter(e=>month(e)<=until).at(-1));
    resetView();
    render();
    announce(year+'年'+monthName(until)+'，'+$('stats').textContent);
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      $('wood').animate([{opacity:.6},{opacity:1}],{duration:450});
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
      const event=atYear().filter(e=>branchOf(e)===selected && month(e)<=until).at(-1);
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
    history.replaceState(null,'',location.pathname+location.search+(id?'#'+encodeURIComponent(id):''));
  };
  function read(id){
    const i=entries.findIndex(e=>e.id===id);
    if(i<0)return;
    const e=entries[i];
    dialog('detail','记忆片段','leaf');
    detailId=id;
    setHash(id);
    year=yearOf(e);
    groupEvents();
    if(!months.includes(until)||until<month(e))until=month(e);
    selected=branchOf(e);expanded=true;
    resetView();render();
    const meta=el('div','meta');
    meta.append(el('time','',pretty(e.date)), '·',e.topic);
    const thought=el('section','insight');
    const heading=el('h4');
    heading.append(icon('spark'),'我记住了');
    thought.append(heading,el('p','',e.insight));
    const tags=el('div','tags');
    for(const tag of e.tags)tags.append(el('span','',tag));
    const footer=el('div','totals');
    const prev=button('','',()=>read(entries[i-1].id));
    const next=button('','',()=>read(entries[i+1].id));
    prev.disabled=i===0;next.disabled=i===entries.length-1;
    prev.append(icon('prev'),'上一条');next.append('下一条',icon('right'));
    footer.append(prev,(i+1)+' / '+entries.length,next);
    body.append(meta,el('h3','',e.title),el('p','',e.summary),thought,tags,footer);
    $('dismiss').focus({preventScroll:true});
  }
  function row(e){
    const b=button('result','',()=>read(e.id));
    b.append(el('time','',panelType==='search'?e.date:e.date.slice(5).replace('-',' / ')),el('span','',e.title),icon('right'));
    b.title=pretty(e.date)+' · '+e.topic;
    return b;
  }
  function search(){
    dialog('search','搜索记忆','search');
    const input=el('input');
    input.type='search'; input.placeholder='输入任务、主题、日期或关键词';
    input.setAttribute('aria-label',input.placeholder);
    const results=el('div');
    input.oninput=()=>{
      const q=input.value.toLowerCase().trim();
      const filtered=entries.filter(e=>[e.title,e.topic,e.date,e.summary,e.insight,...e.tags].join(' ').toLowerCase().includes(q));
      results.replaceChildren(...filtered.reverse().map(row));
      if(!filtered.length)results.append(el('p','','没有找到相关记忆，试试其他词。'));
    };
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();results.querySelector('button')?.click();}};
    body.append(input,results);
    input.oninput();input.focus();
  }
  function directory(){
    dialog('directory','记忆目录','list');
    const list=el('div');
    list.id='chronology';
    for(const y of unique(entries.map(yearOf)).reverse()){
      const root=el('details');
      root.open=y===year;
      const stack=el('div');
      const items=entries.filter(e=>yearOf(e)===y);
      for(const id of unique(items.map(month)).reverse()){
        const subset=items.filter(e=>month(e)===id);
        const fold=el('details');
        fold.open=id===until;
        const label=el('summary','',monthName(id));
        label.append(el('small','',subset.length+' 条记忆'));
        fold.append(label,...subset.reverse().map(row));stack.append(fold);
      }
      root.append(el('summary','',y),stack);
      list.append(root);
    }
    body.append(list);
  }
  $('search-open').onclick=search;
  $('chronicle').onclick=directory;
  $('dismiss').onclick=()=>panel.close();
  panel.onclick=e=>{
    const r=panel.getBoundingClientRect();
    if(e.target===panel && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close();
  };
  panel.onclose=()=>{
    if(detailId)setHash(null);
    detailId=panelType=null;
    body.replaceChildren();
  };
  addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();return;}
    if(panel.open){
      if(detailId && ['ArrowLeft','ArrowRight'].includes(e.key)){
        const i=entries.findIndex(x=>x.id===detailId);
        read(entries[i+(e.key==='ArrowRight'?1:-1)]?.id);
      }
      return;
    }
    if(e.key==='Escape' && selected){selected=null;stop();render();}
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
    const k=clamp(view.k+delta,.75,2);
    const ratio=k/view.k;
    view={k,x:innerWidth/2*(1-ratio)+ratio*view.x,y:innerHeight/2*(1-ratio)+ratio*view.y};
    transform();
  }
  $('bigger').onclick=()=>zoom(.25);
  $('smaller').onclick=()=>zoom(-.25);
  $('center').onclick=()=>{resetView();positionEvents();};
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
  // A handful of composited lights keep the sky moving while the canvases rest.
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
    const lights=el('div','lights');
    lights.setAttribute('aria-hidden','true');
    for(let n=0;n<21;n++){
      const dot=el('i');
      dot.style.left=(3+(n*29)%94)+'%';
      dot.style.top=(28+((n*17)%55))+'%';
      dot.style.animationDelay=(-n*.73)+'s';
      dot.style.animationDuration=(6+n%5)+'s';
      lights.append(dot);
    }
    garden.insertBefore(lights,$('world'));
  }
  const standalone=Array.isArray(window.CHATTREE_EVENTS);
  function lock(){
    refreshSeq++;
    stop();
    document.body.hidden=true;
    entries=[];groups=[];layout=[];lastJSON=null;
    location.replace('/login?next=/chattree/');
  }
  async function load(){
    const seq=++refreshSeq;
    try {
      let data=window.CHATTREE_EVENTS;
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
      if(!Array.isArray(data)||!data.length||data.some(e=>!e||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||
          !Array.isArray(e.tags)||![e.id,e.title,e.topic,e.summary,e.insight,...e.tags].every(s=>typeof s==='string'&&s.trim()))||
          unique(data.map(e=>e.id)).length!==data.length) throw Error();
      const initial=!entries.length;
      const wasLatest=initial||year===yearOf(entries.at(-1)) && until===month(entries.at(-1));
      stop();
      entries=data.slice().sort((a,b)=>a.date.localeCompare(b.date));
      lastJSON=raw;
      $('loading').hidden=true;
      if(wasLatest||!atYear().length)year=yearOf(entries.at(-1));
      groupEvents();
      if(wasLatest||!months.includes(until))until=months.at(-1);
      if(initial||!groups.some(g=>g.id===selected)||wasLatest&&selected!==null)selected=branchOf(atYear().at(-1));
      render();
      let id=detailId;
      if(initial){try{id=decodeURIComponent(location.hash.slice(1));}catch{id=null;}}
      if(id && entries.some(e=>e.id===id))read(id);
      else if(detailId)panel.close();
      else if(panelType==='directory')directory();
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
