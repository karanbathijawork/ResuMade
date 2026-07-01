/**
 * components/DiffViewer.tsx — Side-by-side section-by-section resume diff viewer.
 *
 * Renders each resume section (e.g. Work Experience, Skills) as a `role="region"`
 * landmark. Within each section, change blocks are colour-coded: green (added),
 * red/strikethrough (removed), blue (modified), with keyword badges for any ATS
 * terms involved in the change. Falls back to rendering raw section text if no
 * structured changes are present.
 */
"use client";

// ── Types ─────────────────────────────────────────────────────────────────────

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

interface DiffViewerProps {
  sections: DiffSection[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function changeCountLabel(count: number): string {
  if (count === 1) return "1 change";
  return `${count} changes`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function KeywordBadge({ keyword }: { keyword: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[#DBEAFE] px-2 py-0.5 text-xs font-medium text-[#1D4ED8]">
      {keyword}
    </span>
  );
}

function ChangeBlock({ change }: { change: DiffChange }) {
  const baseClasses =
    "rounded-r-md px-3 py-2 text-sm leading-relaxed border-l-4";

  const variantClasses =
    change.type === "added"
      ? "bg-[#DCFCE7] border-[#16A34A] text-gray-800"
      : change.type === "removed"
      ? "bg-red-50 border-red-300 text-gray-500 line-through opacity-60"
      : "bg-blue-50 border-blue-300 text-gray-800";

  const prefix =
    change.type === "added" ? "+ " : change.type === "removed" ? "− " : "~ ";

  const prefixColor =
    change.type === "added"
      ? "text-[#16A34A]"
      : change.type === "removed"
      ? "text-red-400"
      : "text-blue-400";

  return (
    <div className={`${baseClasses} ${variantClasses}`}>
      <p>
        <span className={`mr-1 font-mono font-bold ${prefixColor}`} aria-hidden="true">
          {prefix}
        </span>
        {change.text}
      </p>
      {change.keywords.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {change.keywords.map((kw) => (
            <KeywordBadge key={kw} keyword={kw} />
          ))}
        </div>
      )}
    </div>
  );
}

function SectionPanel({
  title,
  content,
  changes,
  side,
}: {
  title: string;
  content: string;
  changes: DiffChange[];
  side: "original" | "optimized";
}) {
  const filteredChanges =
    side === "original"
      ? changes.filter((c) => c.type === "removed" || c.type === "modified")
      : changes.filter((c) => c.type === "added" || c.type === "modified");

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h4>

      {/* If there are structured changes, show them */}
      {filteredChanges.length > 0 ? (
        <div className="space-y-2">
          {filteredChanges.map((change, idx) => (
            <ChangeBlock key={idx} change={change} />
          ))}
        </div>
      ) : (
        /* Fallback: show raw text */
        <div className="rounded-lg bg-gray-50 p-3">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
            {content}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DiffViewer({ sections }: DiffViewerProps) {
  if (sections.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-gray-200">
        <p className="text-sm text-gray-500">No sections to display.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200">
      <div className="border-b border-gray-100 px-6 py-4">
        <h2 className="text-lg font-semibold text-gray-900">Resume Changes</h2>
        <p className="mt-0.5 text-sm text-gray-500">
          Side-by-side comparison of your original and optimized resume sections.
        </p>
      </div>

      <div className="divide-y divide-gray-100">
        {sections.map((section) => {
          const totalChanges = section.changes.length;

          return (
            <section
              key={section.name}
              role="region"
              aria-label={`Resume changes for ${section.name}`}
              className="px-6 py-5"
            >
              {/* Sticky-style section header */}
              <div className="mb-4 flex items-center gap-3">
                <h3 className="text-base font-semibold text-gray-900">
                  {section.name}
                </h3>
                {totalChanges > 0 && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#2563EB]">
                    {changeCountLabel(totalChanges)}
                  </span>
                )}
              </div>

              {/* Side-by-side panels */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SectionPanel
                  title="Original"
                  content={section.original}
                  changes={section.changes}
                  side="original"
                />
                <SectionPanel
                  title="Optimized"
                  content={section.customized}
                  changes={section.changes}
                  side="optimized"
                />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
