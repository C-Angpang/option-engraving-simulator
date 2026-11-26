const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../assets/engine.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const pool=Array.from({length:7},(_,i)=>({name:`option${i}`,desc:'test'}));

test('three slots and one lock preserve the entire locked option without duplicates',()=>{
 let lines=E.rollEngraving([],null,pool,E.seeded(7));
 assert.equal(lines.length,3);assert.equal(new Set(lines.map(x=>x.name)).size,3);
 const keep=lines[1];for(let i=0;i<30;i++){
  lines=E.rollEngraving(lines,1,pool,E.seeded(i+91));
  assert.deepEqual(lines[1],keep);assert.equal(new Set(lines.map(x=>x.name)).size,3);
 }
 assert.throws(()=>E.rollEngraving([],null,pool.slice(0,2),Math.random),/3/);
});
test('one through three unordered minimum grade goals, including all C',()=>{
 const l=[{name:'a',grade:'A',quality:9},{name:'b',grade:'S',quality:2},{name:'c',grade:'S',quality:1}];
 const wanted=new Set(['a','b','c']);
 assert.equal(E.meetsGrades(l,['S','A','A'],wanted),true);
 assert.equal(E.meetsGrades(l,['S','S','S'],wanted),false);
 assert.equal(E.meetsGrades(l,['C','C','C'],wanted),true);
 assert.equal(E.meetsGrades(l,['S',null,null],new Set(['b'])),true);
 assert.equal(E.meetsGrades(l,['S','A','A'],new Set(['a','b'])),false);
 assert.throws(()=>E.normalizeGoals([{grade:null,quality:1}]),/수치/);
});
test('numerical goals belong to grade-goal rows, not physical slot order',()=>{
 const wanted=new Set(['a','b','c']);
 const l=[{name:'a',grade:'A',quality:10},{name:'b',grade:'S',quality:3},{name:'c',grade:'A',quality:9}];
 assert.equal(E.meetsQuality(l,[{grade:'S',quality:3},{grade:'A'},{grade:'A'}],wanted),true);
 assert.equal(E.meetsQuality(l,[{grade:'S',quality:1},{grade:'A'},{grade:'A'}],wanted),false);
});
test('quality rerolls all three numerical tiers but preserves types and grades',()=>{
 const l=pool.slice(0,3).map((x,i)=>({...x,grade:['S','A','C'][i],quality:10}));
 const r=E.rollQuality(l,()=>0);
 assert.deepEqual(r.map(x=>[x.name,x.grade]),l.map(x=>[x.name,x.grade]));
 assert.deepEqual(r.map(x=>x.quality),[1,1,1]);assert.equal(l[0].quality,10);
 assert.deepEqual(E.rollQuality(l,()=>.999).map(x=>x.quality),[10,10,10]);
});
test('quality X is ignored and thresholds are inclusive',()=>{
 const q=a=>E.qualityAnalysis(a.map(quality=>({grade:'S',quality})));
 near(q([3,null,null]).meanBoxes,10/3);
 near(q([1,null,null]).meanBoxes,10);
 near(q([3,3,3]).meanBoxes,1000/27);
 near(q([1,1,null]).meanBoxes,100);
 near(q([1,1,1]).meanBoxes,1000);
 near(q([null,null,null]).meanBoxes,0);
});
test('finite pool exact costs account for natural multi-line wins and one lock',()=>{
 const cfg={pool:68,preferred:7,cost:30000,lockMultiplier:10};
 near(E.gradeAnalysis({...cfg,grades:['S']}).meanGold,1951584.5477489748);
 near(E.gradeAnalysis({...cfg,grades:['S','S']}).meanGold,35364573.40603295);
 near(E.gradeAnalysis({...cfg,grades:['S','S','S']}).meanGold,17689851135.342968);
 near(E.gradeAnalysis({...cfg,grades:['S','A','A']}).lockedProbability,0.000271370420624152);
 assert.throws(()=>E.gradeAnalysis({...cfg,preferred:2,grades:['C','C','C']}),/선호/);
});
test('seeded fast samples agree with analytical cost without iterating failed rolls',()=>{
 const c={pool:68,preferred:7,cost:30000,lockMultiplier:10,grades:['S','A','A']};
 const rng=E.seeded(829);let total=0;
 for(let i=0;i<20000;i++){const r=E.sampleGradeJob(c,rng);total+=r.gold;assert.equal(r.ranks.length,3);}
 const mean=E.gradeAnalysis(c).meanGold;
 assert.ok(Math.abs(total/20000/mean-1)<.04);
});
test('already holding the first desired grade calculates only the remaining locked rolls',()=>{
 const cfg={pool:68,preferred:7,cost:30000,lockMultiplier:10,start:'first',grades:['S','A','A']};
 near(E.gradeAnalysis(cfg).meanGold,1105500000);
 near(E.gradeAnalysis({...cfg,grades:['S']}).meanGold,0);
 const r=E.sampleGradeJob(cfg,E.seeded(29));assert.equal(r.segments.length,1);assert.equal(r.segments[0].unit,300000);
});
test('owned S remains valid when S cannot be newly rolled',()=>{
 const c={pool:68,preferred:7,cost:30000,lockMultiplier:10,start:'first',probs:[1,0,0,0]};
 near(E.gradeAnalysis({...c,grades:['S']}).meanGold,0);
 assert.ok(Number.isFinite(E.gradeAnalysis({...c,grades:['S','C']}).meanGold));
 assert.throws(()=>E.gradeAnalysis({...c,grades:['S','S']}),/달성/);
});
test('box accounting distinguishes transfers, cash and inventory and respects budgets',()=>{
 let a={goldBudget:250000,seraBudget:500,inventory:1};
 assert.equal(E.purchaseBox(a,{route:'sera',boxGold:250000,boxSera:500}),true);
 assert.equal(a.inventory,0);assert.equal(a.seraBudget,500);
 assert.equal(E.purchaseBox(a,{route:'sera',boxGold:250000,boxSera:500}),true);
 assert.equal(a.seraSpent,500);assert.equal(a.goldBudget,250000);
 assert.equal(E.purchaseBox(a,{route:'sera',boxGold:250000,boxSera:500}),false);
 assert.equal(E.purchaseBox(a,{route:'auction',boxGold:250000,boxSera:500}),true);
 assert.equal(a.auctionGold,250000);assert.equal(a.boxesUsed,3);
 assert.equal(E.purchaseBox(a,{route:'auction',boxGold:250000,boxSera:500}),false);
});

