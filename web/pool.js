// Browser-only display preferences. Actual records and search terms stay in memory.
window.ChatTreePreferences = (() => {
  const $=id=>document.getElementById(id);
  function get(key, fallback) {
    try { return localStorage.getItem('chattree.'+key)||fallback; } catch { return fallback; }
  }
  function save(key,value) {
    try { localStorage.setItem('chattree.'+key,value); } catch { /* Private browser */ }
  }
  function setup(onChange){
    const menu=$('themes'),opener=$('theme-open');
    function show(open){
      menu.hidden=!open;
      opener.setAttribute('aria-expanded',open);
    }
    function apply(name) {
      const theme=['mist','paper','night'].includes(name)?name:'mist';
      document.documentElement.dataset.theme=theme;
      for(const option of menu.children){
        const active=option.dataset.palette===theme;
        option.setAttribute('aria-pressed',active);
        if(active)opener.title='配色 · '+option.textContent;
      }
      const bar=document.querySelector('meta[name="theme-color"]');
      bar.content=getComputedStyle(document.documentElement).getPropertyValue('--base').trim();
    }
    apply(get('theme','mist'));
    opener.onclick=()=>show(menu.hidden);
    for(const option of menu.children){
      option.onclick=()=>{
        apply(option.dataset.palette);
        save('theme',option.dataset.palette);
        show(false);opener.focus();onChange();
      };
    }
    document.addEventListener('pointerdown',ev=>{
      if(!menu.hidden && !menu.contains(ev.target) && !opener.contains(ev.target))show(false);
    });
    document.addEventListener('keydown',ev=>{
      if(!menu.hidden && ev.key==='Escape'){
        show(false);opener.focus();ev.stopPropagation();
      }
    });
    document.addEventListener('focusin',ev=>{
      if(!menu.contains(ev.target)&&!opener.contains(ev.target))show(false);
    });
  }
  return {setup,save,get};
})();

window.TaskFilter = {
  normalize(value){
    return String(value).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  },
  match(records,filters,sort,search){
    const terms=this.normalize(filters.query).split(' ').filter(Boolean);
    const results=records.filter(e=>{
      if(filters.month && e.date.slice(0,7)!==filters.month)return false;
      if(filters.topic && e.topic!==filters.topic)return false;
      if(filters.status && (e.status||'未标注')!==filters.status)return false;
      for(const tag of filters.tags)if(!e.tags.includes(tag))return false;
      if(!terms.length)return true;
      const text=this.normalize(search(e));
      return terms.every(t=>text.includes(t));
    });
    if(sort==='title'){
      const strings=new Intl.Collator('zh-CN',{numeric:true});
      results.sort((a,b)=>strings.compare(a.title,b.title));
    }else{
      const factor=sort==='old'?1:-1;
      results.sort((a,b)=>factor*a.date.localeCompare(b.date));
    }
    return results;
  }
};

