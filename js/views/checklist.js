import { html } from "../dom.js";
import { S, ls } from "../store.js";
import * as api from "../api.js";
import { PREFLIGHT } from "../data/content.js";
import { toast } from "../ui.js";

const C = { done: {}, custom: [], hideDone: false, group: "الكل", loaded: false };
const all = () => [...PREFLIGHT, ...C.custom];
const groups = () => ["الكل", ...new Set(all().map((x) => x.group))];
let t;
function save() {
  const data = { done: C.done, custom: C.custom, hideDone: C.hideDone };
  ls.set("check-"+C.owner, data);
  if (!S.user) return;
  clearTimeout(t); const owner=C.owner, snapshot=JSON.parse(JSON.stringify(data)); t = setTimeout(() => {if(S.user?.id===owner) api.saveState(snapshot).catch(()=>toast("تعذّر حفظ القائمة","err"));},700);
}
export async function checklistView() {
  const owner=S.user?.id || "guest";
  if(C.owner!==owner){Object.assign(C,{owner,done:{},custom:[],hideDone:false,group:"الكل",loaded:false});}
  if (!C.loaded) {
    let d = ls.get("check-"+owner, null);
    if (S.user) { try { const r = await api.getState(); if (r?.checklist && Object.keys(r.checklist).length && (S.user?.id || "guest")===owner) d = r.checklist; } catch { /* ignore */ } }
    if (d) { C.done = d.done || {}; C.custom = (d.custom || []).slice(0, 50); C.hideDone = !!d.hideDone; }
    C.loaded = true;
  }
  const items = all(), n = items.filter((x) => C.done[x.id]).length, pct = Math.round((n / items.length) * 100);
  const shown = items.filter((x) => (C.group === "الكل" || x.group === C.group) && !(C.hideDone && C.done[x.id]));
  return html`<section class="stack"><div><h1 class="h1" style="font-size:1.5rem">قائمة الجاهزية</h1><p class="muted">راجعها قبل يوم العرض. تقدمك ${S.user ? "محفوظ في حسابك" : "محفوظ في هذا المتصفح"}.</p></div>
    <div class="card"><div class="row between"><b>${n} من ${items.length}</b><span class="badge ${pct === 100 ? "ok" : "info"}">${pct}%</span></div><div class="bar" style="margin-top:8px" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>
    <div class="row between"><div class="chips">${groups().map((g) => html`<button class="chip ${C.group === g ? "on" : ""}" data-action="c-group" data-g="${g}">${g}</button>`)}</div>
      <label class="row sm"><input type="checkbox" ${C.hideDone ? "checked" : ""} data-change="c-hide"> أخفِ المنجز</label></div>
    <div class="card">${shown.length ? shown.map((x) => html`<label class="chk ${C.done[x.id] ? "done" : ""}"><input type="checkbox" ${C.done[x.id] ? "checked" : ""} data-change="c-toggle" data-id="${x.id}"><span class="grow">${x.text}</span>
      ${x.custom ? html`<button class="btn sm ghost" type="button" data-action="c-del" data-id="${x.id}" aria-label="حذف">✕</button>` : ""}</label>`) : html`<p class="muted center">لا بنود مطابقة 🎉</p>`}</div>
    <div class="card"><div class="row"><input class="input grow" id="c-new" maxlength="140" placeholder="أضف بنداً خاصاً بك"><select class="sel" id="c-grp" style="width:auto">${groups().slice(1).map((g) => html`<option>${g}</option>`)}</select><button class="btn teal" data-action="c-add">إضافة</button></div></div><div class="path-footer"><a class="btn" href="#/start">عودة لمراجعة العرض</a><a class="btn primary" href="#/quiz">التالي: قيّم نفسك</a></div></section>`;
}
const rr = (el) => el.dispatchEvent(new CustomEvent("rerender", { bubbles: true }));
export const checklistActions = {
  "c-toggle": (el) => { if (el.checked) C.done[el.dataset.id] = true; else delete C.done[el.dataset.id]; save(); rr(el); },
  "c-hide": (el) => { C.hideDone = el.checked; save(); rr(el); },
  "c-group": (el) => { C.group = el.dataset.g; rr(el); },
  "c-add": (el) => { const v = document.getElementById("c-new").value.trim(); if (!v) return; if (C.custom.length >= 50) return toast("وصلت لحد البنود الخاصة", "err"); C.custom.push({ id: "u" + Date.now().toString(36), group: document.getElementById("c-grp").value, text: v.slice(0, 140), custom: true }); save(); rr(el); },
  "c-del": (el) => { C.custom = C.custom.filter((x) => x.id !== el.dataset.id); delete C.done[el.dataset.id]; save(); rr(el); },
};
