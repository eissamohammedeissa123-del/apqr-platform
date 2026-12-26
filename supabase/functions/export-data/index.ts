import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as XLSX from "npm:xlsx@0.18.5";

const ALLOWED_ORIGINS = [
  "https://eissamohammedeissa123-del.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-export-token",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Expose-Headers": "Content-Disposition",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
// مقارنة نصية بزمن ثابت لتفادي تخمين المفتاح من زمن الاستجابة
function safeEqual(a: string, b: string) {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

type Mode = "token" | "admin" | null;

async function authorize(req: Request, url: string, svc: ReturnType<typeof createClient>): Promise<Mode> {
  // الطريقة 1: مفتاح تصدير سري (لـ Google Sheets)، مخزَّن في أسرار Supabase فقط
  const secret = Deno.env.get("EXPORT_TOKEN") ?? "";
  const sent = req.headers.get("x-export-token") ?? "";
  if (secret.length >= 24 && sent && safeEqual(sent, secret)) return "token";
  // الطريقة 2: مستخدم مسجَّل دخوله وبريده ضمن قائمة المشرفين
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return null;
  const { data, error } = await svc.auth.getUser(jwt);
  if (error || !data?.user) return null;
  const email = (data.user.email ?? "").toLowerCase();
  const admins = (Deno.env.get("ADMIN_EMAILS") ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  if (email && data.user.email_confirmed_at && admins.includes(email)) return "admin";
  return null;
}

const short = (id: string) => String(id ?? "").slice(0, 8);
const toDate = (s: string | null) => (s ? new Date(s) : "");
// تاريخ كنص بتوقيت القاهرة (للورقة الجديدة فقط)
const cairo = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("sv-SE", { timeZone: "Africa/Cairo" }).slice(0, 16) : "";

async function collect(svc: ReturnType<typeof createClient>) {
  const [p, pr, f, q] = await Promise.all([
    svc.from("profiles").select("id,display_name,created_at").order("created_at"),
    svc.from("projects").select("id,user_id,title,description,created_at,updated_at").order("created_at"),
    svc.from("files").select("id,user_id,project_id,file_name,mime_type,size_bytes,review_status,review,created_at").order("created_at"),
    svc.from("quiz_progress").select("user_id,answers,best_score,updated_at").order("updated_at"),
  ]);
  for (const r of [p, pr, f, q]) if (r.error) throw new Error("query_failed");
  const users = p.data!, projects = pr.data!, files = f.data!, quiz = q.data!;
  const nameOf = new Map(users.map((u) => [u.id, u.display_name]));
  const projTitle = new Map(projects.map((x) => [x.id, x.title]));

  const issues: unknown[][] = [], strengths: unknown[][] = [];
  const fileRows = files.map((x, i) => {
    const rv = (x.review ?? {}) as Record<string, any>;
    (rv.issues ?? []).forEach((is: any) => issues.push([i + 1, is.location ?? "", is.category ?? "", is.problem ?? "", is.fix ?? ""]));
    (rv.strengths ?? []).forEach((s: string) => strengths.push([i + 1, s]));
    return [i + 1, short(x.user_id), projTitle.get(x.project_id) ?? "", x.file_name, x.mime_type, x.size_bytes,
      Math.round((x.size_bytes / 1024) * 10) / 10, x.review_status, rv.engine ?? "", rv.provider ?? "",
      rv.overall_score ?? "", rv.decision ?? "", (rv.strengths ?? []).length, (rv.issues ?? []).length, rv.summary ?? "", toDate(x.created_at)];
  });
  const quizRows = quiz.map((x, i) => {
    const g = grade(x.answers);
    return [i + 1, short(x.user_id), nameOf.get(x.user_id) ?? "", g.ok, g.bad,
      40 - g.total, x.best_score ?? "", toDate(x.updated_at)];
  });

  // ---- نشاط المستخدمين: تسجيل، آخر دخول، ما فعله، نتائج الاختبار ----
  const authUsers = new Map<string, { created_at?: string; last_sign_in_at?: string }>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await svc.auth.admin.listUsers({ page, perPage: 200 });
    if (error) break;
    for (const u of data.users) authUsers.set(u.id, { created_at: u.created_at, last_sign_in_at: u.last_sign_in_at });
    if (data.users.length < 200) break;
  }
  const quizBy = new Map(quiz.map((x) => [x.user_id, x]));
  const activityRows = users.map((u, i) => {
    const au = authUsers.get(u.id) ?? {};
    const np = projects.filter((x) => x.user_id === u.id).length;
    const nf = files.filter((x) => x.user_id === u.id).length;
    const qz = quizBy.get(u.id);
    const g = grade(qz?.answers);
    const ok = g.ok, bad = g.bad, other = 40 - g.total;
    const did: string[] = [];
    if (np) did.push("أنشأ مشروعاً");
    if (nf) did.push("رفع ملفاً وحصل على تقييم");
    if (qz) did.push(qz.best_score != null ? `أنهى الاختبار (أفضل نتيجة ${qz.best_score})` : "بدأ الاختبار ولم يكمله");
    if (!did.length) did.push("سجّل ودخل فقط");
    return [i + 1, u.display_name ?? "", short(u.id), cairo(au.created_at ?? u.created_at), cairo(au.last_sign_in_at), np, nf,
      g.total, ok, bad, other, qz?.best_score ?? "", cairo(qz?.updated_at), did.join("، ")];
  });

  const scores = fileRows.map((r) => r[10]).filter((v) => typeof v === "number") as number[];
  const best = quizRows.map((r) => r[6]).filter((v) => typeof v === "number") as number[];
  return {
    "الملخص": {
      headers: ["المؤشر", "القيمة"],
      rows: [
        ["عدد الحسابات", users.length], ["عدد المشاريع", projects.length], ["عدد الملفات", files.length],
        ["الملفات المقيَّمة بنجاح", files.filter((x) => x.review_status === "done").length],
        ["متوسط الدرجة الكلية", scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : ""],
        ["حسابات بدأت الاختبار", quiz.length], ["أعلى نتيجة اختبار", best.length ? Math.max(...best) : ""],
        ["وقت التصدير (UTC)", new Date().toISOString().slice(0, 16).replace("T", " ")],
      ],
    },
    "نشاط_المستخدمين": {
      headers: ["م", "الاسم", "المعرّف", "التسجيل (توقيت القاهرة)", "آخر دخول (توقيت القاهرة)", "المشاريع", "الملفات", "أسئلة مُجاب عنها", "صحيحة", "خاطئة", "بدون إجابة", "أفضل نتيجة (من 40)", "آخر نشاط اختبار (توقيت القاهرة)", "ملخص ما فعله"],
      rows: activityRows,
    },
    "الحسابات": { headers: ["م", "المعرّف المختصر", "الاسم", "تاريخ التسجيل (UTC)"], rows: users.map((u, i) => [i + 1, short(u.id), u.display_name, toDate(u.created_at)]) },
    "المشاريع": { headers: ["م", "الحساب", "العنوان", "الوصف", "تاريخ الإنشاء (UTC)", "آخر تحديث (UTC)"], rows: projects.map((x, i) => [i + 1, short(x.user_id), x.title, x.description ?? "", toDate(x.created_at), toDate(x.updated_at)]) },
    "الملفات": { headers: ["م", "الحساب", "المشروع", "اسم الملف", "النوع", "الحجم (بايت)", "الحجم (ك.ب)", "الحالة", "المحرك", "المزوّد", "الدرجة", "القرار", "نقاط القوة", "الملاحظات", "الملخص", "تاريخ الرفع (UTC)"], rows: fileRows },
    "الملاحظات": { headers: ["الملف (م)", "الموضع", "التصنيف", "المشكلة", "التصحيح المقترح"], rows: issues },
    "نقاط_القوة": { headers: ["الملف (م)", "نقطة القوة"], rows: strengths },
    "الاختبار": { headers: ["م", "الحساب", "الاسم", "صحيحة", "خاطئة", "بدون إجابة", "أفضل نتيجة (من 40)", "آخر تحديث (UTC)"], rows: quizRows },
  } as Record<string, { headers: string[]; rows: unknown[][] }>;
}

const TF_KEY: Record<string, boolean> = {"1":true,"2":false,"3":true,"4":false,"5":true,"6":true,"7":true,"8":false,"9":true,"10":true,"11":true,"12":false,"13":true,"14":false,"15":true,"16":true,"17":true,"18":false,"19":true,"20":true};
const MC_KEY = 0; // رقم الخيار الصحيح لأسئلة 21-40 كما في content.js
function grade(ans: unknown): { total: number; ok: number; bad: number } {
  const a = (ans ?? {}) as Record<string, unknown>;
  let ok = 0, bad = 0;
  for (const [id, v] of Object.entries(a)) {
    const n = Number(id);
    if (n >= 1 && n <= 20) { if (v === TF_KEY[id]) ok++; else bad++; }
    else if (n >= 21 && n <= 40) { if (v === MC_KEY) ok++; else bad++; }
  }
  return { total: ok + bad, ok, bad };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const url = Deno.env.get("SUPABASE_URL")!;
  const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const mode = await authorize(req, url, svc);
  const u = new URL(req.url);
  if (u.searchParams.get("action") === "whoami") return json(req, { admin: mode === "admin" });
  if (!mode) return json(req, { error: "forbidden" }, 403);

  let sheets;
  try { sheets = await collect(svc); } catch { return json(req, { error: "export_failed" }, 500); }

  if ((u.searchParams.get("format") ?? "json") === "xlsx") {
    const wb = XLSX.utils.book_new();
    (wb as any).Workbook = { Views: [{ RTL: true }] };
    for (const [name, s] of Object.entries(sheets)) {
      const ws = XLSX.utils.aoa_to_sheet([s.headers, ...s.rows], { cellDates: true });
      ws["!cols"] = s.headers.map((h) => ({ wch: Math.max(12, Math.min(60, h.length + 8)) }));
      XLSX.utils.book_append_sheet(wb, ws, name);
    }
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(buf, {
      headers: { ...cors(req), "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="APQR-data-${stamp}.xlsx"`, "Cache-Control": "no-store" },
    });
  }
  // JSON: التواريخ نصوص ISO ليسهل على Google Sheets قراءتها
  return json(req, { ok: true, sheets });
});

