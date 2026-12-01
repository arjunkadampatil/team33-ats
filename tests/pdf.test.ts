import { describe, it, expect } from "vitest";
import { extractPdfText, MAX_PDF_BYTES, PdfValidationError } from "../services/core/src/pdf.js";

/**
 * Builds a minimal, valid single-page PDF containing the given ASCII text.
 */
function buildMinimalPdf(text: string): Uint8Array {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, "ascii"));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, "ascii");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(body);
}

describe("extractPdfText", () => {
  it("extracts text from a valid PDF", async () => {
    const pdf = buildMinimalPdf("Senior TypeScript and PostgreSQL Engineer");
    const text = await extractPdfText(pdf);
    expect(text).toContain("Senior TypeScript");
    expect(text).toContain("PostgreSQL Engineer");
  });

  it("rejects an empty buffer", async () => {
    await expect(extractPdfText(new Uint8Array(0))).rejects.toThrow(PdfValidationError);
  });

  it("rejects non-PDF bytes", async () => {
    const notPdf = new TextEncoder().encode("not a pdf document");
    await expect(extractPdfText(notPdf)).rejects.toThrow("Please upload a valid PDF file.");
  });

  it("rejects a PDF larger than 5 MB", async () => {
    const oversized = new Uint8Array(MAX_PDF_BYTES + 1);
    oversized.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
    await expect(extractPdfText(oversized)).rejects.toThrow("5 MB or smaller");
  });
});
