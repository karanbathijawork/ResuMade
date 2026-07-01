/**
 * components/ResultsPanel.tsx — Full results layout shown after successful processing.
 *
 * Composes MatchScoreDisplay (scores), DiffViewer (section diff), ResumePreview
 * (full text with copy), and DownloadButton (.txt download). Provides two "Start
 * Over" / "Customize Another Resume" reset buttons — one in the header and one at
 * the bottom — for discoverability on long pages.
 */
"use client";

import { MatchScoreDisplay } from "./MatchScoreDisplay";
import { DiffViewer } from "./DiffViewer";
import { ResumePreview } from "./ResumePreview";
import { DownloadButton } from "./DownloadButton";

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

interface DiffChange {
  type: "added" | "modified" | "removed";
  text: string;
  keywords: string[];
}

interface DiffSection {
  name: string;
  original: string;
  customized: string;
  changes: DiffChange[];
}

interface ProcessResult {
  beforeScore: MatchScore & { missingKeywords: string[] };
  customizedResume: string;
  afterScore: MatchScore & { addedKeywords: string[] };
  sections: DiffSection[];
}

interface ResultsPanelProps {
  result: ProcessResult;
  onReset: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ResultsPanel({ result, onReset }: ResultsPanelProps) {
  const { beforeScore, afterScore, customizedResume, sections } = result;

  return (
    <div className="min-h-screen bg-[#F9FAFB]">
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              Resume Customized
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Your resume has been tailored for this job. Review the changes below.
            </p>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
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
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            Start Over
          </button>
        </header>

        {/* Score display — full width */}
        <div className="mb-8">
          <MatchScoreDisplay
            beforeScore={beforeScore}
            afterScore={afterScore}
          />
        </div>

        {/* Main content grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Diff Viewer */}
          <div className="min-w-0">
            <DiffViewer sections={sections} />
          </div>

          {/* Right: Preview + Download */}
          <div className="flex min-w-0 flex-col gap-4">
            <ResumePreview text={customizedResume} />
            <DownloadButton
              text={customizedResume}
              filename="customized-resume.txt"
            />
          </div>
        </div>

        {/* Bottom Start Over */}
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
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
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            Customize Another Resume
          </button>
        </div>
      </main>
    </div>
  );
}
