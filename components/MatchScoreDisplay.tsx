/**
 * components/MatchScoreDisplay.tsx — Before/after ATS match score panel.
 *
 * Renders two score columns (Before, After) with overall scores animated via
 * requestAnimationFrame (ease-out cubic, 700ms). Each column includes sub-score
 * progress bars (role="progressbar") for Keywords, Formatting, Relevance, and Impact,
 * plus keyword chips capped at 10 items with a "+N more" overflow indicator.
 * The delta column shows point improvement between before and after scores.
 */
"use client";

import { useState, useEffect, useRef } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ScoreBreakdown {
  keywords: number;
  formatting: number;
  relevance: number;
  impact: number;
}

interface MatchScore {
  overall: number;
  breakdown: ScoreBreakdown;
  missingKeywords?: string[];
  addedKeywords?: string[];
}

interface MatchScoreDisplayProps {
  beforeScore: MatchScore & { missingKeywords: string[] };
  afterScore: MatchScore & { addedKeywords: string[] };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const BREAKDOWN_LABELS: Record<keyof ScoreBreakdown, string> = {
  keywords: "Keywords",
  formatting: "Formatting",
  relevance: "Relevance",
  impact: "Impact",
};

function useAnimatedCounter(target: number, duration = 700): number {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startTime = performance.now();
    const startValue = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startValue + (target - startValue) * eased));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return value;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ScoreBar({
  label,
  value,
  color = "bg-[#2563EB]",
}: {
  label: string;
  value: number;
  color?: string;
}) {
  const pct = Math.min(Math.max(value, 0), 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-600">{label}</span>
        <span className="text-xs font-semibold tabular-nums text-gray-800">
          {pct}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label}: ${pct}%`}
          className={`h-2 rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function KeywordChip({
  keyword,
  variant,
}: {
  keyword: string;
  variant: "missing" | "added";
}) {
  if (variant === "added") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2 py-0.5 text-xs font-medium text-[#16A34A]">
        {keyword}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
      {keyword}
    </span>
  );
}

function ScoreColumn({
  label,
  score,
  animatedOverall,
  keywordChips,
  chipVariant,
}: {
  label: string;
  score: MatchScore;
  animatedOverall: number;
  keywordChips: string[];
  chipVariant: "missing" | "added";
}) {
  const breakdownKeys: (keyof ScoreBreakdown)[] = [
    "keywords",
    "formatting",
    "relevance",
    "impact",
  ];

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Overall score */}
      <div className="text-center">
        <div
          className="text-5xl font-bold tabular-nums text-gray-900 md:text-7xl"
          aria-label={`${label} score: ${score.overall} out of 100`}
        >
          {animatedOverall}
        </div>
        <div className="mt-1 text-sm font-medium uppercase tracking-wide text-gray-500">
          {label}
        </div>
      </div>

      {/* Score bars */}
      <div className="w-full space-y-2">
        {breakdownKeys.map((key) => (
          <ScoreBar
            key={key}
            label={BREAKDOWN_LABELS[key]}
            value={score.breakdown[key]}
          />
        ))}
      </div>

      {/* Keyword chips */}
      {keywordChips.length > 0 && (
        <div className="w-full">
          <p className="mb-1.5 text-xs font-medium text-gray-500">
            {chipVariant === "missing" ? "Missing keywords" : "Added keywords"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {keywordChips.slice(0, 10).map((kw) => (
              <KeywordChip key={kw} keyword={kw} variant={chipVariant} />
            ))}
            {keywordChips.length > 10 && (
              <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-400">
                +{keywordChips.length - 10} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function MatchScoreDisplay({
  beforeScore,
  afterScore,
}: MatchScoreDisplayProps) {
  const animatedBefore = useAnimatedCounter(beforeScore.overall, 700);
  const animatedAfter = useAnimatedCounter(afterScore.overall, 700);
  const delta = afterScore.overall - beforeScore.overall;

  return (
    <div
      className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200"
      aria-label="Match score comparison"
    >
      <h2 className="mb-6 text-center text-lg font-semibold text-gray-900">
        ATS Match Score
      </h2>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-4">
        {/* Before */}
        <ScoreColumn
          label="Before"
          score={beforeScore}
          animatedOverall={animatedBefore}
          keywordChips={beforeScore.missingKeywords}
          chipVariant="missing"
        />

        {/* Delta */}
        <div className="flex flex-col items-center justify-center gap-2 md:border-x md:border-gray-100 md:px-4">
          <div className="flex flex-col items-center rounded-2xl bg-blue-50 px-5 py-3">
            <span
              className={[
                "text-2xl font-extrabold tabular-nums",
                delta >= 0 ? "text-[#2563EB]" : "text-[#DC2626]",
              ].join(" ")}
              aria-label={`Score improvement: ${delta >= 0 ? "+" : ""}${delta} points`}
            >
              {delta >= 0 ? "+" : ""}
              {delta}
            </span>
            <span className="text-xs font-medium text-gray-500">pts</span>
          </div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            improvement
          </p>

          {/* Arrow icon */}
          <svg
            className="h-6 w-6 text-[#2563EB] opacity-50"
            aria-hidden="true"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13 7l5 5m0 0l-5 5m5-5H6"
            />
          </svg>
        </div>

        {/* After */}
        <ScoreColumn
          label="After"
          score={afterScore}
          animatedOverall={animatedAfter}
          keywordChips={afterScore.addedKeywords}
          chipVariant="added"
        />
      </div>
    </div>
  );
}
