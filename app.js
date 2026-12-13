const modes=["math","writing","cards","labels","diploma","schedule","habits"];const names=["Математика","Прописи","Карточки","Наклейки","Грамоты","Расписание","Привычки"];
const configs={math:[["grade","Класс","select","1 класс|2 класс|3 класс|4 класс|5 класс"],["topic","Тема","select","По программе класса|Сложение и вычитание|Переход через десяток|Пропущенное число|Сравнение чисел|Состав числа|Текстовые задачи|Таблица умножения|Деление без остатка|Умножение и деление|Порядок действий|Доли числа"],["pack","Печатный комплект","select","Один лист|5 занятий|10 занятий|20 занятий"],["count","Примеров на занятие","number","20"],["density","Размер примеров","select","Стандартный|Крупный|Компактный"],["level","Сложение и вычитание: тип","select","Простые|Несколько действий|Со скобками"],["max","Максимальный результат","select","10|20|50|100|200"],["key","Лист с ответами","select","Нет|Да"]],writing:[["set","Что тренируем","select","Цифры 0–9|Одна цифра|Элементы письма"],["digit","Цифра","select","0|1|2|3|4|5|6|7|8|9"],["element","Элемент","select","Все элементы|Прямые линии|Наклонные линии|Крючки|Дуги|Овалы|Волны"],["rows","Строк для тренировки","select","6|12"]],cards:[["title","Название","text","Карточки"],["items","Термин — перевод, каждый с новой строки","textarea","cat — кошка\ndog — собака\nsun — солнце"],["size","Размер карточек","select","Стандартные · 8 на листе|Крупные · 4 на листе|Компактные · 12 на листе"],["sides","Печать","select","Односторонняя|Двусторонняя"],["flip","Переворот листа","select","По длинному краю|По короткому краю"]],labels:[["kit","Вариант набора","select","Одинаковые|Школьный комплект"],["audience","Для кого","select","Один ребёнок|Несколько детей"],["name","Имя","text","Анна Иванова"],["names","Имена детей (каждое с новой строки)","textarea",""],["subtitle","Подпись","text","Мои вещи"],["count","Количество","number","18"],["layout","Макет наклеек","select","Классический|Школьный|Нежный"],["size","Размер наклеек","select","Стандартные 54 × 38 мм|Маленькие 40 × 22 мм|Крупные 80 × 48 мм"],["subjects","Предметы и количество","subjects","[{\"name\":\"Математика\",\"selected\":true,\"qty\":2},{\"name\":\"Русский язык\",\"selected\":true,\"qty\":2},{\"name\":\"Литература\",\"selected\":true,\"qty\":1},{\"name\":\"Английский язык\",\"selected\":true,\"qty\":1},{\"name\":\"Окружающий мир\",\"selected\":true,\"qty\":1},{\"name\":\"История\",\"selected\":true,\"qty\":1},{\"name\":\"Биология\",\"selected\":false,\"qty\":1},{\"name\":\"География\",\"selected\":false,\"qty\":1},{\"name\":\"Тетрадь\",\"selected\":true,\"qty\":2},{\"name\":\"Черновик\",\"selected\":true,\"qty\":2}]"]],diploma:[["kind","Тип","select","Грамота|Диплом|Сертификат"],["name","Кому","text","Анна Иванова"],["reason","За что","textarea","За отличные успехи!"],["issuer","Кто награждает","text","Классный руководитель"],["layout","Макет грамоты","select","Торжественный|Современный|Детский"]],schedule:[["title","Заголовок","text","Моё расписание"],["items","Уроки по дням через запятую (пустая строка = день без уроков)","textarea","Математика, Русский\nЧтение, Музыка\nМатематика, Английский\nРусский, Физкультура\nЧтение, Математика"]],habits:[["title","Заголовок","text","Мои привычки"],["items","Привычки по строкам","textarea","Читать\nЗарядка\nПить воду"],["days","Дней (без календаря)","number","30"],["month","Месяц","select","Без календаря|Январь|Февраль|Март|Апрель|Май|Июнь|Июль|Август|Сентябрь|Октябрь|Ноябрь|Декабрь"],["year","Год","number","2026"]]};

const $=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"]/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[char]));
const lines=value=>String(value).split(/\r?\n/).map(text=>text.trim()).filter(Boolean);
const clamp=(value,max)=>Math.max(1,Math.min(max,Number(value)||1));
let mode="math",data={},inputTimer=0,statusFrame=0;
let currentMath=null,currentMathSignature="";
try {
 data=JSON.parse(localStorage.getItem("printkit")||"{}");
 if(!data||typeof data!=="object"||Array.isArray(data))data={};
 mode=modes.includes(data.mode)?data.mode:"math";
}catch{data={}}

