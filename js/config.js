// إعدادات عامة. المفتاح هنا "publishable" ومصمم ليظهر في المتصفح؛ الحماية الفعلية عبر RLS.
// لا تضع هنا أبداً service_role ولا أي مفتاح ذكاء اصطناعي.
export const SUPABASE_URL = "https://vrgwwycbzzilrzlxfyct.supabase.co";
export const SUPABASE_KEY = "sb_publishable_LoMne4yaaWNtSP1BCt7K1g_6ojJkFyT";
export const BUCKET = "presentations";
export const LIMITS = { fileBytes: 20 * 1024 * 1024, textChars: 200000 };
