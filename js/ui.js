import { html, toStr, esc } from "./dom.js";

export function toast(msg, kind = "info") {
  const box = document.getElementById("toasts");
  const t = document.createElement("div");
  t.className = "toast toast-" + kind;
  t.setAttribute("role", "status");
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

function openModal(inner, { onMount } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById("modal-root");
    const prevFocus = document.activeElement;
    const wrap = document.createElement("div");
    wrap.className = "modal-back";
    wrap.innerHTML = `<div class="modal card" role="dialog" aria-modal="true">${toStr(inner)}</div>`;
    root.appendChild(wrap);
    const close = (val) => { wrap.remove(); prevFocus?.focus?.(); resolve(val); };
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) return close(null);
      const b = e.target.closest("[data-m]");
      if (b) close(b.dataset.m === "ok" ? (wrap.querySelector("[data-field]")?.value ?? true) : null);
    });
    wrap.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close(null);
      if (e.key === "Enter" && e.target.matches("input[data-field]")) close(e.target.value);
    });
    onMount?.(wrap, close);
    (wrap.querySelector("[data-field]") || wrap.querySelector("[data-m=ok]"))?.focus();
  });
}

export async function confirmBox({ title, body = "", ok = "تأكيد", danger = false }) {
  const r = await openModal(html`
    <h3 class="h3">${title}</h3><p class="muted">${body}</p>
    <div class="row end"><button class="btn ghost" data-m="no">إلغاء</button>
    <button class="btn ${danger ? "danger" : "primary"}" data-m="ok">${ok}</button></div>`);
  return r === true;
}

export async function promptBox({ title, label = "", value = "", ok = "حفظ", type = "text", placeholder = "" }) {
  const r = await openModal(html`
    <h3 class="h3">${title}</h3>
    <label class="lbl">${label}<input class="input" data-field type="${type}" value="${value}" placeholder="${placeholder}" maxlength="200"></label>
    <div class="row end"><button class="btn ghost" data-m="no">إلغاء</button>
    <button class="btn primary" data-m="ok">${ok}</button></div>`);
  return r === null ? null : String(r).trim();
}

/** تأكيد بكتابة كلمة (لحذف الحساب) */
export async function typedConfirm({ title, body, word }) {
  return openModal(html`
    <h3 class="h3">${title}</h3><p class="muted">${body}</p>
    <label class="lbl">اكتب <b dir="ltr">${word}</b> للتأكيد<input class="input" data-field dir="ltr" autocomplete="off"></label>
    <div class="row end"><button class="btn ghost" data-m="no">إلغاء</button>
    <button class="btn danger" data-m="ok">حذف نهائي</button></div>`).then((v) => v === word);
}

export const spinner = (txt = "جارٍ التحميل…") => html`<div class="loading"><span class="spin"></span> ${txt}</div>`;
export { esc };

export function noticeBox(title, body, ok = "حسنًا") {
  return openModal(html`<h3 class="h3">${title}</h3><p style="white-space:pre-line">${body}</p>
    <div class="row end"><button class="btn primary" data-m="ok">${ok}</button></div>`);
}
