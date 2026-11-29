const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
let server,browser,url;
before(async()=>{
 const root=path.resolve(__dirname,'..');
 server=http.createServer((req,res)=>{const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0]);try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));url='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
});
after(async()=>{await browser?.close();await new Promise(resolve=>server.close(resolve));});
test('fractional cohort shares and large direct gold balances save and survive reload',async()=>{
 const page=await browser.newPage();try{
 await page.goto(url);await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');
 assert.equal(await page.inputValue('#tier-share-0'),'0.1');assert.equal(await page.inputValue('#tier-share-1'),'9.9');
 assert.equal(await page.locator('#econ-savedDays').count(),0);
 await page.fill('#tier-initial-gold-0','100000000000');await page.fill('#tier-income-0','0');
 await page.fill('#tier-initial-gold-4','50000000');await page.fill('#econ-samples','10');
 await page.locator('#economy-form button.gold').click();
 assert.equal(await page.locator('#economy-dialog').evaluate(e=>e.open),false);
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');
 assert.equal(await page.inputValue('#tier-initial-gold-0'),'100,000,000,000');assert.equal(await page.inputValue('#tier-income-0'),'0');
 assert.equal(await page.inputValue('#tier-initial-gold-4'),'50,000,000');
 assert.equal(await page.inputValue('#tier-share-0'),'0.1');
 await page.locator('#economy-dialog [data-close]').click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('engraving-three-v6')));
 assert.equal(saved.settings.tiers[0].initialGold,100000000000);
 const result=await page.evaluate(s=>window.Engraving.runEconomy(s),saved.settings);
 assert.equal(result.initialGold,14087500000000);assert.equal(result.tiers[4].goldSpent,0);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await page.close();}
});
test('v5 balances migrate once and the old default shares become 0.1 and 9.9 percent',async()=>{
 const page=await browser.newPage();try{
 await page.goto(url);await page.waitForSelector('#period-gold-spent');
 await page.evaluate(()=>{const old=JSON.parse(localStorage.getItem('engraving-three-v6')||localStorage.getItem('engraving-three-v5'));old.schema=5;old.settings.schema=5;old.settings.savedDays=7;old.settings.tiers[0].share=.01;old.settings.tiers[1].share=.09;for(const t of old.settings.tiers)delete t.initialGold;localStorage.removeItem('engraving-three-v6');localStorage.setItem('engraving-three-v5',JSON.stringify(old));});
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');
 assert.equal(await page.inputValue('#tier-initial-gold-0'),'35,000,000');assert.equal(await page.inputValue('#tier-share-0'),'0.1');
 await page.fill('#tier-income-0','9000000');await page.locator('#economy-form button.gold').click();
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');
 assert.equal(await page.inputValue('#tier-initial-gold-0'),'35,000,000');
 }finally{await page.close();}
});
test('custom old shares are preserved and decimal shares above one-place precision are rejected',async()=>{
 const page=await browser.newPage();try{
 await page.goto(url);await page.waitForSelector('#period-gold-spent');
 await page.evaluate(()=>{const old=JSON.parse(localStorage.getItem('engraving-three-v6')||localStorage.getItem('engraving-three-v5'));old.schema=5;old.settings.savedDays=30;old.settings.tiers[0].share=.02;old.settings.tiers[1].share=.08;for(const t of old.settings.tiers)delete t.initialGold;localStorage.removeItem('engraving-three-v6');localStorage.setItem('engraving-three-v5',JSON.stringify(old));});
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');
 assert.equal(await page.inputValue('#tier-share-0'),'2');await page.fill('#tier-share-0','0.15');
 assert.equal(await page.locator('#tier-share-0').evaluate(e=>e.checkValidity()),false);
 }finally{await page.close();}
});
