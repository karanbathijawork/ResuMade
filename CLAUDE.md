# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

ResuMade is a stateless, server-rendered web app that customizes resumes for specific job postings using Claude. No auth, no database, no persistent storage.

## Stack

- **Framework:** Next.js 15 App Router, TypeScript strict mode
- **Styling:** Tailwind CSS v4
- **AI:** Anthropic Claude (`claude-sonnet-4-6`, via `lib/claude.ts`)
- **PDF parsing:** `unpdf` (server-side, `lib/parsePdf.ts`)
- **Web scraping:** `cheerio` with SSRF protection (`lib/ssrf.ts`)
- **Validation:** Zod schemas (`lib/validation.ts`)
- **Testing:** Vitest (`__tests__/`)
- **Deploy:** Vercel (`vercel.json`)

## Project structure

```
app/
  layout.tsx            # Root HTML shell, metadata, Inter font
  page.tsx              # Home route — renders <ResuMadeApp />
  globals.css           # Tailwind base + global styles
  api/
    process/route.ts    # POST — calls Claude, returns customized resume + scores
    scrape/route.ts     # POST — SSRF-safe job description scraper
    parse-pdf/route.ts  # POST — PDF → plain text

components/
  ResuMadeApp.tsx       # Root client component, all state lives here
  LoadingOverlay.tsx    # Animated progress bar (simulated, 0–100%)
  InputToggle.tsx       # Resume input mode switcher (upload vs paste)
  FileUploadZone.tsx    # Drag-and-drop PDF upload
  TextInputArea.tsx     # Plain-text resume paste
  URLInputField.tsx     # Job URL input
  SubmitButton.tsx      # Submit with loading state
  MatchScoreDisplay.tsx # Before/after ATS score display
  DiffViewer.tsx        # Section-by-section diff with keyword highlights
  ResultsPanel.tsx      # Results layout (score + diff + download)
  ResumePreview.tsx     # Formatted resume preview
  DownloadButton.tsx    # Plain-text download
  ErrorBanner.tsx       # Dismissible error messages
  PrivacyNotice.tsx     # Stateless/no-storage disclosure

lib/
  claude.ts             # Single Claude API call → scores + customized resume
  validation.ts         # Zod schemas for all API I/O
  ssrf.ts               # SSRF prevention (DNS check, RFC1918 blocklist)
  parsePdf.ts           # PDF → text via unpdf

middleware.ts           # Edge rate limiting (10 req/min process, 20/min others)
```

## Key behaviours

- **Single API call:** `lib/claude.ts` produces `beforeScore`, `customizedResume`, `afterScore`, and `sections` atomically in one Claude request (max_tokens: 8000).
- **Progress bar:** Simulated with `90 * (1 - Math.exp(-elapsed/22))` curve, caps at 90%, snaps to 100% on response.
- **SSRF protection:** DNS pre-resolution, RFC1918/link-local blocklist, redirect re-validation, 10s timeout, 2MB cap.
- **Rate limiting:** Edge middleware, keyed by IP.
- **Security headers:** CSP, HSTS, X-Frame-Options, Permissions-Policy set in `next.config.js`.

## Commands

```bash
npm run dev      # Local dev server → http://localhost:3000
npm run build    # Production build (type-checks)
npm test         # Vitest unit tests
```

## Environment

```
ANTHROPIC_API_KEY=sk-ant-...   # Required — server-only, never NEXT_PUBLIC_
```
