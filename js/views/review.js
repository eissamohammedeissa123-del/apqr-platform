import { html, raw, esc } from "../dom.js";
import { S } from "../store.js";
import * as api from "../api.js";
import * as A from "../analyzer.js";
import { toast, confirmBox, spinner } from "../ui.js";

// حالة شاشة المراجعة الحالية
export const R = { id: null, name: "", source: "paste", slides: [], original: [], meta: [], locked: new Set(), pending: {}, busy: {}, ai: null, aiState: "idle", defense: null, defState: "idle", tab: "slides", dirty: false, loaded: false };
let rerender = () => {};
export const bindRerender = (fn) => { rerender = fn; };

export function setDraft({ id = null, name, text, meta = [], source = "paste", review = null, original = null, blob = null }) {
  const s = A.splitSlides(text).map((x) => x.text);
  Object.assign(R, { id, name, source, blob, slides: s, original: original ? A.splitSlides(original).map((x) => x.text) : [...s], meta, locked: new Set(), pending: {}, busy: {}, ai: review?.engine ? review : null, aiState: review?.engine ? "done" : "idle", defense: review?.defense ?? null, defState: review?.defense ? "done" : "idle", tab: "slides", dirty: false, loaded: true });
  R.locked = new Set(A.detectTerms(text).slice(0, 8));
}
export function clearDraft(){ Object.assign(R,{id:null, name:"", slides:[], original:[], meta:[], blob:null, loaded:false, ai:null, defense:null, pending:{}, busy:{}, dirty:false}); }
const textNow = () => R.slides.map((t, i) => `[[slide ${i + 1}]]\n${t}`).join("\n\n");
const analysis = () => A.analyze(textNow(), R.meta);

export async function loadSaved(id) {
  if (R.loaded && R.id === id) return;
  if (!S.user) { clearDraft(); return; }
  const owner=S.user.id;
  const f = await api.getFile(id);
  if(S.user?.id!==owner || location.hash!== "#/review/"+id) return;
  setDraft({ id: f.id, name: f.file_name, text: f.extracted_text || "", meta: f.deck_meta || [], source: f.source, review: f.review, original: f.original_text });

}

const levelCls = { bad: "bad", warn: "warn" };
const statusChip = () => ({
  idle: html`<span class="badge">المراجعة الذكية لم تُشغَّل</span>`,
  run: html`<span class="badge info"><span class="spin"></span> جارٍ المراجعة الذكية…</span>`,
  done: html`<span class="badge ok">✓ مراجعة ذكية جاهزة${R.ai?.engine === "rules" ? " (قواعد مبسطة)" : ""}</span>`,
  fail: html`<span class="badge bad">تعذّرت المراجعة الذكية</span> <button class="btn sm" data-action="r-ai">إعادة المحاولة</button>`,
}[R.aiState]);

