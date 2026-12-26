const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../web/today.js');
const {derive,scope,machineOf,machines}=window.TodayCandidates;

const records=[
  {id:'done',date:'2026-01-01',title:'已确认任务',topic:'工具',summary:'功能已经交付。',
    outcome:'通过源码检查。',status:'已交付',acceptance:'待验收',machine:'Studio',tags:[],
    next:'取得用户验收结论。',next_kind:'committed',follow_up:true},
  {id:'idea',date:'2026-01-02',title:'学习计划',topic:'学习',summary:'计划已交付。',
    machine:'Notebook',tags:[],candidate:'方向：训练最小模型。 依据：计划已覆盖训练阶段。 条件：先确认硬件与时间预算。'},
  {id:'legacy',date:'2026-01-03',title:'旧卡',topic:'旧',summary:'只有旧后续标记。',tags:[],
    follow_up:true,next:'以后再看。',next_kind:'legacy'}
];

test('derive only explicit commitments and evidence-based candidates',()=>{
  const items=derive(records);
  assert.deepEqual(items.map(item=>item.key),['done/committed','idea/candidate']);
  assert.equal(items[0].kind,'committed');
  assert.equal(items[1].reason,'计划已覆盖训练阶段。');
  assert.equal(items[1].prerequisite,'先确认硬件与时间预算。');
  assert.equal(items[1].waiting,true);
});

test('scope uses machine identity without merging titles and supports legacy data',()=>{
  assert.equal(machineOf(records[2]),'本机');
  assert.deepEqual(scope(records,'Notebook').map(item=>item.id),['idea']);
  assert.deepEqual(Object.fromEntries(machines(records)),{Notebook:1,Studio:1,'本机':1});
  assert.equal(scope(records,'').length,3);
});
