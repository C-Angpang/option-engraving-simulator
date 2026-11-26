const {test}=require('node:test');const assert=require('node:assert/strict');const E=require('../assets/engine.js');
const tier={name:'test',share:1,income:100,rarity:'rare',goals:[{grade:'C',quality:1}],participation:100,seraBudget:20000,inventory:2};
const base={users:100,days:5,savedDays:1,initialPct:100,dailyPct:50,samples:25,ratio:100,costs:{magic:1,rare:1,unique:1,epic:1},lockMultiplier:1,route:'sera',boxGold:25,boxSera:500,tiers:[tier]};
test('economy uses seeded samples and pays for every used box with unrestricted sera',()=>{
 const a=E.runEconomy(base),b=E.runEconomy(base);assert.deepEqual(a,b);
 assert.equal(a.tiers[0].gradeCompletion,1);assert.ok(a.boxesUsed>0);assert.ok(a.seraSpent>0);
 assert.equal(a.seraSpent,a.boxesUsed*base.boxSera);assert.equal(a.auctionGold,0);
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
test('every mixed user owns exactly the specified rarity counts in each slot',()=>{
 const equipment={weapon:{magic:0,rare:0,unique:0,epic:1},armor:{magic:0,rare:2,unique:3,epic:0},acc:{magic:0,rare:3,unique:0,epic:0}};
 const r=E.runEconomy({...base,users:10,samples:10,days:1,savedDays:1,dailyPct:0,costs:{rare:2,unique:3,epic:5},tiers:[{...tier,income:100,goals:['C'],rarity:'mixed',equipment}]});
 assert.equal(r.engravingGold,10*(5+2*2+3*3+3*2));
 assert.throws(()=>E.runEconomy({...base,tiers:[{...tier,rarity:'mixed',equipment:{...equipment,weapon:{magic:0,rare:0,unique:0,epic:2}}}]}),/개수/);
});
test('old whole-user percentage mixes migrate to nine concrete items',()=>{
 const equipment=E.equipmentFromMix({magic:10,rare:80,unique:10,epic:0});
 assert.equal(Object.values(equipment.weapon).reduce((a,b)=>a+b),1);
 assert.equal(Object.values(equipment.armor).reduce((a,b)=>a+b),5);
 assert.equal(Object.values(equipment.acc).reduce((a,b)=>a+b),3);
 for(const [rarity,total] of Object.entries({magic:1,rare:7,unique:1,epic:0}))assert.equal(Object.values(equipment).reduce((n,row)=>n+row[rarity],0),total);
 assert.throws(()=>E.equipmentFromMix({rare:50}),/분포/);
});
test('obsolete participation, cash cap, and owned inventory never reduce new box purchases',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,participation:0,seraBudget:0,inventory:100000}]});
 assert.ok(r.boxesUsed>0);assert.equal(r.seraSpent,r.boxesUsed*base.boxSera);
 assert.equal(r.tiers[0].qualityCompletion,1);assert.equal(r.tiers[0].qualityMeanBoxes,81);
});
test('economy reports first-day and period consumption with explicit denominators',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,goals:['C'],participation:0,inventory:0}]});
 assert.equal(r.initialGold,10000);assert.equal(r.inflow,50000);assert.equal(r.totalSupply,60000);
 assert.equal(r.firstDayGoldSpent,900);assert.equal(r.periodGoldSpent,900);
 assert.equal(r.firstDayConsumptionRate,.09);assert.equal(r.periodConsumptionRate,.018);
 assert.equal(r.totalSupplyConsumptionRate,.015);assert.equal(r.systemRemovalRate,.018);
 assert.equal(r.tiers[0].spendingShare,1);assert.equal(r.tiers[0].perUserGold,9);assert.equal(r.tiers[0].periodConsumptionRate,.018);
});
test('inactive cohorts remain in whole-population settings and gold supply without engraving',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,share:.7,goals:['C'],participation:0},{name:'하위',share:.3,income:100,active:false,goals:[],rarity:'rare'}]});
 const lower=r.tiers[1];assert.equal(lower.population,30);assert.equal(lower.active,false);assert.equal(lower.goldSpent,0);assert.equal(lower.spendingShare,0);
 assert.equal(r.initialGold,10000);assert.equal(r.inflow,50000);
 assert.ok(Math.abs(r.periodGoldSpent-630)<1e-8);
});
test('zero supply uses unavailable ratios rather than NaN or infinity',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,income:0,goals:['C']}]});
 assert.equal(r.firstDayConsumptionRate,null);assert.equal(r.periodConsumptionRate,null);assert.equal(r.systemRemovalRate,null);assert.equal(r.totalSupplyConsumptionRate,null);
});
test('reported consumption includes auction transfers while removal excludes them',()=>{
 const r=E.runEconomy({...base,route:'auction'});
 assert.ok(r.auctionGold>0);assert.equal(r.periodGoldSpent,r.engravingGold+r.auctionGold);
 assert.equal(r.periodConsumptionRate,r.periodGoldSpent/r.inflow);assert.equal(r.systemRemovalRate,r.engravingGold/r.inflow);
});
test('cohort daily engraving histories conserve totals and exclude auction transfers',()=>{
 const r=E.runEconomy({...base,route:'auction',tiers:[{...tier,share:.6},{...tier,name:'second',share:.3},{name:'inactive',share:.1,income:100,active:false,goals:[],rarity:'rare'}]});
 assert.ok(r.auctionGold>0);
 for(const t of r.tiers){assert.equal(t.dailyEngraving.length,base.days);assert.ok(Math.abs(t.dailyEngraving.reduce((a,b)=>a+b,0)-t.engravingGold)<1e-8);}
 for(let d=0;d<base.days;d++)assert.ok(Math.abs(r.tiers.reduce((n,t)=>n+t.dailyEngraving[d],0)-r.daily[d].engravingGold)<1e-8);
 assert.deepEqual(r.tiers[2].dailyEngraving,Array(base.days).fill(0));
});
