import { html } from "../dom.js";
import { S } from "../store.js";
import * as api from "../api.js";
import { STEPS } from "./path.js";
import { refreshPath, passed } from "../gate.js";
import { toast, noticeBox } from "../ui.js";

const E = { owner: null, stage: 0, data: null, answers: {}, result: null, busy: false };
const rr = (el) => el.dispatchEvent(new CustomEvent("rerender", { bubbles: true }));
export const resetExam = () => Object.assign(E, { owner: null, stage: 0, data: null, answers: {}, result: null, busy: false });

export function reinforcement(r, stage) {
  if (r.passed && r.pct === 100) return ["ممتاز! درجة كاملة 🌟", stage === 5 ? "أنهيت المسار كاملًا بإتقان. أصبح بنك الأسئلة الموسع مفتوحًا لك." : "أتقنت هذه المرحلة تمامًا، والمرحلة التالية أصبحت مفتوحة."];
  if (r.passed) return ["أحسنت! اجتزت المرحلة 🎉", (stage === 5 ? "أنهيت المسار كاملًا." : "المرحلة التالية أصبحت مفتوحة.") + " راجع تفسير ما أخطأت فيه لتثبيت الفهم."];
  if (r.need - r.score <= 1) return ["اقتربت جدًا 💪", "ينقصك سؤال واحد فقط. اقرأ التفسير ثم أعد المحاولة."];
  return ["لا بأس، التعلم خطوة خطوة 🌱", "ارجع إلى محتوى المرحلة، ثم أعد المحاولة. عدد المحاولات مفتوح."];
}

export function examView(stage) {
  if (E.owner !== S.user?.id || E.stage !== stage) { resetExam(); E.owner = S.user?.id; E.stage = stage; }
  const [route, title] = STEPS[stage - 1];
  const head = html`<div class="section-head"><span class="eyebrow">الخطوة ${stage} من 5</span><h1 class="h1">امتحان: ${title}</h1></div>`;
  const back = stage === 4 ? "start" : stage === 5 ? "home" : route;
  if (!E.data) return html`<section class="stack learning">${head}<div class="card stack">
    <p>${stage === 4 ? "راجع أربع شرائح تدريبية (أو احفظ عرضك وشغّل المراجعة الذكية لتجتاز هذه المرحلة)." : "أسئلة على ما تعلمته في هذه المرحلة."} تحتاج ${S.path?.pass_pct || 60}% على الأقل لفتح ما بعدها، والمحاولات مفتوحة.</p>
    ${S.path?.stages?.[stage]?.passed ? html`<p class="note ok">اجتزت هذه المرحلة من قبل. أفضل نتيجة: ${S.path.stages[stage].best}%</p>` : ""}
    <div class="row"><button class="btn primary" data-action="ex-start">ابدأ الامتحان</button><a class="btn" href="#/${back}">مراجعة المحتوى</a></div></div></section>`;
  const res = E.result, byId = new Map((res?.results || []).map((x) => [x.id, x]));
  const n = E.data.questions.filter((q) => E.answers[q.id] !== undefined).length, total = E.data.questions.length;
  return html`<section class="stack learning">${head}
    <div class="card progress-card" aria-live="polite">${res ? html`<div class="note ${res.passed ? "ok" : "warn"}" role="status">النتيجة: ${res.score} من ${res.total} · ${res.pct}% · ${res.passed ? "ناجح" : "المطلوب " + res.need + " إجابات صحيحة"}</div>` : html`<b>${n} / ${total} تمت الإجابة</b><div class="bar"><i style="width:${(n / total) * 100}%"></i></div>`}</div>
    ${E.data.questions.map((q, i) => { const r = byId.get(q.id); return html`<article class="card flat stack">${q.context ? html`<div class="sample-slide"><small>نموذج شريحة</small><p style="white-space:pre-line">${q.context}</p></div>` : ""}<b>${i + 1}. ${q.prompt}</b>
      <div class="choice-list">${q.options.map((o) => html`<button class="btn choice ${E.answers[q.id] === o.i ? "selected" : ""}" data-action="ex-answer" data-q="${q.id}" data-j="${o.i}" aria-pressed="${E.answers[q.id] === o.i}" ${res ? "disabled" : ""}>${o.t}</button>`)}</div>
      ${r ? html`<div class="note ${r.right ? "ok" : "warn"}">${r.right ? "صحيح" : "إجابة غير صحيحة"} — ${r.exp}</div>` : ""}</article>`; })}
    ${res ? html`<div class="row">${res.passed ? html`<a class="btn primary" href="#/${stage === 5 ? "home" : STEPS[stage][0]}">${stage === 5 ? "الرئيسية" : "انتقل إلى: " + STEPS[stage][1]}</a>` : html`<button class="btn primary" data-action="ex-start">أعد المحاولة</button><a class="btn" href="#/${back}">راجع المحتوى</a>`}${res.passed && stage === 5 ? html`<a class="btn" href="#/quiz/full">بنك الأسئلة الموسع</a><a class="btn" href="#/feedback">شارك رأيك</a>` : ""}</div>`
      : html`<button class="btn primary" data-action="ex-submit" ${n !== total || E.busy ? "disabled" : ""}>سلّم الإجابات</button>`}</section>`;
}

export const examActions = {
  "ex-start": async (el) => {
    const stage = E.stage;
    if (!passed(stage - 1)) return toast("اجتز المرحلة السابقة أولًا", "err");
    try { E.data = await api.getExam(stage); E.answers = {}; E.result = null; rr(el); window.scrollTo(0, 0); }
    catch { toast("تعذّر تحميل الامتحان، حاول مرة أخرى", "err"); }
  },
  "ex-answer": (el) => { if (E.result) return; E.answers[el.dataset.q] = +el.dataset.j; rr(el); },
  "ex-submit": async (el) => {
    if (E.busy || !E.data) return;
    E.busy = true;
    try {
      E.result = await api.submitExam(E.data.attempt, E.answers);
      await refreshPath();
      rr(el); window.scrollTo(0, 0);
      const [t, b] = reinforcement(E.result, E.stage);
      noticeBox(t, b);
    } catch { toast("تعذّر تسليم الإجابات، حاول مرة أخرى", "err"); }
    finally { E.busy = false; }
  },
};
