/**
 * app/api/parse-pdf/route.ts — PDF parsing endpoint.
 *
 * POST /api/parse-pdf
 * Accepts multipart/form-data with a single "file" field (application/pdf).
 * Returns { text, pageCount, charCount } on success, typed error on failure.
 *
 * Size is checked twice: once via file.size before reading (fast) and once
 * inside parsePdf via the buffer length (defence-in-depth).
 */

import { NextRequest, NextResponse } from "next/server";
import { parsePdf, PdfError, PDF_ERROR_CODES } from "../../../lib/parsePdf";
import type { ApiError } from "../../../lib/validation";

// ─── Route Config ─────────────────────────────────────────────────────────────

export const runtime = "nodejs";
export const maxDuration = 15;

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB — must match parsePdf constant

// ─── Structured Logger ────────────────────────────────────────────────────────

interface LogEntry {
  timestamp: string;
  level: "info" | "error" | "warn";
  route: string;
  message: string;
  durationMs?: number;
  status?: number;
  errorCode?: string;
  /** Safe metadata — never log file content */
  fileSizeBytes?: number;
  pageCount?: number;
  charCount?: number;
}

function log(entry: Omit<LogEntry, "timestamp" | "route">): void {
  const logLine: LogEntry = {
    timestamp: new Date().toISOString(),
    route: "/api/parse-pdf",
    ...entry,
  };
  // IMPORTANT: Never log file contents or extracted text
  console.log(JSON.stringify(logLine));
}

// ─── POST Handler ─────────────────────────────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startMs = Date.now();

  log({ level: "info", message: "Request received" });

  // 1. Parse multipart form data
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    const message =
      err instanceof Error ? err.message : "Unknown form data error";
    log({
      level: "error",
      message: `Failed to parse form data: ${message}`,
      durationMs,
      status: 400,
      errorCode: "INVALID_FORM_DATA",
    });
    return NextResponse.json(
      {
        error: {
          code: "INVALID_FORM_DATA",
          message:
            "Request must be multipart/form-data with a 'file' field.",
        },
      } satisfies ApiError,
      { status: 400 }
    );
  }

  // 2. Retrieve and validate the file field
  const fileField = formData.get("file");

  if (!(fileField instanceof File)) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: "Missing or invalid 'file' field",
      durationMs,
      status: 400,
      errorCode: "MISSING_FILE",
    });
    return NextResponse.json(
      {
        error: {
          code: "MISSING_FILE",
          message:
            "A 'file' field of type File is required in the form data.",
        },
      } satisfies ApiError,
      { status: 400 }
    );
  }

  // 3. Validate MIME type
  if (fileField.type !== "application/pdf") {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: `Unsupported file type: ${fileField.type}`,
      durationMs,
      status: 415,
      errorCode: "UNSUPPORTED_MEDIA_TYPE",
    });
    return NextResponse.json(
      {
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: `Only PDF files are accepted. Received MIME type: ${fileField.type || "(unknown)"}`,
        },
      } satisfies ApiError,
      { status: 415 }
    );
  }

  // 4. Size pre-check (fast path before reading the entire buffer)
  if (fileField.size > MAX_FILE_BYTES) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: "File exceeds size limit",
      durationMs,
      status: 413,
      errorCode: PDF_ERROR_CODES.PDF_TOO_LARGE,
      fileSizeBytes: fileField.size,
    });
    return NextResponse.json(
      {
        error: {
          code: PDF_ERROR_CODES.PDF_TOO_LARGE,
          message: `File size (${fileField.size} bytes) exceeds the 10MB limit.`,
        },
      } satisfies ApiError,
      { status: 413 }
    );
  }

  // 5. Read file into Buffer
  let buffer: Buffer;
  try {
    buffer = Buffer.from(await fileField.arrayBuffer());
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    const message = err instanceof Error ? err.message : "Unknown read error";
    log({
      level: "error",
      message: `Failed to read file into buffer: ${message}`,
      durationMs,
      status: 500,
      errorCode: "FILE_READ_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "FILE_READ_ERROR",
          message: "Failed to read the uploaded file.",
        },
      } satisfies ApiError,
      { status: 500 }
    );
  }

  log({
    level: "info",
    message: "File buffered, starting PDF parse",
    fileSizeBytes: buffer.length,
  });

  // 6. Parse the PDF
  try {
    const { text, pageCount } = await parsePdf(buffer);
    const charCount = text.length;
    const durationMs = Date.now() - startMs;

    log({
      level: "info",
      message: "PDF parsed successfully",
      durationMs,
      status: 200,
      pageCount,
      charCount,
    });

    return NextResponse.json(
      { text, pageCount, charCount },
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;

    if (err instanceof PdfError) {
      // Map PdfError codes to HTTP status codes
      const statusMap: Record<string, number> = {
        [PDF_ERROR_CODES.PDF_TOO_LARGE]: 413,
        [PDF_ERROR_CODES.PDF_INVALID_FORMAT]: 422,
        [PDF_ERROR_CODES.PDF_TOO_MANY_PAGES]: 422,
        [PDF_ERROR_CODES.PDF_PARSE_TIMEOUT]: 504,
        [PDF_ERROR_CODES.PDF_PARSE_ERROR]: 500,
      };

      const httpStatus = statusMap[err.code] ?? 500;

      log({
        level: httpStatus >= 500 ? "error" : "warn",
        message: `PDF error (${err.code}): ${err.message}`,
        durationMs,
        status: httpStatus,
        errorCode: err.code,
      });

      return NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        } satisfies ApiError,
        {
          status: httpStatus,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Unexpected non-PdfError
    const message =
      err instanceof Error ? err.message : "Internal server error";
    log({
      level: "error",
      message: `Unexpected error during PDF parsing: ${message}`,
      durationMs,
      status: 500,
      errorCode: "INTERNAL_ERROR",
    });

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while processing the PDF.",
        },
      } satisfies ApiError,
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
