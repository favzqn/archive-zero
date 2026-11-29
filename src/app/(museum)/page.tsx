import Link from "next/link";
import { exhibits } from "@/content/exhibits";
import { timeline } from "@/content/timeline";

const accentRing: Record<string, string> = {
  unix: "border-unix/40 hover:border-unix",
  mainframe: "border-mainframe/40 hover:border-mainframe",
  web: "border-web/40 hover:border-web",
  data: "border-data/40 hover:border-data",
  desk: "border-desk/40 hover:border-desk",
};

const accentText: Record<string, string> = {
  unix: "text-unix",
  mainframe: "text-mainframe",
  web: "text-web",
  data: "text-data",
  desk: "text-desk",
};

const steps = [
  {
    n: "01",
    title: "Pick an exhibit",
    body: "Browse the archive by era, difficulty or topic. Each exhibit is a working computing environment with a short history attached.",
  },
  {
    n: "02",
    title: "Boot a real machine",
    body: "A Linux kernel compiled to WebAssembly starts inside your browser. Real binaries, real filesystem, no simulated terminal.",
  },
  {
    n: "03",
    title: "Learn by doing",
    body: "Complete guided missions that validate against the actual guest state. Progress saves locally, and a reset button restores the clean machine.",
  },
];

const principles = [
  {
    title: "Executable history",
    body: "A photograph shows what a machine looked like. Running it shows how it worked: commands execute, files persist, processes respond to signals.",
  },
  {
    title: "Learning through exploration",
    body: "Missions give you objectives and progressive hints, then leave the terminal alone while you experiment. Nothing is penalized.",
  },
  {
    title: "Real technology underneath",
    body: "Unkernel runs a genuine Linux kernel in WebAssembly. When a mission checks for grep, the guest runs grep.",
  },
];

export default function HomePage() {
  const preview = [...timeline].sort((a, b) => a.sortYear - b.sortYear).slice(0, 7);

  return (
    <div className="mx-auto max-w-6xl px-6">
      {/* Hero */}
      <section className="grid min-h-[78vh] items-center gap-12 py-20 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="font-mono text-xs text-gold">
            Interactive Computing Museum
          </p>
          <h1 className="mt-6 max-w-4xl font-display text-5xl leading-[1.05] text-foreground sm:text-7xl">
            Explore the machines that built{" "}
            <em className="text-gold">the digital world</em>.
          </h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-muted">
            ARCHIVE.ZERO runs real Linux environments in your browser. Navigate
            filesystems, compile COBOL, serve your own website, and learn why
            these technologies mattered.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/archive"
              className="border border-gold bg-gold px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85"
            >
              Explore the Archive
            </Link>
            <Link
              href="/about"
              className="border border-line px-6 py-3 text-sm font-medium text-foreground transition-colors hover:border-muted"
            >
              How It Works
            </Link>
          </div>
          <p className="mt-10 max-w-xl border-l-2 border-gold/50 pl-4 font-mono text-xs leading-relaxed text-muted">
            Powered by Unkernel: a real Linux kernel compiled to WebAssembly.
            Everything runs on your device.
          </p>
        </div>

        {/* Product preview: an actual transcript from the Unix exhibit */}
        <div
          aria-hidden
          className="hidden border border-line bg-[#0d0e0c] lg:block"
        >
          <div className="flex items-center gap-2 border-b border-line px-4 py-2 font-mono text-[11px] text-muted">
            <span className="h-2 w-2 rounded-full bg-unix" />
            unix-machine · terminal
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-foreground">
            <span className="text-gold">$</span> uname -a{"\n"}
            <span className="text-muted">
              Linux unkernel 7.3.4+ #61333373f687 aarch64 Linux
            </span>
            {"\n"}
            <span className="text-gold">$</span> ls /{"\n"}
            <span className="text-muted">
              {"bin  data  dev  etc  home  lib  media\nmnt  opt  proc  root  run  sbin\nsrv  sys  tmp  usr  var"}
            </span>
            {"\n"}
            <span className="text-gold">$</span> whoami{"\n"}
            <span className="text-muted">user</span>
            {"\n"}
            <span className="text-gold">$</span> <span className="inline-block h-4 w-2 translate-y-0.5 bg-gold/80" />
          </pre>
        </div>
      </section>

      {/* Featured exhibits */}
      <section aria-labelledby="featured-heading" className="border-t border-line py-20">
        <div className="flex items-baseline justify-between">
          <h2 id="featured-heading" className="font-display text-3xl text-foreground">
            Featured exhibits
          </h2>
          <Link href="/archive" className="font-mono text-xs text-gold hover:underline">
            view all →
          </Link>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {exhibits.map((ex) => (
            <Link
              key={ex.id}
              href={`/exhibits/${ex.slug}`}
              className={`group flex flex-col border bg-surface p-6 transition-colors ${accentRing[ex.accent]}`}
            >
              <span className={`font-mono text-xs ${accentText[ex.accent]}`}>
                {ex.period}
              </span>
              <h3 className="mt-4 font-display text-2xl text-foreground group-hover:text-gold">
                {ex.title}
              </h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{ex.description}</p>
              <div className="mt-6 flex items-center justify-between font-mono text-xs text-muted">
                <span>{ex.difficulty}</span>
                <span>
                  {ex.estimatedMinutes} min · {ex.missions.length} missions
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Timeline preview */}
      <section aria-labelledby="timeline-heading" className="border-t border-line py-20">
        <div className="flex items-baseline justify-between">
          <h2 id="timeline-heading" className="font-display text-3xl text-foreground">
            A timeline of computing
          </h2>
          <Link href="/timeline" className="font-mono text-xs text-gold hover:underline">
            full timeline →
          </Link>
        </div>
        <ol className="mt-10 border-l border-line">
          {preview.map((m) => (
            <li key={m.id} className="relative pb-8 pl-8">
              <span aria-hidden className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold" />
              <p className="font-mono text-xs text-gold">{m.year}</p>
              <p className="mt-1 text-sm text-foreground">{m.title}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="border-t border-line py-20">
        <h2 id="how-heading" className="font-display text-3xl text-foreground">
          How it works
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="border-t border-gold/40 pt-4">
              <p className="font-mono text-xs text-gold">{s.n}</p>
              <h3 className="mt-2 text-lg text-foreground">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Philosophy */}
      <section aria-labelledby="philosophy-heading" className="border-t border-line py-20">
        <h2 id="philosophy-heading" className="font-display text-3xl text-foreground">
          Why executable history
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          Museums usually preserve objects so people can look at them. This one
          preserves behavior, so people can use it.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {principles.map((p) => (
            <div key={p.title} className="bg-surface p-6">
              <h3 className="text-base font-medium text-gold">{p.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
