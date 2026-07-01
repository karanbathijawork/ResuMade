/**
 * app/api/scrape/route.ts — URL scraping endpoint.
 *
 * POST /api/scrape
 * Accepts { url: string }
 * Validates SSRF safety, fetches the URL, strips non-content HTML,
 * and returns cleaned plain text.
 */

import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { ZodError } from "zod";
import { ScrapeRequestSchema, type ApiError } from "../../../lib/validation";
import { validateUrl, safeFetch, SsrfError } from "../../../lib/ssrf";

// ─── Route Config ─────────────────────────────────────────────────────────────

export const runtime = "nodejs";
export const maxDuration = 15;

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_TEXT_CHARS = 10_000;

// ─── Logger ───────────────────────────────────────────────────────────────────

interface LogEntry {
  timestamp: string;
  level: "info" | "error" | "warn";
  route: string;
  message: string;
  durationMs?: number;
  status?: number;
  errorCode?: string;
}

function log(entry: Omit<LogEntry, "timestamp" | "route">): void {
  const logLine: LogEntry = {
    timestamp: new Date().toISOString(),
    route: "/api/scrape",
    ...entry,
  };
  // IMPORTANT: Never log the user-supplied URL content
  console.log(JSON.stringify(logLine));
}

// ─── HTML → Text Extraction ───────────────────────────────────────────────────

/**
 * Strip boilerplate HTML elements and extract meaningful page text.
 * Normalizes whitespace and limits output to MAX_TEXT_CHARS.
 */
function extractTextFromHtml(html: string): string {
  const $ = cheerio.load(html);

  // Remove elements that don't contain relevant job-description content
  $(
    "script, style, noscript, nav, footer, header, aside, iframe, svg, " +
      "form, button, input, select, textarea, figure, figcaption, " +
      "[aria-hidden='true'], [role='navigation'], [role='banner'], [role='complementary']"
  ).remove();

  // Try to get the main content area first for precision
  let text = "";
  const mainSelectors = [
    "main",
    "[role='main']",
    "article",
    ".job-description",
    "#job-description",
    ".description",
    "#description",
    ".content",
    "#content",
  ];

  for (const selector of mainSelectors) {
    const el = $(selector);
    if (el.length > 0) {
      text = el.text();
      break;
    }
  }

  // Fall back to body text if no main content area found
  if (!text.trim()) {
    text = $("body").text();
  }

  // Normalize whitespace
  const cleaned = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ") // collapse horizontal whitespace
    .replace(/\n{3,}/g, "\n\n") // max 2 consecutive newlines
    .replace(/^ +/gm, "") // leading spaces on each line
    .trim();

  // Truncate to limit
  if (cleaned.length > MAX_TEXT_CHARS) {
    return cleaned.slice(0, MAX_TEXT_CHARS);
  }
  return cleaned;
}

