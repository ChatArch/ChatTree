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

test('one label describes the proposed action even when the source topic is shared',()=>{
  const cases=[
    ['用一段样片演练字幕识别和导入','视频创作'],
    ['模拟两台机器同时认领任务','多机协作'],
    ['补测校对页的浏览器操作','网页测试'],
    ['梳理首个使用场景','产品设计'],
    ['升级测试集群','Infra 更新'],
    ['为剪辑页面补做浏览器回归测试','网页测试']
  ];
  for(const [what,label] of cases){
    const entry={...records[1],topic:'工具开发',candidate:'方向：'+what+' 依据：现有进展 条件：待确认'};
    const [item]=derive([entry]);
    assert.deepEqual([item.what,item.label,item.waiting],[what,label,true]);
  }
});

test('explicit labels override suggestions without changing records, keys or conditions',()=>{
  const record={...records[1],next_kind:'committed',next:'[Infra 更新] 维护发布流程',
    candidate:'方向：【课程制作】剪辑样片 依据：已有素材 条件：无需额外资源'};
  const before=JSON.stringify(record);
  const [next,idea]=derive([record]);
  assert.deepEqual([next.key,next.label,next.what],['idea/committed','Infra 更新','维护发布流程']);
  assert.deepEqual([idea.key,idea.label,idea.what,idea.waiting],['idea/candidate','课程制作','剪辑样片',false]);
  assert.equal(JSON.stringify(record),before);
});

test('use a short type or topic when the action is ambiguous, avoid placeholder labels',()=>{
  assert.equal(derive([{...records[1],task_type:'阅读笔记'}])[0].label,'阅读笔记');
  assert.equal(derive([records[1]])[0].label,'学习');
  assert.equal(derive([{...records[1],topic:'未分类'}])[0].label,'');
});
