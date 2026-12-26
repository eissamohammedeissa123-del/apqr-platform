import { html } from "../dom.js";
import { AUDIENCES, THEORIES, EXTRA_ERRORS, PACE } from "../data/content.js";

const list = (a) => (Array.isArray(a) ? html`<ul class="list sm">${a.map((x) => (x && typeof x === "object" ? html`<li><b>${x.label}:</b> ${x.text}</li>` : html`<li>${x}</li>`))}</ul>` : html`<p class="sm">${a}</p>`);
const head = (t, d) => html`<div><h1 class="h1" style="font-size:1.5rem">${t}</h1><p class="muted">${d}</p></div>`;

let aud = AUDIENCES[0].id, slidesN = 10;
export const learnActions = {
  "sc-pick": (el) => { aud = el.dataset.id; el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
  "sc-n": (el) => { slidesN = Math.max(1, Math.min(60, +el.value || 10)); el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
};

export function scenariosView() {
  const a = AUDIENCES.find((x) => x.id === aud) || AUDIENCES[0];
  const mins = Math.round(slidesN * (PACE[a.id] || 2));
  return html`<section class="stack">${head("سيناريو الجمهور", "اختر جمهورك لتعرف هيكل العرض وما يناسبه.")}
    <div class="chips">${AUDIENCES.map((x) => html`<button class="chip ${x.id === a.id ? "on" : ""}" data-action="sc-pick" data-id="${x.id}">${x.title}</button>`)}</div>
    <div class="card stack"><div class="row"><label class="sm b" for="nsl">عدد الشرائح</label><input class="input" id="nsl" type="number" min="1" max="60" value="${slidesN}" style="width:90px" data-change="sc-n">
      <span class="badge info">الزمن المتوقع ≈ ${mins} دقيقة</span></div>
      <div><h3 class="h3">هيكل العرض</h3>${list(a.structure)}</div>
      <div><h3 class="h3">إرشادات الشرائح</h3>${list(a.slideGuidance)}</div>
      <div><h3 class="h3">أفكار تفاعل</h3>${list(a.interactiveTips)}</div></div></section>`;
}

export function theoriesView() {
  return html`<section class="stack">${head(`نظريات العرض (${THEORIES.length})`, "اضغط على أي نظرية لترى مبادئها وكيف تطبقها.")}
    ${THEORIES.map((t) => html`<details class="card flat"><summary>${t.num}. ${t.title}</summary><div class="stack" style="margin-top:8px"><p class="sm">${t.explanation}</p>
      <div><b class="sm">المبادئ</b>${list(t.principles)}</div><div><b class="sm">على شرائحك</b>${list(t.slideApplication)}</div></div></details>`)}</section>`;
}

export function errorsView() {
  return html`<section class="stack">${head("أخطاء شائعة", "افحص عرضك بهذه القائمة، ثم استخدم «حلّل النص» للكشف التلقائي عن بعضها.")}
    ${EXTRA_ERRORS.map((e, i) => html`<div class="card flat"><h3 class="h3">${i + 1}. ${e.title}</h3>
      <div class="diff"><div class="old"><b class="xs">المشكلة</b><br>${e.problem}</div><div class="new"><b class="xs">الحل</b><br>${e.fix}</div></div></div>`)}
    <a class="btn primary" href="#/home">جرّب التحليل على عرضك</a></section>`;
}
