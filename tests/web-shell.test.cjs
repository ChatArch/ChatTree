const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'web/index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'web/app.js'),'utf8');
const today=fs.readFileSync(path.join(root,'web/today.js'),'utf8');

test('the shell loads local classic scripts in dependency order',()=>{
  const order=['./tree.js','./today.js','./pool.js','./checks.js','./markdown.js','./app.js'].map(source=>html.indexOf(`src="${source}"`));
  assert.ok(order.every(index=>index>=0));
  assert.deepEqual(order,order.slice().sort((a,b)=>a-b));
  assert.doesNotMatch(html,/<script(?![^>]*\bsrc=)[^>]*>/i);
});

test('machine and candidate controls have stable accessible hooks',()=>{
  for(const id of ['machine-select','machine-summary','today-toggle','today-panel','today-list','today-summary']){
    assert.match(html,new RegExp(`id="${id}"`));
  }
  assert.doesNotMatch(app,/e\.insight|我记住了/);
});

test('candidate decisions cannot persist or call a remote executor',()=>{
  assert.doesNotMatch(today,/localStorage|sessionStorage|fetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.match(today,/const decisions=new Map\(\)/);
  assert.match(today,/尚未派发/);
});
