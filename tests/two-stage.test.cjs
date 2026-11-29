const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../assets/engine.js');
const base={users:1,days:1,samples:100,poolSize:80,ratio:100,initialPct:100,dailyPct:0,costs:{rare:1},lockMultiplier:10,probs:[1,0,0,0],route:'auction',boxGold:1,boxSera:500};
const tier={name:'test',share:1,income:0,initialGold:9,rarity:'rare',goals:['C'],secondGoals:[{grade:'C',quality:1}]};
test('second phase waits for all nine first-phase pieces, not the first piece',()=>{
 const r=E.runEconomy({...base,tiers:[tier]}).tiers[0];
 assert.ok(Math.abs(r.engravingGold-9)<1e-8);assert.equal(r.auctionGold,0);assert.equal(r.stages[0].completion,1);assert.equal(r.stages[1].completion,0);
});
test('first-phase boxes also gate entry to phase two',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,goals:[{grade:'C',quality:2}],initialGold:9}]}).tiers[0];
 assert.ok(r.stages[0].completion<1);assert.equal(r.stages[1].started,0);assert.equal(r.stages[1].goldSpent,0);
});
test('same goals reuse finished equipment without any extra charge',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,initialGold:10000,goals:[{grade:'C',quality:1}],secondGoals:[{grade:'C',quality:1}]}]}).tiers[0];
 assert.equal(r.stages[1].completion,1);assert.equal(r.stages[1].goldSpent,0);assert.equal(r.stages[1].boxesUsed,0);
});
test('quality-only upgrade preserves grades and spends only additional boxes',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,initialGold:10000}]}).tiers[0];
 assert.equal(r.stages[1].engravingGold,0);assert.ok(r.stages[1].auctionGold>0);assert.equal(r.stages[1].completion,1);
 assert.ok(Math.abs(r.goldSpent-r.stages.reduce((n,s)=>n+s.goldSpent,0))<1e-8);
});
test('upgrade locks only one existing line and rerolls the other two',()=>{
 const cfg={pool:80,preferred:8,cost:30000,lockMultiplier:10,probs:[.5,.3,.15,.05],goals:['S','S','B']};
 const r=E.sampleUpgradeJob(cfg,{ranks:[3,3,-1],qualities:[1,2,3]},E.seeded(1));
 assert.ok(r.segments.length>0);assert.ok(r.segments.every(s=>s.unit===300000));
 assert.equal(r.state.ranks[0],3);assert.equal(r.state.ranks[1],3);assert.ok(r.state.ranks[2]>=1);assert.equal(r.state.qualities[0],1);
});
test('raising the highest grade restarts unlocked when no existing line meets it',()=>{
 const r=E.sampleUpgradeJob({pool:80,preferred:80,cost:1,goals:['S'],probs:[0,0,0,1]}, {ranks:[2,1,0],qualities:[1,1,1]},E.seeded(3));
 assert.equal(r.segments[0].unit,1);assert.equal(r.state.ranks[0],3);
});
test('phase two cannot weaken phase one or use impossible preferred counts',()=>{
 assert.throws(()=>E.runEconomy({...base,tiers:[{...tier,goals:['S'],secondGoals:['A']}]}),/2차/);
 assert.throws(()=>E.runEconomy({...base,tiers:[{...tier,goals:[{grade:'C',quality:1}],secondGoals:['C']}]}),/2차/);
 assert.throws(()=>E.runEconomy({...base,ratio:1,tiers:[{...tier,secondGoals:['C','C']}]}),/선호/);
});
test('disabled second goals retain one-stage behavior and budget conservation',()=>{
 const r=E.runEconomy({...base,tiers:[{...tier,secondGoals:[]}]}).tiers[0];
 assert.equal(r.stages.length,1);assert.equal(r.stages[0].completion,1);assert.ok(Math.abs(r.goldSpent-9)<1e-8);
});
test('quality upgrades use conditional first-stage values instead of redrawing them',()=>{
 const r=E.runEconomy({...base,samples:5000,tiers:[{...tier,initialGold:10000,goals:[{grade:'C',quality:3}]}]}).tiers[0];
 // Each first-stage value is uniform 1..3: 2/3 need another geometric(0.1), over nine pieces.
 assert.ok(Math.abs(r.stages[1].boxesUsed-60)<2, String(r.stages[1].boxesUsed));
});
test('upgrading SS to SSB costs a one-lock SB reroll, not a two-lock B reroll',()=>{
 const cfg={pool:80,preferred:8,cost:30000,goals:['S','S','B'],lockMultiplier:10,probs:[.5,.3,.15,.05]},rng=E.seeded(38);let sum=0;
 for(let i=0;i<10000;i++)sum+=E.sampleUpgradeJob(cfg,{ranks:[3,3,-1],qualities:[1,1,1]},rng).gold;
 // P(two other lines are preferred and at least S/B) = (7*6)/(79*78) * (.05-.0025).
 const expected=300000/((42/6162)*.0475);
 assert.ok(Math.abs(sum/10000/expected-1)<.04);
});
test('asymmetric quality goals preserve the physical position of the first-stage locked line',()=>{
 const r=E.runEconomy({...base,poolSize:3,probs:[.4,.2,.2,.2],samples:5000,tiers:[{...tier,initialGold:1000000,goals:[{grade:'S',quality:1},'A','B'],secondGoals:[{grade:'S',quality:1},'S','B']}]}).tiers[0];
 // Enumerating 4^3 initial outcomes and 4^2 locked outcomes gives P(box needed)=0.1925409836.
 // Geometric(0.1) then costs 10 boxes; uniform reshuffling would incorrectly give 2.0361/piece.
 const perPiece=r.stages[1].boxesUsed/9;
 assert.ok(Math.abs(perPiece-1.925409836065573)<.05,String(perPiece));
});