function slideCard(s, i, a) {
  const n = i + 1, h = a.hyg[i], slop = a.slop.filter((x) => x.slide === n), cl = a.claims.filter((x) => x.slide === n), lg = a.long.filter((x) => x.slide === n);
  const p = R.pending[i], busy = R.busy[i];
  return html`<article class="slide-card" id="s${n}">
    <div class="row between"><div class="row"><span class="slide-n">${n}</span><span class="xs muted">${h.words} كلمة · ${h.lines} سطر</span></div>
      <div class="chips">
        ${slop.length ? html`<span class="badge warn">حشو ${slop.length}</span>` : ""}
        ${lg.length ? html`<span class="badge warn">جمل طويلة ${lg.length}</span>` : ""}
        ${cl.length ? html`<span class="badge info">ادعاءات ${cl.length}</span>` : ""}
        ${h.items.map((x) => html`<span class="badge ${levelCls[x.level]}">${{ density: "ازدحام", bullets: "نقاط كثيرة", arrow: "اتجاه سهم", contrast: "تباين", font: "خط صغير" }[x.code]}</span>`)}
        ${!slop.length && !lg.length && !cl.length && !h.items.length ? html`<span class="badge ok">لا ملاحظات آلية</span>` : ""}
      </div></div>
    <textarea class="ta" style="min-height:110px;margin-top:8px" data-change="r-edit" data-i="${i}" aria-label="نص الشريحة ${n}">${s}</textarea>
    <div class="row" style="margin-top:8px">
      <button class="btn sm" data-action="r-human" data-i="${i}" data-act="shorten" ${busy ? "disabled" : ""}>✂️ اختصر للنصف</button>
      <button class="btn sm" data-action="r-human" data-i="${i}" data-act="speech" ${busy ? "disabled" : ""}>🎤 صياغة شفهية</button>
      <button class="btn sm" data-action="r-human" data-i="${i}" data-act="terms" ${busy ? "disabled" : ""}>🔒 صحّح مع حفظ المصطلحات</button>
      ${slop.length ? html`<button class="btn sm" data-action="r-clean" data-i="${i}">🧹 احذف الحشو محلياً</button>` : ""}
      ${cl.length ? html`<button class="btn sm" data-action="r-tag" data-i="${i}">🏷️ وسم الادعاءات</button>` : ""}
      ${busy ? spinner("جارٍ المعالجة…") : ""}
    </div>
    ${p ? html`<div class="stack" style="margin-top:10px"><div class="diff"><div class="old"><b class="xs">قبل</b><br>${s}</div><div class="new"><b class="xs">بعد</b><br>${p.text}</div></div>
      ${p.reason ? html`<div class="note ok"><b>لماذا؟</b> ${p.reason}</div>` : ""}
      <div class="row"><button class="btn sm teal" data-action="r-apply" data-i="${i}">اعتمد التعديل</button><button class="btn sm ghost" data-action="r-discard" data-i="${i}">تجاهل</button></div></div>` : ""}
    ${slop.length + cl.length + lg.length + h.items.length ? html`<details style="margin-top:8px"><summary class="sm">تفاصيل الملاحظات</summary><ul class="list sm">
      ${slop.map((x) => html`<li><mark class="slop">${x.phrase}</mark> — ${x.why}. <b>البديل:</b> ${x.fix}</li>`)}
      ${lg.map((x) => html`<li>جملة من ${x.words} كلمة: «${x.sentence}»</li>`)}
      ${cl.map((x) => html`<li><span class="badge info">${x.note}</span> ${x.claim}</li>`)}
      ${h.items.map((x) => html`<li><span class="badge ${levelCls[x.level]}">نظافة</span> ${x.msg}</li>`)}
      ${h.layout ? html`<li>💡 <b>تخطيط مقترح:</b> ${h.layout}</li>` : ""}
    </ul></details>` : ""}
  </article>`;
}

function scoreBox(a) {
  const sc = a.score, col = sc.total >= 80 ? "var(--ok)" : sc.total >= 60 ? "var(--warn)" : "var(--bad)";
  const L = { slop: "الحشو والجمل", density: "الكثافة", evidence: "الأدلة", repetition: "التكرار", hygiene: "التصميم" };
  return html`<div class="card"><div class="row" style="gap:18px">
    <div class="ring" style="--v:${sc.total};--c:${col}"><b>${sc.total}</b></div>
    <div class="grow" style="min-width:200px"><div class="h3">مؤشر استرشادي: ${sc.label}</div>
      ${Object.entries(sc.parts).map(([k, v]) => html`<div class="row xs" style="margin:3px 0"><span style="width:84px">${L[k]}</span><div class="bar grow"><i style="width:${v}%"></i></div><b style="width:28px">${v}</b></div>`)}</div></div></div>`;
}

