import * as api from "./api.js";
import { S } from "./store.js";
import { html } from "./dom.js";
import { toast, promptBox } from "./ui.js";

export function applyTheme(t) {
  const eff = t === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
  document.documentElement.dataset.theme = eff;
  try { localStorage.setItem("apqr-theme", t); } catch { /* ignore */ }
}
export async function loadUser(session) {
  S.user = session?.user ?? null;
  S.profile = null;
  if (S.user) { try { S.profile = await api.getProfile(); if (S.profile?.theme) applyTheme(S.profile.theme); } catch { /* ignore */ } }
}

let pendingEmail = "";
export function authView(mode = "login") {
  if (mode === "check") return html`<section class="card stack center" style="max-width:460px;margin:30px auto">
    <h2 class="h2">تأكيد البريد الإلكتروني 📩</h2>
    <p>أرسلنا رابط تفعيل إلى <b dir="ltr">${pendingEmail || "بريدك"}</b>. افتحه ثم سجّل الدخول.</p>
    <p class="muted sm">لم يصلك؟ افحص مجلد الرسائل غير المرغوبة (Spam)، وتأكد أن صندوق بريدك ليس ممتلئًا.</p>
    <div class="row" style="justify-content:center">${pendingEmail ? html`<button class="btn" data-action="au-resend">أعد إرسال الرابط</button>` : ""}<a class="btn primary" href="#/auth/login">تسجيل الدخول</a></div></section>`;
  const t = { login: "تسجيل الدخول", signup: "إنشاء حساب", forgot: "استعادة كلمة المرور" }[mode];
  const art = mode === "forgot" ? "" : html`<div class="auth-art" aria-hidden="true">
      <img src="assets/art/rocket.svg" alt="" width="68" height="68"><img src="assets/art/book.svg" alt="" width="68" height="68"><img src="assets/art/bulb.svg" alt="" width="68" height="68"><img src="assets/art/cap.svg" alt="" width="68" height="68"><img src="assets/art/chart.svg" alt="" width="68" height="68"><img src="assets/art/pencil.svg" alt="" width="68" height="68">
    </div>`;
  return html`${art}<section class="card" style="max-width:460px;margin:30px auto">
    <h2 class="h2">${t}</h2>
    <p class="muted sm">للدخول إلى المنصة أنشئ حسابًا باسمك وبريدك، ثم فعّله من رسالة التأكيد.</p>
    <form data-form="auth" data-mode="${mode}" novalidate>
      ${mode === "signup" ? html`<label class="lbl">الاسم الكامل<input class="input" name="name" maxlength="60" autocomplete="name" required></label>` : ""}
      <label class="lbl">البريد الإلكتروني<input class="input" name="email" type="email" dir="ltr" autocomplete="email" required></label>
      ${mode !== "forgot" ? html`<label class="lbl">كلمة المرور<input class="input" name="password" type="password" dir="ltr" minlength="8" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" required></label>` : ""}
      <div class="row" style="margin-top:14px"><button class="btn primary grow" type="submit">${t}</button></div>
    </form>
    <div class="row between sm" style="margin-top:12px">
      ${mode !== "login" ? html`<a href="#/auth/login">لدي حساب</a>` : html`<a href="#/auth/signup">حساب جديد</a>`}
      ${mode !== "forgot" ? html`<a href="#/auth/forgot">نسيت كلمة المرور؟</a>` : ""}
    </div>
  </section>`;
}

export async function submitAuth(form) {
  if (!api.cloudAvailable) return toast("خدمة الحساب غير متاحة الآن. تأكد من الاتصال وأعد المحاولة.", "err");
  const mode = form.dataset.mode, f = new FormData(form);
  const email = String(f.get("email") || "").trim(), password = String(f.get("password") || "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return toast("اكتب بريداً صحيحاً", "err");
  try {
    if (mode === "forgot") { await api.resetPassword(email); toast("أرسلنا رابط الاستعادة إلى بريدك", "ok"); location.hash = "#/auth/login"; return; }
    if (password.length < 8) return toast("كلمة المرور 8 أحرف على الأقل", "err");
    if (mode === "signup") {
      const name = String(f.get("name") || "").trim().slice(0, 60);
      if (name.length < 3) return toast("اكتب اسمك الكامل", "err");
      const r = await api.signUp(email, password, name);
      if (r.user?.identities && !r.user.identities.length) { toast("هذا البريد مسجّل مسبقاً، سجّل الدخول", "err"); location.hash = "#/auth/login"; return; }
      if (!r.session) { pendingEmail = email; location.hash = "#/auth/check"; return; }
    } else await api.signIn(email, password);
    toast("تم تسجيل الدخول", "ok"); location.hash = "#/home";
  } catch (e) {
    if (/Email not confirmed/i.test(e.message)) { pendingEmail = email; location.hash = "#/auth/check"; }
    const m = /Invalid login/i.test(e.message) ? "البريد أو كلمة المرور غير صحيحة" : /already registered/i.test(e.message) ? "هذا البريد مسجّل مسبقاً" : /Email not confirmed/i.test(e.message) ? "فعّل بريدك أولاً من الرسالة المرسلة" : e.message;
    toast(m, "err");
  }
}

export async function recoveryFlow() {
  const p = await promptBox({ title: "كلمة مرور جديدة", label: "اكتب كلمة المرور الجديدة (8 أحرف فأكثر)", type: "password", ok: "حفظ" });
  if (!p) return;
  if (p.length < 8) return toast("كلمة المرور قصيرة", "err");
  try { await api.updatePassword(p); toast("تم تغيير كلمة المرور", "ok"); } catch (e) { toast(e.message, "err"); }
}

export const authActions = {
  "au-resend": async () => {
    try { await api.resendConfirmation(pendingEmail); toast("أعدنا إرسال الرابط", "ok"); }
    catch { toast("انتظر دقيقة ثم حاول مرة أخرى", "err"); }
  },
};