function val(key){return $("f-"+key)?.value||""}
function save(){
 data[mode]??={};
 document.querySelectorAll("[data-k]").forEach(el=>data[mode][el.dataset.k]=el.value);
 data.mode=mode;
 try{localStorage.setItem("printkit",JSON.stringify(data))}catch{}
}
function field([id,label,type,defaults]){
 const value=data[mode]?.[id]??defaults.split("|")[0];
 if(id==="names"){
  return '<label class="field family-names-field" data-field-id="names" for="f-names">'+esc(label)+
   '<textarea id="f-names" data-k="names" rows="3" maxlength="8000" spellcheck="false" placeholder="Анна Иванова&#10;Марк Иванов">'+esc(value)+'</textarea>'+
   '<span class="family-hint">До 6 детей. Предметы и размеры будут одинаковыми для каждого.</span>'+
   '<span id="family-summary" class="family-summary" aria-live="polite"></span></label>';
 }
 if(type==="subjects"){
  return '<section class="field school-picker" data-field-id="'+id+'" hidden>'+
   '<h4>'+esc(label)+'</h4><p class="school-picker-help">Отметьте предметы и укажите, сколько наклеек нужно для каждого.</p>'+
   '<input type="hidden" id="f-'+id+'" data-k="'+id+'" value="'+esc(value)+'">'+
   '<div id="school-subject-list" class="school-subject-list"></div>'+
   '<div class="school-add"><label for="school-new-name">Свой предмет</label><div class="school-add-actions">'+
   '<input id="school-new-name" type="text" maxlength="36" placeholder="Например, Информатика">'+
   '<button id="school-add-button" type="button">+ Добавить</button></div></div>'+
   '<p id="school-subject-count" class="school-subject-count" role="status" aria-live="polite"></p></section>';
 }
 let input;
 if(type==="select"){
  input='<select id="f-'+id+'" data-k="'+id+'">'+defaults.split("|").map(x=>'<option '+(x===value?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select>';
 }else if(type==="textarea"){
  input='<textarea id="f-'+id+'" data-k="'+id+'">'+esc(value)+'</textarea>';
 }else{
  const max=id==="count"?(mode==="math"?40:96):id==="days"?31:null;
  const attrs=type==="number"?' min="1"'+(max?' max="'+max+'"':''):'';
  input='<input id="f-'+id+'" data-k="'+id+'" type="'+type+'"'+attrs+' value="'+esc(value)+'">';
 }
 return '<label class="field" data-field-id="'+id+'" for="f-'+id+'">'+esc(label)+input+'</label>';
}
function syncMathTopics(){
 const select=$("f-topic");
 if(mode!=="math"||!select)return;
 const options=mathTopicsByGrade[val("grade")]||mathTopicsByGrade["1 класс"];
 const preferred=select.value;
 select.innerHTML=options.map(topic=>'<option>'+esc(topic)+'</option>').join("");
 select.value=options.includes(preferred)?preferred:options[0];
 toggleMathLevel();
}
function toggleMathPackHint(){
 if(mode!=="math")return;
 const hint=$("math-pack-hint"),days=mathPackDays(val("pack"));
 if(hint)hint.textContent=days>1
  ?"Подготовим "+days+" занятий. Каждое начинается с нового листа А4; ответы при включённом ключе идут в конце. Сложность повышается в пределах выбранных настроек. Время выполнения индивидуально."
  :"Один обычный математический лист. Изменение оформления и ключа ответов сохраняет текущие примеры.";
}
function toggleMathLevel(){
 if(mode!=="math")return;
 const field=document.querySelector('#fields [data-field-id="level"]');
 if(field)field.hidden=['Сравнение чисел','Состав числа','Текстовые задачи'].includes(val("topic"));
}
function toggleCardFields(){
 if(mode!=="cards")return;
 const field=document.querySelector('#fields [data-field-id="flip"]');
 if(field)field.hidden=val("sides")!=="Двусторонняя";
 const instruction=document.getElementById("card-print-instruction");
 if(instruction)instruction.textContent=val("sides")==="Двусторонняя"
  ?"Печатайте двусторонне с переворотом "+(val("flip")==="По короткому краю"?"по короткому":"по длинному")+
   " краю. Листы идут парами: сначала лицевая сторона, затем оборот. Печать 100%, без подгонки масштаба."
  :"Термин и ответ расположены на одной карточке. Разрежьте лист по пунктирным рамкам.";
}
function toggleWritingFields(){
 if(mode!=="writing")return;
 const set=val("set"),element=val("element");
 const visible={digit:set==="Одна цифра",element:set==="Элементы письма",
  rows:set==="Одна цифра"||(set==="Элементы письма"&&element!=="Все элементы")};
 for(const [key,show] of Object.entries(visible)){
  const node=document.querySelector('#fields [data-field-id="'+key+'"]');
  if(node)node.hidden=!show;
 }
}
// Reserve the scaled size in the scroll container. Print uses the original A4 boxes.
const viewport=$("viewport");
const pagePicker=$("page");
function fit(){
 const paper=$("paper"),frame=paper.parentElement;
 const scale=$("zoom").value==="fit"
  ?Math.min(1,Math.max(1,viewport.clientWidth-24)/paper.offsetWidth)
  :Number($("zoom").value);
 paper.style.transform="scale("+scale+")";
 frame.style.width=Math.ceil(paper.offsetWidth*scale)+"px";
 frame.style.height=Math.ceil(paper.offsetHeight*scale)+"px";
}
function syncPage(){
 const index=pagePicker.selectedIndex;
 $("prev").disabled=index<=0;
 $("next").disabled=index>=pagePicker.length-1;
}
function showPage(index){
 const sheet=$("paper").children[index];
 if(!sheet)return;
 pagePicker.selectedIndex=index;
 viewport.scrollTop+=sheet.getBoundingClientRect().top-viewport.getBoundingClientRect().top-14;
 syncPage();
}
viewport.onscroll=()=>{
 const first=$("paper").firstElementChild;
 if(!first)return;
 const y=viewport.getBoundingClientRect().top+Math.min(viewport.clientHeight,first.getBoundingClientRect().height)/2;
 const pages=$("paper").children;
 let index=0;
 while(index+1<pages.length&&pages[index+1].getBoundingClientRect().top<=y)index++;
 pagePicker.selectedIndex=index;
 syncPage();
};
$("prev").onclick=()=>showPage(pagePicker.selectedIndex-1);
$("next").onclick=()=>showPage(pagePicker.selectedIndex+1);
pagePicker.onchange=()=>showPage(pagePicker.selectedIndex);
$("zoom").onchange=()=>{
 fit();
 viewport.scrollLeft=0;
 showPage(pagePicker.selectedIndex);
};
$("mono").checked=!!data.monochrome;
$("mono").onchange=()=>{
 data.monochrome=$("mono").checked;
 $("paper").classList.toggle("mono",data.monochrome);
 save();
 updatePrintStatus();
};
$("quick-print").onclick=()=>{
 if($("print").disabled&&!inputTimer)$("print-status").focus();
 else $("print").onclick();
};
function pageWord(n){
 if(n%10===1&&n%100!==11)return "страница";
 if(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))return "страницы";
 return "страниц";
}

/* Move entire schedule rows across physical A4 sheets according to their
   rendered height, preserving all lesson cells and existing row numbers. */
function scheduleContentFits(sheet){
 const table=sheet.querySelector(".schedule-table, .habit");
 if(!table)return true;
 const rect=sheet.getBoundingClientRect();
 // Both the page and table rectangles are scaled in the mobile preview.
 // Scale the CSS padding too, otherwise valid A4 pages appear overflowing.
 const scale=sheet.offsetWidth?rect.width/sheet.offsetWidth:1;
 const padding=(parseFloat(getComputedStyle(sheet).paddingBottom)||0)*scale;
 return table.getBoundingClientRect().bottom<=rect.bottom-padding+1;
}
function paginateSchedulePages(paper){
 if(mode!=="schedule")return;
 const pages=[...paper.querySelectorAll(".schedule-page")];
 for(let i=0;i<pages.length;i++){
  const sheet=pages[i],body=sheet.querySelector(".schedule-table tbody");
  while(body.children.length>1&&(body.children.length>8||!scheduleContentFits(sheet))){
   let next=pages[i+1];
   if(!next){
    next=sheet.cloneNode(true);
    next.querySelector(".schedule-table tbody").replaceChildren();
    sheet.after(next);
    pages.push(next);
   }
   next.querySelector(".schedule-table tbody").prepend(body.lastElementChild);
  }
 }
}


/* Fixed-size stickers and awards cannot reflow across sheets. Text ranges
   expose visually hidden fragments even when their containers hide overflow. */
function clippedTextIn(container,selector){
 const bounds=container.getBoundingClientRect();
 return [...container.querySelectorAll(selector)].some(el=>{
  const range=document.createRange();
  range.selectNodeContents(el);
  return [...range.getClientRects()].some(rect=>
   rect.width>0&&rect.height>0&&
   (rect.left<bounds.left-2||rect.right>bounds.right+2||
    rect.top<bounds.top-2||rect.bottom>bounds.bottom+2));
 });
}
function paginateHabitPages(paper){
 if(mode!=="habits")return;
 const pages=[...paper.querySelectorAll(".habits-page")];
 for(let i=0;i<pages.length;i++){
  const sheet=pages[i],body=sheet.querySelector(".habit tbody");
  while(body.children.length>1&&(body.children.length>7||!scheduleContentFits(sheet))){
   let next=pages[i+1];
   if(!next){
    next=sheet.cloneNode(true);
    next.querySelector(".habit tbody").replaceChildren();
    sheet.after(next);
    pages.push(next);
   }
   next.querySelector(".habit tbody").prepend(body.lastElementChild);
  }
 }
}


/* Detect escaped text fragments, not only box scroll sizes: white-space:nowrap
   maths can paint outside the A4 content bounds without enlarging their parent. */
function outsidePrintableText(page,selector){
 const box=page.getBoundingClientRect(),style=getComputedStyle(page);
 const scale=box.width/page.offsetWidth;
 const inset=side=>(parseFloat(style.getPropertyValue("padding-"+side))||0)*scale;
 const edges={
  left:box.left+inset("left"),right:box.right-inset("right"),
  top:box.top+inset("top"),bottom:box.bottom-inset("bottom")
 };
 return [...page.querySelectorAll(selector)].some(node=>{
  const range=document.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()].some(rect=>rect.width>1&&rect.height>1&&(
   rect.left<edges.left-3||rect.right>edges.right+3||
   rect.top<edges.top-3||rect.bottom>edges.bottom+3
  ));
 });
}

