const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../assets/engine.js');
const base={users:1,days:1,samples:25,ratio:100,probs:[1,0,0,0],initialPct:100,dailyPct:0,savedDays:1,costs:{rare:1},lockMultiplier:1,route:'sera',boxGold:1,boxSera:500};
const tier={name:'test',share:1,income:1,rarity:'rare',goals:[{grade:'C',quality:1}]};

test('a completed first piece uses boxes even when gold cannot fund all nine grades',()=>{
 const r=E.runEconomy({...base,tiers:[tier]});
 assert.ok(Math.abs(r.engravingGold-1)<1e-10);
 assert.ok(r.boxesUsed>0);
 assert.equal(r.seraSpent,r.boxesUsed*500);
 assert.equal(r.tiers[0].gradeCompletion,0);
});
test('auction quality spending precedes the next piece and respects the gold cap',()=>{
 const r=E.runEconomy({...base,route:'auction',tiers:[{...tier,income:9}]});
 assert.ok(r.auctionGold>0);
 assert.ok(r.engravingGold<9);
 assert.ok(r.goldSpent<=9+1e-10);
 assert.ok(r.tiers[0].gradeCompletion<1);
});
test('explicit per-user gold is independent of income and saved-day legacy values',()=>{
 const settings={...base,users:100,tiers:[{...tier,share:.001,income:0,initialGold:1000,goals:['C']},{...tier,share:.099,income:100,initialGold:200,goals:['C']},{...tier,share:.9,income:0,initialGold:50,active:false,goals:[]}]};
 const r=E.runEconomy(settings);
 assert.equal(r.initialGold,6580);
 assert.equal(r.inflow,990);
 assert.ok(r.tiers[0].engravingGold>0);
 assert.equal(r.tiers[2].initialGold,4500);
 assert.equal(r.tiers[2].goldSpent,0);
 assert.deepEqual(E.runEconomy({...settings,savedDays:999}),r);
});
test('explicit zero gold stays zero and the investment percentage only limits spending',()=>{
 const zero=E.runEconomy({...base,tiers:[{...tier,income:100,initialGold:0}]});
 assert.equal(zero.initialGold,0);assert.equal(zero.goldSpent,0);assert.equal(zero.boxesUsed,0);
 const limited=E.runEconomy({...base,initialPct:25,tiers:[{...tier,initialGold:4,goals:['C']}]});
 assert.equal(limited.initialGold,4);assert.ok(Math.abs(limited.goldSpent-1)<1e-10);
});
test('direct initial gold works without savedDays and invalid initial gold is rejected',()=>{
 const {savedDays,...settings}=base;
 assert.doesNotThrow(()=>E.runEconomy({...settings,tiers:[{...tier,initialGold:1}]}));
 for(const initialGold of [-1,Infinity,NaN])assert.throws(()=>E.runEconomy({...base,tiers:[{...tier,initialGold}]}),/초기 보유/);
});
test('amounts beyond safe fixed-point accounting are rejected before any over-budget purchase',()=>{
 assert.throws(()=>E.runEconomy({...base,users:1,samples:1,costs:{rare:9007199254740990},tiers:[{...tier,income:0,initialGold:9007199254740989,goals:['C']}]}),/계산 한도/);
 assert.throws(()=>E.runEconomy({...base,days:730,dailyPct:100,tiers:[{...tier,income:90071992547409,initialGold:0}]}),/계산 한도/);
});
