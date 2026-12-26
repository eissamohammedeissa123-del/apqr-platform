// محلل العروض: دوال نقية بلا DOM ولا شبكة، لذلك يمكن اختبارها في Node.
const AR_DIG = "٠١٢٣٤٥٦٧٨٩";
export const normDigits = (s) => String(s).replace(/[٠-٩]/g, (d) => AR_DIG.indexOf(d));
export const wordCount = (s) => (String(s).match(/[\p{L}\p{N}]+/gu) || []).length;

/** تقسيم النص إلى شرائح. العلامة المعتمدة: [[slide N]] وإلا فاصل --- أو أسطر فارغة مزدوجة */
export function splitSlides(text) {
  const t = String(text || "").replace(/\r/g, "").trim();
  if (!t) return [];
  if (/\[\[slide\s+\d+\]\]/i.test(t)) {
    const parts = t.split(/\[\[slide\s+\d+\]\]/i).map((s) => s.trim());
    if (parts[0] === "") parts.shift();
    return parts.map((s, i) => ({ n: i + 1, text: s }));
  }
  let parts = t.split(/\n\s*-{3,}\s*\n/);
  if (parts.length < 2) parts = t.split(/\n{2,}/);
  return parts.map((s) => s.trim()).filter(Boolean).map((s, i) => ({ n: i + 1, text: s }));
}
export const joinSlides = (slides) => slides.map((s, i) => `[[slide ${i + 1}]]\n${s.text}`).join("\n\n");

// عبارات إنشائية جاهزة شائعة في نصوص الذكاء الاصطناعي
export const SLOP = [
  ["في عالم اليوم", "افتتاحية عامة لا تضيف معلومة", "ابدأ بالفكرة مباشرة"],
  ["في عصرنا الحالي", "افتتاحية عامة", "احذفها وابدأ بالموضوع"],
  ["في ظل التطور", "افتتاحية إنشائية", "اذكر التطور المحدد وأثره"],
  ["التطورات المتسارعة", "عبارة جاهزة بلا تحديد", "اذكر تطوراً واحداً محدداً"],
  ["لا شك أن", "تأكيد بلا دليل", "اعرض الدليل بدل التأكيد"],
  ["مما لا شك فيه", "تأكيد بلا دليل", "اعرض الدليل"],
  ["لا يخفى على أحد", "حشو", "احذفها"],
  ["من الجدير بالذكر", "حشو يؤخر المعلومة", "قل المعلومة مباشرة"],
  ["تجدر الإشارة", "حشو يؤخر المعلومة", "قل المعلومة مباشرة"],
  ["يجدر بالذكر", "حشو يؤخر المعلومة", "قل المعلومة مباشرة"],
  ["تلعب دورا محوريا", "عبارة مستهلكة", "اذكر الدور الفعلي بفعل محدد"],
  ["يلعب دورا محوريا", "عبارة مستهلكة", "اذكر الدور الفعلي بفعل محدد"],
  ["دورا بارزا", "عبارة مستهلكة", "اذكر الدور الفعلي"],
  ["حجر الزاوية", "استعارة مستهلكة", "استبدلها بوصف مباشر"],
  ["نقلة نوعية", "عبارة مبالغة بلا قياس", "اذكر التغير بالأرقام"],
  ["ثورة حقيقية", "مبالغة", "اذكر أثراً قابلاً للقياس"],
  ["ذو أهمية بالغة", "حشو تقييمي", "اشرح لماذا هو مهم في جملة"],
  ["ذات أهمية بالغة", "حشو تقييمي", "اشرح لماذا هي مهمة"],
  ["على صعيد", "ربط إنشائي", "احذفها"],
  ["في هذا السياق", "ربط إنشائي", "احذفها"],
  ["وفي الختام", "ختام إنشائي", "اختم بخلاصة أو توصية محددة"],
  ["بشكل كبير وملحوظ", "حشو مزدوج", "اذكر مقدار الأثر"],
  ["يعد من أهم", "تفضيل غير مقاس", "اذكر معيار الأهمية"],
  ["يُعد من أهم", "تفضيل غير مقاس", "اذكر معيار الأهمية"],
  ["يمثل تحديا كبيرا", "عبارة عامة", "حدد التحدي"],
  ["آفاق واسعة", "عبارة عامة", "اذكر مجالاً محدداً"],
  ["in today's", "افتتاحية عامة", "ابدأ بالفكرة"],
  ["delve into", "عبارة مستهلكة", "استخدم فعلاً مباشراً"],
  ["game-changer", "مبالغة", "اذكر الأثر"],
];
const stripDiac = (s) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const SLOP_N = SLOP.map(([p, why, fix]) => ({ p, key: stripDiac(p.toLowerCase()).replace(/ة/g, "ه"), why, fix }));

