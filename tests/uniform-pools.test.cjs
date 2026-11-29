const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../assets/engine.js');
test('every equipment pool gives the same ten-preferred unique S/S cost',()=>{
 for(const p of E.PIECES){
  const r=E.gradeAnalysis({pool:p.pool,preferred:Math.round(p.pool*.1),cost:30000,lockMultiplier:10,probs:[.5,.3,.15,.05],goals:['S','S']});
  assert.ok(Math.abs(r.meanGold-34926023.32131413)<.01);
 }
});
test('experience pools have 100 distinct options matching the economic pools',()=>{
 const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/options.js'),'utf8'),context);
 for(const p of E.PIECES){const options=context.window.OPTION_POOLS[p.slot];assert.equal(options.length,100);assert.equal(new Set(options.map(o=>o.name)).size,100);}
});
