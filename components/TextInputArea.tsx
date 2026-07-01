/**
 * components/TextInputArea.tsx — Resizable textarea with character counter and validation.
 *
 * Shows a character counter once the user reaches 90% of maxLength (amber warning)
 * and turns red above maxLength. Errors and the counter are linked to the textarea
 * via aria-describedby. Sets aria-invalid on validation failures. The counter uses
 * aria-live="polite" for periodic screen reader announcements.
 */
"use client";

// ── Types ─────────────────────────────────────────────────────────────────────

interface TextInputAreaProps {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  maxLength: number;
  minLength?: number;
  error?: string;
  id: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function TextInputArea({
  value,
  onChange,
  placeholder,
  label,
  maxLength,
  minLength,
  error,
  id,
}: TextInputAreaProps) {
  const charCount = value.length;
  const warningThreshold = Math.floor(maxLength * 0.9);
  const showCounter = charCount > warningThreshold;
  const isOverLimit = charCount > maxLength;
  const isAtWarning = charCount >= warningThreshold && !isOverLimit;

  const errorId = `${id}-error`;
  const counterId = `${id}-counter`;

  const borderClass = error
    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]"
    : isOverLimit
    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]"
    : "border-gray-300 focus:border-[#2563EB] focus:ring-[#2563EB]";

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-medium text-gray-700"
      >
        {label}
        {minLength !== undefined && (
          <span className="ml-1 text-xs font-normal text-gray-400">
            (min {minLength} characters)
          </span>
        )}
      </label>

      <div className="relative">
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-describedby={
            [error ? errorId : "", showCounter ? counterId : ""]
              .filter(Boolean)
              .join(" ") || undefined
          }
          aria-invalid={!!error || isOverLimit}
          className={[
            "w-full resize-y rounded-lg border px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400",
            "min-h-[120px]",
            "transition-colors duration-150",
            "focus:outline-none focus:ring-2 focus:ring-offset-0",
            borderClass,
          ].join(" ")}
        />
      </div>

      <div className="flex items-start justify-between gap-2">
        {/* Error message */}
        <div className="flex-1">
          {error && (
            <p
              id={errorId}
              role="alert"
              className="text-xs text-[#DC2626]"
            >
              {error}
            </p>
          )}
          {isOverLimit && !error && (
            <p role="alert" className="text-xs text-[#DC2626]">
              Maximum {maxLength.toLocaleString()} characters exceeded.
            </p>
          )}
        </div>

        {/* Character counter */}
        {showCounter && (
          <p
            id={counterId}
            aria-live="polite"
            className={[
              "shrink-0 text-xs tabular-nums",
              isOverLimit
                ? "text-[#DC2626] font-medium"
                : isAtWarning
                ? "text-[#B45309]"
                : "text-gray-400",
            ].join(" ")}
          >
            {charCount.toLocaleString()} / {maxLength.toLocaleString()}
          </p>
        )}
      </div>
    </div>
  );
}
