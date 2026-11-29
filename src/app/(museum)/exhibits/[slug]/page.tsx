import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { exhibits, exhibitBySlug } from "@/content/exhibits";
import { eraById } from "@/content/eras";

const accentText: Record<string, string> = {
  unix: "text-unix",
  mainframe: "text-mainframe",
  web: "text-web",
  data: "text-data",
  desk: "text-desk",
};

export function generateStaticParams() {
  return exhibits.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/exhibits/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const exhibit = exhibitBySlug(slug);
  if (!exhibit) return { title: "Exhibit not found" };
  return { title: exhibit.title, description: exhibit.description };
}

/* URL params are awaited inside Suspense: Next 16 PPR flags params accessed
   outside a boundary because it blocks instant navigation (URL data streams). */
export default function ExhibitPage({ params }: PageProps<"/exhibits/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-6 py-16 font-mono text-xs text-muted">
          loading exhibit…
        </div>
      }
    >
      <ExhibitRoute params={params} />
    </Suspense>
  );
}

async function ExhibitRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const exhibit = exhibitBySlug(slug);
  if (!exhibit) notFound();
  const era = eraById(exhibit.eraId);

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      {/* Header */}
      <p className={`font-mono text-xs ${accentText[exhibit.accent]}`}>
        {era?.title ?? exhibit.category} · {exhibit.period}
      </p>
      <h1 className="mt-4 font-display text-5xl leading-tight text-foreground sm:text-6xl">
        {exhibit.title}
      </h1>
      <p className="mt-4 text-lg text-muted">{exhibit.subtitle}</p>

      <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-y border-line py-4 font-mono text-xs text-muted">
        <div>
          <dt className="text-[10px]">Difficulty</dt>
          <dd className="mt-1 text-foreground">{exhibit.difficulty}</dd>
        </div>
        <div>
          <dt className="text-[10px]">Duration</dt>
          <dd className="mt-1 text-foreground">~{exhibit.estimatedMinutes} min</dd>
        </div>
        <div>
          <dt className="text-[10px]">Missions</dt>
          <dd className="mt-1 text-foreground">{exhibit.missions.length}</dd>
        </div>
        <div>
          <dt className="text-[10px]">Environment</dt>
          <dd className="mt-1 text-foreground">
            {exhibit.runtime.distro} · linux (unkernel) ·{" "}
            {exhibit.runtime.persistent ? "persistent" : "ephemeral"}
          </dd>
        </div>
        <div>
          <dt className="text-[10px]">Status</dt>
          <dd className="mt-1 text-foreground">{exhibit.status}</dd>
        </div>
      </dl>

      {/* Launch */}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          href={`/exhibits/${exhibit.slug}/workstation`}
          className="border border-gold bg-gold px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85"
        >
          Launch exhibit →
        </Link>
        <span className="font-mono text-xs text-muted">
          Boots a real Linux environment in your browser (~10 MB first load)
        </span>
      </div>

      {/* Historical introduction */}
      <section aria-labelledby="history" className="mt-16">
        <h2 id="history" className="font-display text-3xl text-foreground">
          Historical introduction
        </h2>
        <div className="mt-5 space-y-4 text-sm leading-relaxed text-muted">
          {exhibit.historicalContext.split("\n\n").map((p) => (
            <p key={p.slice(0, 32)}>{p}</p>
          ))}
        </div>
      </section>

      {/* Why it mattered */}
      <section aria-labelledby="mattered" className="mt-14 border-t border-line pt-10">
        <h2 id="mattered" className="font-display text-3xl text-foreground">
          Why it mattered
        </h2>
        <ul className="mt-5 space-y-3">
          {exhibit.whyItMattered.map((w) => (
            <li key={w} className="flex gap-3 text-sm leading-relaxed text-muted">
              <span aria-hidden className="mt-2 h-1 w-4 shrink-0 bg-gold" />
              {w}
            </li>
          ))}
        </ul>
      </section>

      {/* What you'll learn */}
      <section aria-labelledby="learn" className="mt-14 border-t border-line pt-10">
        <h2 id="learn" className="font-display text-3xl text-foreground">
          What you will learn
        </h2>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {exhibit.learningObjectives.map((l) => (
            <li key={l} className="bg-surface px-4 py-3 text-sm text-muted">
              {l}
            </li>
          ))}
        </ul>
      </section>

      {/* Tools */}
      <section aria-labelledby="tools" className="mt-14 border-t border-line pt-10">
        <h2 id="tools" className="font-display text-3xl text-foreground">
          Available tools
        </h2>
        <p className="mt-4 font-mono text-xs text-muted">In the environment</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {exhibit.availableTools.map((t) => (
            <li key={t} className="border border-line px-3 py-1.5 font-mono text-xs text-foreground">
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-xs text-muted">Technologies</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {exhibit.technologies.map((t) => (
            <li key={t} className={`border border-line px-3 py-1.5 text-xs ${accentText[exhibit.accent]}`}>
              {t}
            </li>
          ))}
        </ul>
      </section>

      {/* Missions */}
      <section aria-labelledby="missions" className="mt-14 border-t border-line pt-10">
        <h2 id="missions" className="font-display text-3xl text-foreground">
          Interactive missions
        </h2>
        <ol className="mt-6 space-y-4">
          {exhibit.missions.map((m, i) => (
            <li key={m.id} className="border border-line bg-surface p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base text-foreground">
                  <span className="font-mono text-xs text-gold">
                    {String(i + 1).padStart(2, "0")} ·{" "}
                  </span>
                  {m.title}
                </h3>
                <span className="font-mono text-[11px] text-muted">
                  {m.difficulty} · ~{m.estimatedMinutes} min
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{m.description}</p>
              <p className="mt-3 font-mono text-[11px] text-muted/80">
                Validates against the live guest:{" "}
                {Array.from(new Set(m.validation.map((v) => v.type))).join(", ")}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Environment */}
      <section aria-labelledby="environment" className="mt-14 border-t border-line pt-10">
        <h2 id="environment" className="font-display text-3xl text-foreground">
          Technical environment
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted">{exhibit.environmentNotes}</p>
      </section>

      {/* References */}
      <section aria-labelledby="references" className="mt-14 border-t border-line pt-10">
        <h2 id="references" className="font-display text-3xl text-foreground">
          Historical references
        </h2>
        <ul className="mt-5 space-y-3">
          {exhibit.references.map((r) => (
            <li key={r.id} className="text-sm">
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="text-foreground underline decoration-gold/50 underline-offset-4 hover:text-gold"
              >
                {r.title}
              </a>
              <span className="ml-2 font-mono text-[11px] text-muted">
                {r.organization}
                {r.publicationYear ? ` · ${r.publicationYear}` : ""} · {r.referenceType}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Final CTA */}
      <div className="mt-16 border-t border-line pt-10">
        <Link
          href={`/exhibits/${exhibit.slug}/workstation`}
          className="inline-block border border-gold bg-gold px-8 py-4 text-sm font-medium text-background transition-opacity hover:opacity-85"
        >
          Launch {exhibit.title} →
        </Link>
        <p className="mt-4 font-mono text-xs text-muted">
          {exhibit.missions.length} missions · progress saved locally · reset anytime
        </p>
      </div>
    </div>
  );
}
