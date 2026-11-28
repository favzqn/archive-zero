"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Exhibit } from "@/types/models";

/* Searchable, filterable exhibit grid (PRD §4.2). */

const difficulties = ["all", "beginner", "intermediate", "advanced"] as const;
const durations = [
  { label: "any length", max: Infinity },
  { label: "≤ 40 min", max: 40 },
  { label: "≤ 50 min", max: 50 },
] as const;

const accentText: Record<string, string> = {
  unix: "text-unix",
  mainframe: "text-mainframe",
  web: "text-web",
};
const accentBorder: Record<string, string> = {
  unix: "hover:border-unix",
  mainframe: "hover:border-mainframe",
  web: "hover:border-web",
};

export function ArchiveExplorer({ exhibits }: { exhibits: Exhibit[] }) {
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<(typeof difficulties)[number]>("all");
  const [category, setCategory] = useState("all");
  const [maxMinutes, setMaxMinutes] = useState<number>(Infinity);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(exhibits.map((e) => e.category)))],
    [exhibits],
  );

  const filtered = exhibits.filter((e) => {
    if (difficulty !== "all" && e.difficulty !== difficulty) return false;
    if (category !== "all" && e.category !== category) return false;
    if (e.estimatedMinutes > maxMinutes) return false;
    if (query) {
      const hay =
        `${e.title} ${e.subtitle} ${e.description} ${e.technologies.join(" ")}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="mt-12">
      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 border-b border-line pb-6">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="unix, cobol, http…"
            className="w-56 border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border border-line bg-surface px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "all" ? "All categories" : c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Difficulty</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as (typeof difficulties)[number])}
            className="border border-line bg-surface px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
          >
            {difficulties.map((d) => (
              <option key={d} value={d}>
                {d === "all" ? "All levels" : d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Duration</span>
          <select
            value={String(maxMinutes)}
            onChange={(e) => setMaxMinutes(Number(e.target.value))}
            className="border border-line bg-surface px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
          >
            {durations.map((d) => (
              <option key={d.label} value={String(d.max)}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <p className="ml-auto font-mono text-xs text-muted" aria-live="polite">
          {filtered.length} / {exhibits.length} exhibits
        </p>
      </div>

      {/* Grid */}
      <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-testid="exhibit-grid">
        {filtered.map((e) => (
          <li key={e.id}>
            <Link
              href={`/exhibits/${e.slug}`}
              className={`flex h-full flex-col border border-line bg-surface p-6 transition-colors ${accentBorder[e.accent]}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono text-[10px] uppercase tracking-widest ${accentText[e.accent]}`}
                >
                  {e.category}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                  {e.status === "available" ? "available" : "soon"}
                </span>
              </div>
              <h2 className="mt-4 font-display text-2xl text-foreground">{e.title}</h2>
              <p className="mt-1 font-mono text-[11px] text-muted">{e.period}</p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{e.description}</p>
              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-line pt-4 font-mono text-[11px] text-muted">
                <div>
                  <dt className="inline">Difficulty: </dt>
                  <dd className="inline text-foreground">{e.difficulty}</dd>
                </div>
                <div>
                  <dt className="inline">Duration: </dt>
                  <dd className="inline text-foreground">{e.estimatedMinutes} min</dd>
                </div>
                <div>
                  <dt className="inline">Missions: </dt>
                  <dd className="inline text-foreground">{e.missions.length}</dd>
                </div>
                <div>
                  <dt className="inline">Env: </dt>
                  <dd className="inline text-foreground">{e.runtime.distro} · linux</dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && (
        <p className="mt-16 text-center text-sm text-muted">
          No exhibits match those filters. Try clearing the search.
        </p>
      )}
    </div>
  );
}