function printIssues(){
 const issues=[];
 const inputCount=Number(val("count"));
 if(mode==="math"&&inputCount>40)issues.push("За одно занятие можно создать до 40 заданий. Уменьшите количество.");
 if(mode==="labels"){
  const multi=val("audience")==="Несколько детей";
  const rawNames=val("names").split(/\r?\n/).map(name=>name.replace(/\s+/g," ").trim()).filter(Boolean);
  if(multi&&!rawNames.length)issues.push("Добавьте хотя бы одно имя ребёнка.");
  if(multi&&rawNames.length>6)issues.push("Можно указать не более 6 детей.");
  if(multi&&rawNames.some(name=>name.length>48))issues.push("Сократите имя ребёнка до 48 символов.");
  const totalPerChild=val("kit")==="Школьный комплект"
   ?parseSchoolSubjects(val("subjects")).filter(row=>row.selected).reduce((sum,row)=>sum+row.qty,0)
   :Math.max(1,inputCount||1);
  const total=totalPerChild*(multi?rawNames.length:1);
  if(total>96)issues.push("Всего можно создать не более 96 наклеек. Уменьшите количество или число детей.");
 }

 if(mode==="labels"&&val("kit")==="Школьный комплект"){
  const chosen=parseSchoolSubjects(val("subjects")).filter(item=>item.selected);
  const total=chosen.reduce((sum,item)=>sum+item.qty,0);
  if(total===0)issues.push("Выберите хотя бы один предмет для школьного комплекта.");
  // Per-child quantities are checked against the shared 96-label limit above.
 }
 if(mode==="cards"){
   if(parseFlashcards(val("items")).length>40)issues.push("Можно распечатать до 40 карточек. Уберите лишние строки.");
   issues.push(...validateFlashcards(val("items"),val("size")));
  }
 if(mode==="habits"){
  if(lines(val("items")).length>15)issues.push("Трекер рассчитан на 15 привычек. Уберите лишние строки.");
  if([...document.querySelectorAll("#paper .habits-page")].some(sheet=>!scheduleContentFits(sheet)))
   issues.push("Название привычки слишком длинное даже для отдельного листа А4. Сократите его.");
 }
 if(mode==="schedule"){
  if(parseScheduleDays(val("items")).length>7)issues.push("В расписании можно указать до семи дней.");
  if([...document.querySelectorAll("#paper .schedule-page")].some(sheet=>!scheduleContentFits(sheet)))
   issues.push("Слишком длинное название урока не помещается даже на отдельный лист А4. Сократите название.");
 }
 if(mode==="habits"&&val("month")==="Без календаря"&&Number(val("days"))>31)issues.push("В трекере без календаря можно указать до 31 дня.");
 if(mode==="labels"&&[...document.querySelectorAll("#paper .labels article")].some(el=>clippedTextIn(el,"b, small")))
  issues.push("Текст наклейки обрезается. Сократите имя или подпись либо выберите более крупный размер.");
 if(mode==="diploma"&&[...document.querySelectorAll("#paper .diploma")].some(el=>clippedTextIn(el,"h2, b, .award-reason, .issuer")))
  issues.push("Текст грамоты выходит за границы макета. Сократите имя, причину или подписанта.");
 const documentPages=document.querySelectorAll("#paper .sheet-page");
 if([...documentPages].some(sheet=>outsidePrintableText(sheet,":scope > h2, :scope > p.sub, :scope > .cards-sheet-label")))
  issues.push("Заголовок или подзаголовок выходит за печатные поля А4. Сократите заголовок.");
 if([...documentPages].some(sheet=>sheet.classList.contains("math-page")&&
  outsidePrintableText(sheet,".problems > div, .math-word-question"))||
  [...documentPages].some(sheet=>sheet.classList.contains("answers-page")&&
  outsidePrintableText(sheet,".answer-grid > span")))
  issues.push("Математическое задание или ответ выходит за печатные поля А4. Измените размер примеров.");
 const clipped=[...documentPages,...document.querySelectorAll("#paper .cards article, #paper .labels article, #paper .diploma")]
  .some(el=>el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+3);
 if(clipped)issues.push("Часть текста не помещается на листе. Сократите текст или выберите более крупный шаблон.");
 return issues;
}
function updatePrintStatus(){
 const status=$("print-status"),print=$("print");
 const issues=printIssues();
 print.disabled=issues.length>0;
 status.classList.toggle("is-warning",issues.length>0);
 status.textContent=issues.length?issues.join(" "):"✓ Лист готов к печати. Весь материал помещается на А4.";
}
function generate(forceMath=false){
 if(mode==="labels")updateFamilySummary();
 save();
 const paper=$("paper");
 // The A4 pagination measurements must not inherit mobile preview scaling.
 paper.style.transform="";
 paper.classList.toggle("mono",$("mono").checked);
 paper.dataset.composition=({"Тетрадь":"notebook","Акцент":"accent"})[val("composition")]||"classic";
 paper.dataset.theme=({Мятный:"mint",Персиковый:"peach",Минимализм:"minimal"})[val("theme")]||"lavender";
 // Changes to density and answer-key visibility must preserve the existing questions.
 if(mode==="math"){
  const signature=JSON.stringify(["grade","topic","level","max","count","pack"].map(val));
  if(forceMath||!currentMath||currentMathSignature!==signature){
   currentMath=mathPackDays(val("pack"))>1
    ?mathGeneratePack(val("grade"),val("topic"),val("level"),val("max"),clamp(val("count"),40),val("pack"))
    :mathGenerateCurriculum(val("grade"),val("topic"),val("level"),val("max"),clamp(val("count"),40));
   currentMathSignature=signature;
  }
 }
 paper.innerHTML=renderSheet(mode,val,esc,lines,clamp,mode==="math"?currentMath:null);
 paginateSchedulePages(paper);
 paginateHabitPages(paper);
 const count=paper.querySelectorAll(".sheet-page").length;
 if(pagePicker.length!==count){
  pagePicker.replaceChildren(...Array.from({length:count},(_,i)=>new Option((i+1)+" / "+count,i)));
 }
 syncPage();
 $("page-count").textContent=count+" "+pageWord(count)+" · А4";
 fit();
 cancelAnimationFrame(statusFrame);
 statusFrame=requestAnimationFrame(updatePrintStatus);
}
for(const name of ["cards","labels","diploma","schedule","habits"]){
 configs[name].unshift(["theme","Стиль оформления","select","Лавандовый|Мятный|Персиковый|Минимализм"]);
}
// Shared alternatives preserve the grid size and the saved math snapshot.
for(const name of ["math","cards","schedule","habits"]){
 configs[name].push(["composition","Макет листа","select","Классика|Тетрадь|Акцент"]);
}
function toggleLabelKit(){
 if(mode!=="labels")return;
 const school=val("kit")==="Школьный комплект";
 for(const key of ["subtitle","count"]){
  const field=document.querySelector('#fields [data-field-id="'+key+'"]');
  if(field)field.hidden=school;
 }
 const picker=document.querySelector('#fields [data-field-id="subjects"]');
 if(picker)picker.hidden=!school;
}
function toggleLabelAudience(){
 if(mode!=="labels")return;
 const multi=val("audience")==="Несколько детей";
 for(const key of ["name","names"]){
  const field=document.querySelector('#fields [data-field-id="'+key+'"]');
  if(field)field.hidden=key==="name"?multi:!multi;
 }
 updateFamilySummary();
}
function updateFamilySummary(){
 const summary=$("family-summary");
 if(!summary||mode!=="labels")return;
 const names=parseLabelNames(val("names"));
 const rawCount=val("names").split(/\r?\n/).map(name=>name.trim()).filter(Boolean).length;
 const selected=val("kit")==="Школьный комплект"
  ?parseSchoolSubjects(val("subjects")).filter(row=>row.selected).reduce((sum,row)=>sum+row.qty,0)
  :Math.max(1,Number(val("count"))||1);
 const total=rawCount*selected;
 const labelWord=total%10===1&&total%100!==11?"наклейка":
  total%10>=2&&total%10<=4&&(total%100<12||total%100>14)?"наклейки":"наклеек";
 summary.textContent=rawCount+" "+(rawCount===1?"ребёнок":rawCount<5?"ребёнка":"детей")+" · "+total+" "+labelWord;
 summary.classList.toggle("is-warning",rawCount===0||rawCount>6||total>96);
}
function renderSchoolPicker(){
 if(mode!=="labels")return;
 const holder=$("school-subject-list"),hidden=$("f-subjects");
 if(!holder||!hidden)return;
 const items=parseSchoolSubjects(hidden.value);
 holder.innerHTML=items.map((item,i)=>'<div class="school-subject-row" data-subject-index="'+i+'">'+
  '<label class="school-subject-name"><input class="school-subject-check" type="checkbox" '+(item.selected?'checked':'')+'>'+
  '<span>'+esc(item.name)+'</span></label>'+
  '<label class="school-subject-qty"><span class="sr-only">Количество наклеек: '+esc(item.name)+'</span>'+
  '<input type="number" min="1" max="24" inputmode="numeric" value="'+item.qty+'" '+(!item.selected?'disabled':'')+'></label>'+
  '<button type="button" class="school-subject-remove" aria-label="Убрать '+esc(item.name)+'" title="Убрать предмет">×</button></div>').join("");
 const updateTotal=()=>{
  const active=parseSchoolSubjects(hidden.value).filter(item=>item.selected);
  const total=active.reduce((sum,item)=>sum+item.qty,0);
  const message="Выбрано: "+total+" наклеек · "+active.length+" предметов";
  $("school-subject-count").textContent=total>96?message+". Максимум — 96.":message;
  $("school-subject-count").classList.toggle("is-warning",total>96||total===0);
 };
 const update=(i,fields)=>{
  const next=parseSchoolSubjects(hidden.value);
  if(!next[i])return;
  Object.assign(next[i],fields);
  hidden.value=JSON.stringify(next);
  chooseStarter(null);
  $("starter-status").textContent="";
  updateTotal();
  updateFamilySummary();
  generate();
 };
 holder.querySelectorAll(".school-subject-row").forEach(row=>{
  const i=Number(row.dataset.subjectIndex);
  const checkbox=row.querySelector(".school-subject-check");
  const qty=row.querySelector(".school-subject-qty input");
  checkbox.onchange=()=>{
   update(i,{selected:checkbox.checked});
   renderSchoolPicker();
  };
  qty.onchange=()=>{
   update(i,{qty:Math.min(24,Math.max(1,Math.floor(Number(qty.value)||1)))});
   renderSchoolPicker();
  };
  row.querySelector(".school-subject-remove").onclick=()=>{
   const next=parseSchoolSubjects(hidden.value);
   next.splice(i,1);
   hidden.value=JSON.stringify(next);
   chooseStarter(null);
   $("starter-status").textContent="";
   renderSchoolPicker();
   generate();
  };
 });
 const addName=$("school-new-name"),addButton=$("school-add-button");
 addButton.onclick=()=>{
  const name=addName.value.trim().replace(/\s+/g," ");
  const items=parseSchoolSubjects(hidden.value);
  if(!name||name.length>36){$("school-subject-count").textContent="Введите название предмета до 36 символов.";return}
  if(items.some(item=>item.name.toLocaleLowerCase("ru")===name.toLocaleLowerCase("ru"))){
   $("school-subject-count").textContent="Этот предмет уже есть в списке.";return;
  }
  if(items.length>=20){$("school-subject-count").textContent="Можно добавить не более 20 предметов.";return}
  items.push({name,selected:true,qty:1});
  hidden.value=JSON.stringify(items);
  addName.value="";
  chooseStarter(null);
  $("starter-status").textContent="";
  renderSchoolPicker();
  updateFamilySummary();
  generate();
  $("school-new-name").focus();
 };
 addName.onkeydown=event=>{if(event.key==="Enter"){event.preventDefault();addButton.click()}};
 updateTotal();
}
let mathLibraryGrade="all";
function renderMathLibrary(){
 const section=$("math-library");
 section.hidden=mode!=="math";
 if(mode!=="math")return;
 const grades=["all",...Object.keys(mathTopicsByGrade)];
 const items=starterKits.math.filter(item=>item.collection&&
  (mathLibraryGrade==="all"||item.values.grade===mathLibraryGrade));
 $("math-library-filters").innerHTML=grades.map(grade=>
  '<button type="button" data-math-grade="'+esc(grade)+'" aria-pressed="'+String(grade===mathLibraryGrade)+'">'+
  (grade==="all"?"Все":esc(grade))+'</button>').join("");
 $("math-library-grid").innerHTML=items.map((item,index)=>
  '<button type="button" class="math-library-card" data-math-kit="'+esc(item.id)+'" aria-pressed="false">'+
   '<span class="math-library-icon" aria-hidden="true">'+String(index+1)+'</span>'+
   '<span class="math-library-copy"><strong>'+esc(item.title)+'</strong><small>'+esc(item.description)+'</small></span>'+
   '<span class="math-library-arrow" aria-hidden="true">↗</span></button>').join("");
 section.querySelectorAll("[data-math-grade]").forEach(button=>button.onclick=()=>{
  mathLibraryGrade=button.dataset.mathGrade;
  renderMathLibrary();
 });
 section.querySelectorAll("[data-math-kit]").forEach(button=>button.onclick=()=>useStarter(button.dataset.mathKit));
}
function chooseStarter(selectedId){
 document.querySelectorAll("#starter-grid [data-starter], #math-library-grid [data-math-kit]").forEach(button=>{
  button.setAttribute("aria-pressed",String((button.dataset.starter||button.dataset.mathKit)===selectedId));
 });
}
function useStarter(id){
 const kit=starterKits[mode].find(item=>item.id===id);
 if(!kit)return;
 clearTimeout(inputTimer);
 // Only modify fields supplied by the kit: names and signatories remain personal.
 Object.entries(kit.values).forEach(([key,value])=>{
  const control=$("f-"+key);
  if(control)control.value=String(value);
 });
 if(mode==="labels"){renderSchoolPicker();toggleLabelKit();toggleLabelAudience();}
 if(mode==="math"){syncMathTopics();toggleMathPackHint();}
 if(mode==="writing")toggleWritingFields();
 if(mode==="cards")toggleCardFields();
 if(mode==="math"&&kit.collection){
  mathLibraryGrade=kit.values.grade;
  renderMathLibrary();
  $("math-library").open=true;
 }
 chooseStarter(kit.id);
 $("starter-status").textContent="Готово: «"+kit.title+"». Можно изменить параметры ниже.";
 generate(mode==="math");
}
function applyCatalogStarter(nextMode,id){
 if(!modes.includes(nextMode)||!starterKits[nextMode]?.some(kit=>kit.id===id))return;
 clearTimeout(inputTimer);
 save();
 mode=nextMode;
 render();
 useStarter(id);
 window.printKitAnalytics?.goal("catalog_open");
 navigateTo("editor-controls");
 $("title").focus({preventScroll:true});
}
function renderStarters(){
 const items=(starterKits[mode]||[]).filter(item=>!item.collection);
 $("starter-grid").innerHTML=items.map((item,index)=>
  '<button type="button" class="starter-card" data-starter="'+esc(item.id)+'" aria-pressed="false">'+
  '<span class="starter-icon" aria-hidden="true">'+String(index+1)+'</span>'+
  '<span class="starter-card-title">'+esc(item.title)+'</span>'+
  '<span class="starter-card-description">'+esc(item.description)+'</span></button>'
 ).join("");
 $("starter-status").textContent="";
 document.querySelectorAll("#starter-grid [data-starter]").forEach(button=>{
  button.onclick=()=>useStarter(button.dataset.starter);
 });
}
function navigateTo(id){
 const target=$(id);
 if(!target)return;
 target.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
function savedStorage(){
 try{return window.localStorage}catch{return null}
}
function savedItems(){
 return savedKitStore.read(savedStorage(),modes,configs);
}
function savedMessage(text,isError=false){
 const status=$("saved-status");
 status.textContent=text;
 status.classList.toggle("is-error",isError);
}
function renderSavedSets(){
 const items=savedItems();
 $("saved-count").textContent=String(items.length);
 $("saved-count").hidden=items.length===0;
 $("saved-hint").textContent=items.length
  ? "Сохранено: "+items.length+" из "+savedKitStore.LIMIT
  : "Сохранить текущие настройки";
 $("saved-list").innerHTML=items.length?items.map(item=>{
  const toolName=names[modes.indexOf(item.mode)];
  return '<article class="saved-item"><span class="saved-item-info"><strong>'+esc(item.name)+'</strong>'+
   '<small>'+esc(toolName)+'</small></span><span class="saved-item-actions">'+
   '<button type="button" class="saved-open" data-saved-open="'+esc(item.id)+'">Открыть</button>'+
   '<button type="button" class="saved-remove" data-saved-remove="'+esc(item.id)+'" aria-label="Удалить набор '+esc(item.name)+'">×</button>'+
   '</span></article>';
 }).join(""):'<p class="saved-empty">Пока нет сохранённых наборов.</p>';
 $("saved-list").querySelectorAll("[data-saved-open]").forEach(button=>{
  button.onclick=()=>openSavedSet(button.dataset.savedOpen);
 });
 $("saved-list").querySelectorAll("[data-saved-remove]").forEach(button=>{
  button.onclick=()=>deleteSavedSet(button.dataset.savedRemove);
 });
}
function saveCurrentSet(){
 clearTimeout(inputTimer);
 save();
 const values=Object.fromEntries([...document.querySelectorAll("[data-k]")].map(el=>[el.dataset.k,el.value]));
 const result=savedKitStore.add(savedStorage(),modes,configs,mode,$("saved-name").value,values);
 if(!result.ok){
  const messages={
   name:"Введите название длиной от 1 до 48 символов.",
   values:"Не удалось сохранить данные: проверьте слишком длинные поля.",
   limit:"Достигнут лимит в 12 наборов. Удалите ненужный, чтобы сохранить новый.",
   storage:"Не удалось сохранить в браузере. Проверьте свободное место и настройки хранения."
  };
  savedMessage(messages[result.code]||"Не удалось сохранить набор.",true);
  return;
 }
 $("saved-name").value="";
 renderSavedSets();
 savedMessage("Набор «"+result.entry.name+"» сохранён на этом устройстве.");
 window.printKitAnalytics?.goal("kit_saved");
}
function openSavedSet(id){
 const entry=savedItems().find(item=>item.id===id);
 if(!entry)return;
 clearTimeout(inputTimer);
 save();
 mode=entry.mode;
 data[mode]={...entry.values};
 render();
 savedMessage("Открыт набор «"+entry.name+"». Можно изменить или распечатать.");
 $("saved-section").open=true;
 $("title").focus({preventScroll:true});
}
function deleteSavedSet(id){
 const entry=savedItems().find(item=>item.id===id);
 if(!entry)return;
 if(!window.confirm("Удалить набор «"+entry.name+"»? Это действие нельзя отменить."))return;
 const result=savedKitStore.remove(savedStorage(),modes,configs,id);
 if(!result.ok){
  savedMessage("Не удалось удалить набор. Проверьте настройки хранения браузера.",true);
  return;
 }
 renderSavedSets();
 savedMessage("Набор «"+entry.name+"» удалён.");
}
function render(){
 viewport.scrollTo(0,0);
 clearTimeout(inputTimer);
 $("tabs").innerHTML=modes.map((name,i)=>'<button aria-current="'+(name===mode)+'" data-tab="'+name+'">'+names[i]+'</button>').join("");
 document.querySelectorAll("[data-tab]").forEach(btn=>btn.onclick=()=>{
  clearTimeout(inputTimer);
  save();
  mode=btn.dataset.tab;
  render();
  document.querySelector('[data-tab][aria-current="true"]').focus({preventScroll:true});
 });
 $("title").textContent=names[modes.indexOf(mode)];
 $("regenerate").textContent=mode==="math"?"↻ Новые примеры":"↻ Обновить лист";
 renderStarters();
 renderMathLibrary();
 renderSavedSets();
 $("fields").innerHTML=configs[mode].map(field).join("");
 if(mode==="math")$("fields").insertAdjacentHTML("beforeend",'<p class="math-pack-hint" id="math-pack-hint" role="status" aria-live="polite"></p>');
 if(mode==="writing"){
  const available=["Цифры 0–9","Одна цифра","Элементы письма"];
  const retired=!!(data.writing?.set&&!available.includes(data.writing.set));
  $("fields").insertAdjacentHTML("beforeend",
   '<p class="writing-quality-notice" role="status"><strong>Буквенные прописи временно сняты.</strong> '+
   'Прежние образцы букв не соответствуют школьному письму. Мы не предлагаем их детям для обводки. '+
   (retired?'Ранее сохранённый буквенный набор временно недоступен: сейчас показывается тренировка цифр. ' : '')+
   'Пока доступны цифры и элементы для подготовки руки.</p>');
 }
 if(mode==="labels"){renderSchoolPicker();toggleLabelKit();toggleLabelAudience();}
 if(mode==="math"){syncMathTopics();toggleMathPackHint();}
 if(mode==="writing")toggleWritingFields();
 if(mode==="cards"){
  $("fields").insertAdjacentHTML("beforeend",'<p id="card-print-instruction" class="card-print-instruction" role="status" aria-live="polite"></p><p class="card-print-instruction"><a href="./tools/print-check/">↗ Проверить масштаб и двустороннюю печать на А4</a></p>');
  toggleCardFields();
 }
 document.querySelectorAll("[data-k]").forEach(el=>{
  el.onchange=()=>{
   clearTimeout(inputTimer);
   chooseStarter(null);
   $("starter-status").textContent="";
   if(mode==="math"&&el.dataset.k==="grade")syncMathTopics();
   if(mode==="math"&&el.dataset.k==="pack"){
    if(mathPackDays(el.value)>1&&val("key")==="Нет")$("f-key").value="Да";
    toggleMathPackHint();
   }
   if(mode==="math"&&el.dataset.k==="topic")toggleMathLevel();
   if(mode==="writing"&&["set","element"].includes(el.dataset.k))toggleWritingFields();
   if(mode==="cards"&&["sides","flip"].includes(el.dataset.k))toggleCardFields();
   if(mode==="labels"&&el.dataset.k==="kit"){
    if(el.value==="Школьный комплект"&&val("layout")==="Классический")$("f-layout").value="Школьный";
    toggleLabelKit();
   }
   if(mode==="labels"&&el.dataset.k==="audience"){
    if(el.value==="Несколько детей"&&!val("names").trim())$("f-names").value=val("name").trim();
    toggleLabelAudience();
   }
   if(mode==="labels")updateFamilySummary();
   generate();
  };
  if(el.tagName!=="SELECT")el.oninput=()=>{
   clearTimeout(inputTimer);
   chooseStarter(null);
   $("starter-status").textContent="";
   if(mode==="labels"&&el.dataset.k==="names")updateFamilySummary();
   inputTimer=setTimeout(()=>{inputTimer=0;generate()},240);
  };
 });
 generate();
}
$("saved-save").onclick=saveCurrentSet;
$("saved-name").onkeydown=event=>{if(event.key==="Enter"){event.preventDefault();saveCurrentSet()}};
$("regenerate").onclick=()=>{clearTimeout(inputTimer);chooseStarter(null);generate(mode==="math")};
$("reset").onclick=()=>{
 clearTimeout(inputTimer);
 delete data[mode];
 $("zoom").value="fit";
 $("mono").checked=data.monochrome=false;
 if(mode==="math"){currentMath=null;currentMathSignature="";}
 render();
};
$("print").onclick=()=>{
 if(inputTimer){
  clearTimeout(inputTimer);
  inputTimer=0;
  generate(); // Flush pending edits without regenerating the math snapshot.
 }
 save();
 const issues=printIssues();
 if(issues.length){
  updatePrintStatus();
  $("print-status").focus();
  return;
 }
 window.printKitAnalytics?.goal("print_click"); // Counts a print-dialog click, not completed printing.
 window.print();
};
$("nav-settings").onclick=()=>navigateTo("editor-controls");
$("nav-preview").onclick=()=>navigateTo("print-preview");
onresize=()=>{fit();cancelAnimationFrame(statusFrame);statusFrame=requestAnimationFrame(updatePrintStatus)};
render();
// Intentional deep links from the public generator guides.
const launchParams=new URLSearchParams(window.location.search);
const launchMode=launchParams.get("tool");
const launchKit=launchParams.get("kit");
if(modes.includes(launchMode)){
 if(launchKit&&starterKits[launchMode]?.some(kit=>kit.id===launchKit)){
  applyCatalogStarter(launchMode,launchKit);
 }else if(mode!==launchMode){
  save();
  mode=launchMode;
  render();
 }
}
