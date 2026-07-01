/**
 * components/URLInputField.tsx — URL input with an inline Fetch button and status feedback.
 *
 * Manages four status states (idle, loading, success, error) and surfaces them via
 * both visual indicators (border colour, icon) and a screen-reader-only aria-live
 * region. Pressing Enter in the input triggers the fetch. On error, renders a
 * "paste the text instead" fallback link that calls onFallback (or focuses the input
 * if no fallback handler is provided).
 */
"use client";

import { useRef, useCallback, KeyboardEvent } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

type UrlStatus = "idle" | "loading" | "success" | "error";

interface URLInputFieldProps {
  value: string;
  onChange: (v: string) => void;
  onScrape: () => Promise<void>;
  label: string;
  placeholder: string;
  status: UrlStatus;
  error?: string;
  onFallback?: () => void;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      aria-hidden="true"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4"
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
  );
}

function WarningIcon() {
  return (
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
        d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
      />
    </svg>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function URLInputField({
  value,
  onChange,
  onScrape,
  label,
  placeholder,
  status,
  error,
  onFallback,
}: URLInputFieldProps) {
  const statusRegionId = "url-field-status";
  const errorId = "url-field-error";
  const inputRef = useRef<HTMLInputElement>(null);

  const isLoading = status === "loading";
  const isSuccess = status === "success";
  const isError = status === "error";

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !isLoading) {
      e.preventDefault();
      onScrape();
    }
  };

  const handleFallbackClick = useCallback(() => {
    if (onFallback) {
      onFallback();
    } else {
      inputRef.current?.focus();
    }
  }, [onFallback]);

  // Input border class
  const inputBorderClass = isSuccess
    ? "border-[#15803D] focus:border-[#15803D] focus:ring-[#15803D]"
    : isError
    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]"
    : "border-gray-300 focus:border-[#2563EB] focus:ring-[#2563EB]";

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="url-input-field" className="text-sm font-medium text-gray-700">
        {label}
      </label>

      <div className="flex gap-2">
        {/* Input */}
        <div className="relative flex-1">
          <input
            ref={inputRef}
            id="url-input-field"
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={isLoading}
            aria-describedby={
              [error ? errorId : "", statusRegionId].filter(Boolean).join(" ")
            }
            aria-invalid={isError}
            className={[
              "w-full rounded-lg border px-3 py-2.5 pr-9 text-sm text-gray-900 placeholder:text-gray-400",
              "transition-colors duration-150",
              "focus:outline-none focus:ring-2 focus:ring-offset-0",
              "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400",
              inputBorderClass,
            ].join(" ")}
          />

          {/* Inline status icon inside input */}
          {isSuccess && (
            <span
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#15803D]"
              aria-hidden="true"
            >
              <CheckIcon />
            </span>
          )}
          {isError && (
            <span
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#DC2626]"
              aria-hidden="true"
            >
              <WarningIcon />
            </span>
          )}
        </div>

        {/* Fetch button */}
        <button
          type="button"
          onClick={onScrape}
          disabled={isLoading || !value.trim()}
          aria-label={isLoading ? "Fetching job description…" : "Fetch job description from URL"}
          className={[
            "inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2",
            isLoading || !value.trim()
              ? "cursor-not-allowed bg-gray-100 text-gray-400"
              : "bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF]",
          ].join(" ")}
        >
          {isLoading ? (
            <>
              <Spinner />
              <span>Fetching…</span>
            </>
          ) : (
            <span>Fetch</span>
          )}
        </button>
      </div>

      {/* Accessible live region for status announcements */}
      <div
        id={statusRegionId}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {isLoading && "Fetching job description, please wait."}
        {isSuccess && "Job description fetched successfully."}
        {isError && `Error: ${error ?? "Failed to fetch job description."}`}
      </div>

      {/* Visible error + fallback */}
      {isError && error && (
        <div id={errorId}>
          <p role="alert" className="text-xs text-[#DC2626]">
            {error}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Can&apos;t fetch this URL?{" "}
            <button
              type="button"
              className="text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 rounded"
              onClick={handleFallbackClick}
            >
              paste the text instead
            </button>
          </p>
        </div>
      )}

      {/* Success confirmation */}
      {isSuccess && (
        <p className="text-xs text-[#15803D]">
          Job description loaded successfully.
        </p>
      )}
    </div>
  );
}
