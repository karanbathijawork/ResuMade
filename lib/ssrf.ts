/**
 * lib/ssrf.ts — SSRF prevention utilities for URL scraping.
 *
 * Prevents Server-Side Request Forgery by:
 * 1. Validating URL protocol (https only)
 * 2. DNS pre-resolving the hostname and checking the resolved IP against
 *    RFC1918, loopback, link-local, CGNAT, and IPv6 private ranges
 * 3. Manually following redirects (max 3) and re-validating each Location
 * 4. Capping response size at 2MB
 * 5. Enforcing a 10-second request timeout
 */

import { promises as dns } from "dns";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UrlValidationResult {
  safe: boolean;
  reason?: string;
}

export class SsrfError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "SsrfError";
    this.code = code;
  }
}

// ─── IPv4 Range Helpers ───────────────────────────────────────────────────────

/**
 * Convert a dotted-decimal IPv4 string to a 32-bit unsigned integer.
 * Returns NaN if the string is not a valid IPv4 address.
 */
export function ipv4ToInt(ip: string): number {
  const parts = ip.split(".");
  if (parts.length !== 4) return NaN;
  let result = 0;
  for (const part of parts) {
    const octet = parseInt(part, 10);
    if (isNaN(octet) || octet < 0 || octet > 255) return NaN;
    result = (result << 8) | octet;
  }
  // Treat as unsigned 32-bit
  return result >>> 0;
}

/**
 * Check whether an IPv4 integer falls within the given CIDR range.
 */
export function isInCidr(
  ipInt: number,
  networkStr: string,
  prefixLen: number
): boolean {
  const networkInt = ipv4ToInt(networkStr);
  if (isNaN(networkInt)) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (networkInt & mask);
}

/** Returns true if the IPv4 address is in a blocked private/reserved range. */
export function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (isNaN(n)) return false;

  return (
    isInCidr(n, "10.0.0.0", 8) || // RFC1918 Class A
    isInCidr(n, "172.16.0.0", 12) || // RFC1918 Class B
    isInCidr(n, "192.168.0.0", 16) || // RFC1918 Class C
    isInCidr(n, "127.0.0.0", 8) || // Loopback
    isInCidr(n, "169.254.0.0", 16) || // Link-local / AWS IMDS
    isInCidr(n, "100.64.0.0", 10) || // CGNAT (RFC6598)
    isInCidr(n, "0.0.0.0", 8) || // This network
    isInCidr(n, "192.0.2.0", 24) || // TEST-NET-1 (RFC5737)
    isInCidr(n, "198.51.100.0", 24) || // TEST-NET-2
    isInCidr(n, "203.0.113.0", 24) || // TEST-NET-3
    isInCidr(n, "224.0.0.0", 4) || // Multicast
    isInCidr(n, "240.0.0.0", 4) // Reserved
  );
}

// ─── IPv6 Range Helpers ───────────────────────────────────────────────────────

/**
 * Expand a compressed IPv6 address to full 8-group hex representation.
 * Returns null if the address cannot be parsed.
 */
export function expandIpv6(ip: string): string | null {
  // Strip brackets if present (e.g. "[::1]")
  const stripped = ip.replace(/^\[|\]$/g, "");

  if (!stripped.includes(":")) return null;

  const halves = stripped.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];

  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;

  const groups = [
    ...left,
    ...Array(missing).fill("0000"),
    ...right,
  ].map((g) => g.padStart(4, "0"));

  if (groups.length !== 8) return null;
  return groups.join(":");
}

/** Returns true if the IPv6 address is in a blocked private/reserved range. */
export function isBlockedIpv6(ip: string): boolean {
  const expanded = expandIpv6(ip);
  if (!expanded) return false;

  // ::1 loopback
  if (expanded === "0000:0000:0000:0000:0000:0000:0000:0001") return true;

  const firstGroup = parseInt(expanded.split(":")[0], 16);

  // fc00::/7 — Unique Local Addresses (ULA)
  // First 7 bits are 1111110x, so first byte is 0xFC or 0xFD
  if ((firstGroup & 0xfe00) === 0xfc00) return true;

  // fe80::/10 — Link-Local
  if ((firstGroup & 0xffc0) === 0xfe80) return true;

  // ff00::/8 — Multicast
  if ((firstGroup & 0xff00) === 0xff00) return true;

  // ::ffff:0:0/96 — IPv4-mapped; the embedded IPv4 will be checked separately
  // but we can short-circuit block private IPv4-mapped addresses here
  const groups = expanded.split(":");
  if (
    groups[0] === "0000" &&
    groups[1] === "0000" &&
    groups[2] === "0000" &&
    groups[3] === "0000" &&
    groups[4] === "0000" &&
    groups[5] === "ffff"
  ) {
    // Extract embedded IPv4
    const hi = parseInt(groups[6], 16);
    const lo = parseInt(groups[7], 16);
    const embeddedIpv4 = [
      (hi >> 8) & 0xff,
      hi & 0xff,
      (lo >> 8) & 0xff,
      lo & 0xff,
    ].join(".");
    return isBlockedIpv4(embeddedIpv4);
  }

  return false;
}

