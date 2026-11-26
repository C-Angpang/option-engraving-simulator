const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
test('static hosting entry loads the shared engine, preserved options and three accessible workflows',()=>{
 const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 for(const asset of ['assets/engine.js','assets/options.js','assets/app.js','assets/styles.css']){
  assert.ok(h.includes(asset),asset+' must be loaded');assert.ok(fs.existsSync(path.join(__dirname,'..',asset)));
 }
 for(const tab of ['calc','econ','exp'])assert.ok(h.includes('view-'+tab));
 assert.ok(!h.includes('1개 85%'));assert.ok(!h.includes('잠금 후 새 옵션 수'));
});
