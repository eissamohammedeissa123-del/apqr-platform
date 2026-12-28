import { html, toStr } from "./dom.js";
import { S } from "./store.js";
import * as api from "./api.js";
import { guideView, feedbackView, finishActions } from "./views/finish.js";
import { practiceView, pathActions } from "./views/path.js";
import { authView, authActions, submitAuth, loadUser, recoveryFlow, applyTheme } from "./auth.js";
import { homeView, startView, homeActions } from "./views/home.js";
import { reviewView, reviewActions, loadSaved, bindRerender, clearDraft } from "./views/review.js";
import { libraryView, libraryActions } from "./views/library.js";
import { scenariosView, theoriesView, errorsView, learnActions } from "./views/learn.js";
import { fullQuizView, quizActions } from "./views/quiz.js";
import { examView, examActions, resetExam } from "./views/exam.js";
import { STEPS } from "./views/path.js";
import { refreshPath, isOpen, stageOf, nextStage } from "./gate.js";
import { ideaView, ideaActions } from "./views/idea.js";
import { checklistView, checklistActions } from "./views/checklist.js";
import { settingsView, settingsActions } from "./views/settings.js";
import { spinner, toast, noticeBox } from "./ui.js";

const ACTIONS = { ...authActions, ...examActions, ...finishActions, ...homeActions, ...pathActions, ...reviewActions, ...libraryActions, ...learnActions, ...quizActions, ...ideaActions, ...checklistActions, ...settingsActions };
const view = document.getElementById("view"), nav = document.getElementById("nav");

const TABS = [["home","الرئيسية"],["scenarios","الأساسيات"],["errors","الأخطاء"],["practice","التدريب"],["start","راجع عرضك"],["quiz","التقويم"]];
function renderNav(route) {
  mountHtml(nav, html`<a class="brand" href="#/home"><span class="logo" aria-hidden="true">AP</span><span>APQR</span></a>
    <nav class="tabs" aria-label="الأقسام">${S.user ? TABS.map(([k, v]) => html`<a class="tab ${route === k || (k === "start" && ["review","checklist","activity"].includes(route)) || (k === "scenarios" && ["theories","idea"].includes(route)) ? "on" : ""}" href="#/${k}">${isOpen(k, "") ? "" : "🔒 "}${v}</a>`) : ""}</nav>
    <div class="row" style="flex-shrink:0;flex-wrap:nowrap">${S.user ? html`<a class="btn sm" href="#/settings">${S.profile?.display_name || "حسابي"}</a>` : html`<a class="btn sm" href="#/auth/login">دخول</a><a class="btn sm primary" href="#/auth/signup">إنشاء حساب</a>`}</div>`);
}
const mountHtml = (el, h) => { el.innerHTML = toStr(h); };

let seq = 0;
async function render(soft = false) {
  const my = ++seq;
  const [, route = "home", arg = ""] = location.hash.split("/");
  if (!S.ready) { mountHtml(view, spinner()); return; }
  // لا دخول للمنصة قبل تسجيل الدخول
  if (!S.user && route !== "auth") { location.replace("#/auth/login"); return; }
  if (S.user && route === "auth") { location.replace("#/home"); return; }
  if (S.user && !isOpen(route, arg)) await refreshPath();
  if (my !== seq) return;
  S.route = route; S.arg = arg;
  renderNav(route);
  if (!soft) mountHtml(view, spinner());
  let out;
  try {
    const locked = S.user && !isOpen(route, arg);
    const cur = nextStage() || 5;
    if (locked) out = html`<section class="card stack center" style="max-width:520px;margin:30px auto"><h1 class="h2">🔒 هذه الخطوة مقفولة</h1><p>اجتز امتحان الخطوة ${Math.min(5, stageOf(route, arg) - 1)} أولًا. أنت الآن في: <b>${STEPS[cur - 1][1]}</b>.</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/${STEPS[cur - 1][0]}">اذهب إلى خطوتي الحالية</a><a class="btn" href="#/home">الرئيسية</a></div></section>`;
    else switch (route) {
      case "home": out = homeView(); break;
      case "start": out = startView(); break;
      case "activity": out = examView(4); break;
      case "exam": out = examView(Math.min(5, Math.max(1, Number(arg) || 1))); break;
      case "guide": out = guideView(); break;
      case "feedback": out = feedbackView(); break;
      case "practice": out = practiceView(); break;
      case "auth": out = authView(arg || "login"); break;
      case "review": if (arg && arg !== "local") await loadSaved(arg); out = reviewView(); break;
      case "library": out = await libraryView(); break;
      case "scenarios": out = scenariosView(); break;
      case "theories": out = theoriesView(); break;
      case "errors": out = errorsView(); break;
      case "quiz": out = arg === "full" ? await fullQuizView() : examView(5); break;
      case "idea": out = ideaView(); break;
      case "checklist": out = await checklistView(); break;
      case "settings": out = settingsView(); break;
      default: out = homeView();
    }
  } catch (e) { out = html`<div class="card note bad">تعذّر تحميل الصفحة: ${e.message}</div>`; }
  if (my !== seq) return;
  mountHtml(view, out);
  if (!soft) playMouse();
}
// حركة الماوسات: في كل صفحة يدخلها الزائر، وكل مرة تُفتح فيها
let lastKey = "";
function playMouse() {
  const key = location.hash || "#";
  if (key === lastKey) return;
  lastKey = key;
  const st = window.mouseJs && window.mouseJs.state;
  if (st === "playing" || st === "waiting") return;
  const imgs = [...view.querySelectorAll("img")];
  const decoded = Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
  Promise.race([decoded, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    if ((location.hash || "#") !== key) return;
    document.querySelectorAll("script[data-mouse]").forEach((x) => x.remove());
    delete window.mouseJs;
    const s = document.createElement("script");
    s.src = "mouse.js"; s.dataset.mouse = "1"; s.dataset.color = "#0b3b66"; s.dataset.repeat = "always";
    const art = view.querySelector(".auth-art");
    const wake = () => {
      if (!art) return;
      const t = setInterval(() => { const x = window.mouseJs && window.mouseJs.state; if (!x || x === "finished") { clearInterval(t); art.classList.add("floaty"); } }, 400);
      setTimeout(() => clearInterval(t), 30000);
    };
    s.onload = wake; s.onerror = wake;
    document.body.append(s);
  });
}
let keepScroll = (fn) => { const y = scrollY; return Promise.resolve(fn()).then(() => scrollTo(0, y)); };
bindRerender(() => { if (S.route === "review") keepScroll(() => render(true)); });