export function findSlop(slides) {
  const out = [];
  for (const s of slides) {
    const norm = stripDiac(s.text.toLowerCase());
    for (const e of SLOP_N) {
      const k = stripDiac(e.key);
      if (norm.includes(k)) out.push({ slide: s.n, phrase: e.p, why: e.why, fix: e.fix });
    }
  }
  return out;
}

export const sentences = (t) => String(t).split(/(?<=[.!؟?!؛;\n])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
const bulletLines = (t) => String(t).split("\n").map((l) => l.trim()).filter(Boolean);

/** جمل طويلة لا تُلقى شفهياً (أكثر من 22 كلمة) */
export function findLong(slides, max = 22) {
  const out = [];
  for (const s of slides) for (const st of sentences(s.text)) {
    const n = wordCount(st);
    if (n > max) out.push({ slide: s.n, words: n, sentence: st.slice(0, 220) });
  }
  return out;
}

/** تكرار غير وظيفي: نفس المقطع (3 كلمات) في 3 شرائح أو أكثر، أو بدايات نقاط متطابقة */
export function findRepetition(slides) {
  const seen = new Map();
  for (const s of slides) {
    const w = (stripDiac(s.text).match(/[\p{L}\p{N}]+/gu) || []);
    const uniq = new Set();
    for (let i = 0; i + 2 < w.length; i++) uniq.add(w.slice(i, i + 3).join(" "));
    for (const g of uniq) { if (!seen.has(g)) seen.set(g, new Set()); seen.get(g).add(s.n); }
  }
  const out = [];
  for (const [g, set] of seen) if (set.size >= 3 && !/^[\d\s]+$/.test(g)) out.push({ phrase: g, slides: [...set] });
  out.sort((a, b) => b.slides.length - a.slides.length);
  const lead = new Map();
  for (const s of slides) for (const l of bulletLines(s.text)) {
    const k = stripDiac(l.replace(/^[-•*\d.)\s]+/, "")).split(/\s+/).slice(0, 2).join(" ");
    if (k.split(" ").length === 2) lead.set(k, (lead.get(k) || 0) + 1);
  }
  const starts = [...lead].filter(([, c]) => c >= 4).map(([k, c]) => ({ phrase: k + "…", slides: [], count: c }));
  return [...out.slice(0, 6), ...starts.slice(0, 3)];
}

const ABS = /(دائم[اً]|أبد[اً]|جميع|كل (?:ال)?[\p{L}]+ (?:يعاني|يحتاج|يعتمد)|100\s*%|مئة بالمئة|بلا استثناء|حتما|حتماً|إطلاقا|إطلاقاً)/u;
const ATTR = /(أثبتت (?:ال)?(?:دراسات|أبحاث)|تشير (?:ال)?(?:دراسات|أبحاث)|يقول (?:ال)?خبراء|وفقا? (?:ل)?(?:لأبحاث|لدراسات)|بحسب (?:ال)?(?:دراسات|خبراء)|studies show|experts say)/u;
const HAS_SRC = /(\[\d+\]|\(\s*[A-Za-z\u0600-\u06FF]+[^)]*\d{4}\s*\)|المصدر|source|المرجع|et al)/i;
export const NEEDS_SRC_TAG = "[يحتاج مصدر]";

/** ادعاءات تحتاج مصدراً: أرقام/نسب، تعميم مطلق، نسب لمجهول. لا نخترع مراجع. */
export function findClaims(slides) {
  const out = [];
  for (const s of slides) for (const st of sentences(s.text)) {
    if (st.includes(NEEDS_SRC_TAG) || HAS_SRC.test(st)) continue;
    const n = normDigits(st);
    let kind = "", note = "";
    if (/\d+(?:[.,]\d+)?\s*(%|٪|بالمئة|في المئة)/.test(n)) { kind = "percent"; note = "نسبة مئوية بلا مصدر"; }
    else if (ATTR.test(st)) { kind = "attribution"; note = "نسب الكلام لدراسات/خبراء دون تسميتهم"; }
    else if (ABS.test(st)) { kind = "absolute"; note = "تعميم مطلق يصعب إثباته"; }
    else if (/\b\d{2,}(?:[.,]\d+)?\b/.test(n) && !/^\s*[\d\s.\-/:]+$/.test(n) && !/\b(19|20)\d{2}\b/.test(n.replace(/\d{5,}/g, ""))) { kind = "number"; note = "رقم بلا مصدر"; }
    if (kind) out.push({ slide: s.n, claim: st.slice(0, 240), kind, note });
  }
  return out;
}

