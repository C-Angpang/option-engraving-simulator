const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.TEST_BASE_URL||'http://127.0.0.1:8765/');await page.click('[data-tab="calc"]');await page.waitForSelector('#calc-grade-0');
  for(let i=0;i<3;i++){assert.equal(await page.locator('#calc-grade-'+i).count(),1);assert.equal(await page.locator('#calc-quality-'+i).count(),1);}
  await page.selectOption('#calc-grade-0','C');await page.selectOption('#calc-grade-1','none');await page.selectOption('#calc-grade-2','none');await page.selectOption('#calc-quality-0','3');
  await page.waitForFunction(()=>document.querySelector('#mean-boxes').textContent.includes('3.33'));
  await page.selectOption('#calc-quality-0','1');await page.waitForFunction(()=>document.querySelector('#mean-boxes').textContent.includes('10'));
  await page.click('#copy-to-experience');await page.click('#exp-roll');
  assert.equal(await page.locator('.engrave-line').count(),3);
  const names=await page.locator('.line-name').allTextContents();assert.equal(new Set(names).size,3);
  await page.locator('[data-lock="0"]').click();const keep=await page.locator('.engrave-line').nth(0).getAttribute('data-state');
  await page.click('#exp-roll');assert.equal(await page.locator('.engrave-line').nth(0).getAttribute('data-state'),keep);
  const types=await page.locator('.line-name').allTextContents(),grades=await page.locator('.line-grade').allTextContents();
  await page.evaluate(()=>Math.random=()=>0);await page.click('#exp-quality-once');
  assert.deepEqual(await page.locator('.line-name').allTextContents(),types);assert.deepEqual(await page.locator('.line-grade').allTextContents(),grades);
  assert.ok((await page.locator('.line-quality').allTextContents()).every(x=>x.includes('1단계')));
  assert.ok((await page.textContent('#exp-account')).includes('1개'));
  await page.click('[data-tab="econ"]');await page.click('#run-economy');await page.waitForSelector('#economy-result table');
  assert.ok((await page.textContent('#economy-result')).includes('시스템 골드 회수'));
  await page.click('[data-tab="calc"]');await page.screenshot({path:require('node:path').join(process.env.TEST_ARTIFACT_DIR||process.cwd(),'engraving-desktop.png'),fullPage:true});
  await page.reload();await page.click('[data-tab="calc"]');await page.waitForSelector('#calc-grade-0');assert.equal(await page.inputValue('#calc-grade-0'),'C');
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:require('node:path').join(process.env.TEST_ARTIFACT_DIR||process.cwd(),'engraving-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);console.log('Browser: desktop/mobile, saved goals, one lock, all-value adjustment and economy passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
