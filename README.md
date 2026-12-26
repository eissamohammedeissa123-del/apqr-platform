# APQR — منصة مراجعة وتنظيف العروض التقديمية

## الهدف
الطالب يرفع أو يلصق شرائحه، فتكشف المنصة «بصمة الذكاء الاصطناعي» (حشو، جمل طويلة، تكرار)، وتوسم الأرقام والادعاءات التي تحتاج مصدراً (دون اختلاق مراجع)، وتفحص نظافة الشرائح، وتبسّط الصياغة، وتولّد أسئلة مناقشة.

## شجرة الملفات
```
index.html            الصفحة الوحيدة (CSP + تحميل المكتبات)
css/app.css           التصميم (فاتح/داكن)
js/main.js            الموجّه + تفويض الأحداث (بدون onclick)
js/config.js          عنوان Supabase + المفتاح العام (publishable)
js/analyzer.js        منطق التحليل (دوال نقية)
js/extract.js         استخراج النص من pptx/docx/pdf/txt
js/api.js             كل اتصال بـ Supabase والدوال السحابية
js/auth.js, ui.js, dom.js, store.js, bg-canvas.js, theme-init.js
js/views/*            الشاشات
js/data/content.js    المحتوى التعليمي
supabase/migrations/  مخطط قاعدة البيانات (طُبّق فعلاً)
supabase/functions/   review-file و export-data (منشورتان فعلاً)
```

## عقد review-file (POST، يتطلب JWT)
- `{mode:"review", file_id}` ← `{review:{engine,provider,overall_score,decision,summary,strengths[],issues[{location,category,problem,fix}],slop[{slide,phrase,why,fix}],claims[{slide,claim,kind,note}],defense?}}`
- `{mode:"defense", file_id}` ← `{defense:[{slide,question,why,difficulty,hint}]}`
- `{mode:"humanize", text, action:"shorten|speech|terms", terms[]}` ← `{text,reason,engine,provider}`
- أخطاء: `rate_limited` (429) · `ai_unavailable` (503) · `invented_numbers`/`terms_lost` (422) · `no_text` · `unauthorized`

## نقاط الأمان
- RLS مفعّلة على كل الجداول، وكل مستخدم يرى صفوفه فقط. التخزين خاص بمجلد `uid/`.
- حد الاستخدام الذكي 40 طلباً/ساعة/مستخدم، محسوب من جدول `ai_usage` الذي لا يستطيع المستخدم حذفه.
- لا مفاتيح سرية في المتصفح: المفتاح في config.js عام بطبيعته. مفاتيح Gemini وغيرها في Secrets الخاصة بـ Supabase فقط.
- محتوى العرض يُعامل كبيانات في أوامر الذكاء الاصطناعي، والمخرجات تُقصّ وتُفحص (لا أرقام جديدة، ولا حذف للمصطلحات المحمية).
- CORS مقصور على موقعك. `EXPORT_TOKEN` لا يوضع في الريبو أبداً.
