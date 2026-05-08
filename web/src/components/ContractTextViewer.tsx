import { useEffect, useMemo, useRef } from "react";
import type { RiskClause } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Renders contract plain text with each clause's snippet wrapped in a
 * <mark> tagged with the clause id. Parents control highlight focus by
 * passing `activeId` — the matching mark gets a brighter background +
 * pulse animation, and is scrolled into view.
 */
export function ContractTextViewer({
  text,
  clauses,
  activeId,
  onSnippetClick,
}: {
  text: string;
  clauses: RiskClause[];
  activeId: string | null;
  onSnippetClick?: (id: string) => void;
}) {
  const segments = useMemo(() => splitByClauses(text, clauses), [text, clauses]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeId) return;
    const el = containerRef.current?.querySelector(
      `[data-clause-id="${cssEscape(activeId)}"]`,
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("snippet-pulse");
      // restart animation
      void (el as HTMLElement).offsetHeight;
      el.classList.add("snippet-pulse");
    }
  }, [activeId]);

  return (
    <div
      ref={containerRef}
      className="rounded-xl border bg-background p-5 max-h-[calc(100vh-200px)] overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap font-mono [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded"
    >
      {segments.map((seg, i) =>
        seg.kind === "text" ? (
          <span key={i}>{seg.text}</span>
        ) : (
          <mark
            key={i}
            data-clause-id={seg.id}
            onClick={() => onSnippetClick?.(seg.id)}
            className={cn(
              "rounded px-0.5 py-0 cursor-pointer transition-colors",
              riskBg(seg.risk_level),
              activeId === seg.id && "ring-2 ring-amber-400",
            )}
          >
            {seg.text}
          </mark>
        ),
      )}
    </div>
  );
}

type Segment =
  | { kind: "text"; text: string }
  | { kind: "snippet"; id: string; text: string; risk_level: "low" | "medium" | "high" };

/**
 * Walk the contract text once and emit alternating text + snippet
 * segments. A snippet is matched only against the longest, leftmost
 * unmatched clause so overlapping snippets don't double-render.
 */
function splitByClauses(text: string, clauses: RiskClause[]): Segment[] {
  if (!text || clauses.length === 0) return [{ kind: "text", text }];

  // Find each clause's first occurrence; sort by start ascending.
  const matches: { id: string; start: number; end: number; risk_level: "low" | "medium" | "high" }[] = [];
  for (const c of clauses) {
    if (!c.snippet) continue;
    const idx = text.indexOf(c.snippet);
    if (idx >= 0) {
      matches.push({ id: c.id, start: idx, end: idx + c.snippet.length, risk_level: c.risk_level });
    }
  }
  matches.sort((a, b) => a.start - b.start);

  // Drop overlaps (keep earliest)
  const filtered: typeof matches = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start < cursor) continue;
    filtered.push(m);
    cursor = m.end;
  }

  const segs: Segment[] = [];
  let pos = 0;
  for (const m of filtered) {
    if (m.start > pos) {
      segs.push({ kind: "text", text: text.slice(pos, m.start) });
    }
    segs.push({
      kind: "snippet",
      id: m.id,
      text: text.slice(m.start, m.end),
      risk_level: m.risk_level,
    });
    pos = m.end;
  }
  if (pos < text.length) segs.push({ kind: "text", text: text.slice(pos) });
  return segs;
}

function riskBg(level: "low" | "medium" | "high"): string {
  switch (level) {
    case "high":
      return "bg-red-200/70 hover:bg-red-300";
    case "medium":
      return "bg-amber-200/70 hover:bg-amber-300";
    case "low":
      return "bg-emerald-200/70 hover:bg-emerald-300";
  }
}

function cssEscape(s: string): string {
  // CSS.escape polyfill for very basic ids (UUIDs / r1, r2 etc.)
  return s.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}
