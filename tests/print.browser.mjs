import {verifyStudio} from "./studio.browser.mjs";
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {captureVisual,finishVisualReport} from './visual-artifacts.mjs';
import {chromium} from 'playwright';

const url = new URL('../index.html', import.meta.url).href;
const browser = await chromium.launch({headless: true});
const scenarios = [
  {id:'math',name:'math and answers',mode:'math',fields:{count:'40',density:'Стандартный',key:'Да'},pages:4},
  {id:'math-large',name:'large first-grade writing spaces',mode:'math',fields:{grade:'1 класс',topic:'По программе класса',level:'Простые',max:'10',count:'40',density:'Крупный',key:'Да'},pages:6},
  {id:'math-compact',name:'compact mixed first-grade worksheet',mode:'math',fields:{grade:'1 класс',topic:'По программе класса',level:'Простые',max:'10',count:'40',density:'Компактный',key:'Да'},pages:4},
  {id:'math-large-10',name:'large grade-two ten problems',mode:'math',fields:{grade:'2 класс',topic:'Сложение и вычитание',level:'Со скобками',max:'20',count:'10',density:'Крупный',key:'Нет'},pages:1},
  {id:'math-compare',name:'first-grade comparisons with symbolic answers',mode:'math',fields:{grade:'1 класс',topic:'Сравнение чисел',max:'10',density:'Стандартный',count:'20',key:'Да'},pages:2},
  {id:'math-story-10',name:'ten first-grade word problems',mode:'math',fields:{grade:'1 класс',topic:'Текстовые задачи',max:'10',density:'Стандартный',count:'10',key:'Да'},pages:3},
  {id:'math-story-large',name:'ten second-grade large word problems',mode:'math',fields:{grade:'2 класс',topic:'Текстовые задачи',max:'20',density:'Крупный',count:'10',key:'Да'},pages:4},
  {id:'math-composition',name:'second-grade number composition',mode:'math',fields:{grade:'2 класс',topic:'Состав числа',max:'20',density:'Крупный',count:'40',key:'Да'},pages:5},
  {id:'math-compact-20',name:'compact grade-five twenty problems',mode:'math',fields:{grade:'5 класс',topic:'По программе класса',level:'Простые',max:'100',count:'20',density:'Компактный',key:'Да'},pages:3},
  {id:'math-multiply',name:'grade 3 multiplication',mode:'math',fields:{grade:'3 класс',topic:'Таблица умножения',count:'40',max:'100',density:'Стандартный',key:'Да'},pages:3},
  {id:'math-fractions',name:'grade 5 fraction of a number',mode:'math',fields:{grade:'5 класс',topic:'Доли числа',count:'40',max:'100',density:'Стандартный',key:'Да'},pages:3},
  {id:'writing-digits',name:'tracing digits zero to nine',mode:'writing',fields:{set:'Цифры 0–9'},pages:2},
  {id:'writing-elements',name:'six pre-writing elements',mode:'writing',fields:{set:'Элементы письма',element:'Все элементы'},pages:1},
  {id:'writing-single',name:'12 rows of a numeral',mode:'writing',fields:{set:'Одна цифра',digit:'5',rows:'12'},pages:2},
  {id:'cards',name:'40 flashcards',mode:'cards',fields:{size:'Стандартные · 8 на листе',sides:'Односторонняя',items:Array.from({length:40},(_,i)=>'Слово '+i+' — перевод '+i).join('\n')},pages:5},
  {id:'cards-compact',name:'25 compact flashcards',mode:'cards',fields:{size:'Компактные · 12 на листе',sides:'Односторонняя',items:Array.from({length:25},(_,i)=>'Номер '+i+' — ответ '+i).join('\n')},pages:3},
  {id:'cards-large',name:'9 large flashcards',mode:'cards',fields:{size:'Крупные · 4 на листе',sides:'Односторонняя',items:Array.from({length:9},(_,i)=>'Термин '+i+' — перевод '+i).join('\n')},pages:3},
  {id:'cards-duplex-long',name:'9 aligned long edge duplex flashcards',mode:'cards',fields:{size:'Стандартные · 8 на листе',sides:'Двусторонняя',flip:'По длинному краю',items:Array.from({length:9},(_,i)=>'Term '+i+' — Answer '+i).join('\n')},pages:4},
  {id:'cards-duplex-short',name:'13 short edge duplex flashcards',mode:'cards',fields:{size:'Компактные · 12 на листе',sides:'Двусторонняя',flip:'По короткому краю',items:Array.from({length:13},(_,i)=>'Q '+i+' — A '+i).join('\n')},pages:4},
  {id:'labels-standard',name:'27 standard labels',mode:'labels',fields:{count:'27'},pages:3},
  {id:'labels-small',name:'27 small labels',mode:'labels',fields:{count:'27',size:'Маленькие 40 × 22 мм'},pages:1},
  {id:'labels-large',name:'27 large labels',mode:'labels',fields:{count:'27',size:'Крупные 80 × 48 мм'},pages:4},
  {id:'schedule',name:'weekly schedule',mode:'schedule',fields:{title:'Расписание уроков',items:Array.from({length:7},()=>Array.from({length:19},(_,i)=>'Урок '+(i+1)).join(',')).join('\n')},pages:3},
  {id:'habits',name:'31-day tracker',mode:'habits',fields:{month:'Октябрь',year:'2026',items:Array.from({length:15},(_,i)=>'Привычка '+i).join('\n')},pages:3},
  {id:'award',name:'children award',mode:'diploma',fields:{layout:'Детский',name:'Анна Иванова'},pages:1}
];
let failed = false;
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(url);
  for (const scenario of scenarios) {
    try {
      // Seed random math questions so PNG comparisons are reproducible.
      await page.evaluate(()=>{
        let seed=0xC0FFEE;
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4324967326;};
      });
      await page.locator('[data-tab="'+scenario.mode+'"]').click();
      for (const [key,value] of Object.entries(scenario.fields)) {
        const element=page.locator('#f-'+key);
        if(await element.evaluate(el=>el.tagName)==='SELECT') await element.selectOption({label:value});
        else await element.fill(value);
        await element.dispatchEvent('change');
      }
      // A change listener on the last active field can fire when it loses focus.
      // Commit that edit before capturing the print snapshot.
      await page.locator('#print').focus();
      await page.evaluate(()=>document.fonts.ready);
      const previewCount=await page.locator('.sheet-page').count();
      assert.equal(previewCount,scenario.pages,'preview page count');
      const contentBefore=await page.locator('#paper').innerHTML();
      await page.evaluate(()=>{window.print=()=>{};});
      await page.locator('#print').click();
      assert.equal(await page.locator('#paper').innerHTML(),contentBefore,'printing must not regenerate the preview');

      await page.emulateMedia({media:'print'});
      const geometry=await page.locator('.sheet-page').evaluateAll(pages=>pages.map(p=>{
        const rect=p.getBoundingClientRect();
        const descendants=[...p.querySelectorAll('*')];
        const overflowing=descendants.filter(node=>{
          const r=node.getBoundingClientRect();
          return r.width>0 && r.height>0 && (r.right>rect.right+1 || r.bottom>rect.bottom+1 || r.left<rect.left-1 || r.top<rect.top-1);
        });
        return {width:rect.width,height:rect.height,overflow:overflowing.slice(0,5).map(x=>x.tagName+'.'+x.className)};
      }));
      for(const sheet of geometry){
        assert.ok(Math.abs(sheet.width-793.7)<2 && Math.abs(sheet.height-1122.5)<2,'A4 CSS geometry '+JSON.stringify(sheet));
        assert.deepEqual(sheet.overflow,[],'clipped content '+JSON.stringify(sheet));
      }
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
      const actualPages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
      assert.equal(actualPages,scenario.pages,'PDF page count');
      const a4=info.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
      assert.ok(a4,'PDF page size is reported');
      assert.ok(Math.abs(Number(a4[1])-595.276)<1 && Math.abs(Number(a4[2])-841.89)<1,'PDF must be A4');
      await captureVisual(scenario.id,scenario.name,page,pdf,scenario.pages);
      await page.emulateMedia({media:'screen'});
      console.log('PASS',scenario.name,actualPages,'PDF pages');
    } catch(error) {
      failed=true;
      console.error('FAIL',scenario.name,error);
      await page.emulateMedia({media:'screen'});
    }
  }


  // P0: rows with long subject names must be repaginated without clipping.
  try{
    await page.locator('[data-tab="schedule"]').click();
    const verbose='Углублённое изучение окружающего мира и природных явлений '.repeat(3);
    const longWeek=Array.from({length:7},()=>Array.from({length:12},(_,i)=>
      'Занятие '+(i+1)+' '+verbose).join(',')).join('\n');
    await page.locator('#f-items').fill(longWeek);
    await page.locator('#f-items').dispatchEvent('change');
    const stats=await page.locator('#paper .schedule-page').evaluateAll(pages=>({
      total:pages.length,
      numbers:pages.flatMap(p=>[...p.querySelectorAll('tbody tr th')].map(th=>Number(th.textContent))),
      sizes:pages.map(p=>p.querySelectorAll('tbody tr').length),
      fits:pages.map(p=>{
        const bottom=p.getBoundingClientRect().bottom-parseFloat(getComputedStyle(p).paddingBottom);
        return p.querySelector('table').getBoundingClientRect().bottom<=bottom+1;
      })
    }));
    assert.ok(stats.total>2,'long timetable should need more than two A4 pages');
    assert.deepEqual(stats.numbers,Array.from({length:12},(_,i)=>i+1),'row order stays intact');
    assert.ok(stats.fits.every(Boolean),'all schedule tables remain within A4');
    assert.ok(stats.sizes.every(n=>n>0&&n<=8),'no empty page or oversized group');
    assert.equal(await page.locator('#paper .schedule-table td').count(),12*7,'all school-day cells remain');
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    const snapshot=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),snapshot,'print does not repaginate');
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),stats.total,'real PDF has the same A4 pages');
    await page.emulateMedia({media:'screen'});
    await page.locator('#f-items').fill('Очень длинное название дополнительного занятия '.repeat(160));
    await page.locator('#f-items').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('даже на отдельный лист'));
    assert.equal(await page.locator('#print').isDisabled(),true,'oversized single row cannot print clipped');
    await page.locator('#reset').click();
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    console.log('PASS adaptive schedule pages, PDF count and overlong row warning');
  }catch(error){
    failed=true;
    console.error('FAIL schedule A4 pagination',error);
    await page.emulateMedia({media:'screen'});
  }

  // Clicking print immediately after typing must flush the latest form value.
  try{
    await page.locator('[data-tab="schedule"]').click();
    const state=await page.evaluate(()=>{
      const input=document.querySelector('#f-items');
      input.value='Новая химия, Новая физика\nНовое чтение, Новая математика';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      window.print=()=>{window.__printedHTML=document.querySelector('#paper').innerHTML;};
      document.querySelector('#print').click();
      return {preview:document.querySelector('#paper').innerHTML,printed:window.__printedHTML};
    });
    assert.ok(state.preview.includes('Новая химия'));
    assert.equal(state.preview,state.printed,'print uses the latest user input');
    console.log('PASS pending input is applied before printing');
  }catch(error){failed=true;console.error('FAIL immediate print update',error);}

  // P0.2: long habit names require additional A4 pages with no lost rows.
  try{
    await page.locator('[data-tab="habits"]').click();
    await page.locator('#f-month').selectOption({label:'Октябрь'});
    await page.locator('#f-year').fill('2026');
    const name='Читать и пересказывать книгу каждый вечер ';
    const longNames=Array.from({length:15},(_,i)=>'Привычка '+(i+1)+': '+name.repeat(15)).join('\n');
    await page.locator('#f-items').fill(longNames);
    await page.locator('#f-items').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelectorAll('#paper .habits-page').length>3);
    const details=await page.locator('#paper .habits-page').evaluateAll(pages=>({
      count:pages.length,
      names:pages.flatMap(p=>[...p.querySelectorAll('tbody th.habit-name')].map(x=>x.textContent)),
      sizes:pages.map(p=>p.querySelectorAll('tbody tr').length),
      fits:pages.map(p=>{
        const bottom=p.getBoundingClientRect().bottom-parseFloat(getComputedStyle(p).paddingBottom);
        return p.querySelector('table.habit').getBoundingClientRect().bottom<=bottom+1;
      }),
      columns:pages.map(p=>p.querySelectorAll('col.habit-day-col').length),
      weekends:pages.map(p=>p.querySelectorAll('thead th.habit-weekend').length)
    }));
    assert.equal(details.names.length,15,'all 15 habits survive pagination');
    assert.deepEqual(details.names,Array.from({length:15},(_,i)=>('Привычка '+(i+1)+': '+name.repeat(15)).trim()),'habit order and text preserved');
    assert.ok(details.fits.every(Boolean),'every habits table fits A4');
    assert.ok(details.sizes.every(n=>n>0&&n<=7),'no empty or overfilled sheets');
    assert.ok(details.columns.every(n=>n===31),'31 date columns present on every sheet');
    assert.ok(details.weekends.every(n=>n===9),'October 2026 weekend markers retained');
    await page.waitForFunction(()=>!document.querySelector('#print').disabled);
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),details.count,'real A4 PDF matches habit page count');
    await page.emulateMedia({media:'screen'});
    await page.locator('#f-items').fill('Очень длинная привычка '.repeat(130));
    await page.locator('#f-items').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('даже для отдельного листа'));
    assert.equal(await page.locator('#print').isDisabled(),true,'unprintably long habit blocks printing');
    await page.locator('#reset').click();
    await page.waitForFunction(()=>!document.querySelector('#print').disabled);
    console.log('PASS long habits content-aware pagination, weekends, A4 PDF and unprintable habit gate');
  }catch(error){
    failed=true;
    console.error('FAIL habits P0.2',error);
    await page.emulateMedia({media:'screen'});
  }

  // Mobile preview scales the A4 page; the print-safety test must scale
  // the inset as well. Test both sides of the true printable boundary.
  try{
    for(const testMode of ['schedule','habits']){
      await page.locator('[data-tab="'+testMode+'"]').click();
      await page.setViewportSize({width:390,height:844});
      await page.waitForFunction(()=>{
        const paper=document.querySelector('#paper');
        return paper&&paper.offsetWidth>0&&paper.getBoundingClientRect().width/paper.offsetWidth<0.8;
      });
      const measured=await page.evaluate(()=>{
        const sheet=document.querySelector('#paper .sheet-page');
        const table=sheet.querySelector('table');
        const rect=sheet.getBoundingClientRect();
        const scale=rect.width/sheet.offsetWidth;
        const padding=parseFloat(getComputedStyle(sheet).paddingBottom)*scale;
        const original=table.style.transform;
        const tableBottom=table.getBoundingClientRect().bottom;
        const fitsAt=offset=>{
          const move=(rect.bottom-padding+offset-tableBottom)/scale;
          table.style.transform='translateY('+move+'px)';
          const fits=scheduleContentFits(sheet);
          updatePrintStatus();
          return {fits,enabled:!document.querySelector('#print').disabled};
        };
        try{
          return {scale,inside:fitsAt(-6),outside:fitsAt(8)};
        }finally{
          table.style.transform=original;
          updatePrintStatus();
        }
      });
      assert.ok(measured.scale<0.8,'A4 preview is scaled on mobile: '+testMode);
      assert.deepEqual(measured.inside,{fits:true,enabled:true},
        'valid '+testMode+' A4 content must remain printable on mobile');
      assert.deepEqual(measured.outside,{fits:false,enabled:false},
        'content below '+testMode+' A4 inner margin must block printing');
      await page.setViewportSize({width:1440,height:900});
    }
    console.log('PASS scaled mobile A4 bounds for schedules and habits');
  }catch(error){
    failed=true;
    console.error('FAIL mobile A4 print margin regression',error);
    await page.setViewportSize({width:1440,height:900});
  }

  // Fixed label sizes and one-page diplomas must refuse content that would be hidden.
  try{
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#f-size').selectOption({label:'Маленькие 40 × 22 мм'});
    await page.locator('#f-name').fill('СверхдлинноеФамилияИмяОтчество'.repeat(9));
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('Текст наклейки обрезается'));
    assert.equal(await page.locator('#print').isDisabled(),true);
    await page.locator('#f-name').fill('Анна');
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    await page.locator('[data-tab="diploma"]').click();
    await page.locator('#f-reason').fill('За достижения и упорство в учёбе! '.repeat(180));
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('Текст грамоты выходит'));
    assert.equal(await page.locator('#print').isDisabled(),true,'truncated diploma cannot be printed');
    await page.locator('#reset').click();
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    console.log('PASS hidden text detection on labels and awards');
  }catch(error){
    failed=true;
    console.error('FAIL fixed-size print overflow P0.2',error);
  }


  // P0.3: A4 overflow checks must catch actual glyphs outside printable margins.
  try{
    await page.locator('[data-tab="cards"]').click();
    const initialCardPages=await page.locator('#paper .sheet-page').count();
    await page.locator('#f-title').fill('Очень длинный заголовок для печати '.repeat(220));
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('Заголовок или подзаголовок'));
    assert.equal(await page.locator('#print').isDisabled(),true,'unprintable page title blocks print');
    await page.locator('#f-title').fill('Слова для повторения');
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    assert.equal(await page.locator('#paper .sheet-page').count(),initialCardPages,'normal title preserves original page count');

    await page.locator('[data-tab="math"]').click();
    await page.evaluate(()=>{
      currentMath.questions[0].text='12345678901234567890 + '.repeat(18)+'1';
      generate();
    });
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('Математическое задание'));
    assert.equal(await page.locator('#print').isDisabled(),true,'unwrapped oversized expression blocks print');
    await page.locator('#reset').click();
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    const ordinaryPages=await page.locator('#paper .math-page').count();
    assert.ok(ordinaryPages>=1,'reset restores ordinary worksheet');
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),ordinaryPages,'default math PDF matches generated A4 pages');
    await page.emulateMedia({media:'screen'});
    console.log('PASS P0.3 printable text margins, title and math expression gates');
  }catch(error){
    failed=true;
    console.error('FAIL P0.3 A4 text margins',error);
    await page.emulateMedia({media:'screen'});
  }


  // M5.1: A4 math bundles preserve content and append answer keys after every lesson.
  try{
    await page.locator('[data-tab="math"]').click();
    await page.locator('#f-grade').selectOption({label:'2 класс'});
    await page.locator('#f-topic').selectOption({label:'Сложение и вычитание'});
    await page.locator('#f-level').selectOption({label:'Со скобками'});
    await page.locator('#f-max').selectOption({label:'100'});
    await page.locator('#f-count').fill('10');
    await page.locator('#f-count').dispatchEvent('change');
    await page.locator('#f-pack').selectOption({label:'5 занятий'});
    await page.waitForFunction(()=>document.querySelectorAll('#paper .math-pack-page').length===5);
    assert.equal(await page.locator('#f-key').inputValue(),'Да','new pack defaults to answer pages');
    assert.equal(await page.locator('#paper .sheet-page').count(),10,'5 lessons and 5 answer pages');
    assert.equal(await page.locator('#paper .math-pack-answers').count(),5);
    const before=await page.locator('#paper .math-pack-page .problems').allTextContents();
    assert.equal(before.length,5);
    await page.locator('#f-density').selectOption({label:'Крупный'});
    assert.deepEqual(await page.locator('#paper .math-pack-page .problems').allTextContents(),before,'density never replaces generated questions');
    await page.locator('#f-density').selectOption({label:'Стандартный'});
    await page.locator('#f-key').selectOption({label:'Нет'});
    assert.equal(await page.locator('#paper .math-pack-answers').count(),0);
    await page.locator('#f-key').selectOption({label:'Да'});
    assert.deepEqual(await page.locator('#paper .math-pack-page .problems').allTextContents(),before,'show answers without regenerating');
    assert.ok((await page.locator('#paper .math-pack-page').first().innerHTML()).includes('Занятие 1 из 5'));
    const snapshot=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),snapshot,'print keeps same snapshots');
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),10,'5-day bundle is 10 physical A4 pages');
    await page.emulateMedia({media:'screen'});
    for(const [name,n] of [['10 занятий',10],['20 занятий',20]]){
      await page.locator('#f-pack').selectOption({label:name});
      await page.waitForFunction(expected=>document.querySelectorAll('#paper .math-pack-page').length===expected,n);
      assert.equal(await page.locator('#paper .math-pack-answers').count(),n);
      assert.equal(await page.locator('#paper .sheet-page').count(),n*2);
      assert.ok((await page.locator('#paper .sheet-page').last().innerText()).includes('Ответы · занятие '+n));
    }
    await page.locator('#reset').click();
    await page.waitForFunction(()=>document.querySelector('#f-pack')?.value==='Один лист');
    assert.equal(await page.locator('#paper .math-pack-page').count(),0,'reset returns to one-sheet mode');
    console.log('PASS math 5/10/20 lessons, answer order, stable questions and real A4 PDF');
  }catch(error){
    failed=true;
    console.error('FAIL M5.1 math booklet',error);
    await page.emulateMedia({media:'screen'});
  }



  // M5.4: curated grade-filtered workbooks produce unchanged, printable A4 pages.
  try{
    await page.locator('[data-tab="math"]').click();
    await page.locator('#reset').click();
    const library=page.locator('#math-library');
    assert.equal(await library.isHidden(),false);
    if(!(await library.evaluate(el=>el.open)))await library.locator('summary').click();
    await page.locator('[data-math-grade="2 класс"]').click();
    assert.equal(await page.locator('#math-library-grid [data-math-kit]').count(),2);
    await page.locator('[data-math-kit="week-grade2"]').click();
    assert.equal(await page.locator('#f-grade').inputValue(),'2 класс');
    assert.equal(await page.locator('#f-pack').inputValue(),'5 занятий');
    assert.equal(await page.locator('#f-key').inputValue(),'Да');
    assert.equal(await page.locator('#f-count').inputValue(),'12');
    assert.equal(await page.locator('#math-library-grid [data-math-kit="week-grade2"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#paper .math-pack-answers').count(),5);
    assert.equal(await page.locator('#print').isDisabled(),false);
    const before=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),before);
    const pages=await page.locator('#paper .sheet-page').count();
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),pages);
    await page.emulateMedia({media:'screen'});
    await page.locator('#starter-grid [data-starter="first"]').click();
    assert.equal(await page.locator('#f-pack').inputValue(),'Один лист');
    assert.equal(await page.locator('#paper .math-pack-page').count(),0);
    assert.equal(await page.locator('#print').isDisabled(),false);
    console.log('PASS M5.4 math workbooks, grade filter, PDF A4 and quick-start reset');
  }catch(error){
    failed=true;
    console.error('FAIL M5.4 math workbooks',error);
    await page.emulateMedia({media:'screen'});
  }

  // M5.2: word problems in "По программе класса", plus older-grade dedicated stories.
  try{
    await page.locator('[data-tab="math"]').click();
    await page.locator('#f-pack').selectOption({label:'Один лист'});
    await page.locator('#f-count').fill('20');
    await page.locator('#f-count').dispatchEvent('change');
    await page.locator('#f-density').selectOption({label:'Стандартный'});
    for(const grade of ['1 класс','2 класс','3 класс','4 класс','5 класс']){
      await page.locator('#f-grade').selectOption({label:grade});
      await page.locator('#f-topic').selectOption({label:'По программе класса'});
      await page.waitForFunction(()=>document.querySelectorAll('#paper .math-word-question').length===4);
      assert.equal(await page.locator('#paper .math-word-question').count(),4,'four stories in '+grade);
      assert.equal(await page.locator('#paper .problems>div').count(),16,'sixteen examples in '+grade);
      assert.equal(await page.locator('#print').isDisabled(),false,'grade-specific mixed A4 fits '+grade);
      const texts=await page.locator('#paper .math-word-text').allTextContents();
      assert.ok(texts.every(t=>t.trim().endsWith('?')));
    }
    await page.locator('#f-grade').selectOption({label:'4 класс'});
    await page.locator('#f-topic').selectOption({label:'Текстовые задачи'});
    await page.locator('#f-count').fill('10');
    await page.locator('#f-count').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelectorAll('#paper .math-word-question').length===10);
    assert.equal(await page.locator('#paper .problems>div').count(),0);
    await page.locator('#f-topic').selectOption({label:'По программе класса'});
    await page.locator('#f-pack').selectOption({label:'5 занятий'});
    await page.waitForFunction(()=>document.querySelectorAll('#paper .math-word-question').length===10);
    assert.equal(await page.locator('#paper .math-pack-answers').count(),5);
    assert.equal(await page.locator('#print').isDisabled(),false,'grade 4 bundle is printable');
    const expected=await page.locator('#paper .sheet-page').count();
    assert.ok(expected>=10,'work and answer pages present');
    const preview=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),preview,'print preserves math questions');
    await page.emulateMedia({media:'print'});
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),expected,'mixed A4 PDF pages');
    await page.emulateMedia({media:'screen'});
    await page.locator('#reset').click();
    console.log('PASS M5.2 curriculum stories and printable grade 4 mixed bundle');
  }catch(error){
    failed=true;console.error('FAIL M5.2 word problems',error);
    await page.emulateMedia({media:'screen'});
  }

  // Tracing guides must print in exactly the same order as the preview.
  try{
    await page.locator('[data-tab="writing"]').click();
    await page.locator('#f-set').selectOption({label:'Цифры 0–9'});
    assert.equal(await page.locator('#paper .writing-row').count(),10);
    assert.equal(await page.locator('#paper .writing-page').count(),2);
    assert.equal(await page.locator('#paper .writing-cell--sample').count(),10);
    assert.equal(await page.locator('#paper .writing-cell--trace').count(),30);
    assert.equal(await page.locator('#paper .writing-cell--blank').count(),20);
    assert.equal(await page.locator('[data-field-id="digit"]').isVisible(),false);
    await page.locator('#f-set').selectOption({label:'Одна цифра'});
    await page.locator('#f-digit').selectOption({label:'7'});
    await page.locator('#f-rows').selectOption({label:'12'});
    assert.equal(await page.locator('#paper .writing-row').count(),12);
    assert.equal(await page.locator('#paper .writing-page').count(),2);
    assert.equal(await page.locator('[data-field-id="digit"]').isVisible(),true);
    assert.equal(await page.locator('[data-field-id="rows"]').isVisible(),true);
    assert.equal(await page.locator('#paper .writing-trace-svg').count(),48);
    const before=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{}});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),before);
    await page.locator('#f-set').selectOption({label:'Элементы письма'});
    await page.locator('#f-element').selectOption({label:'Волны'});
    assert.equal(await page.locator('#paper .writing-row').count(),12);
    assert.ok((await page.locator('#paper .writing-row-caption').first().innerText()).includes('Волны'));
    await page.locator('#f-element').selectOption({label:'Все элементы'});
    assert.equal(await page.locator('#paper .writing-row').count(),6);
    assert.equal(await page.locator('[data-field-id="rows"]').isVisible(),false);
    assert.equal(await page.locator('#print').isDisabled(),false);
    console.log('PASS tracing vectors, form controls and stable print snapshot');
  }catch(error){failed=true;console.error('FAIL handwriting worksheets',error);}


  try{
    await page.locator('[data-tab="writing"]').click();
    assert.deepEqual(await page.locator('#f-set option').allTextContents(),
      ['Цифры 0–9','Одна цифра','Элементы письма']);
    await page.locator('#f-set').selectOption({label:'Цифры 0–9'});
    const note=await page.locator('.writing-quality-notice').innerText();
    assert.ok(note.includes('Буквенные прописи временно сняты'));
    assert.equal(await page.locator('#paper .writing-letter-page').count(),0);
    assert.equal(await page.locator('#paper .writing-row').count(),10);
    await page.locator('#f-set').selectOption({label:'Элементы письма'});
    assert.equal(await page.locator('#paper .writing-row').count(),6);
    console.log('PASS only safe pre-writing exercises remain; retired alphabet is unavailable');
  }catch(error){
    failed=true;
    console.error('FAIL quality gate for handwritten letter exercises',error);
  }


  // Duplex QA: back placement must mirror the correct slot for each binding
  // direction, with identical physical card rectangles and blank trailing slots.
  try{
    await page.locator('[data-tab="cards"]').click();
    const questions=Array.from({length:13},(_,i)=>'Question '+i+' — Answer '+i).join('\n');
    await page.locator('#f-items').fill(questions);
    await page.locator('#f-items').dispatchEvent('change');
    await page.locator('#f-sides').selectOption({label:'Двусторонняя'});
    assert.equal(await page.locator('[data-field-id="flip"]').isVisible(),true);
    for(const [size,cols,rows] of [
      ['Стандартные · 8 на листе',2,4],
      ['Крупные · 4 на листе',2,2],
      ['Компактные · 12 на листе',3,4]
    ]){
      const perPage=cols*rows;
      await page.locator('#f-size').selectOption({label:size});
      for(const flip of ['По длинному краю','По короткому краю']){
        await page.locator('#f-flip').selectOption({label:flip});
        await page.emulateMedia({media:'print'});
        const result=await page.locator('#paper .cards-page').evaluateAll((sheets,{cols,rows,flip})=>{
          if(sheets.length%2!==0)return {error:'odd number of sheets'};
          const pairs=[];
          for(let i=0;i<sheets.length;i+=2){
            const front=sheets[i],back=sheets[i+1];
            if(!front.classList.contains('cards-page--front')||
               !back.classList.contains('cards-page--back'))return {error:'page ordering'};
            const read=(sheet)=>[...sheet.querySelectorAll('.flashcard')].map(card=>{
              const outer=sheet.getBoundingClientRect(),rect=card.getBoundingClientRect();
              return {
                index:Number(card.dataset.cardIndex??-1),
                x:Math.round((rect.left-outer.left)*10)/10,
                y:Math.round((rect.top-outer.top)*10)/10,
                width:Math.round(rect.width*10)/10,
                height:Math.round(rect.height*10)/10,
                overflow:card.scrollWidth>card.clientWidth+3||
                  card.scrollHeight>card.clientHeight+3
              };
            });
            const a=read(front),b=read(back);
            if(a.length!==cols*rows||b.length!==cols*rows)return {error:'wrong grid'};
            for(let slot=0;slot<a.length;slot++){
              const r=Math.floor(slot/cols),c=slot%cols;
              const mirror=flip==='По длинному краю'?r*cols+(cols-1-c):
                (rows-1-r)*cols+c;
              if(b[slot].index!==a[mirror].index)return {error:'wrong answer slot '+slot};
              if(Math.abs(b[slot].x-a[slot].x)>1||
                 Math.abs(b[slot].y-a[slot].y)>1||
                 Math.abs(b[slot].width-a[slot].width)>1||
                 Math.abs(b[slot].height-a[slot].height)>1)return {error:'front/back geometry mismatch'};
              if(a[slot].overflow||b[slot].overflow)return {error:'card content overflow'};
            }
            pairs.push({front:a.map(x=>x.index),back:b.map(x=>x.index)});
          }
          return {pairs};
        },{cols,rows,flip});
        assert.ok(!result.error,JSON.stringify({size,flip,result}));
        assert.equal(result.pairs.length,Math.ceil(13/perPage));
        await page.emulateMedia({media:'screen'});
      }
    }
    await page.locator('#f-sides').selectOption({label:'Односторонняя'});
    assert.equal(await page.locator('[data-field-id="flip"]').isVisible(),false);
    console.log('PASS duplex mirror, front/back geometry and single-sided fallback');
  }catch(error){
    failed=true;
    console.error('FAIL two-sided flashcard alignment',error);
    await page.emulateMedia({media:'screen'});
  }

  // Resizing a worksheet must never regenerate questions or change the answer key.
  try{
    await page.locator('[data-tab="math"]').click();
    await page.locator('#f-grade').selectOption({label:'1 класс'});
    await page.locator('#f-topic').selectOption({label:'По программе класса'});
    await page.locator('#f-level').selectOption({label:'Простые'});
    await page.locator('#f-count').fill('40');
    await page.locator('#f-count').dispatchEvent('change');
    await page.locator('#f-key').selectOption({label:'Да'});
    await page.locator('#f-density').selectOption({label:'Стандартный'});
    const before=await page.locator('#paper .problems>div').allTextContents();
    const answerKey=await page.locator('#paper .answer-grid span').allTextContents();
    const wordCount=await page.locator('#paper .math-word-question').count();
    assert.equal(before.length+wordCount,40,'40 numbered tasks including stories');
    assert.equal(wordCount,6,'six stories in a 40-task mixed worksheet');
    for(const [density,expected] of [['Крупный',5],['Компактный',3],['Стандартный',3]]){
      await page.locator('#f-density').selectOption({label:density});
      assert.deepEqual(await page.locator('#paper .problems>div').allTextContents(),before);
      assert.deepEqual(await page.locator('#paper .answer-grid span').allTextContents(),answerKey);
      assert.equal(await page.locator('#paper .math-page').count(),expected);
      assert.equal(await page.locator('#print').isDisabled(),false);
    }
    await page.locator('#regenerate').click();
    assert.notDeepEqual(await page.locator('#paper .problems>div').allTextContents(),before,
      'new exercises button should replace the worksheet');
    console.log('PASS math density updates pages but preserves questions and answer key');
  }catch(error){
    failed=true;
    console.error('FAIL math density interactions',error);
  }


  // Real A4 PDF and print geometry for long formulas plus incomplete last pages.
  try{
    await page.locator('[data-tab="math"]').click();
    for(const [density,count,perPage] of [
      ['Крупный',13,12],['Стандартный',21,16],['Компактный',31,20]
    ]){
      await page.evaluate(({density,count})=>{
        const questions=Array.from({length:count},(_,i)=>({
          text:(i+1)+' × (100 − 99) + 0',answer:i+1
        }));
        const values={grade:'4 класс',topic:'Порядок действий',
          density,count:String(count),key:'Да',max:'100'};
        const escape=value=>String(value).replace(/[&<>"]/g,ch=>({
          '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'
        }[ch]));
        document.querySelector('#paper').innerHTML=renderSheet('math',
          key=>values[key]??'',escape,value=>String(value).split(/\r?\n/),
          (value,max)=>Math.max(1,Math.min(max,Number(value)||1)),
          {topic:'Порядок действий',questions});
      },{density,count});
      await page.emulateMedia({media:'print'});
      const info=await page.evaluate(()=>{
        const pages=[...document.querySelectorAll('#paper .math-page')];
        const rows=[...document.querySelectorAll('#paper .math-page .problems>div')];
        const status=rows.map(row=>{
          const line=row.querySelector('.math-answer-line').getBoundingClientRect();
          const range=document.createRange();
          range.selectNodeContents(row.firstChild);
          const textRects=[...range.getClientRects()];
          const rowRect=row.getBoundingClientRect();
          const pageRect=row.closest('.sheet-page').getBoundingClientRect();
          return {
            overflow:row.scrollWidth>row.clientWidth+2||line.right>rowRect.right+2,
            wrapped:textRects.length!==1,
            aligned:textRects.length===1&&Math.abs(line.top-textRects[0].top)<18,
            clipped:rowRect.bottom>pageRect.bottom-15||rowRect.right>pageRect.right-15
          };
        });
        return {pages:pages.length,rows:rows.length,status,
          wide:pages.map(p=>p.classList.contains('math-page--wide'))};
      });
      assert.equal(info.pages,Math.ceil(count/perPage));
      assert.equal(info.rows,count);
      assert.ok(info.status.every(row=>!row.overflow&&!row.wrapped&&row.aligned&&!row.clipped),
        'print expression/answer alignment: '+density+' '+JSON.stringify(info.status));
      if(density!=='Крупный')assert.ok(info.wide.every(Boolean));
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      const pdfInfo=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
      assert.equal(Number(pdfInfo.match(/^Pages:\s+(\d+)/m)?.[1]),Math.ceil(count/perPage)+1);
      await captureVisual('math-long-'+({Крупный:'large',Стандартный:'standard',Компактный:'compact'}[density]),'Long maths '+density,page,pdf,
        Math.ceil(count/perPage)+1);
      await page.emulateMedia({media:'screen'});
      console.log('PASS long formulas and incomplete last page:',density,count);
    }
  }catch(error){
    failed=true;
    console.error('FAIL long formula print geometry',error);
    await page.emulateMedia({media:'screen'});
  }

  // A class change must offer only topics appropriate for that grade.
  try{
    await page.locator('[data-tab="math"]').click();
    await page.locator('#f-grade').selectOption({label:'1 класс'});
    const firstGrade=await page.locator('#f-topic option').allTextContents();
    assert.ok(firstGrade.includes('Пропущенное число'));
    assert.ok(!firstGrade.includes('Таблица умножения'));
    await page.locator('#f-grade').selectOption({label:'3 класс'});
    const thirdGrade=await page.locator('#f-topic option').allTextContents();
    assert.ok(thirdGrade.includes('Таблица умножения'));
    assert.equal(await page.locator('#f-topic').inputValue(),'По программе класса');
    await page.locator('#f-topic').selectOption({label:'Деление без остатка'});
    await page.locator('#f-count').fill('40');
    await page.locator('#f-count').dispatchEvent('change');
    assert.ok((await page.locator('#paper').innerText()).includes(' : '),'division appears in grade 3 preview');
    const snapshot=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>{window.print=()=>{}});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),snapshot,'printing never changes selected math questions');
    console.log('PASS grade-specific topic selector, division and print stability');
  }catch(error){failed=true;console.error('FAIL grade-specific math picker',error);}


  // Foundational topics exist only in grades 1–2 and support printable signs.
  try{
    await page.locator('[data-tab="math"]').click();
    for(const [grade,max] of [['1 класс','10'],['2 класс','20']]){
      await page.locator('#f-grade').selectOption({label:grade});
      const available=await page.locator('#f-topic option').allTextContents();
      assert.ok(available.includes('Сравнение чисел')&&available.includes('Состав числа'));
      await page.locator('#f-max').selectOption({label:max});
      for(const topic of ['Сравнение чисел','Состав числа']){
        await page.locator('#f-topic').selectOption({label:topic});
        await page.locator('#f-count').fill('20');
        await page.locator('#f-count').dispatchEvent('change');
        await page.locator('#f-key').selectOption({label:'Да'});
        assert.equal(await page.locator('[data-field-id="level"]').isVisible(),false);
        assert.equal(await page.locator('#paper .problems>div').count(),20);
        assert.equal(await page.locator('#paper .answer-grid span').count(),20);
        if(topic==='Сравнение чисел'){
          assert.equal(await page.locator('#paper .math-comparison').count(),20);
          const answers=await page.locator('#paper .answer-grid span').allTextContents();
          assert.ok(['<','>','='].every(sign=>answers.some(x=>x.includes(sign))));
          const accessible=await page.locator('#paper .math-comparison').evaluateAll(
            rows=>rows.every(row=>row.querySelector('[aria-label="Место для знака сравнения"]')));
          assert.equal(accessible,true);
        }else{
          assert.ok((await page.locator('#paper .problems>div').allTextContents()).every(x=>
            /\d+ = /.test(x)));
        }
        const before=await page.locator('#paper .answer-grid span').allTextContents();
        await page.locator('#f-density').selectOption({label:'Компактный'});
        assert.deepEqual(await page.locator('#paper .answer-grid span').allTextContents(),before,
          'density cannot change answers');
        const printed=await page.locator('#paper').innerHTML();
        await page.evaluate(()=>window.print=()=>{});
        await page.locator('#print').click();
        assert.equal(await page.locator('#paper').innerHTML(),printed);
        assert.equal(await page.locator('#print').isDisabled(),false);
      }
    }
    await page.locator('#f-grade').selectOption({label:'3 класс'});
    assert.ok(!(await page.locator('#f-topic option').allTextContents()).includes('Сравнение чисел'));
    assert.equal(await page.locator('[data-field-id="level"]').isVisible(),true);
    console.log('PASS foundational topics, answer keys and grade-specific visibility');
  }catch(error){
    failed=true;
    console.error('FAIL foundational math topic interactions',error);
  }


  // Word problems: preserve stories and solution keys through density changes.
  try{
    await page.locator('[data-tab="math"]').click();
    for(const grade of ['1 класс','2 класс']){
      await page.locator('#f-grade').selectOption({label:grade});
      assert.ok((await page.locator('#f-topic option').allTextContents()).includes('Текстовые задачи'));
      await page.locator('#f-topic').selectOption({label:'Текстовые задачи'});
      await page.locator('#f-count').fill('20');
      await page.locator('#f-count').dispatchEvent('change');
      await page.locator('#f-key').selectOption({label:'Да'});
      assert.equal(await page.locator('[data-field-id="level"]').isVisible(),false);
      const before=await page.locator('#paper .math-word-text').allTextContents();
      const answers=await page.locator('#paper .math-word-answer-grid span').allTextContents();
      assert.equal(before.length,20);
      assert.equal(answers.length,20);
      assert.ok(answers.every(a=>/\d+ [+\u2212] \d+ = \d+/.test(a)));
      for(const [density,pages] of [['Крупный',5],['Стандартный',4],['Компактный',3]]){
        await page.locator('#f-density').selectOption({label:density});
        assert.equal(await page.locator('#paper .math-word-page').count(),pages);
        assert.deepEqual(await page.locator('#paper .math-word-text').allTextContents(),before);
        assert.deepEqual(await page.locator('#paper .math-word-answer-grid span').allTextContents(),answers);
        assert.equal(await page.locator('#paper .math-word-solution-line').count(),20);
        assert.equal(await page.locator('#paper .math-word-response').count(),20);
        await page.emulateMedia({media:'print'});
        const clipped=await page.locator('#paper .math-word-page').evaluateAll(sheets=>sheets.some(sheet=>{
          const rect=sheet.getBoundingClientRect();
          return [...sheet.querySelectorAll('.math-word-question')].some(q=>{
            const r=q.getBoundingClientRect();
            return r.bottom>rect.bottom-20||r.right>rect.right-20||q.scrollWidth>q.clientWidth+2;
          });
        }));
        assert.equal(clipped,false,'word problems inside A4');
        await page.emulateMedia({media:'screen'});
      }
      await page.evaluate(()=>window.print=()=>{});
      const preview=await page.locator('#paper').innerHTML();
      await page.locator('#print').click();
      assert.equal(await page.locator('#paper').innerHTML(),preview);
    }
    await page.locator('#f-grade').selectOption({label:'3 класс'});
    assert.ok((await page.locator('#f-topic option').allTextContents()).includes('Текстовые задачи'),
      'third grade now supports dedicated word problems');
    console.log('PASS new story worksheets and stable answer keys');
  }catch(error){
    failed=true;
    console.error('FAIL word problems',error);
    await page.emulateMedia({media:'screen'});
  }

  // Redesign QA: real A4 paper, three sizes and representative Russian names.
  try{
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#reset').click();
    const inputs=[['name','Худякова Наталья'],['subtitle','Тетрадь']];
    for(const [key,value] of inputs){
      await page.locator('#f-'+key).fill(value);
      await page.locator('#f-'+key).dispatchEvent('change');
    }
    await page.locator('#f-layout').selectOption({label:'Школьный'});
    for(const [size,name,expectedWidth,expectedHeight] of [
      ['Стандартные 54 × 38 мм','Худякова Наталья',54,38],
      ['Маленькие 40 × 22 мм','Анна',40,22],
      ['Крупные 80 × 48 мм','Худякова Наталья',80,48]
    ]){
      await page.locator('#f-name').fill(name);
      await page.locator('#f-name').dispatchEvent('change');
      await page.locator('#f-size').selectOption({label:size});
      await page.locator('#f-count').fill('1');
      await page.locator('#f-count').dispatchEvent('change');
      // Let the 240 ms debounced live preview finish before switching print media.
      await page.waitForFunction(({name,size})=>{
        const label=document.querySelector('#paper .labels--school article');
        return label && label.querySelector('b')?.textContent===name &&
          document.querySelector('#paper .labels article')===label &&
          document.querySelectorAll('#paper .labels article').length===1 &&
          document.querySelector('#f-size').value===size &&
          !document.querySelector('#print').disabled;
      },{name,size});
      await page.waitForTimeout(320);
      await page.emulateMedia({media:'print'});
      const measurements=await page.evaluate(()=>{
        const el=document.querySelector('#paper .sheet-page .labels--school article');
        if(!el)throw new Error('school label missing in print media');
        const article=el.getBoundingClientRect();
        const name=el.querySelector('b');
        const subtitle=el.querySelector('small');
        const items=[name,subtitle].map(x=>{
          const rect=x.getBoundingClientRect();
          return {text:x.textContent,left:rect.left-article.left,right:article.right-rect.right,
            top:rect.top-article.top,bottom:article.bottom-rect.bottom};
        });
        const css=getComputedStyle(el);
        return {width:article.width,height:article.height,border:css.borderTopStyle,bg:css.backgroundColor,
          hasDecorativeMark:!!el.querySelector('.label-mark'),
          stripe:getComputedStyle(el,'::before').content,
          overflow:el.scrollHeight-el.clientHeight,items};
      });
      assert.ok(Math.abs(measurements.width-expectedWidth*96/25.4)<2,'exact label width '+JSON.stringify(measurements));
      assert.ok(Math.abs(measurements.height-expectedHeight*96/25.4)<2,'exact label height '+JSON.stringify(measurements));
      assert.equal(measurements.border,'solid','school label uses clean solid border');
      assert.equal(measurements.hasDecorativeMark,false,'no redundant label heading');
      assert.equal(measurements.stripe,'none','no unnecessary top stripe');
      assert.equal(measurements.items[0].text,name,'name is the first and primary element');
      assert.equal(measurements.items[1].text,'Тетрадь','caption remains legible');
      for(const item of measurements.items){
        assert.ok(item.left>=-2&&item.right>=-2&&item.top>=-2&&item.bottom>=-2,
          'school label element must fit '+JSON.stringify(measurements));
      }
      assert.ok(measurements.overflow<=2,'school label content does not overflow');
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
      assert.match(info,/Pages:\s+1/,'single print page for one school label');
      await mkdir('artifacts/ui',{recursive:true});
      const tag=expectedWidth+'x'+expectedHeight;
      await page.locator('#paper .labels--school article').first().screenshot({
        path:'artifacts/ui/school-label-'+tag+'.png',animations:'disabled'
      });
      if(expectedWidth===54)await page.locator('.sheet-page').first().screenshot({
        path:'artifacts/ui/school-labels-a4.png',animations:'disabled'
      });
      await page.emulateMedia({media:'screen'});
      console.log('PASS redesigned school label',size,'and A4 PDF');
    }
  }catch(error){
    failed=true;
    console.error('FAIL school label redesign',error);
    await page.emulateMedia({media:'screen'});
  }

  // Visual control regression: native dropdown arrow is replaced, focus stays visible.
  try {
    await page.locator('[data-tab="labels"]').click();
    const select=page.locator('#f-layout');
    const checkSelects=async()=>{
      const styles=await page.locator('#fields select').evaluateAll(elements=>elements.map(el=>{
        const css=getComputedStyle(el),rect=el.getBoundingClientRect();
        return {appearance:css.appearance,image:css.backgroundImage,padding:parseFloat(css.paddingRight),width:rect.width,right:rect.right};
      }));
      assert.equal(styles.length,5,'labels have five custom dropdowns');
      for(const item of styles){
        assert.equal(item.appearance,'none','hide platform-native arrow');
        assert.ok(item.image.includes('data:image/svg+xml'),'SVG chevron is visible');
        assert.ok(item.padding>=40,'text cannot collide with the arrow');
        assert.ok(item.right<=page.viewportSize().width+3,'dropdown must fit the viewport');
      }
    };
    await checkSelects();
    await select.focus();
    assert.ok((await select.evaluate(el=>getComputedStyle(el).backgroundImage)).includes('data:image/svg+xml'),'focused dropdown keeps its chevron');
    await select.selectOption({label:'Нежный'});
    assert.equal(await select.inputValue(),'Нежный','styled select stays keyboard/browser-operable');
    await mkdir('artifacts/ui',{recursive:true});
    await page.locator('#fields').screenshot({path:'artifacts/ui/selects-desktop.png',animations:'disabled'});
    await page.setViewportSize({width:390,height:844});
    await checkSelects();
    await page.locator('#fields').screenshot({path:'artifacts/ui/selects-mobile.png',animations:'disabled'});
    await page.setViewportSize({width:1440,height:900});
    console.log('PASS custom select chevrons at desktop/mobile widths, focus and interaction');
  }catch(error){
    failed=true;
    console.error('FAIL select styling',error);
    await page.setViewportSize({width:1440,height:900});
  }
  // Editor UX: preview must update while typing and printing must refuse clipped text.
  try{
    await page.locator('[data-tab="cards"]').click();
    await page.locator('#f-items').fill(['кот — cat','собака — dog','дом — house','окно — window'].join('\n'));
    await page.waitForFunction(()=>document.querySelectorAll('#paper .cards article[data-card-index]').length===4);
    assert.equal(await page.locator('#paper .cards article[data-card-index]').count(),4,'live card preview (ignores alignment placeholders)');

    await page.locator('#f-items').fill(Array.from({length:41},(_,i)=>'Слово '+i+' — перевод').join('\n'));
    await page.waitForFunction(()=>document.querySelector('#print').disabled===true);
    assert.match(await page.locator('#print-status').innerText(),/40 карточек/,'warn before truncating entries');
    await page.locator('#f-items').fill('');
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('хотя бы одну карточку'));
    assert.equal(await page.locator('#print').isDisabled(),true,'empty deck blocks printing');
    assert.match(await page.locator('#print-status').innerText(),/хотя бы одну карточку/);
    await page.locator('#f-items').fill('cat\nfox — лиса');
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('Строка 1'));
    assert.equal(await page.locator('#print').isDisabled(),true,'missing answer blocks print');
    await page.locator('#f-size').selectOption({label:'Компактные · 12 на листе'});
    await page.locator('#f-items').fill('cat — '+('слово '.repeat(11)));
    await page.waitForFunction(()=>document.querySelector('#print-status').textContent.includes('слишком длинный'));
    assert.equal(await page.locator('#print').isDisabled(),true,'compact overlong card blocks print');
    await page.locator('#f-size').selectOption({label:'Стандартные · 8 на листе'});
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    await page.locator('[data-starter="seasons"]').click();
    assert.equal(await page.locator('#paper .cards article[data-card-index]').count(),8);
    assert.equal(await page.locator('#print').isDisabled(),false);
    await page.locator('[data-starter="classroom"]').click();
    assert.match(await page.locator('#f-items').inputValue(),/notebook/);
    await page.locator('[data-starter="nature"]').click();
    assert.match(await page.locator('#f-items').inputValue(),/forest/);
    await page.locator('#reset').click();
    assert.equal(await page.locator('#f-items').inputValue(),'cat — кошка\ndog — собака\nsun — солнце','reset restores defaults');
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);

    await page.locator('[data-tab="labels"]').click();
    await page.locator('#f-name').fill('ОченьДлинноеИмя'.repeat(80));
    await page.locator('#print').focus();
    await page.waitForFunction(()=>document.querySelector('#print').disabled===true);
    assert.match(await page.locator('#print-status').innerText(),/не помещается/,'warn about physically clipped text');
    await page.locator('#reset').click();
    await page.waitForFunction(()=>document.querySelector('#print').disabled===false);
    console.log('PASS live editor, limits, clipping warning and reset');
    // Quick starts apply curated content without replacing personal data.
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#f-name').fill('Мария Соколова');
    await page.locator('#f-name').dispatchEvent('change');
    await page.locator('[data-starter="stationery"]').click();
    assert.equal(await page.locator('#f-name').inputValue(),'Мария Соколова','name must survive preset');
    assert.equal(await page.locator('#f-size').inputValue(),'Маленькие 40 × 22 мм');
    assert.equal(await page.locator('#paper .labels article').count(),32);
    assert.equal(await page.locator('#paper .sheet-page').count(),1);
    assert.match(await page.locator('#starter-status').innerText(),/Для мелочей/);
    assert.equal(await page.locator('[data-starter="stationery"]').getAttribute('aria-pressed'),'true');
    await page.locator('#f-subtitle').fill('Индивидуальная подпись');
    await page.waitForFunction(()=>document.querySelector('[data-starter="stationery"]').getAttribute('aria-pressed')==='false');
    await page.locator('[data-tab="diploma"]').click();
    await page.locator('#f-name').fill('Алексей Соколов');
    await page.locator('#f-issuer').fill('Мария Петровна');
    await page.locator('#f-issuer').dispatchEvent('change');
    await page.locator('[data-starter="reader"]').click();
    assert.equal(await page.locator('#f-name').inputValue(),'Алексей Соколов');
    assert.equal(await page.locator('#f-issuer').inputValue(),'Мария Петровна');
    assert.match(await page.locator('.diploma .award-reason').innerText(),/любовь к чтению/);
    console.log('PASS 18 starter kits present, instant application and private field preservation');
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('#starter-grid .starter-card').count(),4,'mobile starter kit cards');
    assert.equal(await page.locator('#nav-preview').isVisible(),true,'mobile navigation should be visible');
    await page.locator('#nav-preview').click();
    await page.waitForFunction(()=>document.querySelector('#print-preview').getBoundingClientRect().top<130);
    await page.locator('#nav-settings').click();
    await page.waitForFunction(()=>document.querySelector('#editor-controls').getBoundingClientRect().top<130);
    console.log('PASS mobile editor to preview navigation');
    await page.locator('[data-tab="habits"]').click();
    await page.waitForFunction(()=>{
      const p=document.querySelector('#paper');
      return p && p.getBoundingClientRect().width<390;
    });
    const mobile=await page.evaluate(()=>{
      const paper=document.querySelector('#paper').getBoundingClientRect();
      const box=document.querySelector('.scroll').getBoundingClientRect();
      return {left:paper.left,right:paper.right,boxLeft:box.left,boxRight:box.right,documentWidth:document.documentElement.scrollWidth,viewport:window.innerWidth};
    });
    assert.ok(mobile.left>=mobile.boxLeft-3 && mobile.right<=mobile.boxRight+3,'A4 preview should fit narrow screen '+JSON.stringify(mobile));
    assert.ok(mobile.documentWidth<=mobile.viewport+3,'no mobile horizontal page scrolling '+JSON.stringify(mobile));
    await page.setViewportSize({width:1440,height:900});
    console.log('PASS mobile A4 preview at 390px');
    // Catalog discovery: featured, filters, search, quick-open and mobile layout.
    assert.equal(await page.locator('#catalog-grid [data-template]').count(),7,'seven featured catalog cards');
    await page.locator('#catalog-more').click();
    assert.equal(await page.locator('#catalog-grid [data-template]').count(),42,'all 42 kits visible after expansion');
    await page.locator('#catalog-search').fill('чтение');
    assert.ok(await page.locator('#catalog-grid [data-template]').count()>0,'catalog finds reading kits');
    await page.locator('#catalog-filters [data-category="habits"]').click();
    const visibleModes=await page.locator('#catalog-grid [data-template]').evaluateAll(cards=>cards.map(x=>x.dataset.mode));
    assert.ok(visibleModes.length>0 && visibleModes.every(x=>x==='habits'),'category filter narrows to habits');
    await page.locator('#catalog-search').fill('несуществующийнабор12345');
    assert.equal(await page.locator('#catalog-grid [data-template]').count(),0,'empty search');
    assert.equal(await page.locator('#catalog-empty').isVisible(),true,'empty state is visible');
    await page.locator('#catalog-search').fill('');
    await page.locator('#catalog-filters [data-category="all"]').click();
    await page.locator('#catalog-more').click();
    await page.locator('#catalog-grid [data-template="greetings"]').click();
    assert.equal(await page.locator('[data-tab="cards"]').getAttribute('aria-current'),'true','catalog opens cards editor');
    assert.match(await page.locator('#f-items').inputValue(),/Hello!/);
    assert.equal(await page.locator('#paper .cards article[data-card-index]').count(),8,'catalog kit generates cards');
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#f-name').fill('Тестовое имя');
    await page.locator('#f-name').dispatchEvent('change');
    await page.locator('#catalog-filters [data-category="labels"]').click();
    await page.locator('#catalog-grid [data-template="art"]').click();
    assert.equal(await page.locator('#f-name').inputValue(),'Тестовое имя','catalog keeps a typed personal name');
    await page.setViewportSize({width:390,height:844});
    const width=await page.evaluate(()=>({content:document.documentElement.scrollWidth,viewport:window.innerWidth}));
    assert.ok(width.content<=width.viewport+3,'catalog should not cause mobile horizontal overflow '+JSON.stringify(width));
    assert.equal(await page.locator('#catalog-grid [data-template]').count(),5,'five filtered labels at narrow viewport');
    await page.setViewportSize({width:1440,height:900});
    console.log('PASS searchable template catalog, one-click editing and mobile layout');
    // The saved-set control belongs after the editable fields, not above them.
    const compact=await page.evaluate(()=>{
      const fields=document.querySelector('#fields').getBoundingClientRect();
      const saved=document.querySelector('#saved-section').getBoundingClientRect();
      const summary=document.querySelector('#saved-section summary').getBoundingClientRect();
      const actions=document.querySelector('.actions').getBoundingClientRect();
      return {fieldsBottom:fields.bottom,savedTop:saved.top,summaryHeight:summary.height,actionsTop:actions.top,
        sectionWidth:saved.width,editorWidth:document.querySelector('.editor-panel').clientWidth};
    });
    assert.ok(compact.savedTop>=compact.fieldsBottom-2,'saved control should follow settings '+JSON.stringify(compact));
    assert.ok(compact.savedTop<compact.actionsTop,'saved control should precede print actions');
    assert.ok(compact.summaryHeight<=70,'collapsed saved control should stay compact '+JSON.stringify(compact));
    assert.ok(compact.sectionWidth<=compact.editorWidth,'saved control must fit editor');
    assert.equal(await page.locator('#saved-count').isVisible(),false,'hide distracting zero counter');
    assert.match(await page.locator('#saved-hint').innerText(),/Сохранить текущие настройки/);
    const chevron=page.locator('#saved-section .saved-chevron');
    assert.equal(await chevron.innerText(),'','saved arrow is a decorative SVG, not a text glyph');
    const collapsedArrow=await chevron.evaluate(el=>{
      const css=getComputedStyle(el);
      return {image:css.backgroundImage,width:parseFloat(css.width),height:parseFloat(css.height),transform:css.transform};
    });
    assert.ok(collapsedArrow.image.includes('data:image/svg+xml'),'saved arrow uses same SVG as selects');
    assert.equal(collapsedArrow.width,16);
    assert.equal(collapsedArrow.height,16);
    const alignedArrow=await page.evaluate(()=>{
      const select=document.querySelector('#f-size').getBoundingClientRect();
      const arrow=document.querySelector('.saved-chevron').getBoundingClientRect();
      return {selectCenterX:select.right-23,arrowCenterX:arrow.left+arrow.width/2,
        gridColumn:getComputedStyle(document.querySelector('.saved-chevron')).gridColumnStart};
    });
    assert.equal(alignedArrow.gridColumn,'4','saved arrow must use final grid column even with hidden count');
    assert.ok(Math.abs(alignedArrow.selectCenterX-alignedArrow.arrowCenterX)<=1.5,
      'saved arrow and dropdown arrow must align horizontally '+JSON.stringify(alignedArrow));
    await mkdir('artifacts/ui',{recursive:true});
    await page.locator('#saved-section').screenshot({path:'artifacts/ui/saved-collapsed-desktop.png',animations:'disabled'});
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('#saved-section').isVisible(),false,'saved UI stays off the printable A4 page');
    await page.emulateMedia({media:'screen'});

    // Named projects persist across reload and switch generators without losing custom inputs.
    await page.locator('#saved-section summary').click();
    await page.waitForFunction(()=>{
      const arrow=document.querySelector('#saved-section .saved-chevron');
      return getComputedStyle(arrow).transform==='matrix(-1, 0, 0, -1, 0, 0)';
    });
    await page.locator('#saved-name').fill('Ярлыки семьи');
    await page.locator('#saved-save').click();
    assert.equal(await page.locator('.saved-item').count(),1,'first personal project');
    assert.equal(await page.locator('#saved-count').isVisible(),true,'counter shown when nonempty');
    assert.equal(await page.locator('#saved-count').innerText(),'1');
    const filledAlignment=await page.evaluate(()=>{
      const select=document.querySelector('#f-size').getBoundingClientRect();
      const arrow=document.querySelector('.saved-chevron').getBoundingClientRect();
      return Math.abs((select.right-23)-(arrow.left+arrow.width/2));
    });
    assert.ok(filledAlignment<=1.5,'saved arrow stays aligned when count is visible');
    await page.locator('#saved-section').screenshot({path:'artifacts/ui/saved-expanded-desktop.png',animations:'disabled'});
    assert.match(await page.locator('#saved-status').innerText(),/сохранён/);

    await page.locator('[data-tab="math"]').click();
    await page.locator('#f-count').fill('14');
    await page.locator('#saved-name').fill('Математика на неделю');
    await page.locator('#saved-save').click();
    assert.equal(await page.locator('.saved-item').count(),2,'projects from different generators');

    await page.reload();
    await page.locator('#saved-section summary').click();
    assert.equal(await page.locator('.saved-item').count(),2,'projects survive reload');
    await page.locator('.saved-item').filter({hasText:'Ярлыки семьи'}).locator('.saved-open').click();
    assert.equal(await page.locator('[data-tab="labels"]').getAttribute('aria-current'),'true','saved set restores generator');
    assert.equal(await page.locator('#f-name').inputValue(),'Тестовое имя','saved personal label is restored');
    assert.equal(await page.locator('#f-subtitle').inputValue(),'Творчество','saved subtitle is restored');
    assert.equal(await page.locator('#print').isDisabled(),false,'saved set prints correctly');
    const beforeSavedPrint=await page.locator('#paper').innerHTML();
    await page.evaluate(()=>window.print=()=>{});
    await page.locator('#print').click();
    assert.equal(await page.locator('#paper').innerHTML(),beforeSavedPrint,'printing saved project must not regenerate content');

    const removal=page.locator('.saved-item').filter({hasText:'Ярлыки семьи'}).locator('.saved-remove');
    page.once('dialog',dialog=>dialog.dismiss());
    await removal.click();
    assert.equal(await page.locator('.saved-item').count(),2,'cancel deletion leaves project untouched');
    page.once('dialog',dialog=>dialog.accept());
    await removal.click();
    assert.equal(await page.locator('.saved-item').count(),1,'confirmed deletion removes only chosen project');

    await page.locator('#saved-name').fill('<img src=x onerror=alert(1)>');
    await page.locator('#saved-save').click();
    assert.equal(await page.locator('.saved-item').count(),2);
    assert.equal(await page.locator('#saved-list img').count(),0,'project names are HTML-escaped');

    await page.setViewportSize({width:390,height:844});
    const savedWidth=await page.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:window.innerWidth}));
    assert.ok(savedWidth.body<=savedWidth.viewport+3,'saved-set list must fit mobile viewport '+JSON.stringify(savedWidth));
    const mobileAlignment=await page.evaluate(()=>{
      const select=document.querySelector('#f-size').getBoundingClientRect();
      const arrow=document.querySelector('.saved-chevron').getBoundingClientRect();
      return Math.abs((select.right-23)-(arrow.left+arrow.width/2));
    });
    assert.ok(mobileAlignment<=1.5,'saved arrow and dropdown must align at 390px: '+mobileAlignment);
    const mobileBox=await page.locator('#saved-section').boundingBox();
    assert.ok(mobileBox && mobileBox.width<=390,'mobile saved panel fits viewport');
    await page.locator('#saved-section').screenshot({path:'artifacts/ui/saved-expanded-mobile.png',animations:'disabled'});
    await page.setViewportSize({width:1440,height:900});
    console.log('PASS saved projects: persistence, restoration, printing, deletion, escaping and mobile');
  }catch(error){
    failed=true;
    console.error('FAIL editor usability',error);
  }
  // School kit: selection, per-subject counts, custom entry, persistence and PDF.
  try{
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#reset').click();
    await page.locator('#f-name').fill('Мария Соколова');
    await page.locator('#f-name').dispatchEvent('change');
    await page.locator('#f-kit').selectOption({label:'Школьный комплект'});
    assert.equal(await page.locator('[data-field-id="subjects"]').isVisible(),true);
    assert.equal(await page.locator('[data-field-id="count"]').isVisible(),false);
    assert.equal(await page.locator('[data-field-id="subtitle"]').isVisible(),false);
    assert.equal(await page.locator('#school-subject-list .school-subject-row').count(),10);
    assert.equal(await page.locator('#paper .labels article').count(),12,'default kit makes 12 stickers');
    const row=title=>page.locator('.school-subject-row').filter({hasText:title});
    await row('Тетрадь').locator('.school-subject-check').uncheck();
    assert.equal(await page.locator('#paper .labels article').count(),10);
    await row('Математика').locator('.school-subject-qty input').fill('3');
    await row('Математика').locator('.school-subject-qty input').dispatchEvent('change');
    assert.equal(await page.locator('#paper .labels article').count(),11);
    await page.locator('#school-new-name').fill('Информатика');
    await page.locator('#school-add-button').click();
    assert.equal(await page.locator('#paper .labels article').count(),12);
    assert.equal(await page.locator('#paper .labels article:has(small:text-is("Информатика"))').count(),1);
    assert.equal(await page.locator('#paper .labels article:has(small:text-is("Математика"))').count(),3);
    assert.equal(await page.locator('#paper .labels article:has(small:text-is("Тетрадь"))').count(),0);
    assert.equal(await page.locator('#print').isDisabled(),false);
    const savedItems=await page.locator('#f-subjects').inputValue();
    await page.locator('#saved-section').evaluate(el=>{el.open=true});
    await page.locator('#saved-name').fill('Мой школьный комплект');
    await page.locator('#saved-save').click();
    await page.reload();
    await page.locator('#saved-section summary').click();
    await page.locator('.saved-item').filter({hasText:'Мой школьный комплект'}).locator('.saved-open').click();
    assert.equal(await page.locator('#f-kit').inputValue(),'Школьный комплект');
    assert.equal(await page.locator('#f-name').inputValue(),'Мария Соколова');
    assert.equal(await page.locator('#f-subjects').inputValue(),savedItems,'saved kit restores all subject quantities');

    // UI regression from user screenshot: generic .field input styles must not expand checkboxes
    // or push school subjects into letter-by-letter wrapping.
    async function checkSchoolPickerLayout(viewport){
      await page.setViewportSize({width:viewport,height:900});
      const metrics=await page.evaluate(()=>{
        const row=[...document.querySelectorAll('.school-subject-row')].find(x=>x.textContent.includes('Математика'));
        const checkbox=row.querySelector('.school-subject-check');
        const name=row.querySelector('.school-subject-name span');
        const qty=row.querySelector('.school-subject-qty input');
        const button=row.querySelector('.school-subject-remove');
        const input=document.querySelector('.school-add-actions input');
        const add=document.querySelector('.school-add-actions button');
        const b=el=>el.getBoundingClientRect();
        const r=b(row),c=b(checkbox),n=b(name),q=b(qty),d=b(button),i=b(input),a=b(add);
        return {
          rowWidth:r.width, checkboxWidth:c.width, checkboxHeight:c.height,
          checkboxMargin:getComputedStyle(checkbox).marginTop,
          nameWidth:n.width,nameHeight:n.height,
          nameLineHeight:parseFloat(getComputedStyle(name).lineHeight),
          checkboxRight:c.right,nameLeft:n.left,nameRight:n.right,qtyLeft:q.left,
          qtyWidth:q.width,qtyCenterY:(q.top+q.bottom)/2,
          nameCenterY:(n.top+n.bottom)/2,
          removeRight:d.right,
          addInputY:i.top,addButtonY:a.top,
          overflow:document.documentElement.scrollWidth-innerWidth
        };
      });
      assert.ok(metrics.checkboxWidth>=16&&metrics.checkboxWidth<=20,'compact checkbox '+JSON.stringify(metrics));
      assert.ok(metrics.checkboxHeight>=16&&metrics.checkboxHeight<=20,'compact checkbox height');
      assert.equal(metrics.checkboxMargin,'0px','checkbox does not inherit generic text-input margin');
      assert.ok(metrics.nameWidth>=69,'subject name keeps enough width '+JSON.stringify(metrics));
      assert.ok(metrics.nameHeight<=metrics.nameLineHeight+3,'Математика stays on one line '+JSON.stringify(metrics));
      assert.ok(metrics.checkboxRight<metrics.nameLeft && metrics.nameRight<=metrics.qtyLeft+1,
        'name is between checkbox and quantity '+JSON.stringify(metrics));
      assert.ok(metrics.qtyWidth>=46&&metrics.qtyWidth<=56,'numeric field remains compact '+JSON.stringify(metrics));
      assert.ok(Math.abs(metrics.qtyCenterY-metrics.nameCenterY)<=3,
        'subject and number are vertically aligned '+JSON.stringify(metrics));
      assert.ok(Math.abs(metrics.addInputY-metrics.addButtonY)<=1,'Add field and button align');
      assert.ok(metrics.overflow<=3,'picker fits viewport '+JSON.stringify(metrics));
      return metrics;
    }
    await mkdir('artifacts/ui',{recursive:true});
    await checkSchoolPickerLayout(1440);
    await page.locator('.school-picker').screenshot({
      path:'artifacts/ui/school-picker-desktop.png',animations:'disabled'
    });
    await checkSchoolPickerLayout(390);
    await page.locator('.school-picker').screenshot({
      path:'artifacts/ui/school-picker-mobile.png',animations:'disabled'
    });
    await checkSchoolPickerLayout(320);
    await page.locator('.school-picker').screenshot({
      path:'artifacts/ui/school-picker-narrow.png',animations:'disabled'
    });
    await page.setViewportSize({width:1440,height:900});
    for(const [size,pages] of [
      ['Стандартные 54 × 38 мм',1],['Маленькие 40 × 22 мм',1],['Крупные 80 × 48 мм',2]
    ]){
      await page.locator('#f-size').selectOption({label:size});
      await page.emulateMedia({media:'print'});
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
      assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),pages,'A4 PDF page count for '+size);
      const clipped=await page.locator('#paper .labels article').evaluateAll(els=>els.filter(el=>
        el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2).length);
      assert.equal(clipped,0,'school kit stickers must not clip at '+size);
      if(size.startsWith('Стандартные')){
        await mkdir('artifacts/ui',{recursive:true});
        await page.locator('#paper .sheet-page').first().screenshot({
          path:'artifacts/ui/school-kit-a4.png',animations:'disabled'
        });
      }
      await page.emulateMedia({media:'screen'});
    }
    // An empty selection must block print, rather than output an empty label page.
    for(const box of await page.locator('#school-subject-list .school-subject-check').all()){
      if(await box.isChecked())await box.uncheck();
    }
    await page.waitForFunction(()=>{
      const items=JSON.parse(document.querySelector('#f-subjects').value);
      return items.every(item=>!item.selected) && document.querySelector('#print').disabled;
    });
    assert.equal(await page.locator('#print').isDisabled(),true,'cannot print an empty school kit');
    assert.match(await page.locator('#print-status').innerText(),/Выберите хотя бы один предмет/);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),
      'school subject list fits mobile screen');
    await page.setViewportSize({width:1440,height:900});
    console.log('PASS school kit: subjects, quantities, saved project and 3 A4 sizes');
  }catch(error){
    failed=true;
    console.error('FAIL school subject kit',error);
    await page.emulateMedia({media:'screen'});
    await page.setViewportSize({width:1440,height:900});
  }
  // A shared label or school kit for siblings, without overwriting the single-child mode.
  try {
    await page.locator('[data-tab="labels"]').click();
    await page.locator('#reset').click();
    await page.locator('#f-name').fill('Мария Соколова');
    await page.locator('#f-name').dispatchEvent('change');
    await page.locator('#f-kit').selectOption({label:'Школьный комплект'});
    await page.locator('#f-audience').selectOption({label:'Несколько детей'});
    assert.equal(await page.locator('[data-field-id="name"]').isVisible(),false);
    assert.equal(await page.locator('[data-field-id="names"]').isVisible(),true);
    assert.equal(await page.locator('#f-names').inputValue(),'Мария Соколова',
      'first child is carried over without adding another child automatically');
    await page.locator('#f-names').fill('Мария Соколова\nМатвей Соколов');
    await page.waitForFunction(()=>document.querySelectorAll('#paper .labels article').length===24);
    assert.equal(await page.locator('#paper .labels article:has(b:text-is("Мария Соколова"))').count(),12);
    assert.equal(await page.locator('#paper .labels article:has(b:text-is("Матвей Соколов"))').count(),12);
    assert.match(await page.locator('#family-summary').innerText(),/2 ребёнка · 24 наклейки/);
    await mkdir('artifacts/ui',{recursive:true});
    await page.locator('[data-field-id="names"]').screenshot({
      path:'artifacts/ui/family-names-desktop.png',animations:'disabled'
    });
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),
      'family names form fits mobile width');
    await page.locator('[data-field-id="names"]').screenshot({
      path:'artifacts/ui/family-names-mobile.png',animations:'disabled'
    });
    await page.setViewportSize({width:1440,height:900});
    for(const [size,expectedPages] of [
      ['Стандартные 54 × 38 мм',2],['Маленькие 40 × 22 мм',1],
      ['Крупные 80 × 48 мм',3]
    ]){
      await page.locator('#f-size').selectOption({label:size});
      await page.emulateMedia({media:'print'});
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      const info=execFileSync('pdfinfo',['-'],{input:pdf,encoding:'utf8'});
      assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),expectedPages,'family PDF page count: '+size);
      assert.equal(await page.locator('#paper .labels article').count(),24);
      const clipped=await page.locator('#paper .labels article').evaluateAll(els=>els.filter(el=>
        el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+3).length);
      assert.equal(clipped,0,'family labels fit '+size);
      if(size.startsWith('Стандартные'))await page.locator('#paper .sheet-page').first().screenshot({
        path:'artifacts/ui/family-labels-a4.png',animations:'disabled'
      });
      await page.emulateMedia({media:'screen'});
    }
    await page.locator('#saved-section').evaluate(el=>{el.open=true});
    await page.locator('#saved-name').fill('Наклейки для семьи');
    await page.locator('#saved-save').click();
    await page.reload();
    await page.locator('#saved-section').evaluate(el=>{el.open=true});
    await page.locator('.saved-item').filter({hasText:'Наклейки для семьи'}).locator('.saved-open').click();
    assert.equal(await page.locator('#f-audience').inputValue(),'Несколько детей');
    assert.equal(await page.locator('#f-names').inputValue(),'Мария Соколова\nМатвей Соколов');
    assert.equal(await page.locator('#paper .labels article').count(),24,'saved family restores both groups');
    await page.locator('#f-kit').selectOption({label:'Одинаковые'});
    await page.locator('#f-count').fill('49');
    await page.locator('#f-count').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelector('#print').disabled);
    assert.match(await page.locator('#print-status').innerText(),/не более 96 наклеек/);
    await page.locator('#f-count').fill('2');
    await page.locator('#f-count').dispatchEvent('change');
    await page.waitForFunction(()=>!document.querySelector('#print').disabled);
    assert.equal(await page.locator('#paper .labels article').count(),4);
    await page.locator('#f-names').fill('Маша\nМатвей\nЛиза\nАня\nИван\nПетя\nИлья');
    await page.waitForFunction(()=>document.querySelector('#print').disabled);
    assert.match(await page.locator('#print-status').innerText(),/не более 6 детей/);
    console.log('PASS family labels: two children, three A4 sizes, saved projects and limits');
  } catch(error){
    failed=true;
    console.error('FAIL family labels',error);
    await page.emulateMedia({media:'screen'});
    await page.setViewportSize({width:1440,height:900});
  }
  await verifyStudio(browser);
} finally {
  await finishVisualReport();
  await browser.close();
}
if(failed)process.exitCode=1;
