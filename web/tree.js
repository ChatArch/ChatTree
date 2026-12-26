// The tree is painted from event groups. The same coordinates anchor the accessible HTML controls.
window.MemoryTree = (() => {
  'use strict';
  const PI=Math.PI, TAU=PI*2;
  const mobile=()=>matchMedia('(max-width:680px),(max-aspect-ratio:4/5)').matches;
  const colors=['#64d5ad','#57d5c2','#7ad8ee','#acd6eb','#a6e2be','#e0d99b','#ffc885'];
  function random(seed) {
    return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  }
  function surface(id,w,h) {
    const canvas=document.getElementById(id);
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(5200000/(w*h)));
    canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    return ctx;
  }
  function point(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function mist(c,x,y,w,h,color,opacity){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.globalAlpha*=opacity;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function sparkle(c,x,y,r,ink){
    mist(c,x,y,r*5,r*5,ink,.27);
    c.beginPath();c.moveTo(x,y-r*1.8);
    for(const side of [1,-1]) {
      c.quadraticCurveTo(x,y,x+side*r,y);c.quadraticCurveTo(x,y,x,y+side*r*1.8);
    }
    c.fillStyle=ink;c.fill();point(c,x,y,r*.25,'#ecfff9');
  }
  function limb(c,pts,w,end,ink) {
    const left=[],right=[];
    for(let t=0;t<pts.length;t++){
      let [x,y]=pts[t],a=pts[Math.max(0,t-1)],b=pts[Math.min(pts.length-1,t+1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+PI/2;
      const r=(end+(w-end)*(1-t/(pts.length-1))**1.4)*.5;
      const dx=r*Math.cos(angle),dy=r*Math.sin(angle);
      left.push([x+dx,y+dy]);right.unshift([x-dx,y-dy]);
    }
    c.fillStyle=ink;c.beginPath();c.moveTo(...left[0]);
    for(const list of [left,right]){
      c.lineTo(...list[0]);
      for(let i=1;i<list.length-1;i++){
        const p=list[i],q=list[i+1];c.quadraticCurveTo(...p,(p[0]+q[0])/2,(p[1]+q[1])/2);
      }
      c.lineTo(...list[list.length-1]);
    }
    c.closePath();c.fill();
  }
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
    const {w,h,x,ground:y,sx,sy}=s,c=surface('sky',w,h);
    const rnd=random(673);
    const band=c.createLinearGradient(0,0,0,h);
    [[0,'#040f1c'],[.28,'#0a1b2c'],[.62,'#102d3d'],[.87,'#102f3a'],[1,'#061522']].forEach(v=>band.addColorStop(...v));
    c.fillStyle=band;c.fillRect(0,0,w,h);
    mist(c,x,y-60*sy,w*.55,h*.56,'#28716d',.48);
    mist(c,x+w*.24,y-180*sy,w*.27,h*.32,'#3b6d6e',.26);
    mist(c,.14*w,.5*h,.34*w,h*.38,'#144c5a',.24);
    for(let i=0;i<Math.round(w*h/1450);i++){
      const px=rnd()*w,py=rnd()*y;
      c.globalAlpha=.18+rnd()*.55;
      if(i%42===0)sparkle(c,px,py,1+rnd()*1.4,'#d3eeed');
      else point(c,px,py,.22+rnd()**4*.92,'#c0e1e7');
    }
    c.globalAlpha=1;
    // A distant range, a narrow strip of mist, then a still lake.
    for(let layer=0;layer<5;layer++){
      c.fillStyle=['#163a48','#12333f','#0f2c38','#0a2330','#081e29'][layer];
      c.beginPath();c.moveTo(0,y+6);
      let d=0;
      for(let i=0;i<w+4;i+=2){
        d=d*.92+(rnd()-.5)*3;
        const t=i/w,r=Math.pow(Math.abs(t-.5)*2,1.6);
        const peak=.47+.17*Math.cos(t*17+layer*9)+.12*Math.sin(t*53+layer*2)+.055*Math.cos(t*98+layer*4);
        c.lineTo(i,y-(5-layer)*7*sy-(.2+.8*r)*peak*(5-layer)*35*sy+d);
      }
      c.lineTo(w,y+5);c.fill();
      mist(c,x+(layer%2?-.18:.18)*w,y-(5-layer)*8,w*.42,18,'#58a9b2',.11);
    }
    const water=c.createLinearGradient(0,y,0,h);
    water.addColorStop(0,'#102f3e');water.addColorStop(.35,'#0b202d');water.addColorStop(1,'#050f1b');
    c.fillStyle=water;c.fillRect(0,y,w,h-y);
    mist(c,x,y,w*.38,24,'#7cd5c4',.22);
    for(let n=0;n<2200;n++){
      const u=rnd(),py=y+u*(h-y),dx=rnd()-.5;
      const amp=Math.exp(-Math.abs(dx)*10)*(1-u);
      c.fillStyle='rgba(126,201,203,'+(.01+rnd()*(.025+.23*amp))+')';
      c.fillRect(x+dx*w,py,(rnd()*38+2)*(u+.3),.4+rnd()*.95);
    }
    c.save();c.translate(x,y);c.scale(sx,sy);
    mist(c,0,1,260,34,'#54aa94',.27);
    c.beginPath();c.moveTo(-295,12);
    for(let a=-295;a<=296;a+=3){
      const m=Math.max(0,1-(a/295)**2);
      c.lineTo(a,12-m*(19+Math.sin(.043*a)*2+rnd()*6));
    }
    c.quadraticCurveTo(0,35,-295,12);c.fillStyle='#081d24';c.fill();
    for(let n=0;n<1020;n++){
      const a=(rnd()-.5)*535,m=1-(a/295)**2;
      const b=10-m*(21+rnd()*5)+rnd()*17;
      c.globalAlpha=.2+rnd()*.38;
      c.strokeStyle=['#58ab8a','#1c5848','#1b564d','#568366'][n%4];
      c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a,b-4,a+(rnd()-.5)*9,b-rnd()*12*m);c.stroke();
      if(n%17===0)point(c,a,b-6,rnd()*1.2,'#dbeba0');
    }
    c.restore();
    mist(c,0,h*.47,w*.35,h*.84,'#020a17',.48);mist(c,w,h*.47,w*.33,h*.84,'#020b17',.44);
    // Small, sparse glints are CSS-composited with the tree, never an animation loop.
    for(let k=0;k<76;k++){
      const px=rnd()*w,py=y-(rnd()**1.7)*y*.55,rr=rnd()*.9+.3;
      const col=k%3?'#a6e8bd':'#ffe8a1';
      mist(c,px,py,rr*7,rr*7,col,.21);point(c,px,py,rr,col+'a8');
    }
  }
  function leaf(c,x,y,r,a,ink){
    const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+dx*.4-dy*.45,y+dy*.4+dx*.45,x+dx,y+dy);
    c.quadraticCurveTo(x+dx*.6+dy*.42,y+dy*.6-dx*.42,x,y);
    c.fillStyle=ink;c.fill();
  }
  function crown(c,x,y,s,color,seed,density){
    const rnd=random(seed);
    c.save();c.translate(x,y);c.scale(s,s);
    mist(c,0,-32,124,110,color,.115);
    function twig(x,y,a,len,depth){
      const ang=a+(rnd()-.5)*.42,bx=x+Math.cos(ang)*len,by=y+Math.sin(ang)*len;
      c.strokeStyle=color;c.globalAlpha=.27+rnd()*.42;c.lineWidth=.42+depth*.3;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+Math.cos(a+.18)*len*.54,y+Math.sin(a+.18)*len*.54,bx,by);c.stroke();
      if(depth){
        twig(bx,by,ang-.18-rnd()*.61,len*(.57+rnd()*.24),depth-1);
        twig(bx,by,ang+.21+rnd()*.54,len*(.57+rnd()*.24),depth-1);
      }else{
        c.globalAlpha=.19;mist(c,bx,by,20,15,color,.4);
        for(let i=0;i<density;i++){
          const dist=rnd()**.67*21,phi=rnd()*TAU,tx=bx+Math.sin(phi)*dist,ty=by+Math.cos(phi)*dist*.82;
          const glow=rnd();
          c.globalAlpha=.2+rnd()*.68;
          if(glow>.92){
            const r=.5+rnd()*1.5;
            const tint=glow>.984?'#ffe4af':color;
            mist(c,tx,ty,9*r,9*r,tint,.4);
            point(c,tx,ty,r,tint);point(c,tx,ty,r*.5,'#edfff4');
          }else if(glow>.27){
            leaf(c,tx,ty,3+rnd()*7.7,ang+(rnd()-.5)*2.5,glow>.83?'#def7da':color);
          }else point(c,tx,ty,rnd()*1.55,color);
        }
      }
    }
    for(let i=0;i<11;i++){
      const a=-PI+PI*i/10+(rnd()-.5)*.45;
      twig(0,0,a,(.67+rnd()*.41)*(30+Math.cos(a)**2*10),3);
    }
    c.restore();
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
  function paint(s,nodes,visible,active){
    const {w,h,x,top,sx,sy}=s,c=surface('wood',w,h);
    c.translate(x,top);c.scale(sx,sy);
    const rnd=random(1207);
    c.lineCap='round';
    const live=nodes.filter(b=>visible.has(b.id));
    const branches=[];
    // Splayed rootlets echo the shape of the canopy.
    for(let side of [-1,1])for(let j=0;j<34;j++){
      const len=45+rnd()*200,pts=[[rnd()*19-9,537+rnd()*35]];
      for(let i=0;i<=9;i++){
        const t=i/9;
        pts.push([side*(14+len*t),603-21*(1-t)**6+Math.sin(t*10+j)*4+rnd()*5]);
      }
      limb(c,pts,9+rnd()*8,.3,'#153437');limb(c,pts,1+rnd(),.1,j%3===0?'#ecbc7988':'#8bccad66');
    }
    for(const node of live){
      const {p:[tx,ty],color,index}=node;
      const side=tx<0?-1:1,m=Math.abs(tx),bend=(index%2?1:-1);
      const attach=ty+(497-ty)*.74;
      const path=[[side*9,591],[-7+side*8,567],[10+side*5,540],
        [side*14,499],[side*(22+m*.13),attach+36],[tx*.43,ty+(500-ty)*.4+bend*15],
        [tx*.64,ty+54],[tx*.88,ty+27+bend*10],[tx,ty]];
      if(m<75)path.splice(3,4,[8,484],[-13,401],[19,319],[-7,243],[tx-16,ty+64]);
      branches.push({node,path});
      limb(c,path,30,1,'#0d252c');
      limb(c,path,21,.8,color+'59');
      for(let i=0;i<6;i++){
        const line=path.map(([a,b],k)=>[a+(i-2.5)*(12-k)*.4+Math.sin(i+k*1.3)*6,b+rnd()*8]);
        limb(c,line,3.8,.2,i%2?'#0f3635ab':color+'96');
      }
    }
    const body=[[0,598],[-6,582],[3,548],[12,511],[6,474],[-8,428],[6,376]];
    const size=28+live.length*3.2;
    if(live.length)limb(c,body,size,4,'#153637');
    for(let j=0;j<43;j++){
      const side=j%2?1:-1;
      c.beginPath();c.moveTo((35+rnd()*60)*side,603+rnd()*6);
      const dx=(rnd()-.5)*size;
      c.bezierCurveTo(-12+dx*.6,597,dx*.95,565,8+dx*.73,527);
      c.bezierCurveTo(16+dx,483,-6+dx*.6,465,dx*.7,461+rnd()*28);
      c.lineWidth=.35+rnd()*2.2;c.strokeStyle=['#edbf818a','#7ecda563','#06222bbf','#a1e4cf67','#1a72626b'][j%5];c.stroke();
    }
    for(const {node:{p:[tx,ty],color,index,id,count},path} of branches){
      const side=tx<0?-1:1;
      const sel=active===id;
      const scale=Math.min(1.14,Math.max(.74,7/Math.max(6,nodes.length))) * (.92+Math.min(count,4)*.04);
      c.save();c.globalAlpha=sel?1:.77;
      // Side branches and leaves are seeded, so the tree stays recognisable on resize.
      for(let j=0;j<4;j++){
        const pt=path[path.length-2-j%2],f=j<2?-1:1;
        const ex=tx+side*f*(48+rnd()*34)*scale,ey=ty+scale*(j%2?44:-32)+rnd()*20;
        const p=[pt,[pt[0]+(ex-pt[0])*.35,pt[1]-7],[ex-side*f*13,ey+13],[ex,ey]];
        limb(c,p,2.7,.48,color+'bc');
        crown(c,ex,ey,scale*(.36+rnd()*.21),color,2458+index*71+j,5);
      }
      const parent=path.at(-3);
      const tip=[tx*.55+side*13,ty+65+Math.sin(index*8)*34];
      limb(c,[parent,[tip[0]-side*8,tip[1]+18],tip],3,.45,color+'be');
      crown(c,...tip,.59*scale,color,215+index*331,7);
      crown(c,tx,ty,scale,color,608+index*643,9);
      for(let j=0;j<26;j++){
        const a=rnd()*TAU,r=rnd()*82,qx=tx+r*Math.cos(a),qy=ty-32+r*Math.sin(a);
        if(j%6===1)sparkle(c,qx,qy,rnd()*2+1,'#fff3c5');
        else leaf(c,qx,qy,3+rnd()*7,a,color);
      }
      if(sel)mist(c,tx,ty,130,110,color,.16);
      c.restore();
    }
    mist(c,0,574,84,75,'#ffc976',.18);
    for(let i=0;i<125;i++){
      const r=40+rnd()*255,a=rnd()*TAU;
      const ax=r*Math.cos(a),ay=548+Math.sin(a)*r*.27;
      if(i%7===0)sparkle(c,ax,ay,1.2+rnd()*1.5,'#ffdea0');
      else point(c,ax,ay,rnd()*1.4,'#ebf2a984');
    }
  }
  function sprig(seed) {
    const c=surface('sprig',265,150);
    const rnd=random(189+seed);
    const path=[[273,121],[227,90],[202,87],[164,62],[112,66],[51,41]];
    c.globalAlpha=.85;
    limb(c,path,5,.4,'#44796d');
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i];
      const ink=i%3===0?'#b9cd8f':'#72d6b1';
      const tip=[x-24,y-(i%2?1:-1)*(18+rnd()*13)];
      limb(c,[[x,y],[x-17,y],tip],2,.3,ink);
      crown(c,...tip,.23+rnd()*.14,ink,seed+i*56,3);
    }
    for(let i=0;i<23;i++){
      const x=rnd()*240,y=rnd()*137;
      if(i%4===0)sparkle(c,x,y,1+rnd(),'#ffe4b4');
      else point(c,x,y,rnd()*1.2,'#baf0d7');
    }
  }
  return {mobile,scene,sky,layout,paint,sprig};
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
