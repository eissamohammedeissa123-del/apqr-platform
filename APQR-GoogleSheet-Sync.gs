/**
 * مزامنة بيانات APQR من Supabase إلى Google Sheets
 *
 * الإعداد (مرة واحدة):
 * 1) في Supabase: Edge Functions > Secrets أضف سراً باسم EXPORT_TOKEN
 *    وقيمته نص عشوائي طويل (24 حرفاً على الأقل). وأضف ADMIN_EMAILS ببريدك.
 * 2) في Google Sheet: Extensions > Apps Script، الصق هذا الكود.
 * 3) Project Settings > Script properties: أضف خاصية باسم EXPORT_TOKEN بنفس القيمة.
 * 4) شغّل الدالة syncNow مرة واحدة ووافق على الصلاحيات.
 * 5) (اختياري) شغّل createDailyTrigger لتحديث تلقائي كل يوم.
 */
const EXPORT_URL = "https://vrgwwycbzzilrzlxfyct.supabase.co/functions/v1/export-data?format=json";

function onOpen() {
  SpreadsheetApp.getUi().createMenu("APQR").addItem("تحديث البيانات الآن", "syncNow").addToUi();
}

function syncNow() {
  const token = PropertiesService.getScriptProperties().getProperty("EXPORT_TOKEN");
  if (!token) throw new Error("أضف EXPORT_TOKEN في Script properties");

  const res = UrlFetchApp.fetch(EXPORT_URL, {
    method: "get",
    headers: { "x-export-token": token },
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    throw new Error("فشل التصدير: " + res.getResponseCode() + " " + res.getContentText().slice(0, 200));
  }
  const data = JSON.parse(res.getContentText());
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(data.sheets).forEach(function (name) {
    const s = data.sheets[name];
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.clear();
    const rows = [s.headers].concat(s.rows);
    const width = s.headers.length;
    // تثبيت عرض الصفوف (قد تكون بعض الصفوف أقصر)
    const fixed = rows.map(function (r) {
      const a = r.slice(0, width);
      while (a.length < width) a.push("");
      return a;
    });
    sh.getRange(1, 1, fixed.length, width).setValues(fixed);
    sh.getRange(1, 1, 1, width).setFontWeight("bold").setBackground("#1f2937").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
    sh.autoResizeColumns(1, width);
  });
}

function createDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "syncNow") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncNow").timeBased().everyDays(1).atHour(6).create();
}

/** يرسل الشيت كملف Excel إلى بريدك. غيّر EMAIL_TO ثم شغّل createWeeklyEmailTrigger لإرسال أسبوعي. */
const EMAIL_TO = "eissamohammedeissa123@gmail.com";

function emailExcel() {
  syncNow();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const url = "https://docs.google.com/spreadsheets/d/" + ss.getId() + "/export?format=xlsx";
  const blob = UrlFetchApp.fetch(url, { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() } })
    .getBlob().setName("APQR-data-" + Utilities.formatDate(new Date(), "Africa/Cairo", "yyyy-MM-dd") + ".xlsx");
  MailApp.sendEmail({ to: EMAIL_TO, subject: "APQR - بيانات المنصة (إكسل)", body: "مرفق ملف الإكسل المحدّث.", attachments: [blob] });
}

function createWeeklyEmailTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "emailExcel") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("emailExcel").timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(8).create();
}
