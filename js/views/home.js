import { html } from "../dom.js";
import { S } from "../store.js";
import * as api from "../api.js";
import { extractFile } from "../extract.js";
import { LIMITS } from "../config.js";
import { setDraft, runAI, ensureSaved } from "./review.js";
import { toast } from "../ui.js";
import { PACE } from "../data/content.js";

export function homeView() {
  const tool = (href, ic, t, d) => html`<a class="card flat" href="${href}" style="text-decoration:none;color:inherit;display:block"><div style="font-size:1.6rem">${ic}</div><div class="h3">${t}</div><div class="muted sm">${d}</div></a>`;
  return html`<section class="stack">
    <div class="hero"><span class="badge info">لطلاب الجامعة والدراسات العليا</span>
      <h1 class="h1" style="margin-top:8px">ارفع أو الصق شرائحك ← راجعها ونظّفها</h1>
      <p class="muted">كثير من العروض تحمل «بصمة الذكاء الاصطناعي»: عبارات إنشائية، جمل لا تُقال شفهياً، وأرقام بلا مصدر. هنا تكشفها وتصلحها قبل أن تقف أمام اللجنة.</p></div>
    <div class="card stack">
      <label class="lbl" for="deck-name">اسم العرض</label>
      <input class="input" id="deck-name" maxlength="120" placeholder="مثال: عرض مقرر الأحياء الدقيقة">
      <label class="lbl" for="deck-text">الصق نص الشرائح (افصل بين الشرائح بسطر فارغ أو ---)</label>
      <textarea class="ta" id="deck-text" maxlength="${LIMITS.textChars}" placeholder="شريحة 1&#10;العنوان…&#10;&#10;شريحة 2&#10;…"></textarea>
      <div class="row"><button class="btn primary" data-action="h-analyze">🔍 حلّل النص الآن</button>
        <span class="muted sm">أو</span>
        <label class="btn teal" for="deck-file">📎 ارفع ملفاً (PPTX / DOCX / PDF / TXT)</label>
        <input id="deck-file" type="file" accept=".pptx,.docx,.pdf,.txt,.md" hidden data-change="h-file"></div>
      <div class="note">${S.user ? "ملفاتك تُحفظ في حسابك وتُراجَع بالذكاء الاصطناعي تلقائياً." : html`التحليل المحلي يعمل الآن بدون حساب. <a href="#/auth/signup">أنشئ حساباً</a> لحفظ العرض وتشغيل المراجعة الذكية.`}</div>
    </div>
    <h2 class="h2">ماذا سأفحص في عرضك؟</h2>
    <div class="grid g3">
      <div class="card flat"><div class="h3">🧪 كاشف الحشو</div><p class="muted sm">عبارات جاهزة، جمل أطول من 22 كلمة، وتكرار غير مفيد، مع درجة للعرض.</p></div>
      <div class="card flat"><div class="h3">✍️ التبسيط لكل شريحة</div><p class="muted sm">اختصار للنصف، صياغة شفهية، وقفل المصطلحات العلمية مع ذكر سبب كل تعديل.</p></div>
      <div class="card flat"><div class="h3">🧾 حارس الأرقام والمصادر</div><p class="muted sm">يوسم الادعاءات بـ ${"[يحتاج مصدر]"} ولا يخترع مراجع أبداً.</p></div>
      <div class="card flat"><div class="h3">🧼 نظافة الشريحة</div><p class="muted sm">كثافة النص، التباين، حجم الخط، اتجاه الأسهم، واقتراح تخطيط بديل.</p></div>
      <div class="card flat"><div class="h3">🎓 وضع المناقشة</div><p class="muted sm">أسئلة تحكيم متوقعة من محتوى شرائحك مع تلميح للإجابة.</p></div>
      <div class="card flat"><div class="h3">📤 تقرير جاهز</div><p class="muted sm">صدّر ملاحظاتك CSV أو TXT وانسخ النص النظيف.</p></div>
    </div>
    <h2 class="h2">أدوات مساندة</h2>
    <div class="grid g3">
      ${tool("#/scenarios", "🎯", "سيناريو الجمهور", "هيكل وإرشادات حسب نوع الجمهور")}
      ${tool("#/theories", "📚", "نظريات العرض", "15 نظرية وكيف تطبقها على شرائحك")}
      ${tool("#/errors", "⚠️", "أخطاء شائعة", "قبل/بعد لأكثر الأخطاء تكراراً")}
      ${tool("#/idea", "💡", "محرر الفكرة", "ابنِ شريحة تفاعلية وأرسلها للمراجعة")}
      ${tool("#/checklist", "✅", "قائمة الجاهزية", "15 بنداً قبل يوم العرض")}
      ${tool("#/quiz", "📝", "اختبر نفسك", "40 سؤالاً نصياً (صح/خطأ + اختيار)")}
    </div></section>`;
}

async function openDeck({ name, text, meta, source, file }) {
  setDraft({ name, text, meta, source });
  if (!S.user) { location.hash = "#/review/local"; return; }
  try {
    const projects = S.projects.length ? S.projects : (S.projects = await api.listProjects());
    let pid = projects[0]?.id;
    if (!pid) { pid = (await api.createProject("عروضي")).id; S.projects = await api.listProjects(); }
    const id = await api.addFile({ projectId: pid, name, text, source, mime: file?.type || "text/plain", size: file?.size, blob: file, meta });
    setDraft({ id, name, text, meta, source });
    location.hash = "#/review/" + id;
    runAI();
  } catch (e) { toast("حُفظ محلياً فقط: " + e.message, "err"); location.hash = "#/review/local"; }
}

export const homeActions = {
  "h-analyze": async () => {
    const text = document.getElementById("deck-text").value.trim();
    const name = document.getElementById("deck-name").value.trim() || "عرض بدون اسم";
    if (text.length < 20) return toast("الصق نصاً أطول لنحلله", "err");
    await openDeck({ name, text, meta: [], source: "paste" });
  },
  "h-file": async (el) => {
    const file = el.files[0]; el.value = ""; if (!file) return;
    if (file.size > LIMITS.fileBytes) return toast("الملف أكبر من 20 ميجابايت", "err");
    toast("جارٍ قراءة الملف…");
    try {
      const r = await extractFile(file);
      if (r.text.length > LIMITS.textChars) return toast("النص أطول من المسموح", "err");
      const nm = document.getElementById("deck-name").value.trim() || file.name.replace(/\.[^.]+$/, "");
      await openDeck({ name: nm, text: r.text, meta: r.meta, source: "upload", file });
    } catch (e) { toast(e.message, "err"); }
  },
};
export { PACE, ensureSaved };