// ─── IP Blocking ──────────────────────────────────────────────────────────────

/**
 * Returns true if the resolved IP address (v4 or v6) is in a blocked range.
 */
export function isBlockedIp(ip: string): boolean {
  // Heuristic: if it contains ":", treat as IPv6
  if (ip.includes(":")) return isBlockedIpv6(ip);
  return isBlockedIpv4(ip);
}

// ─── URL Validation ───────────────────────────────────────────────────────────

/**
 * Validates a URL for SSRF safety:
 * 1. Must be https://
 * 2. Hostname resolves to a non-private IP
 */
export async function validateUrl(
  url: string
): Promise<UrlValidationResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { safe: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:") {
    return {
      safe: false,
      reason: `Only HTTPS URLs are allowed. Got: ${parsed.protocol}`,
    };
  }

  const hostname = parsed.hostname;

  // Reject raw IP addresses directly in the URL if they are blocked
  if (isBlockedIp(hostname)) {
    return { safe: false, reason: `IP address ${hostname} is not allowed.` };
  }

  // DNS pre-resolution
  let resolvedAddresses: string[];
  try {
    const results = await dns.lookup(hostname, { all: true });
    resolvedAddresses = results.map((r) => r.address);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown DNS error";
    return { safe: false, reason: `DNS resolution failed: ${message}` };
  }

  if (resolvedAddresses.length === 0) {
    return { safe: false, reason: "Hostname did not resolve to any address." };
  }

  for (const addr of resolvedAddresses) {
    if (isBlockedIp(addr)) {
      return {
        safe: false,
        reason: `Resolved IP ${addr} is in a blocked private/reserved range.`,
      };
    }
  }

  return { safe: true };
}

// ─── Safe Fetch ───────────────────────────────────────────────────────────────

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * Fetch a URL safely, with:
 * - SSRF validation before every request (initial + each redirect)
 * - Manual redirect following (max 3 hops)
 * - 10-second timeout
 * - 2MB response size cap (checked via Content-Length header and streaming)
 */
export async function safeFetch(
  url: string,
  options?: RequestInit
): Promise<Response> {
  const validation = await validateUrl(url);
  if (!validation.safe) {
    throw new SsrfError(
      "SSRF_BLOCKED",
      validation.reason ?? "URL is not allowed."
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let currentUrl = url;
  let redirectsFollowed = 0;

  try {
    while (true) {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(currentUrl, {
        ...options,
        redirect: "manual", // We handle redirects ourselves
        signal: controller.signal,
      });

      // Handle redirects
      if (
        [301, 302, 303, 307, 308].includes(response.status)
      ) {
        if (redirectsFollowed >= MAX_REDIRECTS) {
          throw new SsrfError(
            "TOO_MANY_REDIRECTS",
            `Maximum redirect limit (${MAX_REDIRECTS}) exceeded.`
          );
        }

        const location = response.headers.get("location");
        if (!location) {
          throw new SsrfError(
            "INVALID_REDIRECT",
            "Redirect response missing Location header."
          );
        }

        // Resolve relative redirects against the current URL
        let nextUrl: string;
        try {
          nextUrl = new URL(location, currentUrl).toString();
        } catch {
          throw new SsrfError(
            "INVALID_REDIRECT",
            `Invalid redirect Location: ${location}`
          );
        }

        // Re-validate the redirect target
        // eslint-disable-next-line no-await-in-loop
        const redirectValidation = await validateUrl(nextUrl);
        if (!redirectValidation.safe) {
          throw new SsrfError(
            "SSRF_BLOCKED",
            `Redirect to ${nextUrl} is blocked: ${redirectValidation.reason}`
          );
        }

        currentUrl = nextUrl;
        redirectsFollowed++;
        continue;
      }

      // Check Content-Length before reading the body
      const contentLength = response.headers.get("content-length");
      if (contentLength !== null) {
        const len = parseInt(contentLength, 10);
        if (!isNaN(len) && len > MAX_RESPONSE_BYTES) {
          throw new SsrfError(
            "RESPONSE_TOO_LARGE",
            `Response Content-Length (${len} bytes) exceeds 2MB limit.`
          );
        }
      }

      // Stream body with size cap
      if (!response.body) {
        return response;
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        // eslint-disable-next-line no-await-in-loop
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            reader.cancel().catch(() => {
              // ignore cancel errors
            });
            throw new SsrfError(
              "RESPONSE_TOO_LARGE",
              "Response body exceeds 2MB limit."
            );
          }
          chunks.push(value);
        }
      }

      // Reconstruct response with the buffered body
      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }

      return new Response(combined, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
  } catch (err: unknown) {
    if (err instanceof SsrfError) throw err;

    if (err instanceof Error && err.name === "AbortError") {
      throw new SsrfError("FETCH_TIMEOUT", "Request timed out after 10 seconds.");
    }

    const message = err instanceof Error ? err.message : "Unknown fetch error";
    throw new SsrfError("FETCH_ERROR", `Fetch failed: ${message}`);
  } finally {
    clearTimeout(timeout);
  }
}
