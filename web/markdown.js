// Read-only card notes. Only the elements below can be created from a reviewed
// body. Unrecognized syntax stays text, and images never trigger requests.
window.makeCardBody=({el,icon})=>{
  const tokens=/`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(!?)\[([^\[\]\n]+)\]\(([^\s()]+)\)/g;
  function inline(node,text){
    let start=0;
    for(const match of text.matchAll(tokens)){
      const [whole,code,bold,em,image,label,target]=match;
      if(start<match.index)node.append(text.slice(start,match.index));
      if(code)node.append(el('code','',code));
      else if(bold)node.append(el('strong','',bold));
      else if(em)node.append(el('em','',em));
      else if(image)node.append(label);
      else{
        let url;
        try{url=new URL(target);}catch{ /* Leave malformed links as text. */ }
        if(url?.protocol==='https:'&&!url.username&&!url.password){
          const link=el('a','',label);
          link.href=url.href;
          link.target='_blank';
          link.rel='noopener noreferrer';
          node.append(link);
        }else node.append(whole);
      }
      start=match.index+whole.length;
    }
    if(start<text.length)node.append(text.slice(start));
    return node;
  }

  function cells(line){
    return line.trim().replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
  }
  function startsTable(lines,i){
    if(!lines[i].includes('|')||!lines[i+1]?.includes('|'))return false;
    const rules=cells(lines[i+1]);
    return rules.length===cells(lines[i]).length&&rules.every(cell=>/^:?-+:?$/.test(cell));
  }
  function render(container,markdown){
    const lines=markdown.split(/\r?\n/);
    let group;
    for(let i=0;i<lines.length;i++){
      const line=lines[i].trim();
      const fence=line.match(/^(`{3,}|~{3,})/);
      const heading=line.match(/^(#{3,6})\s+(.+)/);
      const item=line.match(/^([-+*]|(\d{1,9})[.)])\s+(.+)/);
      if(!line){group=null;continue;}
      if(fence){
        const code=[];
        const end=new RegExp('^'+fence[1][0]+'{'+fence[1].length+',}$');
        while(++i<lines.length&&!end.test(lines[i].trim()))code.push(lines[i]);
        const pre=el('pre');
        pre.tabIndex=0;
        pre.append(el('code','',code.join('\n')));
        container.append(pre);
      }else if(heading){
        // A task title is already an h3 in both reading surfaces.
        container.append(inline(el('h'+Math.min(heading[1].length+1,6)),heading[2]));
      }else if(item){
        const type=item[2]?'ol':'ul';
        if(group?.localName!==type){
          group=el(type);
          if(item[2])group.start=Number(item[2]);
          container.append(group);
        }
        group.append(inline(el('li'),item[3]));
        continue;
      }else if(startsTable(lines,i)){
        const scroll=el('div','markdown-table');
        scroll.tabIndex=0;
        const table=el('table'),head=el('thead'),body=el('tbody');
        const row=(line,tag)=>{
          const tr=el('tr');
          for(const cell of cells(line))tr.append(inline(el(tag),cell));
          return tr;
        };
        head.append(row(line,'th'));
        i++;
        while(lines[i+1]?.includes('|'))body.append(row(lines[++i],'td'));
        table.append(head,body);
        scroll.append(table);
        container.append(scroll);
      }else{
        const type=line.startsWith('>')?'blockquote':'p';
        if(group?.localName!==type){
          group=el(type);
          container.append(group);
        }else group.append('\n');
        inline(group,line.replace(/^>\s?/,''));
        continue;
      }
      group=null;
    }
  }

  return markdown=>{
    if(typeof markdown!=='string'||!markdown.trim())return [];
    const details=el('details','card-body');
    const summary=el('summary'),action=el('span','','展开正文');
    summary.append(icon('book'),action,icon('down'));
    const content=el('div','markdown');
    details.append(summary,content);
    details.ontoggle=()=>{
      action.textContent=details.open?'收起正文':'展开正文';
      if(details.open&&!content.childElementCount)render(content,markdown);
    };
    return [details];
  };
};
