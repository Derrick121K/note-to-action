// Optional browser smoke. The server here uses a fake AI response, not a live model.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
const note='Aisha will send the draft by 2027-01-05.';
const server=createApp(async notes=>{if(notes!==note){await new Promise(r=>setTimeout(r,500));throw Error('Mock analysis rejection');}return {summary:'Prepare the draft.',actions:[{task:'Send draft',evidence:note,owner:'Aisha',due:'2027-01-05',priority:'normal'}]};});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true, ...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE} : {})});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('#notes').fill(note);await page.locator('#consent').check();await page.locator('#analyze').click();await page.getByRole('button',{name:'Save reviewed note'}).waitFor();
 // A failed second extraction must not allow the earlier result to be saved.
 await page.locator('#notes').fill('Second draft');await page.locator('#analyze').click();
 assert.equal(await page.locator('#notes').isDisabled(),true);
 assert.equal(await page.locator('#sample').isDisabled(),true);
 assert.equal(await page.locator('#consent').isDisabled(),true);
 assert.equal(await page.getByRole('button',{name:'Save reviewed note'}).count(),0);
 await page.getByText('No current analysis. Retry when ready.').waitFor();
 assert.equal(await page.locator('#notes').inputValue(),'Second draft');
 await page.locator('#notes').fill(note);await page.locator('#analyze').click();await page.getByRole('button',{name:'Save reviewed note'}).waitFor();
 await page.locator('#notes').fill('A new draft kept while saving the older reviewed extraction.');
 await page.getByRole('button',{name:'Save reviewed note'}).click();
 assert.equal(await page.locator('#notes').inputValue(),'A new draft kept while saving the older reviewed extraction.');
 await page.getByRole('heading',{name:'Send draft'}).waitFor();
 await page.getByRole('button',{name:'Start task'}).click();
 await page.locator('#filter').selectOption('doing');
 assert.equal(await page.locator('#task-count').textContent(),'1');
 await page.getByRole('button',{name:'Mark done'}).click();
 assert.equal(await page.locator('#progress-label').textContent(),'1 of 1 completed');
 await page.locator('#filter').selectOption('all');
 await page.reload();await page.getByRole('button',{name:'Reopen'}).waitFor();
 assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth),true);
 console.log('PASS: mock extraction, review, save, complete, reload persistence, mobile viewport.');
}finally{await browser.close();await new Promise(r=>server.close(r));}