window.createTaskPool=({$,el,button,icon,read,searchText,switchToPool})=>{
  const prefs=window.ChatTreePreferences;
  const root=$('pool'),list=$('pool-rows'),query=$('pool-query');
  const field=name=>$('pool-'+name);
  const size=12;
  const tags=new Set();
  const inputIds=['topic','status','month','tag'];
  let page=0,records=[],results=[],layout=prefs.get('layout','list')==='cards'?'cards':'list';
  const facets=()=>({query:query.value,month:field('month').value,topic:field('topic').value,
                        status:field('status').value,tags});
  function status(e){
    const flag=el('span','state',e.status||'未标注');
    flag.dataset.state=e.status||'';
    return flag;
  }
  function reset(){
    tags.clear();query.value='';page=0;
    inputIds.forEach(k=>field(k).value='');
    field('sort').value='new';
  }
  function selectTag(tag,inside){
    if(!inside)reset();
    if(tags.has(tag))tags.delete(tag);else tags.add(tag);
    page=0;
    if(!inside)switchToPool();
    render();root.scrollTop=0;
  }
  function tagList(e,inside=false){
    const holder=el('div','tags');
    for(const t of e.tags){
      const b=button('tag','#'+t,()=>selectTag(t,inside));
      b.dataset.tag=t;b.title='在任务池筛选「'+t+'」';
      if(inside)b.setAttribute('aria-pressed',tags.has(t));
      holder.append(b);
    }
    return holder;
  }
  function metadata(e){
    const dl=el('dl','facts');
    for(const [k,label] of [['project','项目'],['goal','目标'],['outcome','成果']]){
      if(!e[k])continue;
      const row=el('div');
      row.append(el('dt','',label),el('dd','',e[k]));
      dl.append(row);
    }
    dl.hidden=!dl.childElementCount;
    return dl;
  }
  const topicIcons={'工作区':'folder','工具开发':'terminal','知识探索':'book','创作表达':'pen'};
  function tile(e){
    const article=el('article','pool-row');
    article.dataset.id=e.id;
    const open=button('pool-main','',()=>read(e.id));
    open.setAttribute('aria-label','打开 '+e.title);
    const glyph=el('span','glyph');
    glyph.dataset.kind=topicIcons[e.topic]||'paper';
    glyph.append(icon(glyph.dataset.kind));
    const title=el('span','pool-heading');
    const project=el('span','pool-project',e.project||e.topic);
    if(e.project)project.append(el('span','pool-category',e.topic));
    const stamp=el('time','pool-date',e.date.replaceAll('-','.'));
    stamp.dateTime=e.date;
    title.append(el('strong','',e.title),el('span','pool-summary',e.goal||e.summary));
    const outcome=el('span','pool-outcome',e.outcome);
    if(!e.outcome)outcome.hidden=true;
    open.append(glyph,title,project,status(e),stamp,outcome);
    article.append(open,tagList(e,true));
    return article;
  }
  function paint(){
    const pages=Math.ceil(results.length/size);
    page=Math.max(0,Math.min(page,pages-1));
    const start=page*size;
    list.dataset.layout=layout;
    for(const id of ['cards','list'])field(id).setAttribute('aria-pressed',layout===id);
    list.replaceChildren();
    if(results.length && layout==='list'){
      const heading=el('div','pool-legend');
      for(const text of ['任务与目标','所属项目','状态','日期'])heading.append(el('span','',text));
      list.append(heading);
    }
    list.append(...results.slice(start,start+size).map(tile));
    $('pool-count').textContent='共 '+results.length+' 项任务';
    $('pool-prev').disabled=page===0;
    $('pool-next').disabled=page>=pages-1;
    $('page-number').textContent=(page+1)+' / '+pages;
    root.querySelector('.pool-pages').hidden=pages<=1;
    root.querySelector('.empty-pool').hidden=results.length>0;
  }
  function render(){
    results=window.TaskFilter.match(records,facets(),field('sort').value,searchText);
    const active=$('pool-active');
    active.replaceChildren();
    if(tags.size){
      active.append(el('span','',tags.size===1?'标签':'同时包含'));
      for(const tag of tags){
        const chip=button('drop-tag','#'+tag,()=>selectTag(tag,true));
        chip.append(icon('close'));chip.title='移除此标签';
        active.append(chip);
      }
    }
    field('reset').disabled=!tags.size&&!query.value&&inputIds.every(k=>!field(k).value)&&field('sort').value==='new';
    paint();
  }
  function update(data){
    if(records!==data){
      records=data;
      const counts=new Map();
      for(const e of records)for(const t of new Set(e.tags))counts.set(t,(counts.get(t)||0)+1);
      const category=fn=>Array.from(new Set(records.map(fn))).sort((a,b)=>a.localeCompare(b,'zh-CN'));
      const menus=[
        ['topic','全部主题',category(e=>e.topic)],
        ['status','全部状态',category(e=>e.status||'未标注')],
        ['month','全部月份',category(e=>e.date.slice(0,7)).reverse()],
        ['tag','添加标签',[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||a.localeCompare(b,'zh-CN'))],
      ];
      for(const [id,label,options] of menus){
        const select=field(id),old=select.value;
        select.replaceChildren(new Option(label,''));
        for(const v of options)select.add(new Option(id==='tag'?v+' ('+counts.get(v)+')':v,v));
        if(options.includes(old))select.value=old;
      }
      for(const tag of tags)if(!counts.has(tag))tags.delete(tag);
      $('pool-total').textContent=counts.size+' 个标签 · '+menus[0][2].length+' 个主题';
    }
    render();
  }
  query.oninput=()=>{page=0;render();};
  query.onkeydown=ev=>{
    if(ev.key==='Enter'&&!ev.isComposing&&results.length){
      ev.preventDefault();read(results[0].id);
    }
  };
  for(const id of ['month','status','topic','sort'])field(id).onchange=()=>{page=0;render();};
  field('tag').onchange=()=>{
    const value=field('tag').value;
    field('tag').value='';
    if(value)selectTag(value,true);
  };
  field('reset').onclick=field('clear').onclick=()=>{reset();render();root.scrollTop=0;};
  for(const id of ['list','cards'])field(id).onclick=()=>{
    layout=id;prefs.save('layout',id);paint();
  };
  for(const id of ['next','prev'])field(id).onclick=()=>{
    page+=(id==='next'?1:-1);paint();root.scrollTop=0;
  };
  function focusPage(id){
    const slot=results.findIndex(e=>e.id===id);
    if(slot>=0&&Math.floor(slot/size)!==page){
      page=Math.floor(slot/size);paint();root.scrollTop=0;
    }
  }
  return {update,metadata,status,tagList,focusPage,
    sequence:id=>results.some(e=>e.id===id)?results:records};
};
