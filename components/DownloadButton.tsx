/**
 * components/DownloadButton.tsx — Triggers a browser download of the customized resume as .txt.
 *
 * Creates a Blob (text/plain;charset=utf-8) and a temporary object URL, clicks a
 * programmatically created anchor, then immediately revokes the URL to free memory.
 * Shows a "Downloaded!" confirmation state for 8 seconds after a successful download.
 */
"use client";

import { useState, useRef, useCallback } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface DownloadButtonProps {
  text: string;
  filename?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DownloadButton({
  text,
  filename = "customized-resume.txt",
}: DownloadButtonProps) {
  const [downloaded, setDownloaded] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDownload = useCallback(() => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setDownloaded(true);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setDownloaded(false);
    }, 8000);
  }, [text, filename]);

  return (
    <button
      type="button"
      onClick={handleDownload}
      aria-label="Download customized resume as plain text file"
      className={[
        "inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2",
        downloaded
          ? "bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#16A34A]"
          : "bg-white text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 hover:ring-gray-400",
      ].join(" ")}
    >
      {downloaded ? (
        <>
          {/* Check icon */}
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
          <span>Downloaded!</span>
        </>
      ) : (
        <>
          {/* Download icon */}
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
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
            />
          </svg>
          <span>Download as .txt</span>
        </>
      )}
    </button>
  );
}
