const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
let browser;const url=process.env.TEST_BASE_URL||'http://127.0.0.1:8765/';
before(async()=>browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']}));after(async()=>browser.close());
async function fresh(){const context=await browser.newContext(),page=await context.newPage();await page.goto(url);await page.waitForSelector('#period-gold-spent');return{context,page};}
test('equipment matrix edits persist as actual items and removed cash controls stay absent',async()=>{
 const {context,page}=await fresh();try{
 await page.click('#open-economy');
 assert.equal(await page.locator('[id^="tier-participation-"], [id^="tier-sera-"], [id^="tier-inventory-"], [id^="tier-mix-"]').count(),0);
 for(const [slot,n] of [['weapon',1],['armor',5],['acc',3]])for(const rarity of ['magic','rare','unique','epic'])await page.fill('#tier-count-2-'+slot+'-'+rarity,String(rarity==='rare'?n:0));
 await page.fill('#tier-count-2-weapon-epic','1');await page.locator('#economy-form .dialog-foot button.gold').click();assert.equal(await page.isVisible('#economy-settings-error'),true);
 await page.fill('#tier-count-2-weapon-epic','0');await page.fill('#econ-users','100');await page.fill('#econ-samples','10');await page.locator('#economy-form .dialog-foot button.gold').click();assert.equal(await page.locator('#economy-dialog').evaluate(e=>e.open),false);
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('#open-economy');assert.equal(await page.inputValue('#tier-count-2-armor-rare'),'5');await page.click('[data-close="economy-dialog"]');
 await page.click('[data-tab="exp"]');assert.equal(await page.locator('#exp-sera-budget, #exp-inventory').count(),0);
 }finally{await context.close();}
});
test('budget comparison exposes nineteen unordered targets and full-goal box demand',async()=>{
 const {context,page}=await fresh();try{
 assert.equal(await page.locator('#full-goal-boxes').count(),1);
 await page.click('[data-tab="calc"]');assert.equal(await page.locator('#budget-result tbody tr').count(),19);
 assert.ok((await page.textContent('#budget-result')).includes('예산 내 달성 확률'));
 const weapon=await page.textContent('#budget-result');await page.selectOption('#budget-slot','armor');assert.equal(await page.textContent('#budget-result'),weapon);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await context.close();}
});
test('legacy percent settings migrate without losing goals or income and ignore old box restrictions',async()=>{
 const {context,page}=await fresh();try{
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('engraving-three-v6')),t=v.settings.tiers[2];delete t.secondGoals;t.income=123456;t.rarity='mixed';delete t.equipment;t.rarityMix={magic:0,rare:50,unique:50,epic:0};t.goals=[{grade:'B',quality:3}];t.participation=0;t.seraBudget=0;t.inventory=999;localStorage.setItem('engraving-three-v6',JSON.stringify(v));});
 await page.reload();await page.waitForSelector('#period-gold-spent');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('engraving-three-v6')).settings.tiers[2]);assert.equal(saved.income,123456);assert.equal(saved.goals[0].grade,'B');assert.ok(saved.equipment);assert.equal(saved.rarityMix,undefined);assert.equal(saved.participation,undefined);assert.equal(saved.seraBudget,undefined);assert.equal(saved.inventory,undefined);
 }finally{await context.close();}
});
test('the separate 1.3m reference keeps ten percent preference when the main calculator changes',async()=>{
 const {context,page}=await fresh();try{
 await page.click('[data-tab="calc"]');const before=await page.textContent('#budget-result');await page.fill('#calc-ratio','100');await page.locator('#calc-ratio').dispatchEvent('change');
 assert.equal(await page.textContent('#budget-result'),before);assert.ok((await page.textContent('#budget-assumptions')).includes('8/80'));
 }finally{await context.close();}
});
test('fixed-rarity presets replace count previews and ignore incomplete mixed drafts',async()=>{
 const {context,page}=await fresh();try{
 await page.click('#open-economy');await page.fill('#tier-count-2-weapon-rare','');await page.selectOption('#tier-rarity-2','epic');
 assert.equal(await page.inputValue('#tier-count-2-weapon-epic'),'1');assert.equal(await page.inputValue('#tier-count-2-armor-epic'),'5');
 await page.locator('#economy-form .dialog-foot button.gold').click();assert.equal(await page.locator('#economy-dialog').evaluate(e=>e.open),false);
 }finally{await context.close();}
});
test('near-certain finite-budget results do not claim guaranteed success',async()=>{
 const {context,page}=await fresh();try{
 await page.click('[data-tab="calc"]');assert.ok((await page.textContent('#budget-result')).includes('99.9999% 초과'));
 }finally{await context.close();}
});

