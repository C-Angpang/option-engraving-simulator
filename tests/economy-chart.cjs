const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
let browser;const url=process.env.TEST_BASE_URL||'http://127.0.0.1:8765/';
before(async()=>browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']}));after(async()=>browser.close());
async function fresh(){const context=await browser.newContext(),page=await context.newPage();await page.goto(url);await page.waitForSelector('#period-gold-spent');return{context,page};}
test('chart omits auction transfers and stacked cohorts sum to the same cumulative engraving total',async()=>{
 const {context,page}=await fresh();try{
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('engraving-three-v6'));Object.assign(v.settings,{users:100,days:5,savedDays:1,ratio:100,lockMultiplier:1,costs:{magic:1,rare:1,unique:1,epic:1},route:'auction',boxGold:25,samples:10});for(const t of v.settings.tiers){t.secondGoals=[];t.income=100;t.initialGold=100;if(t.active!==false)t.goals=[{grade:'C',quality:1}];}localStorage.setItem('engraving-three-v6',JSON.stringify(v));});
 await page.reload();await page.waitForSelector('#period-gold-spent');
 const expected=await page.evaluate(()=>{const r=Engraving.runEconomy(JSON.parse(localStorage.getItem('engraving-three-v6')).settings);return{engraving:r.engravingGold,auction:r.auctionGold};});assert.ok(expected.auction>0);
 assert.equal(await page.locator('#economy-chart svg polyline').count(),1);assert.equal((await page.textContent('#economy-chart-card')).includes('경매장'),false);
 assert.ok(Math.abs(Number(await page.locator('#economy-chart svg').getAttribute('data-chart-total'))-expected.engraving)<1e-6);
 await page.click('[data-chart-mode="stacked"]');assert.equal(await page.getAttribute('[data-chart-mode="stacked"]','aria-pressed'),'true');
 const bars=await page.locator('#economy-chart rect[data-tier]').evaluateAll(es=>es.map(e=>({day:Number(e.dataset.day),tier:Number(e.dataset.tier),value:Number(e.dataset.value)})));
 assert.ok(bars.length>0);const last=bars.filter(b=>b.day===5);assert.equal(last.length,5);assert.ok(Math.abs(last.reduce((n,b)=>n+b.value,0)-expected.engraving)<1e-6);
 for(let t=0;t<5;t++){const values=bars.filter(b=>b.tier===t).map(b=>b.value);assert.ok(values.every((v,i)=>i===0||v>=values[i-1]));}
 assert.ok((await page.textContent('#economy-chart-legend')).includes('최상위'));assert.ok((await page.textContent('#economy-chart-legend')).includes('하위'));
 await page.click('[data-chart-mode="line"]');assert.equal(await page.locator('#economy-chart svg polyline').count(),1);
 }finally{await context.close();}
});
test('stacked chart handles one-day zero spending and long periods without overflow',async()=>{
 const {context,page}=await fresh();try{
 for(const days of [1,730]){
 await page.evaluate(days=>{const v=JSON.parse(localStorage.getItem('engraving-three-v6'));Object.assign(v.settings,{days,samples:10,initialPct:0,dailyPct:0});localStorage.setItem('engraving-three-v6',JSON.stringify(v));},days);
 await page.reload();await page.waitForSelector('#period-gold-spent');await page.click('[data-chart-mode="stacked"]');
 assert.equal(await page.locator('#economy-chart svg').getAttribute('data-chart-total'),'0');assert.equal(/NaN|Infinity/.test(await page.innerHTML('#economy-chart')),false);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 }finally{await context.close();}
});
