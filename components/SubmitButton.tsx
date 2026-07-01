/**
 * components/SubmitButton.tsx — Primary action button for submitting resume customization.
 *
 * Uses aria-disabled (not the native disabled attribute) so the element remains
 * focusable and announces its state to screen readers. Shows an inline spinner
 * and "Processing…" label during loading. Blocks clicks while disabled or loading
 * without removing it from the tab order.
 */
"use client";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SubmitButtonProps {
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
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

// ── Component ─────────────────────────────────────────────────────────────────

export function SubmitButton({ disabled, loading, onClick }: SubmitButtonProps) {
  const handleClick = () => {
    if (disabled || loading) return;
    onClick();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      if (disabled || loading) {
        e.preventDefault();
        return;
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-disabled={disabled || loading}
      aria-busy={loading}
      className={[
        "inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2",
        "md:w-auto",
        loading
          ? "pointer-events-none bg-[#2563EB] text-white opacity-80"
          : disabled
          ? "cursor-not-allowed bg-[#2563EB] text-white opacity-50"
          : "cursor-pointer bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF]",
      ].join(" ")}
    >
      {loading ? (
        <>
          <Spinner />
          <span>Processing…</span>
        </>
      ) : (
        <span>Customize My Resume</span>
      )}
    </button>
  );
}
