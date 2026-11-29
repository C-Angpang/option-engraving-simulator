const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');let server,browser,url;
before(async()=>{const root=path.resolve(__dirname,'..');server=http.createServer((req,res)=>{try{const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0]);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=process.env.TEST_LIVE_URL||'http://127.0.0.1:'+server.address().port;browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();server.close();});
test('two-stage editors persist and results show historical completion and separate spending',async()=>{const p=await browser.newPage();p.setDefaultTimeout(4000);const errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.goto(url);await p.waitForSelector('#period-gold-spent');await p.click('#open-economy');
 assert.equal(await p.isChecked('#tier-second-enabled-1'),true);assert.equal(await p.isChecked('#tier-second-enabled-2'),true);
 await p.selectOption('#tier1-second-grade-2','A');await p.selectOption('#tier1-second-quality-2','3');await p.fill('#econ-samples','10');await p.locator('#economy-form button.gold').click();
 assert.equal(await p.locator('#economy-dialog').evaluate(e=>e.open),false);await p.reload();await p.waitForSelector('#stage-results');await p.click('#open-economy');
 assert.equal(await p.inputValue('#tier1-second-grade-2'),'A');assert.equal(await p.inputValue('#tier1-second-quality-2'),'3');
 await p.uncheck('#tier-second-enabled-1');await p.locator('#economy-form button.gold').click();await p.reload();await p.waitForSelector('#stage-results');
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('engraving-three-v6')));assert.deepEqual(saved.settings.tiers[1].secondGoals,[]);
 assert.ok((await p.textContent('#stage-results')).includes('2차 추가'));assert.ok((await p.textContent('#stage-results')).includes('설정 안 함'));
 await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
 }finally{await p.close();}});
test('invalid weaker secondary goal is rejected without overwriting saved settings',async()=>{const p=await browser.newPage();p.setDefaultTimeout(4000);try{
 await p.goto(url);await p.waitForSelector('#period-gold-spent');await p.click('#open-economy');await p.selectOption('#tier1-second-grade-0','A');await p.selectOption('#tier1-second-grade-1','A');await p.locator('#economy-form button.gold').click();
 assert.equal(await p.locator('#economy-dialog').evaluate(e=>e.open),true);assert.ok((await p.textContent('#economy-settings-error')).includes('2차'));
 }finally{await p.close();}});
test('older custom goals and wealth survive migration without silently enabling new spending',async()=>{const p=await browser.newPage();p.setDefaultTimeout(4000);try{
 await p.goto(url);await p.waitForSelector('#period-gold-spent');await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('engraving-three-v6'));s.settings.modelRevision=2;for(const t of s.settings.tiers)delete t.secondGoals;s.settings.tiers[1].goals=[{grade:'S',quality:1},{grade:'S',quality:1}];s.settings.tiers[1].initialGold=123456789;localStorage.setItem('engraving-three-v6',JSON.stringify(s));});
 await p.reload();await p.waitForSelector('#period-gold-spent');await p.click('#open-economy');assert.equal(await p.inputValue('#tier-initial-gold-1'),'123,456,789');assert.equal(await p.inputValue('#tier1-quality-0'),'1');assert.equal(await p.isChecked('#tier-second-enabled-1'),false);assert.equal(await p.isChecked('#tier-second-enabled-2'),true);
 }finally{await p.close();}});
