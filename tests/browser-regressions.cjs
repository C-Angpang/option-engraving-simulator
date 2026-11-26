const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
let browser;const url=process.env.TEST_BASE_URL||'http://127.0.0.1:8765/';
before(async()=>browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']}));
after(async()=>browser.close());
async function pageWith(patch={}){const context=await browser.newContext(),page=await context.newPage();await page.goto(url);await page.evaluate(p=>{const v=JSON.parse(localStorage.getItem('engraving-three-v5'));Object.assign(v.settings,p);localStorage.setItem('engraving-three-v5',JSON.stringify(v));},patch);await page.reload();await page.click('[data-tab="calc"]');return{page,context};}
test('quality automation cannot purchase boxes before grade goals are met',async()=>{
 const {page,context}=await pageWith();try{await page.click('#copy-to-experience');await page.evaluate(()=>Math.random=()=>0);await page.click('#exp-roll');await page.fill('#exp-sera-budget','500');assert.equal(await page.isDisabled('#exp-auto-quality'),true);await page.$eval('#exp-auto-quality',e=>e.dispatchEvent(new Event('click')));assert.ok((await page.textContent('#exp-account')).includes('0개'));}finally{await context.close();}
});
test('automatic engraving respects manual locks and does not spend on impossible locked goals',async()=>{
 const {page,context}=await pageWith();try{await page.click('#copy-to-experience');await page.evaluate(()=>Math.random=()=>0);await page.fill('#exp-gold-budget','60000');await page.click('#exp-roll');await page.click('[data-lock="0"]');const keep=await page.locator('.engrave-line').nth(0).getAttribute('data-state');await page.click('#exp-auto-grade');assert.equal(await page.locator('.engrave-line').nth(0).getAttribute('data-state'),keep);assert.ok((await page.textContent('#exp-account')).includes('3만 골드'));}finally{await context.close();}
});
test('unreachable grade probabilities stop automation before any expenditure',async()=>{
 const {page,context}=await pageWith({probs:[1,0,0,0]});try{await page.click('[data-tab="exp"]');await page.fill('#exp-gold-budget','90000');await page.click('#exp-auto-grade');assert.equal(await page.locator('.engrave-line').count(),0);assert.ok((await page.textContent('#exp-account')).includes('0 골드'));}finally{await context.close();}
});
test('percentages reopen as valid integers and can be resaved',async()=>{
 const {page,context}=await pageWith({probs:[.29,.51,.15,.05]});try{await page.click('#open-settings');assert.equal(await page.inputValue('#setting-prob-0'),'29');await page.fill('#setting-lock','4');await page.locator('#settings-form button[type="submit"], #settings-form .dialog-foot button.gold').click();assert.equal(await page.locator('#settings-dialog').evaluate(e=>e.open),false);await page.click('[data-tab="econ"]');await page.click('#open-economy');assert.ok(Number.isInteger(Number(await page.inputValue('#tier-share-0'))));}finally{await context.close();}
});
test('malformed same-schema saved settings recover to usable defaults',async()=>{
 const {page,context}=await pageWith({probs:null});try{assert.ok((await page.textContent('#mean-gold')).includes('골드'));await page.click('#open-settings');assert.equal(await page.inputValue('#setting-prob-0'),'50');}finally{await context.close();}
});
test('cohort grade and quality summaries preserve their association',async()=>{
 const {page,context}=await pageWith();try{await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('engraving-three-v5'));v.settings.samples=10;v.settings.days=1;v.settings.tiers[0].goals=[{grade:'C',quality:1},{grade:'S',quality:null},{grade:null}];localStorage.setItem('engraving-three-v5',JSON.stringify(v));});await page.reload();await page.click('[data-tab="econ"]');await page.click('#run-economy');await page.waitForSelector('#economy-result tbody');const text=await page.locator('#economy-result tbody tr').first().textContent();assert.ok(text.includes('X / 1'),text);}finally{await context.close();}
});
