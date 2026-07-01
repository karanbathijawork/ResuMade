/**
 * components/ResuMadeApp.tsx — Root client component and state machine for ResuMade.
 *
 * Owns the full application lifecycle: idle → loading → results/error.
 * Orchestrates PDF parsing, JD scraping, and the main /api/process call.
 * Manages simulated progress state passed down to LoadingOverlay.
 */
"use client";

import { useState, useCallback, useRef } from "react";
import { InputToggle } from "./InputToggle";
import { FileUploadZone } from "./FileUploadZone";
import { TextInputArea } from "./TextInputArea";
import { URLInputField } from "./URLInputField";
import { SubmitButton } from "./SubmitButton";
import { LoadingOverlay } from "./LoadingOverlay";
import { ErrorBanner } from "./ErrorBanner";
import { ResultsPanel } from "./ResultsPanel";
import { PrivacyNotice } from "./PrivacyNotice";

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

export interface ProcessResult {
  beforeScore: MatchScore & { missingKeywords: string[] };
  customizedResume: string;
  afterScore: MatchScore & { addedKeywords: string[] };
  sections: DiffSection[];
}

type Stage = "input" | "loading" | "results" | "error";
type ResumeInputMode = "upload" | "paste";
type JdInputMode = "url" | "paste";
type LinkedInInputMode = "url" | "paste";
type UrlStatus = "idle" | "loading" | "success" | "error";

// ── Component ─────────────────────────────────────────────────────────────────

