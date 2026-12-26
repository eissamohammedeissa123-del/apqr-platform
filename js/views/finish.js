import { html } from "../dom.js";
import { S,ls } from "../store.js";
import { STEPS } from "./path.js";
import { setStep } from "../progress.js";
import { toast } from "../ui.js";
const rr=el=>el.dispatchEvent(new CustomEvent("rerender",{bubbles:true}));
const key=n=>n+"-"+(S.user?.id||"guest");
export const TASKS=[
 ["مقدمة العرض","أهداف العرض: التعرف على التعلم بالوسائط المتعددة والتعرف على التعلم بالوسائط المتعددة.",["حذف التكرار مع إبقاء الهدف","حذف الهدف بالكامل","إضافة تكرار ثالث"],0,"احتفظ بهدف واضح مرة واحدة."],
 ["تعريف المفهوم","التعلم بالوسائط المتعددة هو التعلم بالصور فقط.",["إضافة حركة للصورة","تصحيح التعريف إلى التعلم بالكلمات والصور","حذف المصطلح"],1,"راجع تعريف Mayer: التعلم من الكلمات والصور."],
 ["مراحل المراجعة","1. التقويم ← 2. المراقبة ← 3. التخطيط",["تغيير اللون فقط","حذف أسماء المراحل","ترتيبها: التخطيط ثم المراقبة ثم التقويم"],2,"الترقيم يجب أن يتفق مع التسلسل التعليمي المقصود."],
 ["الخلاصة","نص الشريحة: الإتصال الفعال. نسبة نجاح 95% (دون مصدر).",["تصحيح الاتصال والتحقق من النسبة أو حذفها","ترك النسبة لأنها تبدو مقنعة","تصغير الخط فقط"],0,"صحح الإملاء ولا تعتمد نسبة بلا مصدر."]
];
const act=()=>ls.get(key("final-activity-v1"),{a:{},done:false});
export function activityView(){const s=act(),n=TASKS.filter((_,i)=>s.a[i]!==undefined).length,g=TASKS.filter((x,i)=>s.a[i]===x[3]).length;
 return html`<section class="stack learning"><div class="section-head"><span class="eyebrow">نشاط ختامي · الخطوة 4</span><h1 class="h1">راجع عرضًا متكاملًا</h1><p class="muted">عرض تدريبي مصطنع من أربع شرائح بعنوان «التعلم بالوسائط المتعددة». اختر المعالجة الأنسب لكل شريحة ثم اعرض النتيجة.</p></div>
 <div class="card progress-card"><b>${n} من 4 شرائح</b><div class="bar"><i style="width:${n/4*100}%"></i></div>${s.done?html`<div class="note ok" role="status">نتيجة النشاط: ${g} من 4 · نتيجة تدريبية وليست تحكيمًا علميًا.</div>`:""}</div>
 ${TASKS.map(([title,txt,opts,c,why],i)=>html`<article class="card stack"><div class="sample-slide"><small>الشريحة ${i+1} — ${title}</small><p>${txt}</p></div><div class="choice-list">${opts.map((o,j)=>html`<button class="btn choice ${s.a[i]===j?"selected":""}" data-action="fa-answer" data-i="${i}" data-j="${j}" aria-pressed="${s.a[i]===j}" ${s.done?"disabled":""}>${o}</button>`)}</div>${s.done?html`<div class="note ${s.a[i]===c?"ok":"warn"}">${s.a[i]===c?"صحيح":"التصحيح: "+opts[c]} — ${why}</div>`:""}</article>`)}
 <div class="row"><button class="btn primary" data-action="fa-submit" ${n!==4||s.done?"disabled":""}>عرض النتيجة</button><button class="btn" data-action="fa-reset">إعادة النشاط</button></div><div class="path-footer"><a class="btn" href="#/start">راجع عرضك</a><a class="btn primary" href="#/quiz">انتقل للتقويم</a></div></section>`;
}
export function guideView(){return html`<section class="learning stack"><h1 class="h1">دليل الاستخدام</h1><div class="card stack">${STEPS.map(([r,t,d],i)=>html`<div><h2 class="h3">${i+1}. ${t}</h2><p>${d}</p><a href="#/${r}">فتح القسم</a></div>`)}<p class="note">يمكن التعلم دون حساب. الحفظ السحابي والمراجعة الذكية يتطلبان تسجيل الدخول والموافقة. تقدم المسار والأنشطة القصيرة محفوظة محليًا في المتصفح. لا ترفع ملفات الآخرين دون إذن. نتائج الفحص مؤشرات وليست ضمانًا للصحة العلمية.</p></div><a class="btn primary" href="#/home">العودة للرئيسية</a></section>`;}
const ITEMS=["وضوح شرح المهارات","سهولة التنقل","فائدة أمثلة التصحيح","فائدة النشاط والتقويم"];
const fb=()=>ls.get(key("feedback-v1"),null);
export function feedbackView(){const f=fb();return html`<section class="stack learning"><h1 class="h1">رأيك في المنصة</h1><p class="muted">استمارة مقترحة للتجريب الفعلي. اختر درجة من 1 (ضعيف) إلى 5 (ممتاز). يُحفظ الرد في متصفحك فقط، ويمكن تنزيله وإرساله للفريق بمعرفتك. لا تكتب أسماء أو بيانات شخصية.</p><div class="card stack">${ITEMS.map((q,i)=>html`<label class="lbl" for="fb-${i}">${q}</label><select id="fb-${i}" class="input"><option value="">اختر درجة</option>${[1,2,3,4,5].map(n=>html`<option value="${n}" ${f?.ratings?.[i]===n?"selected":""}>${n}</option>`)}</select>`)}<label for="fb-comment" class="lbl">اقتراح للتحسين (اختياري)</label><textarea id="fb-comment" class="ta" maxlength="500">${f?.comment||""}</textarea><div class="row"><button class="btn primary" data-action="fb-save">احفظ الرد محليًا</button><button class="btn" data-action="fb-export" ${f?"":"disabled"}>تنزيل الرد المحفوظ</button></div>${f?html`<p class="note ok">يوجد رد محفوظ على هذا الجهاز. لم يُرسل للفريق تلقائيًا.</p>`:""}</div><a class="btn" href="#/home">الرئيسية</a></section>`;}
export const finishActions={
 "fa-answer":el=>{const s=act();if(s.done)return;s.a[el.dataset.i]=+el.dataset.j;ls.set(key("final-activity-v1"),s);rr(el);},
 "fa-submit":el=>{const s=act();if(!TASKS.every((_,i)=>s.a[i]!==undefined))return;s.done=true;ls.set(key("final-activity-v1"),s);setStep("start");rr(el);window.scrollTo(0,0);},
 "fa-reset":el=>{ls.set(key("final-activity-v1"),{a:{},done:false});setStep("start",false);rr(el);},
 "fb-save":el=>{const ratings=ITEMS.map((_,i)=>Number(document.getElementById("fb-"+i).value));if(!ratings.every(n=>n>=1&&n<=5))return toast("اختاري درجة لكل بند","err");const comment=document.getElementById("fb-comment").value.trim().slice(0,500);ls.set(key("feedback-v1"),{ratings,comment});rr(el);toast("تم الحفظ محليًا","ok");},
 "fb-export":()=>{const f=fb();if(!f)return;const txt="استمارة تقييم APQR\n"+ITEMS.map((q,i)=>q+": "+f.ratings[i]+"/5").join("\n")+"\nاقتراح: "+f.comment;const url=URL.createObjectURL(new Blob([txt],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="APQR-feedback.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
};