addEventListener("hashchange", () => { render().then(() => { if (!document.activeElement || document.activeElement === document.body) view.focus({ preventScroll: true }); scrollTo(0, 0); }); });
document.addEventListener("rerender", () => keepScroll(() => render(true)));

// تفويض الأحداث بدل onclick المضمّنة
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (el && ACTIONS[el.dataset.action]) { e.preventDefault(); Promise.resolve(ACTIONS[el.dataset.action](el, e)).catch((x) => toast(x.message || "حدث خطأ", "err")); }
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-change]");
  if (el && ACTIONS[el.dataset.change]) Promise.resolve(ACTIONS[el.dataset.change](el, e)).catch((x) => toast(x.message || "حدث خطأ", "err"));
});
document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-input]");
  if (el && ACTIONS[el.dataset.input]) ACTIONS[el.dataset.input](el, e);
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest("form[data-form]");
  if (f) { e.preventDefault(); if (f.dataset.form === "auth") submitAuth(f); }
});
document.addEventListener("dragover", (e) => { if (e.target.closest?.(".drop")) e.preventDefault(); });

// خلفية ثابتة لتقليل التشتيت.
api.sb.auth.onAuthStateChange((ev, session) => { setTimeout(async () => {
  const previous=S.user?.id;
  if(previous && previous!==session?.user?.id){S.projects=[];S.files=[];clearDraft();resetExam();S.path=null;}
  await loadUser(session);
  await refreshPath();
  S.ready = true;
  if (ev === "PASSWORD_RECOVERY") recoveryFlow();
  if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "INITIAL_SESSION") { if (ev === "SIGNED_OUT") { S.projects = []; S.files = []; clearDraft(); resetExam(); }
    // لا نعيد رسم الصفحة عند تجدد الجلسة لنفس المستخدم (حتى لا يضيع ما يكتبه)
    if (ev !== "SIGNED_IN" || previous !== S.user?.id) { await render(); showMessages(); } }
},0); });
async function showMessages() {
  if (!S.user || showMessages.done === S.user.id) return;
  showMessages.done = S.user.id;
  try {
    const [msgs, reads] = await Promise.all([api.listMessages(), api.listReads()]);
    const seen = new Set(reads.map((r) => r.message_id));
    for (const m of msgs.filter((x) => !seen.has(x.id))) {
      const ok = await noticeBox("رسالة من مدرّسك ✉️", m.body, "قرأتها");
      if (ok) await api.markRead(m.id);
    }
  } catch { /* الرسائل اختيارية */ }
}
if (/error_code=/.test(location.hash)) { toast("رابط التفعيل منتهي أو غير صالح. سجّل الدخول لإعادة إرساله.", "err"); history.replaceState(null, "", location.pathname + "#/auth/login"); }
if (!location.hash) location.hash = "#/home"; else render();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if ((S.profile?.theme || localStorage.getItem("apqr-theme")) === "system") applyTheme("system"); });
