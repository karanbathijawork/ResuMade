/**
 * lib/validation.ts — Zod schemas and TypeScript types for all API routes.
 *
 * All schemas are exported as named exports. TypeScript types are inferred
 * directly from Zod schemas to guarantee schema/type parity.
 */

import { z } from "zod";

// ─── Request Schemas ──────────────────────────────────────────────────────────

export const ProcessRequestSchema = z.object({
  resumeText: z
    .string()
    .min(50, "Resume text must be at least 50 characters.")
    .max(15000, "Resume text must not exceed 15,000 characters."),
  jobDescriptionText: z
    .string()
    .min(50, "Job description must be at least 50 characters.")
    .max(10000, "Job description must not exceed 10,000 characters."),
  linkedinText: z
    .string()
    .max(5000, "LinkedIn text must not exceed 5,000 characters.")
    .optional(),
});

export const ScrapeRequestSchema = z.object({
  url: z
    .string()
    .url("A valid URL is required.")
    .refine(
      (val) => val.startsWith("https://"),
      "Only HTTPS URLs are permitted."
    ),
});

// ─── Response / Output Schemas ────────────────────────────────────────────────

/** Schema for the text extracted from a parsed PDF (used internally and in responses). */
export const ParsePdfResponseSchema = z.object({
  text: z.string(),
  pageCount: z.number().int().nonnegative(),
  charCount: z.number().int().nonnegative(),
});

/** Breakdown sub-schema used in both beforeScore and afterScore. */
const ScoreBreakdownSchema = z.object({
  keywords: z.number().min(0).max(100),
  formatting: z.number().min(0).max(100),
  relevance: z.number().min(0).max(100),
  impact: z.number().min(0).max(100),
});

/** Change item within a resume section diff. */
const SectionChangeSchema = z.object({
  type: z.enum(["added", "modified", "removed"]),
  text: z.string(),
  keywords: z.array(z.string()),
});

/** A single resume section showing original vs customized content. */
const ResumeSectionSchema = z.object({
  name: z.string(),
  original: z.string(),
  customized: z.string(),
  changes: z.array(SectionChangeSchema),
});

/**
 * Full schema for the JSON object Claude must return.
 * This is validated after JSON.parse on the raw Claude response.
 */
export const ClaudeOutputSchema = z.object({
  beforeScore: z.object({
    overall: z.number().int().min(0).max(100),
    breakdown: ScoreBreakdownSchema,
    missingKeywords: z.array(z.string()),
  }),
  customizedResume: z
    .string()
    .min(100, "Customized resume must be at least 100 characters."),
  afterScore: z.object({
    overall: z.number().int().min(0).max(100),
    breakdown: ScoreBreakdownSchema,
    addedKeywords: z.array(z.string()),
  }),
  sections: z.array(ResumeSectionSchema),
});

// ─── Inferred TypeScript Types ────────────────────────────────────────────────

export type ProcessRequest = z.infer<typeof ProcessRequestSchema>;
export type ScrapeRequest = z.infer<typeof ScrapeRequestSchema>;
export type ParsePdfResponse = z.infer<typeof ParsePdfResponseSchema>;
export type ClaudeOutput = z.infer<typeof ClaudeOutputSchema>;
export type ScoreBreakdown = z.infer<typeof ScoreBreakdownSchema>;
export type ResumeSection = z.infer<typeof ResumeSectionSchema>;
export type SectionChange = z.infer<typeof SectionChangeSchema>;

// ─── Shared Error Type ────────────────────────────────────────────────────────

/**
 * Standard error envelope returned by all API routes.
 * `details` may carry Zod issue arrays or other structured diagnostic data.
 */
export type ApiError = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};
