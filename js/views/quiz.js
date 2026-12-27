import { html } from "../dom.js";
import { S, ls } from "../store.js";
import * as api from "../api.js";
import { TF, MC, THEORIES } from "../data/content.js";
import { toast } from "../ui.js";

// نخزّن الإجابات كما في الإصدار السابق: 1-20 قيمة منطقية، 21-40 رقم الخيار الأصلي (الصحيح دائماً 0 في البيانات).
// نعرض الخيارات بترتيب عشوائي ثابت لكل سؤال حتى لا تكون الإجابة دائماً الأولى.
const Q = { answers: {}, loaded: false, shown: false };
const order = (id, n) => { const a = [...Array(n).keys()]; let x = id * 9301 + 49297; for (let i = n - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const score = () => TF.filter((q) => Q.answers[q.id] === q.ans).length + MC.filter((q) => Q.answers[q.id] === q.ans).length;
const answered = () => Object.keys(Q.answers).length;

export async function fullQuizView() {
  const owner = S.user?.id || "guest";
  if (Q.owner !== owner) { Q.owner=owner; Q.loaded=false; Q.shown=false; }
  if (!Q.loaded) {
    Q.answers = ls.get("quiz-"+owner, {});
    if (S.user) { try { const r = await api.getQuiz(); if (r?.answers && (S.user?.id || "guest")===owner) Q.answers = r.answers; } catch { /* ignore */ } }
    Q.loaded = true;
  }
  const n = answered(), done = n === 40;
  return html`<section class="stack"><div><h1 class="h1" style="font-size:1.5rem">اختبر نفسك</h1>
    <a href="#/quiz">عودة إلى امتحان التقويم</a><p class="muted">اختبار إضافي من 40 سؤالاً: 20 صح/خطأ و20 اختيار من متعدد، حول أسس العروض التقديمية (${THEORIES.length} نظرية). ${S.user ? "يُحفظ تقدمك في حسابك." : "سجّل الدخول لحفظ تقدمك."}</p></div>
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

