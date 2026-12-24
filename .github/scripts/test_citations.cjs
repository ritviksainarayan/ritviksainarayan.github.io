// Run with node --test .github/scripts/test_citations.cjs. No network or external packages.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({});
for (const name of ['publications.js','citations.js']) {
  vm.runInContext(readFileSync(join(__dirname,'../../assets/js',name),'utf8'),context);
}
const {record,stats,mount} = vm.runInContext('CitationSummary',context);
const papers = vm.runInContext('researchTopics.flatMap(t=>t.papers)',context);
const example = {arxiv:'2401.12345v2',citations:{count:3,verifiedCount:4,updated:'2026-12-23'}};

test('Counts are all-time and each arXiv article contributes once', () => {
  const data = [10,7,4,4,3,0,0].map((total,i)=>({id:i,count:total,total}));
  const {total,h,i10} = stats([...data, data[0]]);
  assert.deepEqual([total,h,i10],[28,4,1]);
  for (const [ns, expected] of [[[],[0,0]],[[0,0],[0,0]],[[1,2,3],[2,0]],
    [[100,1,1],[1,1]], [[10,9,10,10],[4,3]]]) {
    const actual = stats(ns.map((n,id)=>({id,total:n,count:n})));
    assert.deepEqual([actual.h,actual.i10],expected);
  }
});

test('The same verified total underlies the header and each paper, including during reconciliation', () => {
  const read = data => record(example,{'2401.12345':data}).total;
  const updated = '2026-12-24';
  assert.equal(read({count:3,verifiedCount:4,updated}),4);
  assert.equal(read({count:4,updated}),4);
  assert.equal(read({count:5,verifiedCount:4,updated}),5);
  assert.equal(read({count:0,updated}),0);
  assert.equal(read({count:2,updated:'2026-12-23'}),2);
  for (const bad of [null,{}, {count:-1,updated}, {count:1.3,updated}, {count:'5',updated},
      {count:6,updated:'2026-02-31'}, {count:9,updated:'2026-12-22'}]) assert.equal(read(bad),4);
  const feed = {'2401.12345':{count:3,verifiedCount:4,updated}};
  assert.equal(stats([record(example,feed)]).total,4);
});

function fixture() {
  const numbers = [{},{},{}];
  const summary = {
    setAttribute(key,value){this[key]=value;},
    querySelectorAll(selector) {
      assert.equal(selector,'strong');
      return numbers;
    },
  };
  context.document={createElement(tag){assert.equal(tag,'div'); return summary;}};
  const update=mount({appendChild(node){assert.equal(node,summary);}});
  return {summary,update,values:()=>numbers.map(n=>n.textContent)};
}

test('The Research header displays only three read-only website metrics', () => {
  const {summary,update,values}=fixture();
  const records=papers.map(p=>record(p,{}));
  update(records);
  const {total,h,i10}=stats(records);
  assert.deepEqual(values(),[total,h,i10].map(n=>n.toLocaleString('en-US')));
  assert.equal(summary.role,'group');
  assert.ok(summary['aria-label']);
  assert.equal((summary.innerHTML.match(/<strong>/g)||[]).length,3);
  assert.match(summary.innerHTML,/Citations.*h-index.*i10-index/is);
  assert.doesNotMatch(summary.innerHTML,/<(a|button|details|summary|select|svg|canvas)\b|onclick|tabindex|by paper|by year|citation-plot/i);
  assert.equal(summary.onclick,undefined);
});

test('Refreshing the header distinguishes unavailable counts from zero and updates all metrics', () => {
  const {summary,update,values}=fixture();
  update([]);
  assert.equal(summary.hidden,true);
  update([{id:'a',total:0}]);
  assert.equal(summary.hidden,false);
  assert.deepEqual(values(),['0','0','0']);
  update([{id:'a',total:10},{id:'b',total:2}]);
  assert.deepEqual(values(),['12','2','1']);
  update([null]);
  assert.equal(summary.hidden,true);
});