test('budget success uses the whole finite pool and accepts natural multi-line wins',()=>{
 const cfg={pool:3,preferred:3,cost:1,lockMultiplier:2,probs:[.5,0,0,.5],grades:['S','S']};
 near(E.budgetAnalysis(cfg,1).probability,.5);
 near(E.budgetAnalysis(cfg,2).probability,.5625);
 const r=E.budgetAnalysis(cfg,3);near(r.probability,.8515625);near(r.expectedSpent,1.890625);
 near(E.budgetAnalysis({...cfg,grades:['S']},3).probability,1-Math.pow(.125,3));
 near(E.budgetAnalysis(cfg,0).probability,0);near(E.budgetAnalysis(cfg,0).expectedSpent,0);
 near(E.budgetAnalysis({...cfg,start:'first'},2).probability,.75);
});
test('large affordable attempt counts do not block the reference comparison',()=>{
 const {performance}=require('node:perf_hooks'),targets=[];function build(a=[],start=0){for(let i=start;i<3;i++){const next=[...a,['S','A','B'][i]];targets.push(next);if(next.length<3)build(next,i);}}build();
 const start=performance.now();for(let n=0;n<3;n++)for(const goals of targets){const r=E.budgetAnalysis({pool:68,preferred:7,cost:1,lockMultiplier:1,goals},1300000);assert.ok(r.probability>=0&&r.probability<=1);}
 assert.ok(performance.now()-start<2000,'reference calculation must stay responsive at supported low costs');
});
