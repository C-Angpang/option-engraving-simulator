const {test}=require('node:test');const assert=require('node:assert/strict');const E=require('../assets/engine.js');
const tier={name:'test',share:1,income:100,rarity:'rare',goals:[{grade:'C',quality:1}],participation:100,seraBudget:20000,inventory:2};
const base={users:100,days:5,savedDays:1,initialPct:100,dailyPct:50,samples:25,ratio:100,costs:{magic:1,rare:1,unique:1,epic:1},lockMultiplier:1,route:'sera',boxGold:25,boxSera:500,tiers:[tier]};
test('economy uses seeded samples and cannot spend cash or inventory before completing grades',()=>{
 const a=E.runEconomy(base),b=E.runEconomy(base);assert.deepEqual(a,b);
 assert.equal(a.tiers[0].gradeCompletion,1);assert.ok(a.boxesUsed>0);assert.ok(a.seraSpent>0);
 assert.ok(a.seraSpent<=base.users*tier.seraBudget);assert.equal(a.auctionGold,0);
 assert.equal(a.goldSpent,a.engravingGold);assert.ok(a.engravingGold<=a.initialGold+a.inflow);
});
test('zero gold budget stops all purchases including quality cash purchases',()=>{
 const r=E.runEconomy({...base,savedDays:0,dailyPct:0});
 assert.equal(r.engravingGold,0);assert.equal(r.boxesUsed,0);assert.equal(r.seraSpent,0);assert.equal(r.tiers[0].gradeCompletion,0);
});
test('auction spending is tracked separately and stays within the gold budget',()=>{
 const r=E.runEconomy({...base,route:'auction'});
 assert.equal(r.seraSpent,0);assert.ok(r.auctionGold>0);assert.equal(r.goldSpent,r.engravingGold+r.auctionGold);
 assert.ok(r.goldSpent<=r.initialGold+r.inflow+1e-6);
 assert.equal(r.daily.reduce((n,x)=>n+x.engravingGold,0),r.engravingGold);
});
test('all-X goals perform no numerical adjustments even with participation and cash',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,goals:[{grade:'C'}]}]});
 assert.equal(r.boxesUsed,0);assert.equal(r.seraSpent,0);assert.equal(r.tiers[0].qualityCompletion,null);
});
test('impossible preferred pools and invalid cohort shares reject cleanly',()=>{
 assert.throws(()=>E.runEconomy({...base,ratio:1,tiers:[{...tier,goals:['S','S','S']}]}),/선호/);
 assert.throws(()=>E.runEconomy({...base,tiers:[tier,tier]}),/비중/);
});
test('exact budgets from integer percentage inputs can pay the exact attempt cost',()=>{
 const r=E.runEconomy({...base,users:1,samples:1,days:1,savedDays:0,dailyPct:29,costs:{rare:29},tiers:[{...tier,goals:['C'],income:100}]});
 assert.equal(r.engravingGold,29);
});
test('cohorts preserve configurable per-user rarity mixes',()=>{
 const r=E.runEconomy({...base,users:10,samples:10,days:1,savedDays:1,dailyPct:0,costs:{rare:2,unique:3,epic:5},tiers:[{...tier,income:100,goals:['C'],rarity:'mixed',rarityMix:{magic:0,rare:0,unique:0,epic:100}}]});
 assert.equal(r.engravingGold,10*9*5);
 assert.throws(()=>E.runEconomy({...base,tiers:[{...tier,rarity:'mixed',rarityMix:{rare:50}}]}),/분포/);
});
