/**
 * components/PrivacyNotice.tsx — Inline privacy reassurance notice.
 *
 * Stateless display component. Renders a lock icon and a one-line statement that
 * resume data is processed in-memory and never persisted. Used in the form footer
 * and the loading overlay to reinforce user trust at key moments.
 */
"use client";

// ── Component ─────────────────────────────────────────────────────────────────

export function PrivacyNotice() {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      {/* Lock icon */}
      <svg
        className="h-4 w-4 shrink-0 text-gray-400"
        aria-hidden="true"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
        />
      </svg>
      <span>
        Your data is processed in-memory and never stored on our servers.
      </span>
    </div>
  );
}