/** يضيف الوسم بعد كل جملة فيها ادعاء (بلا اختلاق مراجع) */
export function tagClaims(slideText, n, claims) {
  let t = slideText;
  for (const c of claims.filter((c) => c.slide === n)) {
    const core = c.claim.replace(/\s+$/, "");
    const i = t.indexOf(core);
    if (i >= 0 && !t.slice(i + core.length, i + core.length + 14).includes("يحتاج مصدر")) {
      t = t.slice(0, i + core.length) + " " + NEEDS_SRC_TAG + t.slice(i + core.length);
    }
  }
  return t;
}

// ---- ألوان وتباين ----
const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export function contrast(fg, bg) {
  const a = hex(fg), b = hex(bg); if (!a || !b) return null;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}

/** نظافة الشريحة: كثافة، تباين، حجم خط، اتجاه الأسهم، واقتراح تخطيط بديل */
export function slideHygiene(slide, meta) {
  const items = [];
  const t = slide.text, words = wordCount(t), lines = bulletLines(t).length;
  if (words > 90) items.push({ level: "bad", code: "density", msg: `الشريحة مزدحمة (${words} كلمة). راجع كثافة النص؛ العتبة المستخدمة مؤشر تقريبي وليست معيارًا علميًا ثابتًا.` });
  else if (words > 60) items.push({ level: "warn", code: "density", msg: `النص كثير نسبياً (${words} كلمة).` });
  if (lines > 7) items.push({ level: "warn", code: "bullets", msg: `${lines} نقطة؛ الأفضل 3 إلى 6 نقاط.` });
  const arabic = /[\u0600-\u06FF]/.test(t);
  if (arabic && /→/.test(t)) items.push({ level: "warn", code: "arrow", msg: "راجع اتجاه السهم → بحسب تسلسل المراحل المقصود؛ لا يُعد خطأً بمجرد اتجاهه." });
  if (arabic && /(?:^|\s)>{1,2}(?:\s|$)/.test(t)) items.push({ level: "warn", code: "arrow", msg: "راجع دلالة الرمز > في سياق التسلسل المقصود." });
  if (meta) {
    const c = contrast(meta.fg, meta.bg);
    if (c && c < 4.5) items.push({ level: c < 3 ? "bad" : "warn", code: "contrast", msg: `تباين الألوان ${c}:1 وهو أقل من 4.5:1 المطلوب لقراءة مريحة.` });
    if (meta.minPt && meta.minPt < 18) items.push({ level: meta.minPt < 14 ? "bad" : "warn", code: "font", msg: `أصغر خط ${meta.minPt}pt؛ المستحسن 18pt فأكثر للعرض.` });
  }
  let layout = "";
  if (words > 60 || lines > 6) layout = "قسّمها إلى شريحتين أو استخدم عمودين (فكرة | دليل).";
  else if (/\d+\s*(%|٪)/.test(normDigits(t)) && lines >= 2) layout = "الأرقام تُعرض أفضل كرسم أعمدة أو بطاقات أرقام كبيرة.";
  else if (/(→|←|ثم|الخطوة|المرحلة)/.test(t)) layout = "تسلسل خطوات: استخدم مخططاً انسيابياً أفقياً من اليمين لليسار.";
  return { items, layout, words, lines };
}

