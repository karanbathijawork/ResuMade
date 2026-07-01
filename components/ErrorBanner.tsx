/**
 * components/ErrorBanner.tsx — Accessible error notification banner.
 *
 * Uses role="alert" and aria-live="assertive" so the message is announced
 * immediately by screen readers without needing focus. Auto-focuses the container
 * on mount (tabIndex={-1}) to move keyboard focus to the error in case the user
 * submitted the form via keyboard. Provides a dismiss button to return to idle.
 */
"use client";

import { useEffect, useRef } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  return (
    <div
      ref={containerRef}
      role="alert"
      aria-live="assertive"
      tabIndex={-1}
      className="mb-6 flex items-start gap-3 rounded-lg border border-[#DC2626] bg-red-50 p-4 focus:outline-none"
    >
      {/* Warning icon */}
      <svg
        className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
        aria-hidden="true"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
        />
      </svg>

      {/* Message */}
      <p className="flex-1 text-sm text-[#DC2626]">{message}</p>

      {/* Dismiss button */}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#DC2626] transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-1"
      >
        <svg
          className="h-4 w-4"
          aria-hidden="true"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}
