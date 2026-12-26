const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../web/checks.js');

function viewer(){
  const nodes=new Map();
  const el=(name,cls,text='')=>({
    name,cls,children:[],textContent:String(text),
    append(...items){this.children.push(...items)},
    replaceChildren(...items){this.children=items},
    get childElementCount(){return this.children.length},
    setAttribute(name,value){this[name]=value}
  });
  const $=id=>{
    if(!nodes.has(id))nodes.set(id,el('div'));
    return nodes.get(id);
  };
  const button=(cls,text,click)=>({...el('button',cls,text),click});
  const checks=window.makeChecks({$,el,button,icon:()=>el('svg')});
  return {
    update:reports=>checks.update(reports,[]),
    select:label=>$('check-select').children.find(b=>b.textContent===label).click(),
    summary:()=>$('check-update').textContent,
    notes:()=>$('check-hosts').children.flatMap(card=>card.children.filter(e=>e.cls==='check-maintenance'))
  };
}
const checked_at='2026-03-08T11:00:00+08:00';
const report=(machine,maintenance)=>({machine,maintenance,checked_at,counts:{temporary:23},issues:[]});

test('selection and refresh recompute .trash totals from the corresponding receipts',()=>{
  const ui=viewer();
  ui.update([report('Studio'),report('Laptop',{moved:3,verified:3,checked_at}),
    report('Notebook',{moved:7,verified:6,checked_at}),report('Desk',{moved:0,verified:0,checked_at})]);
  assert.equal(ui.summary(),'4 台机器 · 已移入 .trash 10 项 · 已核对 9 项');
  assert.equal(ui.notes().length,3);
  ui.select('Notebook');
  assert.equal(ui.summary(),'1 台机器 · 已移入 .trash 7 项 · 已核对 6 项');
  assert.equal(ui.notes()[0].textContent,'已移入 .trash 7 项 · 已核对 6 项');
  assert.equal(ui.notes()[0].children[0].dateTime,checked_at);
  ui.select('Studio');
  assert.equal(ui.summary(),'1 台机器 · 只读巡检');
  assert.deepEqual(ui.notes(),[]);
  ui.select('全部机器');
  assert.equal(ui.notes().length,3);
  ui.update([]);
  assert.equal(ui.summary(),'尚未收到巡检结果');
});

test('missing and malformed receipts cannot convert audit candidates to recorded moves',()=>{
  const ui=viewer();
  for(const receipt of [undefined,{moved:8,verified:9,checked_at},{moved:3,verified:-1,checked_at},
    {moved:'3',verified:2,checked_at},{moved:2,verified:2,checked_at:'invalid'}]){
    ui.update([report('Studio',receipt)]);
    assert.equal(ui.summary(),'1 台机器 · 只读巡检');
    assert.deepEqual(ui.notes(),[]);
  }
});