function reportSummary(a){
 const layout=a.hyg.reduce((n,h)=>n+h.items.length,0);
 const groups=[["ادعاءات تستدعي التحقق",a.claims.length,"راجع الأرقام والادعاءات مع المصادر قبل اعتمادها."],["التكرار",a.rep.length,"راجع التكرار واحذف غير الوظيفي."],["الحشو والجمل الطويلة",a.slop.length+a.long.length,"اختصر دون حذف المعنى أو المصطلحات."],["كثافة وعناصر إخراج مرصودة",layout,"افحص مواضع الأسهم والتنسيق في العرض الأصلي."]];
 return html`<div class="card stack"><h2 class="h2">ملخص الملاحظات والإجراءات</h2><div class="report-grid">${groups.map(([label,n,tip])=>html`<div><b>${n}</b><strong>${label}</strong><p class="sm muted">${tip}</p></div>`)}</div><p class="sm muted">الأعداد مؤشرات قد تتداخل؛ لا تُعد حصرًا للأخطاء. راجع الإملاء والمصطلحات والدقة العلمية يدويًا حتى عند عدم رصد ملاحظات.</p><div class="row"><a class="btn" href="#/errors">أمثلة التصحيح</a><a class="btn" href="#/checklist">قائمة المراجعة</a></div></div>`;
}
function aiTab(a) {
  if (R.aiState === "run") return html`<div class="card">${spinner("الذكاء الاصطناعي يقرأ عرضك…")}</div>`;
  if (!R.ai) return html`<div class="card center stack"><p class="muted">لم تُشغَّل المراجعة الذكية بعد.</p><button class="btn primary" data-action="r-ai">شغّل المراجعة الذكية</button></div>`;
  const r = R.ai;
  return html`<div class="stack">
    <div class="card"><div class="row between"><div class="h3">${r.decision || "التقييم"}</div><span class="badge info">${r.overall_score ?? "-"}/100 · ${r.engine === "rules" ? "قواعد" : r.provider || "AI"}</span></div>
      <p>${r.summary}</p>${r.engine === "rules" ? html`<div class="note warn">هذا تحليل مبسّط لأن خدمة الذكاء الاصطناعي لم تردّ. أعد المحاولة لاحقاً.</div>` : ""}</div>
    ${(r.strengths || []).length ? html`<div class="card"><div class="h3">نقاط القوة</div><ul class="list">${r.strengths.map((x) => html`<li>✅ ${x}</li>`)}</ul></div>` : ""}
    ${(r.issues || []).length ? html`<div class="card"><div class="h3">ملاحظات</div><ul class="list sm">${r.issues.map((x) => html`<li><span class="badge">${x.location}</span> <b>${x.category}</b>: ${x.problem}<br><span class="muted">الحل:</span> ${x.fix}</li>`)}</ul></div>` : ""}
    ${(r.slop || []).length ? html`<div class="card"><div class="h3">حشو التقطه الذكاء الاصطناعي</div><ul class="list sm">${r.slop.map((x) => html`<li><span class="badge">شريحة ${x.slide}</span> <mark class="slop">${x.phrase}</mark> — ${x.why}. ${x.fix}</li>`)}</ul></div>` : ""}
    ${(r.claims || []).length ? html`<div class="card"><div class="h3">ادعاءات تحتاج مصدراً</div><ul class="list sm">${r.claims.map((x) => html`<li><span class="badge">شريحة ${x.slide}</span> ${x.claim} <span class="muted">— ${x.note}</span></li>`)}</ul></div>` : ""}
    <button class="btn" data-action="r-ai">أعد المراجعة</button></div>`;
}

function defenseTab(a) {
  const qs = R.defense || (R.defState === "idle" ? null : []);
  return html`<div class="stack">
    <div class="note">وضع المناقشة: أسئلة قد تسألها لجنة التحكيم من محتوى شرائحك. جهّز إجابة لكل سؤال.</div>
    <div class="row"><button class="btn primary" data-action="r-defense" ${R.defState === "run" ? "disabled" : ""}>🎓 ولّد أسئلة بالذكاء الاصطناعي</button>
      <button class="btn" data-action="r-defense-local">أسئلة سريعة بدون ذكاء</button></div>
    ${R.defState === "run" ? spinner("اللجنة تقرأ عرضك…") : ""}
    ${(qs || []).map((q, i) => html`<div class="card flat"><div class="row between"><b>${i + 1}. ${q.question}</b><span class="badge ${q.difficulty === "صعب" ? "bad" : q.difficulty === "سهل" ? "ok" : "warn"}">${q.difficulty}</span></div>
      <div class="xs muted">${q.slide ? "شريحة " + q.slide + " · " : ""}${q.why}</div>
      <details><summary class="sm">تلميح للإجابة</summary><p class="sm">${q.hint}</p></details></div>`)}
  </div>`;
}

