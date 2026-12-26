import { html } from "../dom.js";
import { S, ls } from "../store.js";
import * as api from "../api.js";
import { TF, MC, THEORIES } from "../data/content.js";
import { setStep } from "../progress.js";
import { stepNav } from "./path.js";
import { toast } from "../ui.js";

// نخزّن الإجابات كما في الإصدار السابق: 1-20 قيمة منطقية، 21-40 رقم الخيار الأصلي (الصحيح دائماً 0 في البيانات).
// نعرض الخيارات بترتيب عشوائي ثابت لكل سؤال حتى لا تكون الإجابة دائماً الأولى.
const Q = { answers: {}, loaded: false, shown: false };
const order = (id, n) => { const a = [...Array(n).keys()]; let x = id * 9301 + 49297; for (let i = n - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const score = () => TF.filter((q) => Q.answers[q.id] === q.ans).length + MC.filter((q) => Q.answers[q.id] === q.ans).length;
const answered = () => Object.keys(Q.answers).length;

async function fullQuizView() {
  const owner = S.user?.id || "guest";
  if (Q.owner !== owner) { Q.owner=owner; Q.loaded=false; Q.shown=false; }
  if (!Q.loaded) {
    Q.answers = ls.get("quiz-"+owner, {});
    if (S.user) { try { const r = await api.getQuiz(); if (r?.answers && (S.user?.id || "guest")===owner) Q.answers = r.answers; } catch { /* ignore */ } }
    Q.loaded = true;
  }
  const n = answered(), done = n === 40;
  return html`<section class="stack"><div><h1 class="h1" style="font-size:1.5rem">اختبر نفسك</h1>
    <a href="#/quiz">عودة إلى التقويم القصير</a><p class="muted">اختبار إضافي من 40 سؤالاً: 20 صح/خطأ و20 اختيار من متعدد، حول أسس العروض التقديمية (${THEORIES.length} نظرية). ${S.user ? "يُحفظ تقدمك في حسابك." : "سجّل الدخول لحفظ تقدمك."}</p></div>
    <div class="card"><div class="row between"><b>${n} / 40 تمت الإجابة</b>${done ? html`<span class="badge ok">النتيجة ${score()} / 40</span>` : ""}</div><div class="bar" style="margin-top:8px"><i style="width:${(n / 40) * 100}%"></i></div>
      <div class="row" style="margin-top:10px"><button class="btn sm" data-action="q-reset">إعادة الاختبار</button>${n ? html`<button class="btn sm" data-action="q-show">${Q.shown ? "إخفاء" : "إظهار"} الشرح</button>` : ""}</div></div>
    <h2 class="h2">أولاً: صح أم خطأ</h2>
    ${TF.map((q) => { const a = Q.answers[q.id], has = a !== undefined; return html`<div class="card flat"><b>${q.id}. ${q.q}</b>
      <div class="row" style="margin-top:6px">${[true, false].map((v) => html`<button class="btn sm ${has && a === v ? "primary" : ""}" data-action="q-tf" data-id="${q.id}" data-v="${v}">${v ? "صح" : "خطأ"}</button>`)}
      ${has ? html`<span class="badge ${a === q.ans ? "ok" : "bad"}">${a === q.ans ? "صحيحة" : "خاطئة"}</span>` : ""}</div>
      ${has && Q.shown ? html`<p class="sm muted">${q.exp}</p>` : ""}</div>`; })}
    <h2 class="h2">ثانياً: اختيار من متعدد</h2>
    ${MC.map((q) => { const a = Q.answers[q.id], has = a !== undefined; return html`<div class="card flat"><b>${q.id}. ${q.q}</b>
      <div class="stack" style="margin-top:6px">${order(q.id, q.opts.length).map((idx) => html`<button class="btn sm ${has && a === idx ? "primary" : ""}" style="display:block;width:100%;text-align:right" data-action="q-mc" data-id="${q.id}" data-v="${idx}">${q.opts[idx]}</button>`)}</div>
      ${has ? html`<span class="badge ${a === q.ans ? "ok" : "bad"}">${a === q.ans ? "صحيحة" : "خاطئة"}</span>` : ""}
      ${has && Q.shown ? html`<p class="sm muted">${q.exp}</p>` : ""}</div>`; })}</section>`;
}

let t;
function persist() {
  ls.set("quiz-"+Q.owner, Q.answers);
  if (!S.user) return;
  clearTimeout(t);
  const owner=Q.owner, a={...Q.answers}, v=answered()===40?score():null;
  t = setTimeout(() => {if(S.user?.id===owner) api.saveQuiz(a, v).catch(()=>toast("تعذّر حفظ التقدم","err"));},600);
}
export const quizActions = {
  "q-tf": (el) => { Q.answers[el.dataset.id] = el.dataset.v === "true"; persist(); el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
  "q-mc": (el) => { Q.answers[el.dataset.id] = +el.dataset.v; persist(); el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
  "q-show": (el) => { Q.shown = !Q.shown; el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
  "q-reset": (el) => { Q.answers = {}; Q.shown = false; persist(); el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
};

// التقويم الأساسي مستقل عن بنك الأسئلة القديم المحفوظ في الحساب.
const SHORT = [
["تكررت عبارة كاملة بلا وظيفة في شريحة. ما الإجراء؟",["حذف التكرار مع حفظ المعنى","تغيير اللون","إضافة صورة عشوائية"],0,"احذف التكرار غير الوظيفي."],
["كيف تتأكد من صحة ترتيب مراحل نموذج علمي؟",["الاعتماد على شكل السهم","مطابقة الترتيب مع مصدر موثوق","حذف الأسماء"],1,"الترتيب يُراجع في المصدر العلمي الأصلي."],
["ظهر تعريف علمي مخالف لمرجع المقرر. ماذا تفعل؟",["تقبله لأنه من أداة ذكية","تكتفي بالإملاء","تتحقق وتصحح التعريف"],2,"المراجعة العلمية تسبق اعتماد التعريف."],
["ما التصرف عند وجود مصطلح غير دقيق؟",["مطابقته مع الاستخدام التخصصي","اختصاره عشوائيًا","تركه دائمًا"],0,"تحقق من اسم المفهوم وتعريفه في سياقه."],
["ما الكتابة الصحيحة؟",["الإتصال","الأتصال","الاتصال"],2,"الاتصال مصدر يبدأ بهمزة وصل."],
["نص فاتح على خلفية فاتحة. ما الحل؟",["زيادة الحركة","رفع تباين النص والخلفية","تصغير الخط"],1,"التباين يساعد على وضوح النص."],
["أي شريحة تخفف الحمل المعرفي؟",["فكرة واضحة مع عناصر لازمة فقط","كل معلومات المحاضرة","عدة صور غير مرتبطة"],0,"تقليل العناصر الزائدة يدعم التركيز."],
["أين يوضع شرح الرسم؟",["في شريحة بعيدة","مخفيًا خلف الرسم","قريبًا من العنصر الذي يوضحه"],2,"التجاور المكاني يوضح العلاقة."],
["اقترحت أداة ذكية رقمًا بلا مصدر. ماذا تفعل؟",["تنشره فورًا","تتحقق من المصدر أو تزيله","تضيف مصدرًا متخيلًا"],1,"لا تُعتمد الأرقام بلا تحقق."],
["بعد تصدير العرض إلى PDF، ما الخطوة؟",["تراجعه بصريًا للتأكد من الظهور","تكتفي بفتح النص","تحذف المراجع"],0,"ظهور العناصر بعد التصدير يحتاج فحصًا."],
["متى يكون التكرار مقبولًا؟",["دائمًا","عندما يخدم التلخيص أو التعزيز","إذا كان النص طويلًا"],1,"التكرار الهادف يخدم الفهم."],
["ما دور المراجعة الآلية؟",["إثبات صحة كل معلومة","استبدال حكم الطالب","اقتراح مؤشرات يراجعها الطالب"],2,"القرار النهائي للمستخدم بعد التحقق."]
];
const shortKey=()=> "short-quiz-v1-"+(S.user?.id||"guest");
const shortState=()=>ls.get(shortKey(),{answers:{},submitted:false});
export async function quizView(arg){
 if(arg==="full") return fullQuizView();
 const q=shortState(), a=q.answers||{}, count=SHORT.filter((x,i)=>a[i]!==undefined).length, grade=SHORT.filter((x,i)=>a[i]===x[2]).length;
 return html`<section class="stack learning"><div class="section-head"><span class="eyebrow">الخطوة 5 من 5</span><h1 class="h1">قيّم نفسك</h1><p class="muted">12 سؤالًا مرتبطًا بالمهارات الأساسية. النتيجة تدريبية ومحفوظة في هذا المتصفح فقط.</p></div>
 <div class="card progress-card"><b>${count} / ${SHORT.length} تمت الإجابة</b><div class="bar"><i style="width:${count/SHORT.length*100}%"></i></div>${q.submitted?html`<div class="note ok" role="status">النتيجة: ${grade} من ${SHORT.length} · ${Math.round(grade/SHORT.length*100)}%</div>`:''}<div class="row"><button class="btn primary" data-action="sq-submit" ${count!==SHORT.length||q.submitted?"disabled":""}>عرض النتيجة</button><button class="btn" data-action="sq-reset">إعادة الاختبار</button></div></div>
 ${SHORT.map(([title,opts,correct,exp],i)=>html`<article class="card flat stack"><b>${i+1}. ${title}</b><div class="choice-list">${opts.map((o,j)=>html`<button class="btn choice ${a[i]===j?'selected':''}" data-action="sq-answer" data-i="${i}" data-j="${j}" aria-pressed="${a[i]===j}" ${q.submitted?"disabled":""}>${o}</button>`)}</div>${q.submitted?html`<div class="note ${a[i]===correct?'ok':'warn'}">${a[i]===correct?'صحيح':'الإجابة الصحيحة: '+opts[correct]} — ${exp}</div>`:''}</article>`)}
 <button class="btn primary" data-action="sq-submit" ${count!==SHORT.length||q.submitted?"disabled":""}>عرض النتيجة</button>
 <a class="btn" href="#/quiz/full">اختياري: بنك الأسئلة الموسع (40 سؤالًا)</a>${q.submitted?html`<a class="btn primary" href="#/feedback">شارك رأيك في المنصة</a>`:""}${stepNav(4)}</section>`;
}
const sr=(el)=>el.dispatchEvent(new CustomEvent("rerender",{bubbles:true}));
Object.assign(quizActions,{
 "sq-answer":el=>{const a=shortState();if(a.submitted)return;a.answers[el.dataset.i]=+el.dataset.j;ls.set(shortKey(),a);sr(el);},
 "sq-submit":el=>{const a=shortState();if(SHORT.every((x,i)=>a.answers[i]!==undefined)){a.submitted=true;ls.set(shortKey(),a);setStep("quiz");sr(el);window.scrollTo(0,0);}},
 "sq-reset":el=>{ls.set(shortKey(),{answers:{},submitted:false});setStep("quiz",false);sr(el);}
});