export function ResuMadeApp() {
  // Stage
  const [stage, setStage] = useState<Stage>("input");

  // Resume input
  const [resumeInputMode, setResumeInputMode] =
    useState<ResumeInputMode>("upload");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState<string>("");
  const [resumeFileError, setResumeFileError] = useState<string>("");
  const [resumePasteError, setResumePasteError] = useState<string>("");

  // JD input
  const [jdInputMode, setJdInputMode] = useState<JdInputMode>("url");
  const [jdUrl, setJdUrl] = useState<string>("");
  const [jdText, setJdText] = useState<string>("");
  const [jdUrlStatus, setJdUrlStatus] = useState<UrlStatus>("idle");
  const [jdUrlError, setJdUrlError] = useState<string>("");
  const [jdPasteError, setJdPasteError] = useState<string>("");

  // LinkedIn
  const [linkedinInputMode, setLinkedinInputMode] = useState<LinkedInInputMode>("url");
  const [linkedinUrl, setLinkedinUrl] = useState<string>("");
  const [linkedinText, setLinkedinText] = useState<string>("");
  const [linkedinUrlStatus, setLinkedinUrlStatus] = useState<UrlStatus>("idle");
  const [linkedinUrlError, setLinkedinUrlError] = useState<string>("");

  // Results / error
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Progress (0–100)
  const [progress, setProgress] = useState(0);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Progress helpers ──────────────────────────────────────────────────────────

  const startProgress = useCallback(() => {
    setProgress(0);
    const startTime = Date.now();
    progressIntervalRef.current = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      const next = Math.min(90, Math.round(90 * (1 - Math.exp(-elapsed / 22))));
      setProgress(next);
    }, 500);
  }, []);

  const finishProgress = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setProgress(100);
  }, []);

  const resetProgress = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setProgress(0);
  }, []);

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const validateForm = useCallback((): boolean => {
    let valid = true;

    // Resume
    if (resumeInputMode === "upload") {
      if (!resumeFile) {
        setResumeFileError("Please upload your resume PDF.");
        valid = false;
      } else {
        setResumeFileError("");
      }
    } else {
      if (resumeText.trim().length < 50) {
        setResumePasteError(
          "Resume text must be at least 50 characters."
        );
        valid = false;
      } else {
        setResumePasteError("");
      }
    }

    // JD
    if (jdInputMode === "url") {
      if (!jdUrl.trim()) {
        setJdUrlError("Please enter a job posting URL.");
        valid = false;
      } else if (jdUrlStatus !== "success") {
        setJdUrlError(
          'Please fetch the job description first by clicking "Fetch".'
        );
        valid = false;
      } else {
        setJdUrlError("");
      }
    } else {
      if (jdText.trim().length < 50) {
        setJdPasteError(
          "Job description must be at least 50 characters."
        );
        valid = false;
      } else {
        setJdPasteError("");
      }
    }

    return valid;
  }, [
    resumeInputMode,
    resumeFile,
    resumeText,
    jdInputMode,
    jdUrl,
    jdUrlStatus,
    jdText,
  ]);

  const handleScrapeUrl = useCallback(async (): Promise<void> => {
    if (!jdUrl.trim()) {
      setJdUrlError("Please enter a URL.");
      return;
    }

    setJdUrlStatus("loading");
    setJdUrlError("");

    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jdUrl.trim() }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        throw new Error(
          data?.error?.message ?? "Failed to fetch job description."
        );
      }

      const data = (await res.json()) as { text: string };
      setJdText(data.text);
      setJdUrlStatus("success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to fetch job description.";
      setJdUrlError(msg);
      setJdUrlStatus("error");
    }
  }, [jdUrl]);

  const handleScrapeLinkedin = useCallback(async (): Promise<void> => {
    if (!linkedinUrl.trim()) {
      setLinkedinUrlError("Please enter a LinkedIn URL.");
      return;
    }

    setLinkedinUrlStatus("loading");
    setLinkedinUrlError("");

    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: linkedinUrl.trim() }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        throw new Error(
          data?.error?.message ?? "Failed to fetch LinkedIn profile."
        );
      }

      const data = (await res.json()) as { text: string };
      setLinkedinText(data.text);
      setLinkedinUrlStatus("success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to fetch LinkedIn profile.";
      setLinkedinUrlError(msg);
      setLinkedinUrlStatus("error");
    }
  }, [linkedinUrl]);

  const handleSubmit = useCallback(async (): Promise<void> => {
    if (!validateForm()) return;

    setError(null);
    setStage("loading");
    startProgress();

    try {
      // Step 1: Parse PDF if needed
      let finalResumeText = resumeText;
      if (resumeInputMode === "upload" && resumeFile) {
        const formData = new FormData();
        formData.append("file", resumeFile);

        const pdfRes = await fetch("/api/parse-pdf", {
          method: "POST",
          body: formData,
        });

        if (!pdfRes.ok) {
          const data = (await pdfRes.json()) as {
            error?: { message?: string };
          };
          throw new Error(
            data?.error?.message ?? "Failed to parse PDF. Please try pasting your resume instead."
          );
        }

        const pdfData = (await pdfRes.json()) as { text: string };
        finalResumeText = pdfData.text;
      }

      // Step 2: Use scraped JD or pasted text
      const finalJdText = jdText;

      // Step 3: Process
      const processBody: {
        resumeText: string;
        jobDescriptionText: string;
        linkedinText?: string;
      } = {
        resumeText: finalResumeText,
        jobDescriptionText: finalJdText,
      };

      if (linkedinText.trim()) {
        processBody.linkedinText = linkedinText.trim();
      }

      const processRes = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(processBody),
      });

      if (!processRes.ok) {
        const data = (await processRes.json()) as {
          error?: { message?: string };
        };
        throw new Error(
          data?.error?.message ?? "Failed to process resume. Please try again."
        );
      }

      const processData = (await processRes.json()) as ProcessResult;
      finishProgress();
      setResult(processData);
      setStage("results");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      resetProgress();
      setError(msg);
      setStage("error");
    }
  }, [
    validateForm,
    resumeInputMode,
    resumeFile,
    resumeText,
    jdText,
    linkedinText,
    startProgress,
    finishProgress,
    resetProgress,
  ]);

  const handleReset = useCallback((): void => {
    resetProgress();
    setStage("input");
    setResult(null);
    setError(null);
    setResumeFile(null);
    setResumeText("");
    setJdText("");
    setJdUrl("");
    setJdUrlStatus("idle");
    setJdUrlError("");
    setLinkedinUrl("");
    setLinkedinText("");
    setLinkedinUrlStatus("idle");
    setLinkedinUrlError("");
    setResumeFileError("");
    setResumePasteError("");
    setJdPasteError("");
  }, [resetProgress]);

  const handleDismissError = useCallback((): void => {
    resetProgress();
    setError(null);
    setStage("input");
  }, [resetProgress]);

  // ── Derived state ─────────────────────────────────────────────────────────────

  const isLoading = stage === "loading";
  const canSubmit =
    !isLoading &&
    (resumeInputMode === "upload" ? resumeFile !== null : resumeText.length >= 50) &&
    (jdInputMode === "url"
      ? jdUrlStatus === "success"
      : jdText.length >= 50);

  // ── Render ────────────────────────────────────────────────────────────────────

  if (stage === "results" && result) {
    return (
      <ResultsPanel
        result={result}
        onReset={handleReset}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-[#F9FAFB]">
      <LoadingOverlay visible={isLoading} progress={progress} />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            ResuMade
          </h1>
          <p className="mt-2 text-base text-gray-600">
            AI-powered resume customizer — tailor your resume to any job in
            seconds.
          </p>
        </header>

        {/* Error banner */}
        {stage === "error" && error && (
          <ErrorBanner message={error} onDismiss={handleDismissError} />
        )}

        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200">
          <div className="divide-y divide-gray-100">
            {/* ── Resume section ──────────────────────────────────────────── */}
            <section className="p-6" aria-labelledby="resume-section-label">
              <h2
                id="resume-section-label"
                className="mb-4 text-lg font-semibold text-gray-900"
              >
                Your Resume
              </h2>

              <InputToggle
                name="resume-input-mode"
                options={[
                  { value: "upload", label: "Upload PDF" },
                  { value: "paste", label: "Paste Text" },
                ]}
                value={resumeInputMode}
                onChange={(v) => {
                  setResumeInputMode(v as ResumeInputMode);
                  setResumeFileError("");
                  setResumePasteError("");
                }}
              />

              <div className="mt-4">
                {resumeInputMode === "upload" ? (
                  <FileUploadZone
                    onFile={(f) => {
                      setResumeFile(f);
                      setResumeFileError("");
                    }}
                    file={resumeFile}
                    error={resumeFileError}
                  />
                ) : (
                  <TextInputArea
                    id="resume-paste"
                    label="Paste your resume text"
                    value={resumeText}
                    onChange={(v) => {
                      setResumeText(v);
                      setResumePasteError("");
                    }}
                    placeholder="Paste the full text of your resume here..."
                    maxLength={15000}
                    minLength={50}
                    error={resumePasteError}
                  />
                )}
              </div>
            </section>

            {/* ── Job Description section ──────────────────────────────────── */}
            <section className="p-6" aria-labelledby="jd-section-label">
              <h2
                id="jd-section-label"
                className="mb-4 text-lg font-semibold text-gray-900"
              >
                Job Description
              </h2>

              <InputToggle
                name="jd-input-mode"
                options={[
                  { value: "url", label: "Job Posting URL" },
                  { value: "paste", label: "Paste Text" },
                ]}
                value={jdInputMode}
                onChange={(v) => {
                  setJdInputMode(v as JdInputMode);
                  setJdUrlError("");
                  setJdPasteError("");
                }}
              />

              <div className="mt-4">
                {jdInputMode === "url" ? (
                  <URLInputField
                    label="Job posting URL"
                    placeholder="https://jobs.example.com/software-engineer"
                    value={jdUrl}
                    onChange={(v) => {
                      setJdUrl(v);
                      if (jdUrlStatus !== "idle") {
                        setJdUrlStatus("idle");
                        setJdText("");
                      }
                      setJdUrlError("");
                    }}
                    onScrape={handleScrapeUrl}
                    status={jdUrlStatus}
                    error={jdUrlError}
                  />
                ) : (
                  <TextInputArea
                    id="jd-paste"
                    label="Paste job description text"
                    value={jdText}
                    onChange={(v) => {
                      setJdText(v);
                      setJdPasteError("");
                    }}
                    placeholder="Paste the full job description here..."
                    maxLength={10000}
                    minLength={50}
                    error={jdPasteError}
                  />
                )}
              </div>
            </section>

            {/* ── LinkedIn section (optional) ───────────────────────────────── */}
            <section className="p-6" aria-labelledby="linkedin-section-label">
              <h2
                id="linkedin-section-label"
                className="mb-4 text-lg font-semibold text-gray-900"
              >
                LinkedIn Profile{" "}
                <span className="text-sm font-normal text-gray-400">
                  (optional)
                </span>
              </h2>

              <InputToggle
                name="linkedin-input-mode"
                options={[
                  { value: "url", label: "LinkedIn URL" },
                  { value: "paste", label: "Paste Text" },
                ]}
                value={linkedinInputMode}
                onChange={(v) => {
                  setLinkedinInputMode(v as LinkedInInputMode);
                  setLinkedinUrlError("");
                }}
              />

              <div className="mt-4">
                {linkedinInputMode === "url" ? (
                  <URLInputField
                    label="LinkedIn profile URL"
                    placeholder="https://linkedin.com/in/your-profile"
                    value={linkedinUrl}
                    onChange={(v) => {
                      setLinkedinUrl(v);
                      if (linkedinUrlStatus !== "idle") {
                        setLinkedinUrlStatus("idle");
                        setLinkedinText("");
                      }
                      setLinkedinUrlError("");
                    }}
                    onScrape={handleScrapeLinkedin}
                    status={linkedinUrlStatus}
                    error={linkedinUrlError}
                    onFallback={() => setLinkedinInputMode("paste")}
                  />
                ) : (
                  <TextInputArea
                    id="linkedin-text"
                    label="LinkedIn About section or extra context"
                    value={linkedinText}
                    onChange={setLinkedinText}
                    placeholder="Paste your LinkedIn About section, extra skills, or additional work experience..."
                    maxLength={5000}
                  />
                )}
              </div>
            </section>
          </div>

          {/* ── Submit area ─────────────────────────────────────────────────── */}
          <div className="rounded-b-2xl border-t border-gray-100 bg-gray-50 px-6 py-5">
            <SubmitButton
              disabled={!canSubmit}
              loading={isLoading}
              onClick={handleSubmit}
            />
            <div className="mt-4">
              <PrivacyNotice />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