/** درجة العرض 0-100 مع تفصيل */
export function presentationScore(slides, ctx = {}) {
  const n = Math.max(slides.length, 1);
  const slop = ctx.slop ?? findSlop(slides), long = ctx.long ?? findLong(slides), rep = ctx.rep ?? findRepetition(slides), claims = ctx.claims ?? findClaims(slides);
  const hyg = slides.map((s) => slideHygiene(s, ctx.meta?.[s.n - 1]));
  const dens = hyg.reduce((a, h) => a + h.items.filter((i) => ["density", "bullets"].includes(i.code)).length, 0);
  const vis = hyg.reduce((a, h) => a + h.items.filter((i) => !["density", "bullets"].includes(i.code)).length, 0);
  const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
  const parts = {
    slop: clamp(100 - (slop.length / n) * 40 - long.length * 7),
    density: clamp(100 - (dens / n) * 45),
    evidence: clamp(100 - (claims.length / n) * 40),
    repetition: clamp(100 - rep.length * 12),
    hygiene: clamp(100 - (vis / n) * 35),
  };
  const w = { slop: 0.3, density: 0.25, evidence: 0.2, repetition: 0.1, hygiene: 0.15 };
  const total = clamp(Object.keys(w).reduce((a, k) => a + parts[k] * w[k], 0));
  return { total, parts, label: total >= 80 ? "مؤشرات قليلة" : total >= 60 ? "مؤشرات متوسطة" : "مؤشرات متعددة" };
}

/** مصطلحات مرشحة للقفل: كلمات لاتينية/اختصارات وأرقام مع وحدات */
export function detectTerms(text) {
  const set = new Set();
  for (const m of String(text).matchAll(/\b[A-Za-z][A-Za-z0-9\-]{1,}\b/g)) set.add(m[0]);
  for (const m of String(text).matchAll(/\d+(?:[.,٫]\d+)?\s*(?:%|٪|mg|kg|ml|mm|cm|km|°C|مغ|كغ|مل|سم|م\/ث|هرتز|Hz)/g)) set.add(m[0].trim());
  return [...set].slice(0, 25);
}

/** حذف الحشو محلياً (بدون ذكاء اصطناعي) */
export function stripSlopLocal(text) {
  let t = text, removed = [];
  for (const e of SLOP) {
    const re = new RegExp(e[0].split("").map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\u064B-\\u065F]*") + "[،,]?\\s*", "g");
    if (re.test(t)) { removed.push(e[0]); t = t.replace(re, ""); }
  }
  return { text: t.replace(/[ \t]{2,}/g, " ").trim(), removed };
}

/** أسئلة مناقشة محلية احتياطية */
export function localDefense(slides, claims, terms) {
  const q = [];
  claims.slice(0, 4).forEach((c) => q.push({ slide: c.slide, question: `ما مصدر هذا الادعاء: «${c.claim.slice(0, 90)}»؟`, why: c.note, difficulty: "متوسط", hint: "اذكر المرجع أو عدّل الصياغة لتصبح غير مطلقة." }));
  terms.slice(0, 3).forEach((t) => q.push({ slide: 0, question: `عرّف «${t}» بكلمات بسيطة وأعطِ مثالاً.`, why: "مصطلح قد لا يعرفه الجمهور", difficulty: "سهل", hint: "تعريف من جملة واحدة ثم مثال." }));
  if (slides.length > 2) q.push({ slide: slides.length, question: "ما أهم توصية تخرج بها اللجنة من عرضك، وما الدليل عليها؟", why: "ربط الخاتمة بالأدلة", difficulty: "صعب", hint: "اربط التوصية بشريحة تحتوي دليلاً." });
  return q;
}

export function reportText(name, slides, score, f) {
  const L = [`تقرير مراجعة العرض: ${name}`, `درجة العرض: ${score.total}/100 (${score.label})`, ""];
  L.push(`— عبارات حشو (${f.slop.length})`); f.slop.forEach((x) => L.push(`شريحة ${x.slide}: «${x.phrase}» — ${x.fix}`));
  L.push("", `— جمل طويلة (${f.long.length})`); f.long.forEach((x) => L.push(`شريحة ${x.slide}: ${x.words} كلمة`));
  L.push("", `— ادعاءات تحتاج مصدراً (${f.claims.length})`); f.claims.forEach((x) => L.push(`شريحة ${x.slide}: ${x.claim} — ${x.note}`));
  L.push("", "— نظافة الشرائح"); f.hyg.forEach((h, i) => h.items.forEach((x) => L.push(`شريحة ${i + 1}: ${x.msg}`)));
  return L.join("\n");
}

export function analyze(text, meta) {
  const slides = splitSlides(text);
  const slop = findSlop(slides), long = findLong(slides), rep = findRepetition(slides), claims = findClaims(slides);
  const hyg = slides.map((s) => slideHygiene(s, meta?.[s.n - 1]));
  const score = presentationScore(slides, { slop, long, rep, claims, meta });
  return { slides, slop, long, rep, claims, hyg, score, terms: detectTerms(text) };
}
