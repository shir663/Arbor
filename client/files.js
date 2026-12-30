import { unzipSync, strFromU8 } from "fflate";
export async function readResume(file) {
  if (file.size > 5 * 1024 * 1024) throw Error("Choose a file under 5 MB.");
  const b = new Uint8Array(await file.arrayBuffer());
  let text = "";
  if (
    /\.pdf$/i.test(file.name) &&
    String.fromCharCode(...b.slice(0, 4)) === "%PDF"
  ) {
    const pdf = await import("/pdf.js");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.js";
    const loading = pdf.getDocument({
      data: b,
      isEvalSupported: false,
      disableFontFace: true,
      stopAtErrors: true,
      useWasm: false,
    });
    try {
      const doc = await loading.promise;
      if (doc.numPages > 15) throw Error("Limit your file to 15 pages.");
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        text +=
          " " + (await page.getTextContent()).items.map((x) => x.str).join(" ");
        if (text.length > 100000)
          throw Error("Please upload a shorter résumé.");
      }
    } finally {
      await loading.destroy();
    }
  } else if (/\.docx$/i.test(file.name)) {
    const data = unzipSync(b, {
      filter: (x) => x.name === "word/document.xml" && x.originalSize < 3500000,
    })["word/document.xml"];
    if (!data) throw Error("Choose a valid Word DOCX under 5 MB.");
    const xml = strFromU8(data);
    if (/<!DOCTYPE/i.test(xml)) throw Error("Unsupported Word document.");
    const parsed = new DOMParser().parseFromString(xml, "application/xml");
    text = Array.from(parsed.getElementsByTagNameNS("*", "p"))
      .map((p) => p.textContent)
      .join(" ");
  } else
    throw Error(
      "Choose PDF or Word (.docx). Save older Word documents as DOCX first.",
    );
  if (text.trim().length < 25)
    throw Error("No readable text. Export a text-based PDF or a DOCX file.");
  return text.slice(0, 100000);
}
