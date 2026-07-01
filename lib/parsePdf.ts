/**
 * lib/parsePdf.ts — PDF parsing using unpdf.
 *
 * Validates magic bytes, size, and page count before parsing.
 * Enforces a 15-second timeout and returns cleaned plain text.
 */

import { getDocumentProxy, extractText } from "unpdf";

// ─── Error Codes ──────────────────────────────────────────────────────────────

export const PDF_ERROR_CODES = {
  PDF_TOO_LARGE: "PDF_TOO_LARGE",
  PDF_INVALID_FORMAT: "PDF_INVALID_FORMAT",
  PDF_TOO_MANY_PAGES: "PDF_TOO_MANY_PAGES",
  PDF_PARSE_TIMEOUT: "PDF_PARSE_TIMEOUT",
  PDF_PARSE_ERROR: "PDF_PARSE_ERROR",
} as const;

export type PdfErrorCode = (typeof PDF_ERROR_CODES)[keyof typeof PDF_ERROR_CODES];

export class PdfError extends Error {
  public readonly code: PdfErrorCode;
  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = "PdfError";
    this.code = code;
  }
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_PDF_PAGES = 50;
const PARSE_TIMEOUT_MS = 15_000;

// Magic bytes for PDF: "%PDF" = 0x25 0x50 0x44 0x46
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Validate that the buffer starts with the PDF magic bytes "%PDF".
 */
function validateMagicBytes(buffer: Buffer): void {
  if (buffer.length < 4) {
    throw new PdfError(
      PDF_ERROR_CODES.PDF_INVALID_FORMAT,
      "File is too small to be a valid PDF."
    );
  }
  for (let i = 0; i < PDF_MAGIC.length; i++) {
    if (buffer[i] !== PDF_MAGIC[i]) {
      throw new PdfError(
        PDF_ERROR_CODES.PDF_INVALID_FORMAT,
        "File does not begin with the PDF magic bytes (%PDF). Not a valid PDF."
      );
    }
  }
}

/**
 * Normalize extracted text:
 * - Trim leading/trailing whitespace
 * - Collapse runs of 3+ blank lines into exactly 2 blank lines (paragraph break)
 * - Normalize non-breaking spaces and other whitespace variants
 */
function cleanText(raw: string): string {
  return raw
    .replace(/ /g, " ") // non-breaking space → regular space
    .replace(/\r\n/g, "\n") // CRLF → LF
    .replace(/\r/g, "\n") // CR → LF
    .replace(/\n{3,}/g, "\n\n") // 3+ blank lines → 2
    .replace(/[ \t]+$/gm, "") // trailing spaces on each line
    .trim();
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export interface PdfParseResult {
  text: string;
  pageCount: number;
}

/**
 * Parse a PDF buffer and return the extracted plain text plus page count.
 *
 * Throws `PdfError` for all expected failure modes.
 */
export async function parsePdf(buffer: Buffer): Promise<PdfParseResult> {
  // 1. Size check (before any parsing work)
  if (buffer.length > MAX_PDF_BYTES) {
    throw new PdfError(
      PDF_ERROR_CODES.PDF_TOO_LARGE,
      `PDF size (${buffer.length} bytes) exceeds the 10MB limit.`
    );
  }

  // 2. Magic bytes validation
  validateMagicBytes(buffer);

  // 3. Parse with timeout
  const parsePromise = (async (): Promise<PdfParseResult> => {
    let doc: Awaited<ReturnType<typeof getDocumentProxy>>;
    try {
      // unpdf expects Uint8Array
      const uint8 = new Uint8Array(
        buffer.buffer,
        buffer.byteOffset,
        buffer.byteLength
      );
      doc = await getDocumentProxy(uint8);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown parse error";
      throw new PdfError(
        PDF_ERROR_CODES.PDF_PARSE_ERROR,
        `Failed to open PDF document: ${message}`
      );
    }

    // 4. Page count check
    const pageCount = doc.numPages;
    if (pageCount > MAX_PDF_PAGES) {
      throw new PdfError(
        PDF_ERROR_CODES.PDF_TOO_MANY_PAGES,
        `PDF has ${pageCount} pages, which exceeds the ${MAX_PDF_PAGES}-page limit.`
      );
    }

    // 5. Extract text from all pages
    let rawText: string;
    try {
      // extractText from unpdf returns { text: string } or a string depending on version.
      // The unpdf API: extractText(doc, { mergePages: true }) → { text: string }
      const result = await extractText(doc, { mergePages: true });
      // Handle both possible return shapes
      if (typeof result === "string") {
        rawText = result;
      } else if (
        result !== null &&
        typeof result === "object" &&
        "text" in result &&
        typeof (result as { text: unknown }).text === "string"
      ) {
        rawText = (result as { text: string }).text;
      } else {
        rawText = String(result ?? "");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown extract error";
      throw new PdfError(
        PDF_ERROR_CODES.PDF_PARSE_ERROR,
        `Failed to extract text from PDF: ${message}`
      );
    }

    const text = cleanText(rawText);
    return { text, pageCount };
  })();

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new PdfError(
          PDF_ERROR_CODES.PDF_PARSE_TIMEOUT,
          `PDF parsing exceeded the ${PARSE_TIMEOUT_MS / 1000}-second timeout.`
        )
      );
    }, PARSE_TIMEOUT_MS);
  });

  return Promise.race([parsePromise, timeoutPromise]);
}
