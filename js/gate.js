// مسار المراحل: كل مرحلة لا تُفتح إلا باجتياز ما قبلها. القفل الحقيقي على الخادم، وهذا للعرض فقط.
import { S } from "./store.js";
import * as api from "./api.js";

export const passed = (n) => n === 0 || !!S.path?.admin || !!S.path?.stages?.[n]?.passed;
export const nextStage = () => [1, 2, 3, 4, 5].find((n) => !S.path?.stages?.[n]?.passed) || 0;
export async function refreshPath() {
  if (!S.user) { S.path = null; return; }
  try { S.path = await api.myPath(); } catch { /* نحتفظ بآخر حالة معروفة */ }
}
// رقم المرحلة التي تنتمي إليها كل صفحة
export function stageOf(route, arg) {
  if (route === "errors") return 2;
  if (route === "practice") return 3;
  if (["start", "activity", "review", "checklist"].includes(route)) return 4;
  if (route === "quiz") return arg === "full" ? 6 : 5;
  if (route === "exam") return Number(arg) || 1;
  return 1;
}
export const isOpen = (route, arg) => passed(stageOf(route, arg) - 1);
