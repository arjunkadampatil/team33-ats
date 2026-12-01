import { extractText } from "unpdf";

export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

export class PdfValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfValidationError";
  }
}

/**
 * Validates a PDF buffer (size + %PDF- magic header) and extracts plain text.
 */
export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength === 0) {
    throw new PdfValidationError("The uploaded PDF file is empty.");
  }

  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfValidationError("Resume PDF must be 5 MB or smaller.");
  }

  // Check %PDF- magic bytes (25 50 44 46 2D)
  const isPdfHeader =
    bytes.byteLength >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  if (!isPdfHeader) {
    throw new PdfValidationError("Please upload a valid PDF file.");
  }

  let extracted: string;
  try {
    const result = await extractText(bytes, { mergePages: true });
    extracted = typeof result.text === "string" ? result.text : "";
  } catch {
    throw new PdfValidationError(
      "Could not read text from this PDF. Please upload a non-encrypted, text-based PDF.",
    );
  }

  const normalized = extracted.replace(/\s+/g, " ").trim();
  if (!normalized) {
    throw new PdfValidationError(
      "No readable text found in this PDF. Please upload a text-based PDF rather than a scanned image.",
    );
  }

  return normalized;
}
