/**
 * middleware.ts — Vercel Edge Middleware for rate limiting
 *
 * Limitation: Uses an in-memory Map per Edge worker instance. On Vercel Pro,
 * Edge Middleware runs in multiple isolated V8 isolates across regions, so
 * this map is NOT shared globally. For production multi-instance rate limiting,
 * replace with an Upstash Redis KV store using @upstash/ratelimit.
 *
 * For MVP single-instance deployments (or accepting per-isolate limits), this
 * implementation is acceptable and avoids external dependencies.
 */

import { NextRequest, NextResponse } from "next/server";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RateLimitWindow {
  count: number;
  resetAt: number; // Unix ms timestamp when this window expires
}

interface RateLimitConfig {
  /** Max requests allowed per window */
  limit: number;
  /** Window size in milliseconds */
  windowMs: number;
}

// ─── In-Memory Store ──────────────────────────────────────────────────────────

// Key format: `${ip}:${route}:${windowKey}`
// windowKey differentiates minute vs hour windows for the same route+IP
const store = new Map<string, RateLimitWindow>();

// Purge stale entries every 5 minutes to prevent unbounded memory growth
let lastPurge = Date.now();
const PURGE_INTERVAL_MS = 5 * 60 * 1000;

function purgeExpired(): void {
  const now = Date.now();
  if (now - lastPurge < PURGE_INTERVAL_MS) return;
  lastPurge = now;
  for (const [key, window] of store.entries()) {
    if (now > window.resetAt) {
      store.delete(key);
    }
  }
}

// ─── Core Rate Limit Logic ────────────────────────────────────────────────────

/**
 * Check and increment a rate limit window.
 * Returns { allowed, remaining, resetAt } for the given key + config.
 */
function checkRateLimit(
  key: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetAt: number } {
  purgeExpired();

  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now > existing.resetAt) {
    // New window
    const resetAt = now + config.windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: config.limit - 1, resetAt };
  }

  if (existing.count >= config.limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  store.set(key, existing);
  return {
    allowed: true,
    remaining: config.limit - existing.count,
    resetAt: existing.resetAt,
  };
}

// ─── Route Configurations ─────────────────────────────────────────────────────

/**
 * Each route can have multiple windows (e.g., per-minute AND per-hour).
 * ALL windows must allow the request; the most restrictive binding wins.
 */
const ROUTE_LIMITS: Record<
  string,
  Array<{ config: RateLimitConfig; windowLabel: string }>
> = {
  "/api/process": [
    {
      config: { limit: 10, windowMs: 60 * 1000 },
      windowLabel: "minute",
    },
    {
      config: { limit: 30, windowMs: 60 * 60 * 1000 },
      windowLabel: "hour",
    },
  ],
  "/api/scrape": [
    {
      config: { limit: 20, windowMs: 60 * 1000 },
      windowLabel: "minute",
    },
  ],
  "/api/parse-pdf": [
    {
      config: { limit: 20, windowMs: 60 * 1000 },
      windowLabel: "minute",
    },
  ],
};

// ─── IP Extraction ────────────────────────────────────────────────────────────

function getClientIp(request: NextRequest): string {
  // Vercel sets x-real-ip from the TLS termination layer
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;

  // CF and some proxies use x-forwarded-for; take the first (client) IP
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }

  // Fallback — not ideal but avoids undefined
  return "unknown";
}

// ─── Middleware ───────────────────────────────────────────────────────────────

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  // Find matching route config (exact match only for these API routes)
  const limitsForRoute = ROUTE_LIMITS[pathname];

  if (!limitsForRoute) {
    // No rate limit configured for this path — pass through
    return NextResponse.next();
  }

  const ip = getClientIp(request);

  // Check all windows for this route; collect results
  let lowestRemaining = Infinity;
  let latestResetAt = 0;
  let blocked = false;
  let bindingLimit = 0;

  for (const { config, windowLabel } of limitsForRoute) {
    const key = `${ip}:${pathname}:${windowLabel}`;
    const result = checkRateLimit(key, config);

    if (!result.allowed) {
      blocked = true;
      bindingLimit = config.limit;
      // Use the earliest reset time so user knows when they can retry soonest
      if (latestResetAt === 0 || result.resetAt < latestResetAt) {
        latestResetAt = result.resetAt;
      }
      lowestRemaining = 0;
    } else {
      if (result.remaining < lowestRemaining) {
        lowestRemaining = result.remaining;
        bindingLimit = config.limit;
      }
      if (result.resetAt > latestResetAt) {
        latestResetAt = result.resetAt;
      }
    }
  }

  const retryAfterSeconds = Math.ceil((latestResetAt - Date.now()) / 1000);

  if (blocked) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait before trying again.",
          retryAfter: retryAfterSeconds,
        },
      },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(bindingLimit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(latestResetAt / 1000)),
          "Retry-After": String(retryAfterSeconds),
          "Content-Type": "application/json",
        },
      }
    );
  }

  // Allowed — attach rate-limit info headers to the forwarded request response
  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(bindingLimit));
  response.headers.set(
    "X-RateLimit-Remaining",
    String(lowestRemaining === Infinity ? 0 : lowestRemaining)
  );
  response.headers.set(
    "X-RateLimit-Reset",
    String(Math.ceil(latestResetAt / 1000))
  );

  return response;
}

// ─── Matcher ──────────────────────────────────────────────────────────────────

export const config = {
  matcher: ["/api/process", "/api/scrape", "/api/parse-pdf"],
};
