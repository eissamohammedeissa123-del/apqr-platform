import { html } from "../dom.js";
import { setStep } from "../progress.js";
import { passed } from "../gate.js";
import { S, ls } from "../store.js";
export const STEPS = [
  ["scenarios", "تعلّم الأساسيات", "حدد هدف العرض وجمهوره، ونظّم الأفكار والشرائح."],
  ["errors", "تعرّف على الأخطاء", "قارن بين أمثلة قبل التصحيح وبعده في ست فئات."],
  ["practice", "تدرّب على التصحيح", "حل ستة مواقف تطبيقية واقرأ سبب التصحيح."],
  ["start", "راجع عرضك", "راجع عرضك أو أكمل تطبيقًا من أربع شرائح."],
  ["quiz", "قيّم نفسك", "اختبار قصير مع تفسير الإجابات."]
];
export const stepNav = (i) => html`<div class="path-footer"><a class="btn" href="${i===0?'#/home':'#/'+STEPS[i-1][0]}">السابق</a>${passed(i+1)&&i<4?html`<a class="btn" href="#/exam/${i+1}">الامتحان</a><a class="btn primary" href="#/${STEPS[i+1][0]}">التالي: ${STEPS[i+1][1]}</a>`:html`<a class="btn primary" href="#/exam/${i+1}">امتحان المرحلة ${i+1} لفتح التالية</a>`}</div>`;
export const CASES = [
 {title:"التكرار",before:"أهداف التعلم\nتحديد أهداف التعلم وتحديد أهداف التعلم.",after:"أهداف التعلم\nتحديد أهداف التعلم.",opts:["تكرار العبارة بلا وظيفة","مصطلح غير دقيق","خطأ في المصادر"],correct:0,why:"احذف التكرار غير الوظيفي مع الحفاظ على الفكرة."},
 {title:"التنظيم والترابط",before:"خطوات إعداد العرض\nالتصدير ← إعداد المحتوى ← تحديد الهدف",after:"الترتيب: 1 تحديد الهدف، 2 إعداد المحتوى، 3 التصدير.",opts:["تغيير لون الخط فقط","إعادة ترتيب المراحل وترقيمها","حذف جميع العناوين"],correct:1,why:"يجب أن يعكس ترتيب العناصر واتجاه الأسهم التسلسل المقصود. الترقيم يزيل الالتباس."},
 {title:"الدقة العلمية",before:"مستويات بلوم المعدل\nتذكر، فهم، تطبيق، تحليل، إبداع، تقويم.",after:"تذكر، فهم، تطبيق، تحليل، تقويم، إبداع.",opts:["قبول الترتيب كما هو","حذف التقويم","التحقق من ترتيب المستويات وتصحيحه"],correct:2,why:"الترتيب المعدل يضع التقويم قبل الإبداع. راجع المصدر العلمي (Anderson & Krathwohl, 2001)."},
 {title:"المصطلحات",before:"التعلم بالوسائط المتعددة\nهو التعلم عن طريق الصور فقط.",after:"التعلم بالوسائط المتعددة: التعلم باستخدام الكلمات والصور.",opts:["استبدال المصطلح بالتعلم عن طريق الصور","مطابقة التعريف مع المصطلح العلمي","الاكتفاء بتغيير حجم الخط"],correct:1,why:"المفهوم يتضمن الكلمات والصور، وليس الصور وحدها (Mayer, Multimedia Learning)."},
 {title:"الكتابة والإملاء",before:"الإتصال الفعّال أساس نجاح العرض.",after:"الاتصال الفعّال أساس نجاح العرض.",opts:["تصحيح همزة الوصل في الاتصال","حذف الجملة كلها","إضافة مصدر غير مرتبط"],correct:0,why:"تُكتب همزة المصدر في الاتصال همزة وصل، ولا تُكتب تحت الألف."},
 {title:"الإخراج البصري",before:"نص فاتح على خلفية فاتحة، ورمز صورة غير محمّلة.",after:"نص داكن واضح على خلفية فاتحة وحذف الرمز المعطّل.",opts:["إضافة مؤثرات متحركة","تصغير النص لتوفير المساحة","رفع التباين وإصلاح العنصر المعطّل"],correct:2,why:"وضوح النص والعناصر البصرية أهم من الزخرفة. افحص الشريحة في وضع العرض بعد التصدير."}
];
const key = () => "practice-v1-" + (S.user?.id || "guest");
const answers = () => ls.get(key(),{});
export function practiceView(){
 const a=answers(), n=CASES.filter((c,i)=>a[i]!==undefined).length, good=CASES.filter((c,i)=>a[i]===c.correct).length;
 return html`<section class="stack learning"><div class="section-head"><span class="eyebrow">الخطوة 3 من 5</span><h1 class="h1">تدرّب على التصحيح</h1><p class="muted">مواقف تدريبية مُعدّة وفق فئات التحليل، وليست صورًا من عروض الزملاء. اختر المعالجة الأنسب قبل رؤية الحل.</p></div>
 <div class="card progress-card" aria-live="polite"><b>${n} من 6 مكتملة · ${good} إجابات صحيحة</b><div class="bar"><i style="width:${n/6*100}%"></i></div><button class="btn sm" data-action="p-reset">إعادة التدريب</button></div>
 ${CASES.map((c,i)=>html`<article class="card stack"><h2 class="h3">موقف ${i+1} · ${c.title}</h2><div class="sample-slide"><small>نموذج شريحة</small><p>${c.before}</p></div><div class="choice-list">${c.opts.map((o,j)=>html`<button class="btn choice ${a[i]===j?'selected':''}" data-action="p-answer" data-i="${i}" data-j="${j}" aria-pressed="${a[i]===j}">${o}</button>`)}</div>
 ${a[i]!==undefined?html`<div class="note ${a[i]===c.correct?'ok':'warn'}" role="status"><b>${a[i]===c.correct?'إجابة صحيحة':'راجع المعالجة'}</b> — ${c.why}</div><div class="diff"><div class="old"><b>قبل</b><br>${c.before}</div><div class="new"><b>بعد</b><br>${c.after}</div></div>`:''}</article>`)}
 ${stepNav(2)}</section>`;
}
const rerender = el=>el.dispatchEvent(new CustomEvent("rerender",{bubbles:true}));
export const pathActions = {"step-read":el=>{setStep(el.dataset.step);location.hash=el.getAttribute("href").slice(1);},"p-answer":el=>{const a=answers();a[el.dataset.i]=Number(el.dataset.j);ls.set(key(),a);if(CASES.every((_,i)=>a[i]!==undefined))setStep("practice");rerender(el);},"p-reset":el=>{ls.set(key(),{});setStep("practice",false);rerender(el);}};
