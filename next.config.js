/** @type {import('next').NextConfig} */

const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false, // Never auto-open browser in CI
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // ─── Server-Only Packages ──────────────────────────────────────────────────
  // These must NEVER be bundled into client-side JS.
  // unpdf uses native bindings that cannot run in the browser.
  serverExternalPackages: ["unpdf"],

  // ─── Security Headers ──────────────────────────────────────────────────────
  // Applied via next.config.js for local dev; vercel.json mirrors these for
  // the Vercel edge layer (headers are applied at both levels for defense-in-depth).
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "Strict-Transport-Security",
            // 2 years; includeSubDomains; preload-eligible
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // 'unsafe-inline' required for Next.js inline scripts; 'unsafe-eval' for hydration
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https:",
              // Anthropic API calls happen server-side only; listed here for defense-in-depth
              "connect-src 'self' https://api.anthropic.com https://*.upstash.io https://vitals.vercel-insights.com",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
      // API routes: never cache responses
      {
        source: "/api/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
        ],
      },
    ];
  },

  // ─── Body Size Limits ─────────────────────────────────────────────────────
  // PDF uploads: allow up to 10MB on the parse-pdf endpoint.
  // Next.js 14 App Router configures this per-route via route segment config.
  // Global default remains at Next.js default (4MB) for all other routes.
  // See: app/api/parse-pdf/route.ts for export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }

  // ─── Vercel Analytics ─────────────────────────────────────────────────────
  // Enabled via @vercel/analytics package — no config needed here.
  // Add <Analytics /> to app/layout.tsx.

  // ─── Images ───────────────────────────────────────────────────────────────
  images: {
    remotePatterns: [],
    // No external image sources needed for MVP
  },

  // ─── TypeScript ───────────────────────────────────────────────────────────
  // Type errors will fail the build — intentional.
  typescript: {
    ignoreBuildErrors: false,
  },

  // ─── ESLint ───────────────────────────────────────────────────────────────
  eslint: {
    ignoreDuringBuilds: false,
  },

  // ─── Experimental ─────────────────────────────────────────────────────────
  experimental: {},
};

module.exports = withBundleAnalyzer(nextConfig);