export function reviewView() {
  if (!R.loaded) return html`<div class="card center stack"><p class="muted">لا يوجد عرض مفتوح.</p><a class="btn primary" href="#/start">ابدأ مراجعة عرض</a></div>`;
  const a = analysis();
  const T = (id, label) => html`<button class="tab ${R.tab === id ? "on" : ""}" data-action="r-tab" data-t="${id}">${label}</button>`;
  return html`<section class="stack">
    <div class="row between"><div><h1 class="h1" style="font-size:1.4rem">${R.name}</h1><div class="row sm muted">${a.slides.length} شريحة ${R.dirty ? html`<span class="badge warn">تعديلات غير محفوظة</span>` : ""} ${statusChip()}</div></div>
      <div class="row"><button class="btn teal" data-action="r-save">💾 ${S.user ? "حفظ" : "حفظ (يتطلب حساباً)"}</button>
      <button class="btn" data-action="r-export" data-f="csv">CSV</button><button class="btn" data-action="r-export" data-f="txt">تقرير TXT</button><button class="btn" data-action="r-copy">نسخ النص النظيف</button>
      <button class="btn ghost" data-action="r-restore">↩︎ استرجاع الأصل</button></div></div>
    <div class="note">التحليل المحلي يفحص مؤشرات نصية وبعض خصائص الملف المتاحة؛ لا يؤكد صحة المراجع أو المعلومات أو التصميم النهائي. المراجعة الذكية تُشغَّل بطلبك، وقد ترسل النص إلى مزود الخدمة.</div>
    ${scoreBox(a)}${reportSummary(a)}
    <div class="row">${T("slides", "الشرائح")}${T("ai", "تقرير الذكاء الاصطناعي")}${T("defense", "وضع المناقشة")}${T("terms", "المصطلحات المحمية")}</div>
    ${R.tab === "slides" ? html`<div class="row"><button class="btn sm" data-action="r-clean-all">🧹 احذف الحشو من كل الشرائح</button><button class="btn sm" data-action="r-tag-all">🏷️ وسم كل الادعاءات</button></div>
      <div class="stack">${R.slides.map((s, i) => slideCard(s, i, a))}</div>` : ""}
    ${R.tab === "ai" ? aiTab(a) : ""}
    ${R.tab === "defense" ? defenseTab(a) : ""}
    <div class="path-footer"><a class="btn" href="#/start">مراجعة عرض آخر</a><a class="btn" href="#/checklist">قائمة المراجعة</a><a class="btn primary" href="#/activity">النشاط الختامي</a></div>
    ${R.tab === "terms" ? html`<div class="card stack"><p class="muted sm">المصطلحات المقفلة تُرسَل مع كل طلب تبسيط، وأرفض أي نتيجة تحذفها. اختر ما تريد حمايته أو أضف مصطلحاً.</p>
      <div class="chips">${[...new Set([...a.terms, ...R.locked])].map((t) => html`<button class="chip ${R.locked.has(t) ? "on" : ""}" data-action="r-term" data-t="${t}">${R.locked.has(t) ? "🔒 " : ""}${t}</button>`)}</div>
      <div class="row"><input class="input grow" id="newterm" maxlength="60" placeholder="مصطلح علمي، مثل: الميتوكوندريا"><button class="btn" data-action="r-term-add">إضافة</button></div></div>` : ""}
  </section>`;
}

