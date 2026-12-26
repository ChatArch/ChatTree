// Anchor accessible event groups on the illustrated tree.
window.MemoryTree = (() => {
  'use strict';
  const PI=Math.PI;
  const mobile=()=>matchMedia('(max-width:680px),(max-aspect-ratio:4/5)').matches;
  const colors=['#24745b','#317d71','#346c87','#436784','#826439','#975421','#9e5533'];
  function scene(w,h){
    const compact=mobile(),wide=w/h>1.25 && h<=640;
    const top=compact?134:wide?51:79;
    const ground=h-(compact?182:wide?73:Math.max(126,h*.175));
    const sy=(ground-top)/600;
    const sx=Math.min(compact?w/882:w/1035,sy*(compact?1.1:1.15));
    const x=w/2;
    return {w,h,ground,top,sx,sy,x,compact,project:([a,b])=>[x+a*sx,top+b*sy]};
  }
  function sky(s){
    // Match the painting to the coordinates of the branch controls.
    const bg=document.getElementById('sky');
    bg.width=s.w; bg.height=s.h;
    const art=document.getElementById('landscape');
    const height=(s.ground-s.top)/.8;
    const width=s.compact?Math.min(s.w*1.31,height*1.76):Math.max(s.w*.9,height*1.7);
    art.style.width=width+'px';art.style.height=height+'px';
    art.style.top=(s.ground-height*.84)+'px';
  }
  function positions(n){
    if(n===1)return [[0,207]];
    if(n===2)return [[-164,226],[171,199]];
    if(n===3)return [[-250,280],[0,148],[246,259]];
    if(n===4)return [[-293,337],[-130,170],[140,172],[293,330]];
    if(n===7)return [[-303,370],[-253,244],[-134,155],[10,119],[153,168],[263,243],[308,365]];
    return Array.from({length:n},(_,i)=>{
      const t=i/(n-1);
      return [-315*Math.cos(t*PI),375-241*Math.sin(t*PI)+(i%2?13:-6)];
    });
  }
  function layout(groups,s){
    const dense=s.compact && groups.length>=8;
    const pos=dense?[
      [-300,343],[-310,226],[-216,110],[0,101],[216,110],[310,226],[274,343],
      [88,222],[-104,222],[-89,338],[100,338],[-182,442]
    ]:positions(groups.length);
    return groups.map((g,i)=>{
      const color=colors[Math.round(i*6/Math.max(1,groups.length-1))];
      const p=pos[i]||[0,224];
      if(!dense && groups.length>=8 && i%2===1){p[0]*=.65;p[1]+=(470-p[1])*.36;}
      return {...g,p,color,index:i,xy:s.project(p)};
    });
  }
  function paint(s,nodes,visible){
    // The illustration stays stationary. During replay the color follows
    // the memory branches from the earliest month to the latest one.
    const art=document.getElementById('landscape');
    art.style.setProperty('--progress',visible.size/Math.max(1,nodes.length)*100+'%');
  }
  return {mobile,scene,sky,layout,paint};
})();

// Build a single, stable hierarchy for the outline and the diagram.
// The UI only lays out children of expanded branches.
window.MemoryIndex = (() => {
  const colors=['#6dd5be','#7dbef4','#d9b583','#c3a7ef','#e9a7ab','#9fce93','#6bd4d7'];
  function build(entries, mode) {
    const roots=[], branches=new Map(), tasks=new Map();
    for(let i=entries.length-1;i>=0;i--){
      const event=entries[i];
      const [year,month,day]=event.date.split('-');
      const segments=mode==='time'?[year,month,day]:[year,event.topic,event.date];
      const names=[year, mode==='time'?Number(month)+'月':event.topic,
        (mode==='time'?'':Number(month)+'月')+Number(day)+'日'];
      let children=roots, parent=null;
      for(let depth=0;depth<segments.length;depth++){
        const key=JSON.stringify(segments.slice(0,depth+1));
        let node=branches.get(key);
        if(!node){
          const ink=depth===0?'#94e9c7':depth===1?colors[children.length%colors.length]:parent.ink;
          node={key,parent,depth,children:[],name:names[depth],count:0,ink,position:children.length+1};
          children.push(node);
          branches.set(key,node);
        }
        node.count++;
        children=node.children;
        parent=node;
      }
      const leaf={key:'leaf/'+event.id,parent,depth:3,name:event.title,ink:parent.ink,event,position:children.length+1};
      tasks.set(event.id,leaf);
      children.push(leaf);
    }
    return {roots,branches,tasks};
  }
  function parents(node) {
    const list=[];
    while(node?.parent){node=node.parent;list.unshift(node);}
    return list;
  }
  function walk(index,opened){
    const list=[];
    function visit(node){
      list.push(node);
      if(opened.has(node.key))node.children?.forEach(visit);
    }
    index.roots.forEach(visit);
    return list;
  }
  function arrange(index,opened,config){
    const {widths,interval,step}=config;
    const rows=[];
    let next=0;
    const xs=widths.map((_,i)=>widths.slice(0,i).reduce((x,n)=>x+n+interval,0));
    function visit(node){
      const pos={node,x:xs[node.depth],width:widths[node.depth]};
      rows.push(pos);
      if(node.children && opened.has(node.key)){
        const children=node.children.map(visit);
        pos.y=(children[0].y+children.at(-1).y)/2;
      }else{
        pos.y=next+step/2;
        next+=step;
      }
      return pos;
    }
    index.roots.forEach(visit);
    return {rows,width:rows.reduce((w,p)=>Math.max(w,p.x+p.width),0),height:next};
  }
  function windowRange(size,rowHeight,scrollTop,viewportHeight){
    const top=Math.max(0,Math.min(scrollTop,size*rowHeight-viewportHeight));
    return {
      first:Math.max(0,Math.floor(top/rowHeight)-6),
      end:Math.min(size,Math.ceil((top+viewportHeight)/rowHeight)+6)
    };
  }
  return {build,parents,walk,arrange,windowRange};
})();
