import { jsPDF } from "jspdf";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

export function downloadCertificate(c: { name: string; course: string; holder: string; organisation: string; issuedOn: string; validUntil: string }) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setDrawColor(27, 38, 59); doc.setLineWidth(3); doc.rect(30, 30, w - 60, h - 60);
  doc.setLineWidth(1); doc.rect(40, 40, w - 80, h - 80);
  doc.setTextColor(27, 38, 59);
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text("ITHINA", w / 2, 100, { align: "center" });
  doc.setFontSize(32); doc.text("Certificate of Completion", w / 2, 160, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(14); doc.text("This certifies that", w / 2, 215, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(26); doc.text(c.holder, w / 2, 255, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(14);
  doc.text(c.organisation, w / 2, 280, { align: "center" });
  doc.text("has earned the certification", w / 2, 325, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text(c.name, w / 2, 360, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(13);
  doc.text(`Training course: ${c.course}`, w / 2, 388, { align: "center" });
  doc.text(`Issued on ${c.issuedOn}`, 120, h - 110);
  doc.text(c.validUntil === "—" ? "No expiry date" : `Valid until ${c.validUntil}`, w - 120, h - 110, { align: "right" });
  downloadBlob(doc.output("blob"), `certificate-${slug(c.name)}.pdf`);
}

/** Cover sheet handed out until the real library file is uploaded. */
export function downloadSampleAsset(a: { title: string; category: string; owner: string; updatedOn: string }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setTextColor(27, 38, 59);
  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text("ITHINA · Content Library", 60, 80);
  doc.setFontSize(26); doc.text(doc.splitTextToSize(a.title, 470), 60, 140);
  doc.setFont("helvetica", "normal"); doc.setFontSize(12);
  doc.text(`${a.category} · ${a.owner} · Updated ${a.updatedOn}`, 60, 200);
  doc.setTextColor(120, 120, 120);
  doc.text("Sample cover sheet. The full document has not been added to the library yet.", 60, 240);
  downloadBlob(doc.output("blob"), `${slug(a.title)}.pdf`);
}

export function downloadCsv(rows: unknown[][], filename: string) {
  const cell = (value: unknown) => { let text = String(value ?? ""); if (/^[=+@-]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; };
  downloadBlob(new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), filename);
}
