import { html } from "../dom.js";
import { S, fmtDate } from "../store.js";
import * as api from "../api.js";
import { toast, confirmBox, promptBox, spinner } from "../ui.js";

export async function libraryView() {
  if (!S.user) return html`<div class="card center stack"><p class="muted">مكتبتك تظهر بعد تسجيل الدخول.</p><a class="btn primary" href="#/auth/login">تسجيل الدخول</a></div>`;
  const [projects, files] = await Promise.all([api.listProjects(), api.listFiles()]);
  S.projects = projects; S.files = files;
  const by = (pid) => files.filter((f) => (f.project_id || null) === pid);
  const fileRow = (f) => html`<li class="row between"><a href="#/review/${f.id}" class="b">${f.file_name}</a>
    <span class="row"><span class="badge ${f.review?.overall_score >= 75 ? "ok" : f.review?.overall_score ? "warn" : ""}">${f.review?.overall_score != null ? f.review.overall_score + "/100" : f.review_status === "failed" ? "فشلت" : "بدون مراجعة"}</span>
    <span class="xs muted">${f.source === "paste" ? "نص" : "ملف"} · ${fmtDate(f.created_at)}</span>
    <button class="btn sm ghost" data-action="l-rename-file" data-id="${f.id}" data-name="${f.file_name}" aria-label="إعادة تسمية">✏️</button>
    <button class="btn sm ghost" data-action="l-del-file" data-id="${f.id}" aria-label="حذف">🗑️</button></span></li>`;
  return html`<section class="stack"><div class="row between"><h1 class="h1" style="font-size:1.5rem">مكتبتي</h1>
    <button class="btn primary" data-action="l-new-project">+ مشروع جديد</button></div>
    ${!projects.length && !files.length ? html`<div class="card center stack"><p class="muted">لا توجد عروض بعد.</p><a class="btn primary" href="#/start">حلّل أول عرض</a></div>` : ""}
    ${projects.map((p) => html`<div class="card"><div class="row between"><h2 class="h3">${p.title}</h2><span class="row">
      <button class="btn sm ghost" data-action="l-rename-project" data-id="${p.id}" data-name="${p.title}">إعادة تسمية</button>
      <button class="btn sm ghost" data-action="l-del-project" data-id="${p.id}">حذف المشروع</button></span></div>
      <ul class="list">${by(p.id).length ? by(p.id).map(fileRow) : html`<li class="muted sm">لا ملفات في هذا المشروع</li>`}</ul></div>`)}
    ${by(null).length ? html`<div class="card"><h2 class="h3">بدون مشروع</h2><ul class="list">${by(null).map(fileRow)}</ul></div>` : ""}</section>`;
}
export { spinner };

export const libraryActions = {
  "l-new-project": async () => { const t = await promptBox({ title: "مشروع جديد", label: "اسم المشروع", ok: "إنشاء" }); if (!t) return; try { await api.createProject(t.slice(0, 120)); location.hash = "#/library"; window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { toast(e.message, "err"); } },
  "l-rename-project": async (el) => { const t = await promptBox({ title: "إعادة تسمية المشروع", label: "الاسم", value: el.dataset.name }); if (!t) return; try { await api.renameProject(el.dataset.id, t.slice(0, 120)); window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { toast(e.message, "err"); } },
  "l-rename-file": async (el) => { const t = await promptBox({ title: "إعادة تسمية العرض", label: "الاسم", value: el.dataset.name }); if (!t) return; try { await api.renameFile(el.dataset.id, t.slice(0, 200)); window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { toast(e.message, "err"); } },
  "l-del-file": async (el) => {
    if (!(await confirmBox({ title: "حذف هذا العرض؟", body: "سيُحذف النص والتقرير والملف المرفوع نهائياً.", ok: "حذف", danger: true }))) return;
    try { const f = await api.getFile(el.dataset.id); await api.deleteFiles([f]); toast("تم الحذف", "ok"); window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { toast(e.message, "err"); }
  },
  "l-del-project": async (el) => {
    if (!(await confirmBox({ title: "حذف المشروع وكل عروضه؟", body: "لا يمكن التراجع.", ok: "حذف الكل", danger: true }))) return;
    try { await api.deleteProject(el.dataset.id); toast("تم الحذف", "ok"); window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { toast(e.message, "err"); }
  },
};
