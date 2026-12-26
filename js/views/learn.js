import { html } from "../dom.js";
import { AUDIENCES, THEORIES, EXTRA_ERRORS, PACE } from "../data/content.js";
import { EVIDENCE, REFERENCES } from "../data/evidence.js";
import { CASES, stepNav } from "./path.js";
const list = a => Array.isArray(a)?html`<ul class="list sm">${a.map(x=>html`<li>${x && typeof x==="object"?html`<b>${x.label}:</b> ${x.text}`:x}</li>`)}</ul>`:html`<p>${a}</p>`;
const head=(n,t,d)=>html`<div class="section-head"><span class="eyebrow">الخطوة ${n} من 5</span><h1 class="h1">${t}</h1><p class="muted">${d}</p></div>`;
let aud="university_stage", slidesN=10;
const allowed=AUDIENCES.filter(x=>["university_stage","graduates","faculty"].includes(x.id));
const rr=el=>el.dispatchEvent(new CustomEvent("rerender",{bubbles:true}));
export const learnActions={"sc-pick":el=>{aud=el.dataset.id;rr(el);},"sc-n":el=>{slidesN=Math.max(1,Math.min(60,+el.value||10));rr(el);}};
const core=["cognitive_load","multimedia","metacognition","gestalt","useful_repetition"];
const theories=ts=>ts.map(t=>html`<details class="card flat"><summary>${t.title}</summary><p>${t.explanation}</p><b>التطبيق</b>${list(t.slideApplication)}</details>`);
export function scenariosView(){
 const a=allowed.find(x=>x.id===aud)||allowed[0];
 return html`<section class="stack learning">${head(1,"تعلّم أساسيات العرض الأكاديمي","حدّد هدف العرض والجمهور، ورتّب المحتوى وطبّق مبادئ العرض الواضح.")}
 <div class="card stack"><h2 class="h2">هيكل العرض</h2><div class="chips">${allowed.map(x=>html`<button class="chip ${x.id===a.id?'on':''}" data-action="sc-pick" data-id="${x.id}">${x.title}</button>`)}</div>${list(a.structure)}
 <h3 class="h3">إرشادات الشرائح</h3>${list(a.slideGuidance)}
 <details><summary>أفكار تفاعل وتقدير الوقت</summary>${list(a.interactiveTips)}<label class="row">عدد الشرائح <input class="input" type="number" min="1" max="60" value="${slidesN}" style="width:90px" data-change="sc-n"></label><p class="muted">تقدير استرشادي: ${Math.round(slidesN*(PACE[a.id]||2))} دقيقة، ويختلف حسب المحتوى.</p></details></div>
 <h2 class="h2">مبادئ أساسية وتطبيقاتها</h2>${theories(THEORIES.filter(t=>core.includes(t.id)))}
 <details class="card"><summary>مبادئ إضافية</summary><div class="stack">${theories(THEORIES.filter(t=>!core.includes(t.id)))}</div></details>
 <details class="card"><summary>مصادر علمية مرتبطة بالمبادئ</summary><p class="sm muted">مراجع مختارة من تقرير المشروع؛ للمراجعة والتوسع.</p><ul class="list">${REFERENCES.map(([t,u])=>html`<li><a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a></li>`)}</ul></details><a class="btn" href="#/idea">اختياري: جرّب محرر نموذج الشريحة</a>${stepNav(0)}</section>`;
}
export const theoriesView=scenariosView;
export function errorsView(){
 return html`<section class="stack learning">${head(2,"تعرّف على الأخطاء الشائعة","أمثلة من الدراسة الاستطلاعية، ثم نماذج تدريبية للفئات الست.")}
 <div class="card stack"><h2 class="h2">أمثلة من التحليل</h2><p class="muted sm">مقتطفات من العروض محل الدراسة كما وردت في ملحق (أ) بتقرير التحليل. المقارنة مع نموذج تصحيح مقترح وليست نسخة معدلة من الملف الأصلي. لا تعمم النتائج على جميع الطلاب.</p>
 ${EVIDENCE.map((c,i)=>html`<details class="evidence" ${i===0?"open":""}><summary>${c.title} <span class="muted xs">· ${c.loc}</span></summary><div class="evidence-grid"><div><b>مقتطف من الشريحة الأصلية</b><img loading="lazy" src="assets/cases/case-${c.n}.png" alt="${c.alt}"></div><div class="evidence-after"><b>نموذج التصحيح المقترح</b><p>${c.after}</p></div></div><p class="sm">${c.why} ${c.url?html`<a href="${c.url}" target="_blank" rel="noopener noreferrer">${c.ref}</a>`:""}</p></details>`)}</div>
 <h2 class="h2">نماذج تعليمية للفئات الست</h2>
 ${CASES.map(c=>html`<article class="card"><h2 class="h3">${c.title}</h2><div class="diff"><div class="old"><b>قبل التصحيح</b><br>${c.before}</div><div class="new"><b>بعد التصحيح</b><br>${c.after}</div></div><p class="sm">${c.why}</p></article>`)}
 <details class="card"><summary>إرشادات إضافية للإخراج والعرض</summary>${EXTRA_ERRORS.map(e=>html`<div class="list"><p><b>${e.title}</b> — ${e.fix}</p></div>`)}</details>${stepNav(1)}</section>`;
}
