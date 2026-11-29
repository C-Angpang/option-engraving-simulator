const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
let browser;const url=process.env.TEST_BASE_URL||'http://127.0.0.1:8765/';
before(async()=>browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']}));after(async()=>browser.close());
test('default screen exposes all user cohorts and computes aggregate gold and consumption rates',async()=>{
 const context=await browser.newContext(),page=await context.newPage();try{
 await page.goto(url);assert.equal(await page.isVisible('#view-econ'),true);
 await page.waitForSelector('#period-gold-spent',{timeout:3000});
 assert.equal(await page.locator('#economy-cohorts tbody tr').count(),5);
 assert.ok((await page.textContent('#economy-cohorts')).includes('하위'));
 for(const id of ['firstday-gold-spent','period-gold-spent','firstday-consumption-rate','period-consumption-rate','supply-initial','supply-period']){
  assert.ok((await page.textContent('#'+id)).trim().length>0,id);
 }
 assert.ok((await page.textContent('#period-consumption-rate')).includes('%'));
 assert.ok((await page.textContent('#economy-result')).includes('전체 소비 비중'));
 await page.screenshot({path:require('node:path').join(process.env.TEST_ARTIFACT_DIR||process.cwd(),'engraving-economy-restored.png'),fullPage:true});
 await page.click('#open-economy');assert.equal(await page.inputValue('#tier-share-4'),'30');assert.equal(await page.isChecked('#tier-active-4'),false);
 await page.fill('#tier-income-4','100000');await page.fill('#econ-users','1000');await page.fill('#econ-days','7');await page.fill('#econ-samples','10');await page.locator('#economy-form .dialog-foot button.gold').click();
 assert.equal(await page.locator('#economy-dialog').evaluate(e=>e.open),false);assert.ok((await page.textContent('#economy-cohorts')).includes('10만 골드'));
 await page.click('#run-economy');await page.waitForFunction(()=>!document.querySelector('#run-economy').disabled);
 await page.reload();await page.waitForSelector('#period-gold-spent');assert.equal(await page.locator('#economy-cohorts tbody tr').count(),5);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await context.close();}
});
async function savedPage(change){
 const context=await browser.newContext(),page=await context.newPage();await page.goto(url);
 await page.waitForSelector('#period-gold-spent');
 await page.evaluate(source=>{const saved=JSON.parse(localStorage.getItem('engraving-three-v6'));new Function('saved',source)(saved);localStorage.setItem('engraving-three-v6',JSON.stringify(saved));},change);
 await page.reload();return{context,page};
}
test('malformed inactive goals recover without crashing dashboard startup',async()=>{
 const {context,page}=await savedPage('saved.settings.tiers[4].goals=null;');try{
 await page.waitForSelector('#period-gold-spent',{timeout:3000});assert.equal(await page.locator('#economy-cohorts tbody tr').count(),5);
 }finally{await context.close();}
});
test('failed analysis replaces loading results and changed assumptions clear stale errors',async()=>{
 const {context,page}=await savedPage('saved.settings.probs=[1,0,0,0];');try{
 await page.waitForFunction(()=>!document.querySelector('#run-economy').disabled);
 assert.equal(await page.isVisible('#economy-error'),true);
 assert.ok((await page.textContent('#economy-result')).includes('분석을 완료하지 못했습니다'));
 assert.equal((await page.textContent('#economy-result')).includes('실행하고 있습니다'),false);
 await page.click('#open-settings');await page.fill('#setting-prob-0','50');await page.fill('#setting-prob-1','30');await page.fill('#setting-prob-2','15');await page.fill('#setting-prob-3','5');await page.locator('#settings-form .dialog-foot button.gold').click();
 assert.equal(await page.isVisible('#economy-error'),false);await page.click('#run-economy');await page.waitForSelector('#period-gold-spent');
 }finally{await context.close();}
});
test('weighted headcounts remain visible and uncovered users have an explicit assumption',async()=>{
 const {context,page}=await savedPage('saved.settings.users=1;saved.settings.samples=10;saved.settings.days=1;saved.settings.tiers[4].share=0;');try{
 await page.waitForSelector('#period-gold-spent');
 assert.ok((await page.textContent('#economy-cohorts tbody tr:first-child')).includes('0.001명'));
 assert.ok((await page.textContent('#economy-cohorts')).includes('미분류 0.3명'));
 assert.ok((await page.textContent('#economy-cohorts')).includes('수급 0'));
 assert.ok((await page.textContent('#economy-result')).includes('미분류 0.3명'));
 }finally{await context.close();}
});
