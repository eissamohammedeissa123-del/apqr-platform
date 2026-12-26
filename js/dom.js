// قالب html آمن: كل قيمة تُهرَّب تلقائياً إلا إذا كانت raw()
const RAW = Symbol("raw");
export const raw = (s) => ({ [RAW]: true, s: String(s ?? "") });
export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const part = (v) => (v && v[RAW] ? v.s : Array.isArray(v) ? v.map(part).join("") : esc(v));
export function html(strings, ...vals) {
  let out = "";
  strings.forEach((s, i) => { out += s + (i < vals.length ? part(vals[i]) : ""); });
  return raw(out);
}
export const toStr = (h) => (h && h[RAW] ? h.s : esc(h));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function mount(el, h) { el.innerHTML = toStr(h); }
