// حالة التطبيق المشتركة + تخزين محلي آمن
export const S = { user: null, profile: null, projects: [], files: [], route: "home", arg: "", path: null, ready: false };
export const ls = {
  get(k, d) { try { const v = localStorage.getItem("apqr-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("apqr-" + k, JSON.stringify(v)); } catch { /* ignore */ } },
};
export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "");