// ---------- عمليات ----------
const needLogin = () => { if (!S.user) { toast("سجّل الدخول لاستخدام الذكاء الاصطناعي والحفظ", "err"); location.hash = "#/auth/login"; return true; } return false; };

export async function ensureSaved() {
  if (R.id) return R.id;
  if (needLogin()) return null;
  if (!(await confirmBox({title:"حفظ العرض في حسابك؟",body:"سيُرفع النص والملف الأصلي عند توفره إلى التخزين الخاص بحسابك. لا ترفع عروض الآخرين دون إذن.",ok:"حفظ"}))) return null;
  const projects = S.projects.length ? S.projects : (S.projects = await api.listProjects());
  let pid = projects[0]?.id;
  if (!pid) { pid = (await api.createProject("عروضي")).id; S.projects = await api.listProjects(); }
  R.id = await api.addFile({ projectId: pid, name: R.name, text: R.original.map((t, i) => `[[slide ${i + 1}]]\n${t}`).join("\n\n"), source: R.blob ? "upload" : "paste", mime: R.blob?.type || "text/plain", size: R.blob?.size, blob: R.blob, meta: R.meta });
  if (R.dirty) await api.updateFileText(R.id, textNow());
  R.dirty = false; history.replaceState(null, "", "#/review/" + R.id);
  return R.id;
}

export async function runAI() {
  if (!S.user || R.aiState === "run") return;
  if (!(await confirmBox({title:"تشغيل المراجعة الذكية؟",body:"سيُرسل نص العرض إلى خدمة التقييم بالذكاء الاصطناعي. راجع النتائج ومصادرها قبل الاعتماد.",ok:"تشغيل"}))) return;
  const owner=S.user.id, original=R.original;
  R.aiState = "run"; rerender();
  try {
    const id = await ensureSaved(); if (!id) { R.aiState = "idle"; return rerender(); }
    if (R.dirty) { await api.updateFileText(id, textNow()); R.dirty = false; }
    const r = await api.aiReview(id); if(S.user?.id!==owner || R.original!==original) return; R.ai = r.review; R.aiState = "done";
  } catch (e) { if(S.user?.id!==owner || R.original!==original) return; R.aiState = "fail"; toast(api.AI_ERRORS[e.code] || "تعذّرت المراجعة", "err"); }
  rerender();
}