// ─── POST Handler ─────────────────────────────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startMs = Date.now();

  log({ level: "info", message: "Request received" });

  // 1. Parse JSON body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    const durationMs = Date.now() - startMs;
    log({
      level: "error",
      message: "Failed to parse request body as JSON",
      durationMs,
      status: 400,
      errorCode: "INVALID_JSON",
    });
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Request body must be valid JSON.",
        },
      } satisfies ApiError,
      { status: 400 }
    );
  }

  // 2. Validate with Zod
  const parseResult = ScrapeRequestSchema.safeParse(body);
  if (!parseResult.success) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: "Validation failed",
      durationMs,
      status: 422,
      errorCode: "VALIDATION_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request data failed validation.",
          details: (parseResult.error as ZodError).issues,
        },
      } satisfies ApiError,
      { status: 422 }
    );
  }

  const { url } = parseResult.data;

  // 3. SSRF validation (explicit pre-check for clear error reporting)
  const urlCheck = await validateUrl(url);
  if (!urlCheck.safe) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: "SSRF check blocked URL",
      durationMs,
      status: 403,
      errorCode: "SSRF_BLOCKED",
    });
    return NextResponse.json(
      {
        error: {
          code: "SSRF_BLOCKED",
          message: urlCheck.reason ?? "URL is not permitted.",
        },
      } satisfies ApiError,
      { status: 403 }
    );
  }

  // 4. Fetch
  let response: Response;
  try {
    response = await safeFetch(url, {
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        // Identify ourselves honestly
        "User-Agent": "ResuMade/1.0 (+https://resumade.com/bot)",
      },
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;

    if (err instanceof SsrfError) {
      if (err.code === "SSRF_BLOCKED") {
        log({
          level: "warn",
          message: "SSRF blocked after redirect",
          durationMs,
          status: 403,
          errorCode: err.code,
        });
        return NextResponse.json(
          {
            error: { code: err.code, message: err.message },
          } satisfies ApiError,
          { status: 403 }
        );
      }

      if (err.code === "FETCH_TIMEOUT") {
        log({
          level: "warn",
          message: "Fetch timed out",
          durationMs,
          status: 408,
          errorCode: err.code,
        });
        return NextResponse.json(
          {
            error: {
              code: "FETCH_TIMEOUT",
              message: "The URL did not respond within the allowed time limit.",
            },
          } satisfies ApiError,
          { status: 408 }
        );
      }

      if (err.code === "RESPONSE_TOO_LARGE") {
        log({
          level: "warn",
          message: "Response too large",
          durationMs,
          status: 413,
          errorCode: err.code,
        });
        return NextResponse.json(
          {
            error: {
              code: "RESPONSE_TOO_LARGE",
              message: "The page response exceeds the 2MB size limit.",
            },
          } satisfies ApiError,
          { status: 413 }
        );
      }

      log({
        level: "error",
        message: `Fetch error: ${err.message}`,
        durationMs,
        status: 500,
        errorCode: err.code,
      });
      return NextResponse.json(
        {
          error: { code: err.code, message: err.message },
        } satisfies ApiError,
        { status: 500 }
      );
    }

    const message = err instanceof Error ? err.message : "Unknown fetch error";
    log({
      level: "error",
      message: `Unexpected fetch error: ${message}`,
      durationMs,
      status: 500,
      errorCode: "FETCH_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "FETCH_ERROR",
          message: "Failed to fetch the provided URL.",
        },
      } satisfies ApiError,
      { status: 500 }
    );
  }

  // 5. Check HTTP status
  if (!response.ok) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: `Remote server returned ${response.status}`,
      durationMs,
      status: 502,
      errorCode: "REMOTE_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "REMOTE_ERROR",
          message: `Remote server returned HTTP ${response.status}.`,
        },
      } satisfies ApiError,
      { status: 502 }
    );
  }

  // 6. Parse HTML
  let html: string;
  try {
    html = await response.text();
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    const message = err instanceof Error ? err.message : "Unknown read error";
    log({
      level: "error",
      message: `Failed to read response body: ${message}`,
      durationMs,
      status: 500,
      errorCode: "PARSE_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "PARSE_ERROR",
          message: "Failed to read the page content.",
        },
      } satisfies ApiError,
      { status: 500 }
    );
  }

  let text: string;
  try {
    text = extractTextFromHtml(html);
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    const message = err instanceof Error ? err.message : "Unknown parse error";
    log({
      level: "error",
      message: `HTML parsing failed: ${message}`,
      durationMs,
      status: 500,
      errorCode: "PARSE_ERROR",
    });
    return NextResponse.json(
      {
        error: {
          code: "PARSE_ERROR",
          message: "Failed to extract text from the page.",
        },
      } satisfies ApiError,
      { status: 500 }
    );
  }

  const durationMs = Date.now() - startMs;
  log({
    level: "info",
    message: "Scrape completed successfully",
    durationMs,
    status: 200,
  });

  return NextResponse.json(
    { text, charCount: text.length },
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
}
