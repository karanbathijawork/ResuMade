/**
 * components/ResumePreview.tsx — Scrollable monospace preview of the customized resume.
 *
 * Provides a "Copy" button (navigator.clipboard with select-all fallback) and a
 * "Select All" button for manual copying. Copy confirmation resets after 2 seconds.
 * Text is rendered in a <pre> tag with whitespace-pre-wrap to preserve resume
 * formatting without allowing script injection (React text node — never innerHTML).
 */
"use client";

import { useState, useRef, useCallback } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ResumePreviewProps {
  text: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ResumePreview({ text }: ResumePreviewProps) {
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSelectAll = useCallback(() => {
    if (!containerRef.current) return;

    const selection = window.getSelection();
    if (!selection) return;

    const range = document.createRange();
    range.selectNodeContents(containerRef.current);
    selection.removeAllRanges();
    selection.addRange(range);
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);

      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Fallback: select all and let user copy manually
      handleSelectAll();
    }
  }, [text, handleSelectAll]);

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-gray-900">
          Optimized Resume
        </h2>

        <div className="flex items-center gap-2">
          {/* Select All */}
          <button
            type="button"
            onClick={handleSelectAll}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200 transition-colors hover:bg-gray-50 hover:ring-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1"
          >
            Select All
          </button>

          {/* Copy */}
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? "Copied to clipboard" : "Copy resume text to clipboard"}
            className={[
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1",
              copied
                ? "bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#16A34A]"
                : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]",
            ].join(" ")}
          >
            {copied ? (
              <>
                <svg
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.5 12.75l6 6 9-13.5"
                  />
                </svg>
                <span>Copied!</span>
              </>
            ) : (
              <>
                <svg
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"
                  />
                </svg>
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Text content */}
      <div
        ref={containerRef}
        className="max-h-96 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4"
      >
        <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-gray-800">
          {text}
        </pre>
      </div>
    </div>
  );
}
