const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('../assets/engine.js');
function options(){const c={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/options.js'),'utf8'),c);return c.window;}
test('economy uses the selected candidate size instead of a hard-coded pool',()=>{
 const base={users:1,days:1,samples:500,ratio:10,initialPct:100,dailyPct:0,tiers:[{name:'test',share:1,income:0,initialGold:1e12,rarity:'unique',goals:['S','A','B']}]};
 const a=E.runEconomy({...base,poolSize:80}),b=E.runEconomy({...base,poolSize:120});
 assert.notEqual(a.goldSpent,b.goldSpent);
 for(const poolSize of [2,201,80.5])assert.throws(()=>E.runEconomy({...base,poolSize}),/후보/);
});
test('candidate catalogs support 3 to 200 distinct real-effect options and default to 80',()=>{
 const w=options();for(const count of [3,80,100,200])for(const pool of Object.values(w.makeOptionPools(count))){assert.equal(pool.length,count);assert.equal(new Set(pool.map(o=>o.name)).size,count);assert.ok(pool.every(o=>!o.desc.includes('미정')&&!o.name.includes('가상 옵션')));}
 assert.ok(Object.values(w.OPTION_POOLS).every(p=>p.length===80));
});
test('new option values vary with grade and quality while preserving their effect',()=>{
 const w=options(),o=w.makeOptionPools(80).armor.find(o=>o.effect);assert.ok(o);
 const high=w.optionDescription({...o,grade:'S',quality:1}),low=w.optionDescription({...o,grade:'S',quality:10});
 assert.notEqual(high,low);assert.ok(high.includes(o.effect.label));assert.notEqual(high,w.optionDescription({...o,grade:'C',quality:1}));
});
test('all ten quality levels display distinct values for every added effect',()=>{
 const w=options();for(const o of w.makeOptionPools(200).armor.filter(o=>o.effect))for(const grade of ['C','B','A','S'])assert.equal(new Set(Array.from({length:10},(_,i)=>w.optionDescription({...o,grade,quality:i+1}))).size,10,o.name+' '+grade);
});
