import type { Metadata } from "next";
import { ArchiveExplorer } from "@/components/archive/archive-explorer";
import { exhibits } from "@/content/exhibits";

export const metadata: Metadata = {
  title: "Archive",
  description:
    "Browse every ARCHIVE.ZERO exhibit: Unix, mainframes and the early web — filter by era, difficulty and topic.",
};

export default function ArchivePage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.35em] text-gold">Collection</p>
      <h1 className="mt-4 font-display text-5xl text-foreground">The Archive</h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
        Every exhibit is an executable environment: a real Linux machine you
        operate while you learn. Filter the collection, open an exhibit, launch
        its workstation.
      </p>
      <ArchiveExplorer exhibits={exhibits} />
    </div>
  );
}
