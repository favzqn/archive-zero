"use client";

import Link from "next/link";
import { useState } from "react";
import type { TimelineMilestone } from "@/types/models";

/* Interactive timeline (PRD §4.3): select a milestone for details. */

const kindLabel: Record<TimelineMilestone["kind"], string> = {
  invention: "Invention",
  release: "Release",
  era: "Historical era",
};

export function TimelineView({ milestones }: { milestones: TimelineMilestone[] }) {
  const sorted = [...milestones].sort((a, b) => a.sortYear - b.sortYear);
  const [selectedId, setSelectedId] = useState(sorted[0]?.id ?? "");
  const selected = sorted.find((m) => m.id === selectedId) ?? sorted[0];

  return (
    <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_360px]">
      <ol className="border-l border-line">
        {sorted.map((m) => {
          const active = m.id === selected?.id;
          return (
            <li key={m.id} className="relative">
              <button
                type="button"
                onClick={() => setSelectedId(m.id)}
                aria-pressed={active}
                className={`block w-full py-4 pl-8 pr-4 text-left transition-colors ${
                  active ? "bg-surface" : "hover:bg-surface/60"
                }`}
              >
                <span
                  aria-hidden
                  className={`absolute -left-[5px] top-6 h-2.5 w-2.5 rounded-full ${
                    active ? "bg-gold" : "bg-line"
                  }`}
                />
                <span className="flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-xs text-gold">{m.year}</span>
                  <span className={`text-sm ${active ? "text-foreground" : "text-muted"}`}>
                    {m.title}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted/70">
                    {kindLabel[m.kind]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Detail panel */}
      <aside
        aria-live="polite"
        className="h-fit border border-line bg-surface p-6 lg:sticky lg:top-20"
      >
        {selected && (
          <>
            <p className="font-mono text-xs uppercase tracking-widest text-gold">
              {selected.year} · {kindLabel[selected.kind]}
            </p>
            <h2 className="mt-3 font-display text-2xl text-foreground">{selected.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">{selected.detail}</p>
            <p className="mt-5 border-t border-line pt-4 font-mono text-[11px] text-muted">
              Source: {selected.source}
            </p>
            {selected.exhibitSlug && (
              <Link
                href={`/exhibits/${selected.exhibitSlug}`}
                className="mt-4 inline-block border border-gold px-4 py-2 text-xs font-medium text-gold transition-colors hover:bg-gold hover:text-background"
              >
                Open the related exhibit →
              </Link>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
