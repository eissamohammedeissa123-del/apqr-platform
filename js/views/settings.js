import { html } from "../dom.js";
import { S } from "../store.js";
import * as api from "../api.js";
import { applyTheme } from "../auth.js";
import { toast, typedConfirm } from "../ui.js";

export function settingsView() {
  if (!S.user) return html`<div class="card center stack"><p class="muted">سجّل الدخول لإدارة حسابك.</p><a class="btn primary" href="#/auth/login">تسجيل الدخول</a></div>`;
  const th = S.profile?.theme || "system";
  return html`<section class="stack" style="max-width:640px"><h1 class="h1" style="font-size:1.5rem">إعدادات الحساب</h1>
    <div class="card stack"><div class="sm muted" dir="ltr" style="text-align:right">${S.user.email}</div>
      <label class="lbl" for="dn">الاسم المعروض</label><div class="row"><input class="input grow" id="dn" maxlength="60" value="${S.profile?.display_name || ""}"><button class="btn teal" data-action="s-name">حفظ</button></div>
      <div class="lbl">المظهر</div><div class="chips">${[["light", "فاتح"], ["dark", "داكن"], ["system", "حسب الجهاز"]].map(([k, v]) => html`<button class="chip ${th === k ? "on" : ""}" data-action="s-theme" data-t="${k}">${v}</button>`)}</div>
      <div class="row"><button class="btn" data-action="s-pass">تغيير كلمة المرور بالبريد</button><button class="btn" data-action="s-out">تسجيل الخروج</button></div></div>
    <div class="card stack" style="border-color:var(--bad)"><h2 class="h3" style="color:var(--bad)">منطقة الخطر</h2>
      <p class="muted sm">حذف الحساب يمسح مشاريعك وعروضك وملفاتك ونتائجك نهائياً ولا يمكن التراجع.</p>
      <div><button class="btn danger" data-action="s-delete">حذف حسابي نهائياً</button></div></div></section>`;
}
export const settingsActions = {
  "s-name": async () => { try { await api.saveProfile({ display_name: document.getElementById("dn").value.trim().slice(0, 60) }); S.profile = await api.getProfile(); toast("تم الحفظ", "ok"); } catch (e) { toast(e.message, "err"); } },
  "s-theme": async (el) => { const t = el.dataset.t; applyTheme(t); try { await api.saveProfile({ theme: t }); S.profile = { ...S.profile, theme: t }; } catch { /* ignore */ } el.dispatchEvent(new CustomEvent("rerender", { bubbles: true })); },
  "s-pass": async () => { try { await api.resetPassword(S.user.email); toast("أرسلنا رابط تغيير كلمة المرور إلى بريدك", "ok"); } catch (e) { toast(e.message, "err"); } },
  "s-out": async () => { await api.signOut(); location.hash = "#/home"; },
  "s-delete": async () => {
    if (!(await typedConfirm({ title: "حذف الحساب نهائياً", body: "ستُحذف كل بياناتك. لا يمكن استرجاعها.", word: "DELETE" }))) return;
    try { await api.deleteAccount(); await api.signOut().catch(() => {}); toast("تم حذف حسابك", "ok"); location.hash = "#/home"; } catch (e) { toast("تعذّر الحذف: " + e.message, "err"); }
  },
};
