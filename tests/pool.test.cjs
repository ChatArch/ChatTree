const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../web/pool.js');
const {TaskFilter}=window;
const sample=require('../web/memories.example.json');
const filter=(criteria={},sort='new')=>TaskFilter.match(sample,{query:'',tags:[],...criteria},sort,
    e=>[e.project,e.title,e.goal,e.outcome,e.topic,e.summary,...e.tags].join(' '));
test('combine facets and use the intersection of tags',()=>{
  assert.deepEqual(filter({topic:'知识探索',month:'2026-02',tags:['阅读','索引'],status:'已发布'}).map(e=>e.id),['reading-index']);
  assert.equal(filter({tags:['阅读','笔记']}).length,0);
});
test('normalize search terms and support optional metadata',()=>{
  assert.equal(filter({query:'ＮＯＴＥ　原文'}).length,1);
  assert.deepEqual(filter({status:'未标注'}).map(e=>e.id),['index-test']);
  assert.equal(filter({month:'2026-01',query:'排版'}).length,1);
});
test('sorting preserves source records',()=>{
  const before=JSON.stringify(sample);
  assert.equal(filter({},'old')[0].id,'first-note');
  assert.equal(filter({},'new')[0].date,'2026-02-05');
  assert.equal(JSON.stringify(sample),before);
});

test('optional follow-up flag can be combined with status and tags',()=>{
  const items=sample.map((e,i)=>({...e,tags:['索引'],status:'已完成',follow_up:i===2}));
  const filter={query:'',tags:['索引'],status:'已完成',follow_up:true};
  const matches=TaskFilter.match(items,filter,'new',()=> '');
  assert.deepEqual(matches.map(e=>e.id),['index-test']);
});
