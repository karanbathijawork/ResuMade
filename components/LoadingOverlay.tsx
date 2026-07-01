/**
 * components/LoadingOverlay.tsx — Full-screen processing overlay with animated progress bar.
 *
 * Accepts a `progress` value (0–100) from the parent and renders a labelled,
 * accessible progress bar (role="progressbar") with phase-based status messages.
 * The bar width transitions via CSS (500ms ease-out) for a smooth appearance.
 */
"use client";

import { PrivacyNotice } from "./PrivacyNotice";

// ── Types ─────────────────────────────────────────────────────────────────────

interface LoadingOverlayProps {
  visible: boolean;
  progress: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getMessageForProgress(progress: number): string {
  if (progress < 20) return "Analyzing your resume and job description…";
  if (progress < 45) return "Identifying key skills and keywords…";
  if (progress < 70) return "Customizing your resume for ATS optimization…";
  if (progress < 88) return "Calculating match scores…";
  if (progress < 100) return "Almost done, finalizing your resume…";
  return "Complete!";
}

// ── Component ─────────────────────────────────────────────────────────────────

export function LoadingOverlay({ visible, progress }: LoadingOverlayProps) {
  if (!visible) return null;

  const message = getMessageForProgress(progress);
  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-white/90 backdrop-blur-sm"
      aria-modal="true"
      role="dialog"
      aria-label="Processing your resume"
    >
      {/* Progress bar */}
      <div className="w-full max-w-sm px-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Processing</span>
          <span
            className="text-sm font-semibold tabular-nums text-[#2563EB]"
            aria-label={`${clampedProgress} percent complete`}
          >
            {clampedProgress}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Resume processing progress"
          className="h-3 w-full overflow-hidden rounded-full bg-gray-200"
        >
          <div
            className="h-full rounded-full bg-[#2563EB]"
            style={{
              width: `${clampedProgress}%`,
              transition: "width 500ms ease-out",
            }}
          />
        </div>
      </div>

      {/* Message */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="text-center"
      >
        <p className="text-lg font-medium text-gray-800">{message}</p>
        <p className="mt-1 text-sm text-gray-500">
          This usually takes 15–30 seconds
        </p>
      </div>

      {/* Privacy notice */}
      <PrivacyNotice />
    </div>
  );
}
