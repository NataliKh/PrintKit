import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

export async function verifyStudio(browser){
 const page=await browser.newPage({reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await mkdir('artifacts/ui',{recursive:true});
 try {
  await page.goto(new URL('../index.html',import.meta.url).href);
  const widths=[320,375,390,768,1024,1440,1920];
  const checkWidth=async width=>{
   const full=await page.evaluate(()=>document.documentElement.scrollWidth);
   assert.ok(full<=width+1,'Page width '+full+' at '+width);
  };
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await page.evaluate(()=>scrollTo(0,0));
   await checkWidth(width);
   await page.screenshot({path:'artifacts/ui/home-'+width+'.png'});
   await page.click('[data-group="2"]');
   assert.equal(await page.locator('.tool:visible').count(),2);
   await page.click('[data-group="0"]');
   for(const tool of await page.locator('.tool').all()){
    await tool.click();
    assert.equal(await page.locator('#tabs [aria-current=true]').getAttribute('data-tab'),await tool.getAttribute('data-open'));
    await checkWidth(width);
    const fits=await page.evaluate(()=>{
     const sheet=document.getElementById('paper').getBoundingClientRect();
     const box=document.getElementById('viewport').getBoundingClientRect();
     return sheet.left>=box.left-1&&sheet.right<=box.right+1;
    });
    assert.ok(fits,'fit to width at '+width);
   }
   await page.click('[data-open="math"]');
   await page.screenshot({path:'artifacts/ui/editor-'+width+'.png'});
   console.log('PASS studio',width);
  }
  await page.setViewportSize({width:375,height:844});
  await page.fill('#f-count','40');
  await page.dispatchEvent('#f-count','change');
  await page.click('#nav-preview');
  for(const mode of ["cards","schedule","habits","math"]){
   await page.click("[data-tab="+mode+"]");
   const content=await page.textContent("#paper");
   for(const name of ["Тетрадь","Акцент","Классика"]){
    await page.selectOption("#f-composition",{label:name});
    assert.equal(await page.textContent("#paper"),content);
    assert.deepEqual(await page.evaluate(()=>printIssues()),[]);
   }
  }
  await page.click("#nav-preview");
  await page.waitForFunction(()=>document.querySelector("#print-preview").getBoundingClientRect().top>=document.querySelector(".mobile-workspace-nav").getBoundingClientRect().bottom);
  const snapshot=await page.innerHTML('#paper');
  await page.selectOption('#zoom','1.5');
  await page.click('#next');
  assert.equal(await page.inputValue('#page'),'1');
  await page.click('#prev');
  assert.equal(await page.inputValue('#page'),'0');
  await page.check('#mono');
  await page.evaluate(()=>{window.print=()=>{window.printed=true}});
  await page.click('#quick-print');
  assert.ok(await page.evaluate(()=>window.printed));
  await checkWidth(375);
  await page.emulateMedia({media:'print'});
  assert.equal(await page.innerHTML('#paper'),snapshot);
  assert.equal(await page.locator('.viewbar').isVisible(),false);
  assert.equal(await page.locator('#paper').evaluate(el=>getComputedStyle(el).transform),'none');
  await page.pdf({preferCSSPageSize:true,path:'artifacts/ui/mobile.pdf',printBackground:true});
  await page.emulateMedia({media:'screen'});
  await page.reload();
  assert.ok(await page.isChecked('#mono'));
  assert.deepEqual(errors,[]);
 }finally{await page.close()}
}
