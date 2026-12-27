import { SUPABASE_URL, SUPABASE_KEY, BUCKET } from "./config.js";

export const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) ?? { auth:{ onAuthStateChange(cb){queueMicrotask(()=>cb("INITIAL_SESSION",null));} } };

export const cloudAvailable = !!window.supabase;
const unwrap = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

// ---------- المصادقة ----------
export const getSession = async () => (await sb.auth.getSession()).data.session;
export const signIn = (email, password) => sb.auth.signInWithPassword({ email, password }).then(unwrap);
export const signUp = (email, password, name) =>
  sb.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: location.origin + location.pathname } }).then(unwrap);
export const resetPassword = (email) => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(unwrap);
export const updatePassword = (password) => sb.auth.updateUser({ password }).then(unwrap);
export const signOut = () => sb.auth.signOut();

// ---------- الملف الشخصي ----------
export const getProfile = () => sb.from("profiles").select("display_name,theme").maybeSingle().then(unwrap);
export async function saveProfile(patch) {
  const uid = (await sb.auth.getUser()).data.user.id;
  unwrap(await sb.from("profiles").update(patch).eq("id", uid));
}

// ---------- المشاريع والملفات ----------
export const listProjects = () => sb.from("projects").select("id,title,description,created_at").order("created_at", { ascending: false }).then(unwrap);
export const createProject = (title) => sb.from("projects").insert({ title }).select().single().then(unwrap);
export const renameProject = (id, title) => sb.from("projects").update({ title }).eq("id", id).then(unwrap);
export const listFiles = () =>
  sb.from("files").select("id,project_id,file_name,source,size_bytes,review_status,review,created_at,review_updated_at").order("created_at", { ascending: false }).then(unwrap);
export const getFile = (id) => sb.from("files").select("*").eq("id", id).single().then(unwrap);

export async function addFile({ projectId, name, text, source, mime, size, blob, meta }) {
  let storage_path = null;
  if (source === "upload" && blob) {
    const uid = (await sb.auth.getUser()).data.user.id;
    storage_path = `${uid}/${crypto.randomUUID()}-${name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 80)}`;
    const up = await sb.storage.from(BUCKET).upload(storage_path, blob, { contentType: mime, upsert: false });
    if (up.error) throw new Error(up.error.message);
  }
  const row = {
    project_id: projectId || null, file_name: name.slice(0, 200), mime_type: mime || "text/plain", size_bytes: size || text.length,
    storage_path, source, extracted_text: text, original_text: text, deck_meta: meta?.length ? meta : null, review_status: "pending",
  };
  const r = await sb.from("files").insert(row).select("id").single();
  if (r.error) { if (storage_path) await sb.storage.from(BUCKET).remove([storage_path]); throw new Error(r.error.message); }
  return r.data.id;
}
export const updateFileText = (id, extracted_text) => sb.from("files").update({ extracted_text }).eq("id", id).then(unwrap);
export const renameFile = (id, file_name) => sb.from("files").update({ file_name }).eq("id", id).then(unwrap);

/** حذف ملفات: نحذف كائنات التخزين أولاً ثم الصفوف (حتى لا تبقى ملفات يتيمة) */
export async function deleteFiles(rows) {
  const paths = rows.map((r) => r.storage_path).filter(Boolean);
  if (paths.length) { const r = await sb.storage.from(BUCKET).remove(paths); if (r.error) throw new Error(r.error.message); }
  const ids = rows.map((r) => r.id);
  if (ids.length) unwrap(await sb.from("files").delete().in("id", ids));
}
export async function deleteProject(id) {
  const rows = unwrap(await sb.from("files").select("id,storage_path").eq("project_id", id));
  await deleteFiles(rows);
  unwrap(await sb.from("projects").delete().eq("id", id));
}

// ---------- الذكاء الاصطناعي (Edge Function) ----------
async function fn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let code = "network";
    try { const j = await error.context.json(); code = j.error || code; } catch { /* ignore */ }
    const e = new Error(code); e.code = code; throw e;
  }
  return data;
}
export const aiReview = (file_id) => fn("review-file", { mode: "review", file_id });
export const aiDefense = (file_id) => fn("review-file", { mode: "defense", file_id });
export const aiHumanize = (text, action, terms) => fn("review-file", { mode: "humanize", text, action, terms });
export const deleteAccount = () => fn("delete-account", { confirm: "DELETE" });

export const AI_ERRORS = {
  rate_limited: "وصلت للحد الأقصى من طلبات الذكاء الاصطناعي هذه الساعة. جرّب لاحقاً.",
  ai_unavailable: "خدمة الذكاء الاصطناعي غير متاحة الآن. التحليل المحلي يعمل بشكل طبيعي.",
  invented_numbers: "رفضتُ النتيجة لأنها أضافت أرقاماً غير موجودة في نصك.",
  terms_lost: "رفضتُ النتيجة لأنها حذفت مصطلحاً علمياً محمياً.",
  unauthorized: "انتهت الجلسة. سجّل الدخول من جديد.",
  no_text: "لا يوجد نص لمراجعته.",
  network: "تعذر الاتصال بالخادم.",
};

// ---------- الاختبار والقائمة ----------
export const getQuiz = () => sb.from("quiz_progress").select("answers,best_score").maybeSingle().then(unwrap);
export async function saveQuiz(answers, best_score) {
  const uid = (await sb.auth.getUser()).data.user.id;
  unwrap(await sb.from("quiz_progress").upsert({ user_id: uid, answers, best_score }, { onConflict: "user_id" }));
}
export const getState = () => sb.from("user_state").select("checklist").maybeSingle().then(unwrap);
export async function saveState(checklist) {
  const uid = (await sb.auth.getUser()).data.user.id;
  unwrap(await sb.from("user_state").upsert({ user_id: uid, checklist }, { onConflict: "user_id" }));
}

// ---------- مسار التعلم ----------
export const myPath = () => sb.rpc("my_path").then(unwrap);
export const getExam = (p_stage) => sb.rpc("get_exam", { p_stage }).then(unwrap);
export const submitExam = (p_attempt, p_answers) => sb.rpc("submit_exam", { p_attempt, p_answers }).then(unwrap);
export const resendConfirmation = (email) =>
  sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin + location.pathname } }).then(unwrap);
export const listMessages = () => sb.from("student_messages").select("id,body,created_at").order("created_at").then(unwrap);
export const listReads = () => sb.from("message_reads").select("message_id").then(unwrap);
export const markRead = (message_id) => sb.from("message_reads").insert({ message_id }).then(unwrap);
