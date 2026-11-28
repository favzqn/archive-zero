import type { Metadata } from "next";
import { TimelineView } from "@/components/timeline/timeline-view";
import { timeline } from "@/content/timeline";

export const metadata: Metadata = {
  title: "Timeline",
  description:
    "An interactive timeline of computing milestones — from electronic computing to WebAssembly — linked to executable exhibits.",
};

export default function TimelinePage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.35em] text-gold">History</p>
      <h1 className="mt-4 font-display text-5xl text-foreground">The Timeline</h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
        Selected milestones — invention dates, releases and broader eras are
        labeled distinctly. Each entry cites a source; several link straight into
        an executable exhibit.
      </p>
      <TimelineView milestones={timeline} />
    </div>
  );
}
