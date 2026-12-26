import { html } from "../dom.js";
import { IDEAS } from "../data/content.js";
import { toast } from "../ui.js";
import { setDraft } from "./review.js";

// محرر شريحة تفاعلي: عنوان ونقاط وتخطيط ومعاينة حية
const E = { title: "", bullets: ["", "", ""], layout: "bullets", slides: [], idx: -1 };
const LAYOUTS = { bullets: "نقاط", cols: "عمودان", big: "نقاط كبيرة", quote: "اقتباس/فكرة", split: "نص + صورة" };
const lines = () => E.bullets.map((b) => b.trim()).filter(Boolean);

function preview() {
  const b = lines(), t = E.title || "عنوان الشريحة";
  const list = html`<ul>${b.map((x) => html`<li>${x}</li>`)}</ul>`;
  if (E.layout === "split") return html`<div class="pv split"><div><h4>${t}</h4>${list}</div><div class="ph">صورة / مخطط</div></div>`;
  if (E.layout === "quote") return html`<div class="pv quote"><h4>${t}</h4>${list}</div>`;
  return html`<div class="pv ${E.layout}"><h4>${t}</h4>${list}</div>`;
}

export function ideaView() {
  const n = lines().length;
  return html`<section class="stack"><div><h1 class="h1" style="font-size:1.5rem">محرر الفكرة</h1><p class="muted">ابدأ من فكرة جاهزة أو اكتب شريحتك، وغيّر التخطيط وشاهد المعاينة مباشرة، ثم أرسل العرض كله للمراجعة.</p></div>
    <div class="chips">${IDEAS.map((x, i) => html`<button class="chip ${E.idx === i ? "on" : ""}" data-action="i-idea" data-i="${i}">${x.title.slice(0, 34)}${x.title.length > 34 ? "…" : ""}</button>`)}</div>
    <div class="grid g2"><div class="card stack">
      <label class="lbl" for="it">عنوان الشريحة</label><input class="input" id="it" maxlength="100" value="${E.title}" data-input="i-title">
      <label class="lbl">النقاط (واحدة في كل سطر، الأفضل 3 إلى 5)</label>
      ${E.bullets.map((b, i) => html`<div class="row"><input class="input grow" maxlength="140" value="${b}" data-input="i-bullet" data-i="${i}" aria-label="نقطة ${i + 1}"><button class="btn sm ghost" data-action="i-del" data-i="${i}" aria-label="حذف النقطة">✕</button></div>`)}
      <div class="row"><button class="btn sm" data-action="i-add">+ نقطة</button></div>
      ${n > 6 ? html`<div class="note warn">${n} نقاط كثيرة؛ قسّم الشريحة.</div>` : ""}
      <div class="chips">${Object.entries(LAYOUTS).map(([k, v]) => html`<button class="chip ${E.layout === k ? "on" : ""}" data-action="i-layout" data-l="${k}">${v}</button>`)}</div></div>
      <div class="stack"><div id="pv">${preview()}</div>
        <div class="row"><button class="btn teal" data-action="i-addslide">إضافة للعرض (${E.slides.length})</button><button class="btn" data-action="i-copy">نسخ النص</button><button class="btn" data-action="i-txt">تنزيل TXT</button></div></div></div>
    ${E.slides.length ? html`<div class="card stack"><b>شرائح العرض (${E.slides.length})</b><ol class="sm">${E.slides.map((s, i) => html`<li>${s.title} <button class="btn sm ghost" data-action="i-rm" data-i="${i}">حذف</button></li>`)}</ol>
      <button class="btn primary" data-action="i-review">🔍 أرسل العرض للمراجعة</button></div>` : ""}</section>`;
}
const asText = (s) => `${s.title}\n${s.bullets.map((b) => "- " + b).join("\n")}`;
const rr = (el) => el.dispatchEvent(new CustomEvent("rerender", { bubbles: true }));
export const ideaActions = {
  "i-idea": (el) => { const x = IDEAS[+el.dataset.i]; E.idx = +el.dataset.i; E.title = x.title; E.slides = x.slides.map((s) => ({ title: s.replace(/^\d+\.\s*/, ""), bullets: [] })); E.bullets = ["", "", ""]; E.title = E.slides[0]?.title || x.title; rr(el); toast("أضفتُ عناوين الشرائح؛ أكمل النقاط لكل شريحة", "ok"); },
  "i-title": (el) => { E.title = el.value; document.getElementById("pv").innerHTML = preview().s; },
  "i-bullet": (el) => { E.bullets[+el.dataset.i] = el.value; document.getElementById("pv").innerHTML = preview().s; },
  "i-add": (el) => { if (E.bullets.length < 10) E.bullets.push(""); rr(el); },
  "i-del": (el) => { E.bullets.splice(+el.dataset.i, 1); if (!E.bullets.length) E.bullets = [""]; rr(el); },
  "i-layout": (el) => { E.layout = el.dataset.l; rr(el); },
  "i-addslide": (el) => { if (!E.title.trim()) return toast("اكتب عنوان الشريحة", "err"); E.slides.push({ title: E.title.trim(), bullets: lines() }); E.title = ""; E.bullets = ["", "", ""]; rr(el); },
  "i-rm": (el) => { E.slides.splice(+el.dataset.i, 1); rr(el); },
  "i-copy": async () => { try { await navigator.clipboard.writeText(asText({ title: E.title, bullets: lines() })); toast("تم النسخ", "ok"); } catch { toast("تعذّر النسخ", "err"); } },
  "i-txt": () => { const u = URL.createObjectURL(new Blob([[...E.slides, { title: E.title, bullets: lines() }].filter((s) => s.title).map(asText).join("\n\n")], { type: "text/plain;charset=utf-8" })); const a = document.createElement("a"); a.href = u; a.download = "slides.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); },
  "i-review": () => { const t = E.slides.map((s, i) => `[[slide ${i + 1}]]\n${asText(s)}`).join("\n\n"); setDraft({ name: "عرض من محرر الفكرة", text: t, source: "paste" }); location.hash = "#/review/local"; },
};
