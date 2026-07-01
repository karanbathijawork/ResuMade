/**
 * components/FileUploadZone.tsx — Drag-and-drop + click PDF upload area.
 *
 * Validates MIME type (application/pdf) and file size (max 10 MB) on the client
 * before passing the file upstream. Renders three visual states: default/drag-over,
 * error, and uploaded. The drop target is keyboard-accessible (Enter/Space to open
 * the hidden file input). The hidden <input> is always rendered to ensure the file
 * picker dialog works on all browsers.
 */
"use client";

import {
  useState,
  useRef,
  useCallback,
  DragEvent,
  KeyboardEvent,
  ChangeEvent,
} from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface FileUploadZoneProps {
  onFile: (file: File) => void;
  onRemove?: () => void;
  file: File | null;
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// ── Sub-components ────────────────────────────────────────────────────────────

function UploadIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
      />
    </svg>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function FileUploadZone({
  onFile,
  onRemove,
  file,
  error,
}: FileUploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [localError, setLocalError] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    (f: File) => {
      setLocalError("");
      if (f.type !== "application/pdf" && !f.name.endsWith(".pdf")) {
        setLocalError("Only PDF files are accepted.");
        return;
      }
      if (f.size > MAX_FILE_SIZE) {
        setLocalError("File is too large. Maximum size is 10 MB.");
        return;
      }
      onFile(f);
    },
    [onFile]
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) processFile(droppedFile);
    },
    [processFile]
  );

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  }, []);

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const selectedFile = e.target.files?.[0];
      if (selectedFile) processFile(selectedFile);
      e.target.value = "";
    },
    [processFile]
  );

  const handleRemoveClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setLocalError("");
      if (inputRef.current) inputRef.current.value = "";
      onRemove?.();
    },
    [onRemove]
  );

  const displayError = localError || error;

  return (
    <div>
      {file ? (
        /* ── Uploaded state: compact file row ───────────────────────────── */
        <div className="flex items-center gap-3 rounded-lg border border-[#16A34A] bg-[#DCFCE7] px-3 py-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#15803D] text-white"
            aria-hidden="true"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-gray-900">
              {file.name}
            </p>
            <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
          </div>

          <button
            type="button"
            onClick={handleRemoveClick}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-red-100 hover:text-[#DC2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            aria-label="Remove uploaded file"
          >
            <svg className="h-3.5 w-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <input ref={inputRef} type="file" accept=".pdf,application/pdf" className="sr-only" aria-hidden="true" tabIndex={-1} onChange={handleInputChange} />
        </div>
      ) : (
        /* ── Default / drag / error state: sleek compact button ────────── */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload PDF resume. Click or drag and drop a PDF file here."
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            className={[
              "inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-4 py-2.5 text-sm transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2",
              isDragOver
                ? "border-[#2563EB] bg-[#DBEAFE] text-[#2563EB]"
                : displayError
                ? "border-[#DC2626] bg-red-50 text-[#DC2626]"
                : "border-gray-300 bg-gray-50 text-gray-700 hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB]",
            ].join(" ")}
          >
            <UploadIcon className="h-4 w-4 shrink-0" />
            <span className="font-medium">
              {isDragOver ? "Drop PDF here" : "Upload PDF"}
            </span>
            {!isDragOver && (
              <span className={`text-xs ${displayError ? "text-[#DC2626]" : "text-gray-400"}`}>
                · drag &amp; drop · max 10 MB
              </span>
            )}
          </div>

          <input ref={inputRef} type="file" accept=".pdf,application/pdf" className="sr-only" aria-hidden="true" tabIndex={-1} onChange={handleInputChange} />
        </div>
      )}

      {displayError && !file && (
        <p role="alert" className="mt-1.5 text-xs text-[#DC2626]">
          {displayError}
        </p>
      )}
    </div>
  );
}
