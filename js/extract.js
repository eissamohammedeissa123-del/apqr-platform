// استخراج النص من pptx / docx / pdf / txt. المكتبات (JSZip, pdf.js) تُحمَّل من CDN كمتغيرات عامة.
const parseXml = (s) => new DOMParser().parseFromString(s, "application/xml");
const byLocal = (root, name) => [...root.getElementsByTagNameNS("*", name)];
const numSort = (a, b) => parseInt(a.match(/(\d+)\.xml$/)?.[1] || 0) - parseInt(b.match(/(\d+)\.xml$/)?.[1] || 0);

export async function extractPptx(buf) {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(numSort);
  if (!names.length) throw new Error("لم أجد شرائح داخل الملف");
  const slides = [], meta = [];
  for (const n of names) {
    const doc = parseXml(await zip.files[n].async("string"));
    const paras = byLocal(doc, "p").map((p) => byLocal(p, "t").map((t) => t.textContent).join("")).map((s) => s.trim()).filter(Boolean);
    const sizes = byLocal(doc, "rPr").map((r) => +r.getAttribute("sz")).filter(Boolean).map((v) => v / 100);
    const runClr = byLocal(doc, "rPr").map((r) => byLocal(r, "srgbClr")[0]?.getAttribute("val")).filter(Boolean);
    const bg = byLocal(doc, "bg")[0];
    const bgClr = bg ? byLocal(bg, "srgbClr")[0]?.getAttribute("val") : null;
    slides.push(paras.join("\n"));
    meta.push({
      minPt: sizes.length ? Math.min(...sizes) : null,
      fg: runClr[0] ? "#" + runClr[0] : null,
      bg: bgClr ? "#" + bgClr : null,
      pics: byLocal(doc, "pic").length,
    });
  }
  return { slides, meta };
}

export async function extractDocx(buf) {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.files["word/document.xml"];
  if (!f) throw new Error("ملف docx غير صالح");
  const doc = parseXml(await f.async("string"));
  const slides = [[]];
  for (const p of byLocal(doc, "p")) {
    const txt = byLocal(p, "t").map((t) => t.textContent).join("").trim();
    const style = byLocal(p, "pStyle")[0]?.getAttribute("w:val") || byLocal(p, "pStyle")[0]?.getAttribute("val") || "";
    const brk = byLocal(p, "br").some((b) => (b.getAttribute("w:type") || b.getAttribute("type")) === "page");
    if (/^(Heading1|Title|عنوان1)$/i.test(style) && slides.at(-1).length) slides.push([]);
    if (txt) slides.at(-1).push(txt);
    if (brk) slides.push([]);
  }
  return { slides: slides.filter((s) => s.length).map((s) => s.join("\n")), meta: [] };
}

export async function extractPdf(buf) {
  const lib = window.pdfjsLib;
  if (!lib) throw new Error("مكتبة PDF غير محمّلة");
  lib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await lib.getDocument({ data: buf }).promise;
  const slides = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 120); i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    const lines = new Map();
    for (const it of c.items) { const y = Math.round(it.transform[5] / 4); lines.set(y, (lines.get(y) || "") + it.str + " "); }
    slides.push([...lines.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v.trim()).filter(Boolean).join("\n"));
  }
  return { slides, meta: [] };
}

/** يعيد { text (بعلامات [[slide N]]), meta[] } */
export async function extractFile(file) {
  const name = file.name.toLowerCase();
  let r;
  if (name.endsWith(".txt") || name.endsWith(".md")) {
    const t = await file.text();
    return { text: t.trim(), meta: [] };
  }
  const buf = await file.arrayBuffer();
  if (name.endsWith(".pptx")) r = await extractPptx(buf);
  else if (name.endsWith(".docx")) r = await extractDocx(buf);
  else if (name.endsWith(".pdf")) r = await extractPdf(buf);
  else throw new Error("نوع الملف غير مدعوم (pptx / docx / pdf / txt)");
  const text = r.slides.map((s, i) => `[[slide ${i + 1}]]\n${s}`).join("\n\n");
  if (!text.replace(/\[\[slide \d+\]\]/g, "").trim()) throw new Error("لم أجد نصاً قابلاً للقراءة (ربما الملف صور فقط)");
  return { text, meta: r.meta };
}
