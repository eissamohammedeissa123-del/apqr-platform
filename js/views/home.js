import { html } from "../dom.js";
import { extractFile } from "../extract.js";
import { LIMITS } from "../config.js";
import { setDraft } from "./review.js";
import { toast } from "../ui.js";

import { S } from "../store.js";
import { passed, nextStage } from "../gate.js";
import { STEPS } from "./path.js";
export function homeView() {
 const st=S.path?.stages||{}, n=STEPS.filter((_,i)=>st[i+1]?.passed).length, cur=nextStage()||5;
  return html`<section class="stack dashboard">
    <div class="hero path-hero"><div><span class="eyebrow">لطلاب الجامعة والدراسات العليا</span>
      <h1 class="h1">صمّم عرضًا أكاديميًا واضحًا وراجع جودته</h1>
      <p class="muted">مسار تدريبي قصير يساعدك على اكتشاف الأخطاء وتصحيحها ثم مراجعة عرضك قبل تقديمه.</p>
      <div class="row"><a class="btn primary" href="#/${STEPS[cur-1][0]}">${n?"أكمل من حيث توقفت":"ابدأ التعلم"}</a></div></div>
      <div class="hero-preview" aria-hidden="true"><div class="preview-top">مراجعة العرض</div><div class="preview-line"></div><div class="preview-line short"></div><div class="preview-status"><span>✓</span> وضوح الفكرة</div><div class="preview-status"><span>✓</span> المصطلحات</div><div class="preview-status"><span>!</span> تحقق من المصادر</div></div></div>
    <h2 class="h2">مسار التعلم</h2><div class="card progress-card" aria-live="polite"><b>${n} من 5 خطوات مكتملة</b><div class="bar"><i style="width:${n*20}%"></i></div><small class="muted">تقدمك محفوظ في حسابك. كل خطوة تُفتح بعد اجتياز امتحان الخطوة التي قبلها بنسبة ${S.path?.pass_pct||60}% على الأقل.</small></div>
    <div class="step-grid">${STEPS.map(([route,title,desc],i)=>passed(i)?html`<a class="step-card" href="#/${route}"><span class="step-num">${i+1}</span><h3>${title}</h3><p>${desc}</p><span class="step-link">${st[i+1]?.passed?"✓ مكتملة · "+st[i+1].best+"%":"انتقل إلى الخطوة ←"}</span></a>`:html`<div class="step-card locked" aria-disabled="true"><span class="step-num">🔒</span><h3>${title}</h3><p>${desc}</p><span class="step-link">تُفتح بعد اجتياز الخطوة ${i}</span></div>`)}</div>
    <div class="row"><a class="btn" href="#/guide">دليل الاستخدام</a><a class="btn" href="#/feedback">قيّم المنصة</a></div><div class="card flat row between"><div><h2 class="h3">مكتبة عروضي</h2><p class="muted sm">استرجع العروض المحفوظة في حسابك.</p></div><a class="btn" href="#/library">فتح المكتبة</a></div>
    </section>`;
}
export function startView(){
  return html`<section class="stack learning"><div class="section-head"><span class="eyebrow">الخطوة 4 من 5</span><h1 class="h1">راجع عرضك</h1><p class="muted">ابدأ بفحص النص محليًا دون إرسال الملف، ثم اختر الحفظ أو المراجعة الذكية عند الحاجة.</p></div>
    <div class="card stack">
      <label class="lbl" for="deck-name">اسم العرض</label><input class="input" id="deck-name" maxlength="120" placeholder="مثال: عرض مقرر علم النفس">
      <label class="lbl" for="deck-text">نص الشرائح (افصل بين الشرائح بسطر فارغ)</label><textarea class="ta" id="deck-text" maxlength="${LIMITS.textChars}" placeholder="عنوان الشريحة ومحتواها…"></textarea>
      <div class="row"><button class="btn primary" data-action="h-analyze">حلّل النص محليًا</button><label class="btn teal" for="deck-file">اختر ملفًا PPTX / DOCX / PDF / TXT</label><input id="deck-file" type="file" accept=".pptx,.docx,.pdf,.txt,.md" class="visually-hidden" data-change="h-file"></div>
      <p class="note">التحليل مؤشرات استرشادية، ولا يتحقق من الدقة العلمية أو صحة المراجع أو كل عناصر التصميم البصري. ملفات PDF المصوّرة دون نص غير مدعومة. عند اختيار الحفظ تُرفع البيانات إلى حسابك، وعند تشغيل الذكاء الاصطناعي يُرسل النص إلى خدمة التقييم.</p>
    </div><div class="card row between"><div><h2 class="h3">قائمة مراجعة العرض</h2><p class="muted sm">افحص المحتوى واللغة والإخراج بنفسك قبل التسليم.</p></div><a class="btn" href="#/checklist">افتح القائمة</a></div>
    <div class="card stack"><h2 class="h3">النشاط الختامي: مراجعة عرض متكامل</h2><p class="muted">إذا لم يكن لديك ملف، أو للتحقق من مهاراتك، راجع أربع شرائح تدريبية واحصل على نتيجة وتفسير. اجتيازه (أو المراجعة الذكية لعرضك) يفتح الخطوة الخامسة.</p><a class="btn primary" href="#/exam/4">ابدأ النشاط</a></div><div class="path-footer"><a class="btn" href="#/practice">السابق</a><a class="btn primary" href="#/quiz">التالي: قيّم نفسك</a></div></section>`;
}
async function openDeck({ name, text, meta, source, file }) {
  setDraft({ name, text, meta, source, blob: file || null });
  location.hash = "#/review/local";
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

