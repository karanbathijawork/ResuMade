/**
 * components/InputToggle.tsx — Accessible tab-style toggle for switching between input modes.
 *
 * Implements the ARIA tab pattern: role="tablist" on the container, role="tab" on
 * each button, aria-selected to reflect the active option, and roving tabIndex
 * (active tab is 0; others are -1). Arrow keys, Home, and End move focus and
 * change selection per the WAI-ARIA authoring practices.
 */
"use client";

import { useRef, useCallback, KeyboardEvent } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ToggleOption {
  value: string;
  label: string;
}

interface InputToggleProps {
  options: ToggleOption[];
  value: string;
  onChange: (v: string) => void;
  name: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function InputToggle({
  options,
  value,
  onChange,
  name,
}: InputToggleProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        const nextIndex = (index + 1) % options.length;
        tabRefs.current[nextIndex]?.focus();
        onChange(options[nextIndex].value);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        const prevIndex = (index - 1 + options.length) % options.length;
        tabRefs.current[prevIndex]?.focus();
        onChange(options[prevIndex].value);
      } else if (e.key === "Home") {
        e.preventDefault();
        tabRefs.current[0]?.focus();
        onChange(options[0].value);
      } else if (e.key === "End") {
        e.preventDefault();
        const lastIndex = options.length - 1;
        tabRefs.current[lastIndex]?.focus();
        onChange(options[lastIndex].value);
      }
    },
    [options, onChange]
  );

  return (
    <div
      role="tablist"
      aria-label={name}
      className="inline-flex rounded-lg bg-gray-100 p-1"
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={[
              "rounded-md px-4 py-1.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1",
              isSelected
                ? "bg-white text-[#2563EB] shadow-sm"
                : "text-gray-600 hover:text-gray-800",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
