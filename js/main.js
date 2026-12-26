import { html, toStr } from "./dom.js";
import { S } from "./store.js";
import * as api from "./api.js";
import { activityView, guideView, feedbackView, finishActions } from "./views/finish.js";
import { practiceView, pathActions } from "./views/path.js";
import { authView, submitAuth, loadUser, recoveryFlow, applyTheme } from "./auth.js";
import { homeView, startView, homeActions } from "./views/home.js";
import { reviewView, reviewActions, loadSaved, bindRerender, clearDraft } from "./views/review.js";
import { libraryView, libraryActions } from "./views/library.js";
import { scenariosView, theoriesView, errorsView, learnActions } from "./views/learn.js";
import { quizView, quizActions } from "./views/quiz.js";
import { ideaView, ideaActions } from "./views/idea.js";
import { checklistView, checklistActions } from "./views/checklist.js";
import { settingsView, settingsActions } from "./views/settings.js";
import { spinner, toast } from "./ui.js";

const ACTIONS = { ...finishActions, ...homeActions, ...pathActions, ...reviewActions, ...libraryActions, ...learnActions, ...quizActions, ...ideaActions, ...checklistActions, ...settingsActions };
const view = document.getElementById("view"), nav = document.getElementById("nav");

const TABS = [["home","الرئيسية"],["scenarios","الأساسيات"],["errors","الأخطاء"],["practice","التدريب"],["start","راجع عرضك"],["quiz","التقويم"]];
function renderNav(route) {
  mountHtml(nav, html`<a class="brand" href="#/home"><span class="logo" aria-hidden="true">AP</span><span>APQR</span></a>
    <nav class="tabs" aria-label="الأقسام">${TABS.map(([k, v]) => html`<a class="tab ${route === k || (k === "start" && ["review","checklist","activity"].includes(route)) || (k === "scenarios" && ["theories","idea"].includes(route)) ? "on" : ""}" href="#/${k}">${v}</a>`)}</nav>
    <div class="row" style="flex-shrink:0">${S.user ? html`<a class="btn sm" href="#/settings">${S.profile?.display_name || "حسابي"}</a>` : html`<a class="btn sm primary" href="#/auth/login">دخول</a>`}</div>`);
}
const mountHtml = (el, h) => { el.innerHTML = toStr(h); };

let seq = 0;
async function render(soft = false) {
  const my = ++seq;
  const [, route = "home", arg = ""] = location.hash.split("/");
  S.route = route; S.arg = arg;
  renderNav(route);
  if (!soft) mountHtml(view, spinner());
  let out;
  try {
    switch (route) {
      case "home": out = homeView(); break;
      case "start": out = startView(); break;
      case "activity": out = activityView(); break;
      case "guide": out = guideView(); break;
      case "feedback": out = feedbackView(); break;
      case "practice": out = practiceView(); break;
      case "auth": out = authView(arg || "login"); break;
      case "review": if (arg && arg !== "local") await loadSaved(arg); out = reviewView(); break;
      case "library": out = await libraryView(); break;
      case "scenarios": out = scenariosView(); break;
      case "theories": out = theoriesView(); break;
      case "errors": out = errorsView(); break;
      case "quiz": out = await quizView(arg); break;
      case "idea": out = ideaView(); break;
      case "checklist": out = await checklistView(); break;
      case "settings": out = settingsView(); break;
      default: out = homeView();
    }
  } catch (e) { out = html`<div class="card note bad">تعذّر تحميل الصفحة: ${e.message}</div>`; }
  if (my !== seq) return;
  mountHtml(view, out);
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
  if(previous && previous!==session?.user?.id){S.projects=[];S.files=[];clearDraft();}
  await loadUser(session);
  if (ev === "PASSWORD_RECOVERY") recoveryFlow();
  if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "INITIAL_SESSION") { if (ev === "SIGNED_OUT") { S.projects = []; S.files = []; clearDraft(); } render(); }
},0); });
if (!location.hash) location.hash = "#/home"; else render();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if ((S.profile?.theme || localStorage.getItem("apqr-theme")) === "system") applyTheme("system"); });
