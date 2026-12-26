const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window={};
require('../web/markdown.js');

// The renderer needs only append and textContent. A string is always a text node.
function el(localName,className,text){
  return {localName,className,children:text?[text]:[],
    append(...nodes){this.children.push(...nodes);},
    get childElementCount(){return this.children.filter(node=>typeof node!=='string').length;},
    get textContent(){return this.children.map(node=>node.textContent??node).join('');},
    set textContent(value){this.children=[value];}
  };
}
const cardBody=window.makeCardBody({el,icon:name=>el('svg',name)});
function nodes(root,tag){
  if(typeof root==='string')return [];
  return [root,...root.children.flatMap(node=>nodes(node,tag))].filter(node=>node.localName===tag);
}
function toggle(details){
  details.open=!details.open;
  details.ontoggle();
}
test('no control for empty notes, reviewed example is collapsed and rendered once',()=>{
  for(const empty of [undefined,'',' \n\t',null])assert.deepEqual(cardBody(empty),[]);
  const example=fs.readFileSync(path.resolve(__dirname,'../web/card.example.md'),'utf8');
  const [details]=cardBody(example.split('\n## 正文\n')[1]);
  assert.equal(details.localName,'details');
  assert.ok(!details.open);
  assert.equal(details.textContent,'展开正文');
  toggle(details);
  assert.equal(nodes(details,'summary')[0].textContent,'收起正文');
  assert.equal(nodes(details,'h4').length,1);
  assert.equal(nodes(details,'li').length,3);
  assert.equal(nodes(details,'blockquote').length,1);
  toggle(details);toggle(details);
  assert.equal(nodes(details,'ol').length,1);
});
test('notes preserve Markdown structure and fenced text',()=>{
  const [details]=cardBody([
    '**结果** 已 *确认*，见 `index`。','','- A','- B','','4. C','',
    '| 任务 | 进度 |','| :--- | ---: |','| 数据 | 已整理 |','','~~~md','  ## 原样保留','~~~'
  ].join('\n'));
  toggle(details);
  assert.equal(nodes(details,'strong')[0].textContent,'结果');
  assert.equal(nodes(details,'em')[0].textContent,'确认');
  assert.equal(nodes(details,'code')[0].textContent,'index');
  assert.equal(nodes(details,'ul').length,1);
  assert.equal(nodes(details,'ol')[0].start,4);
  assert.equal(nodes(details,'th').length,2);
  assert.equal(nodes(details,'td')[1].textContent,'已整理');
  assert.equal(nodes(details,'pre')[0].textContent,'  ## 原样保留');
});
test('only ordinary HTTPS links are active, HTML and image syntax stay inert',()=>{
  const [details]=cardBody([
    '<script>1</script> <img src=x> ![图](https://example.org/image)',
    '[A](javascript:alert) [B](data:text/html,test) [C](http://example.org)',
    '[D](//example.org) [E](https://user@example.org) [参考](https://example.org/doc)'
  ].join('\n'));
  toggle(details);
  assert.equal(nodes(details,'img').length,0);
  assert.equal(nodes(details,'script').length,0);
  assert.ok(details.textContent.includes('<img src=x>'));
  const links=nodes(details,'a');
  assert.equal(links.length,1);
  assert.equal(links[0].textContent,'参考');
  assert.equal(links[0].href,'https://example.org/doc');
  assert.equal(links[0].rel,'noopener noreferrer');
});
