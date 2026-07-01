/**
 * app/api/process/route.ts — Main resume processing endpoint.
 *
 * POST /api/process
 * Accepts { resumeText, jobDescriptionText, linkedinText? }
 * Returns the full ClaudeOutput on success, typed error on failure.
 */

import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ProcessRequestSchema, type ApiError } from "../../../lib/validation";
import { callClaude, ClaudeError, CLAUDE_ERROR_CODES } from "../../../lib/claude";

// ─── Route Config ─────────────────────────────────────────────────────────────

export const runtime = "nodejs";
export const maxDuration = 55; // Vercel Pro limit for this route

// ─── Structured Logger ────────────────────────────────────────────────────────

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
    route: "/api/process",
    ...entry,
  };
  // IMPORTANT: Never log user content (resumeText, jobDescriptionText, linkedinText)
  console.log(JSON.stringify(logLine));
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
  const parseResult = ProcessRequestSchema.safeParse(body);
  if (!parseResult.success) {
    const durationMs = Date.now() - startMs;
    log({
      level: "warn",
      message: "Request validation failed",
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

  const { resumeText, jobDescriptionText, linkedinText } = parseResult.data;

  // 3. Call Claude
  const claudeStartMs = Date.now();
  try {
    const result = await callClaude(resumeText, jobDescriptionText, linkedinText);
    const durationMs = Date.now() - startMs;
    const claudeDurationMs = Date.now() - claudeStartMs;

    log({
      level: "info",
      message: "Claude call completed successfully",
      durationMs,
      status: 200,
    });
    // Separate log entry for Claude-specific timing
    log({
      level: "info",
      message: "Claude API call duration",
      durationMs: claudeDurationMs,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;

    if (err instanceof ClaudeError) {
      log({
        level: "error",
        message: `Claude error: ${err.message}`,
        durationMs,
        status: err.code === CLAUDE_ERROR_CODES.CLAUDE_RATE_LIMITED ? 503 : 500,
        errorCode: err.code,
      });

      if (err.code === CLAUDE_ERROR_CODES.CLAUDE_RATE_LIMITED) {
        return NextResponse.json(
          {
            error: {
              code: err.code,
              message: err.message,
            },
          } satisfies ApiError,
          {
            status: 503,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      if (
        err.statusCode !== undefined &&
        (err.statusCode === 529 || err.statusCode === 503)
      ) {
        return NextResponse.json(
          {
            error: {
              code: "CLAUDE_UNAVAILABLE",
              message:
                "The AI service is temporarily unavailable. Please try again in a moment.",
            },
          } satisfies ApiError,
          {
            status: 503,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      return NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        } satisfies ApiError,
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Unexpected non-Claude error
    const message = err instanceof Error ? err.message : "Internal server error";
    log({
      level: "error",
      message: `Unexpected error: ${message}`,
      durationMs,
      status: 500,
      errorCode: "INTERNAL_ERROR",
    });

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred. Please try again.",
        },
      } satisfies ApiError,
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
