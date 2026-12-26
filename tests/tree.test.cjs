// Run from the repository with node --test tests/tree.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../web/tree.js');
const {build,walk,arrange,parents}=window.MemoryIndex;
const sample=require('../web/memories.example.json');

test('a folded year hides all descendants and dates can have multiple tasks',()=>{
  const index=build(sample,'time');
  const open=new Set();
  assert.equal(walk(index,open).length,1);
  const leaf=index.tasks.get('index-test');
  const path=parents(leaf);
  assert.deepEqual(path.map(n=>n.name),['2026','2月','5日']);
  path.forEach(n=>open.add(n.key));
  assert.equal(walk(index,open).filter(n=>n.event).length,2);
  open.delete(path[1].key);
  assert.equal(walk(index,open).filter(n=>n.event).length,0);
  assert.equal(index.roots[0].count,3);
});
test('grouping by topic keeps date and stable event identity',()=>{
  const index=build(sample,'topic');
  assert.deepEqual(parents(index.tasks.get('index-test')).map(n=>n.name),['2026','知识探索','2月5日']);
  assert.equal(index.tasks.size,sample.length);
});
test('a large archive materializes only visible branches in the map',()=>{
  const records=Array.from({length:3650},(_,i)=>({
    ...sample[i%3],date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),id:'sample-'+i
  }));
  const index=build(records,'time');
  const open=new Set(parents(index.tasks.get('sample-0')).map(n=>n.key));
  const config={widths:[148,135,105,252],interval:80,step:72};
  const graph=arrange(index,open,config);
  assert.equal(graph.rows.length,10+12+31+1);
  const used=new Set();
  for(const {x,y} of graph.rows){
    assert(!used.has(x+','+y));
    used.add(x+','+y);
  }
  const all=arrange(index,new Set(index.branches.keys()),config);
  assert.equal(all.rows.filter(p=>p.node.event).length,3650);
  assert.equal(all.height,3650*config.step);
});

test('virtual rows keep the last item reachable without mounting the whole year',()=>{
  const {windowRange}=window.MemoryIndex;
  for(const size of [0,1,14,650,10000]){
    for(const top of [0,500,size*40+500]){
      const {first,end}=windowRange(size,40,top,600);
      assert.ok(first>=0 && first<=end && end<=size);
      assert.ok(end-first<=28);
      if(top===0)assert.equal(first,0);
      if(top>=size*40)assert.equal(end,size);
    }
  }
});