const actions = {
  "r-tab": (el) => { R.tab = el.dataset.t; rerender();  },
  "r-edit": (el) => { R.slides[+el.dataset.i] = el.value; R.dirty = true; rerender(); },
  "r-clean": (el) => { const i = +el.dataset.i, r = A.stripSlopLocal(R.slides[i]); if (!r.removed.length) return toast("لا حشو للحذف"); R.slides[i] = r.text; R.dirty = true; toast("حذفتُ: " + r.removed.join("، "), "ok"); rerender(); },
  "r-clean-all": () => { let c = 0; R.slides = R.slides.map((t) => { const r = A.stripSlopLocal(t); c += r.removed.length; return r.text; }); R.dirty = c > 0 || R.dirty; toast(c ? `حذفتُ ${c} عبارة حشو` : "لا حشو للحذف", c ? "ok" : "info"); rerender(); },
  "r-tag": (el) => { const i = +el.dataset.i, a = analysis(); R.slides[i] = A.tagClaims(R.slides[i], i + 1, a.claims); R.dirty = true; rerender(); },
  "r-tag-all": () => { const a = analysis(); R.slides = R.slides.map((t, i) => A.tagClaims(t, i + 1, a.claims)); R.dirty = true; toast("وسمتُ الادعاءات بدون اختلاق أي مرجع", "ok"); rerender(); },
  "r-human": async (el) => {
    if (needLogin()) return;
    const i = +el.dataset.i, act = el.dataset.act, text = R.slides[i].trim();
    if (!text) return toast("الشريحة فارغة", "err");
    if (!(await confirmBox({title:"إرسال نص الشريحة؟",body:"سيُرسل النص والمصطلحات المحمية إلى خدمة الذكاء الاصطناعي.",ok:"متابعة"}))) return;
    R.busy[i] = true; rerender();
    try { const r = await api.aiHumanize(text, act, [...R.locked].filter((t) => text.includes(t))); R.pending[i] = { text: r.text, reason: r.reason }; }
    catch (e) { toast(api.AI_ERRORS[e.code] || "تعذّر التعديل", "err"); }
    delete R.busy[i]; rerender();
  },
  "r-apply": (el) => { const i = +el.dataset.i; R.slides[i] = R.pending[i].text; delete R.pending[i]; R.dirty = true; toast("تم اعتماد التعديل", "ok"); rerender(); },
  "r-discard": (el) => { delete R.pending[+el.dataset.i]; rerender(); },
  "r-restore": async () => { if (!(await confirmBox({ title: "استرجاع النص الأصلي؟", body: "ستضيع كل تعديلاتك الحالية.", ok: "استرجاع", danger: true }))) return; R.slides = [...R.original]; R.pending = {}; R.dirty = true; rerender(); },
  "r-save": async () => { if (needLogin()) return; try { const id = await ensureSaved(); if (!id) return; await api.updateFileText(id, textNow()); R.dirty = false; toast("تم الحفظ", "ok"); } catch (e) { toast(e.message, "err"); } rerender(); },
  "r-ai": () => { if (needLogin()) return; runAI(); },
  "r-defense": async () => {
    if (needLogin()) return; if (!(await confirmBox({title:"إرسال نص العرض؟",body:"سيُرسَل النص إلى خدمة الذكاء الاصطناعي لتوليد أسئلة مقترحة.",ok:"متابعة"}))) return; R.defState = "run"; rerender();
    try { const id = await ensureSaved(); if (!id) {R.defState="idle"; rerender(); return;} if (R.dirty) { await api.updateFileText(id, textNow()); R.dirty = false; } R.defense = (await api.aiDefense(id)).defense; R.defState = "done"; }
    catch (e) { R.defState = "idle"; toast(api.AI_ERRORS[e.code] || "تعذّر توليد الأسئلة", "err"); }
    rerender();
  },
  "r-defense-local": () => { const a = analysis(); R.defense = A.localDefense(a.slides, a.claims, [...R.locked]); R.defState = "done"; rerender(); },
  "r-term": (el) => { const t = el.dataset.t; R.locked.has(t) ? R.locked.delete(t) : R.locked.add(t); rerender(); },
  "r-term-add": () => { const v = document.getElementById("newterm")?.value.trim().slice(0, 60); if (v) { R.locked.add(v); rerender(); } },
  "r-copy": async () => { try { await navigator.clipboard.writeText(R.slides.join("\n\n")); toast("تم النسخ", "ok"); } catch { toast("تعذّر النسخ", "err"); } },
  "r-export": (el) => {
    const a = analysis();
    if (el.dataset.f === "txt") return download(R.name + "-تقرير.txt", A.reportText(R.name, a.slides, a.score, a), "text/plain");
    const q = (v) => { let x=String(v ?? ""); if (/^[\s]*[=+@-]/.test(x)) x="'"+x; return `"${x.replace(/"/g, '""')}"`; };
    const rows = [["النوع", "الشريحة", "النص", "ملاحظة"]];
    a.slop.forEach((x) => rows.push(["حشو", x.slide, x.phrase, x.fix]));
    a.long.forEach((x) => rows.push(["جملة طويلة", x.slide, x.sentence, x.words + " كلمة"]));
    a.claims.forEach((x) => rows.push(["ادعاء", x.slide, x.claim, x.note]));
    a.hyg.forEach((h, i) => h.items.forEach((x) => rows.push(["نظافة", i + 1, "", x.msg])));
    download(R.name + "-تقرير.csv", "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n"), "text/csv");
  },
};
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type: type + ";charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name.replace(/[^\p{L}\p{N}._ -]+/gu, "_"); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const reviewActions = actions;
