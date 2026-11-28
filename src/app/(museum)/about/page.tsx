import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description:
    "How ARCHIVE.ZERO works, its philosophy, browser requirements, privacy model and technology credits.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.35em] text-gold">Documentation</p>
      <h1 className="mt-4 font-display text-5xl text-foreground">About the museum</h1>

      <section className="mt-12 space-y-4 text-sm leading-relaxed text-muted">
        <p>
          ARCHIVE.ZERO is an interactive computing museum. Most digital museums
          show you photographs and videos of machines; this one hands you the
          machine. Each exhibit boots a real Linux environment in your browser
          through{" "}
          <a
            href="https://github.com/pithings/unkernel"
            target="_blank"
            rel="noreferrer"
            className="text-gold underline-offset-2 hover:underline"
          >
            Unkernel
          </a>{" "}
          — a Linux kernel compiled to WebAssembly — and asks you to learn by doing:
          run commands, compile programs, serve websites, process ledgers.
        </p>
        <p>
          The historical content is written and sourced like a museum label:
          invention dates, releases and eras are distinguished, claims cite
          primary or authoritative references, and modern recreations are always
          labeled as such.
        </p>
      </section>

      <section aria-labelledby="requirements" className="mt-14 border-t border-line pt-10">
        <h2 id="requirements" className="font-display text-3xl text-foreground">
          Browser requirements
        </h2>
        <ul className="mt-6 space-y-3 text-sm leading-relaxed text-muted">
          <li>
            <strong className="text-foreground">JSPI</strong> (WebAssembly Promise
            Integration): Chrome / Edge 137+, Firefox 153+, Safari 27+.
          </li>
          <li>
            <strong className="text-foreground">Cross-origin isolation</strong> is
            enabled on this site (COOP/COEP) so the kernel can use shared memory.
          </li>
          <li>
            <strong className="text-foreground">Desktop-first.</strong> The
            archive, timeline and exhibit pages work on small screens; the full
            workstation is designed for desktop browsers and is not yet certified
            on mobile.
          </li>
        </ul>
      </section>

      <section aria-labelledby="philosophy" className="mt-14 border-t border-line pt-10">
        <h2 id="philosophy" className="font-display text-3xl text-foreground">
          Philosophy
        </h2>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted">
          <p>
            <strong className="text-gold">Executable history.</strong> Computing
            history is behavior — things that ran, failed, scaled and broke in
            specific ways. You preserve it by running it.
          </p>
          <p>
            <strong className="text-gold">Learning through exploration.</strong>{" "}
            Missions provide objectives and progressive hints, never penalty
            loops. The terminal is yours to experiment in.
          </p>
          <p>
            <strong className="text-gold">Real technology underneath.</strong> No
            fake command outputs. If a validation says a file must exist, it
            checks the guest filesystem itself.
          </p>
        </div>
      </section>

      <section aria-labelledby="privacy" className="mt-14 border-t border-line pt-10">
        <h2 id="privacy" className="font-display text-3xl text-foreground">
          Privacy & security
        </h2>
        <ul className="mt-6 space-y-3 text-sm leading-relaxed text-muted">
          <li>
            No accounts, no analytics, no terminal logging — your keystrokes
            never leave the page.
          </li>
          <li>
            Exhibit data never leaves your browser; guest networking is disabled
            in all exhibits.
          </li>
          <li>
            The browser sandbox is not a perfect security boundary — treat the
            guest like any local dev tool: don&apos;t paste secrets into it.
          </li>
          <li>
            All financial data in exhibits is fictional and labeled as an
            educational simulation.
          </li>
        </ul>
      </section>

      <section aria-labelledby="credits" className="mt-14 border-t border-line pt-10">
        <h2 id="credits" className="font-display text-3xl text-foreground">
          Credits & licenses
        </h2>
        <ul className="mt-6 space-y-2 text-sm text-muted">
          <li>
            <a
              href="https://github.com/pithings/unkernel"
              target="_blank"
              rel="noreferrer"
              className="text-gold hover:underline"
            >
              Unkernel
            </a>{" "}
            — kernel GPL-2.0-or-later, JavaScript SDK MIT © Pooya Parsa.
          </li>
          <li>Alpine Linux packages — their respective licenses (GPL, MIT, …).</li>
          <li>GnuCOBOL — GPL-3.0; Python — PSF License.</li>
          <li>Fonts: Instrument Serif, IBM Plex Sans / Mono — SIL Open Font License.</li>
          <li>Preview bridge derived from unkernel&apos;s MIT service worker.</li>
        </ul>
        <div className="mt-8 flex gap-4">
          <Link
            href="/archive"
            className="border border-gold bg-gold px-5 py-2.5 text-sm font-medium text-background hover:opacity-85"
          >
            Explore the Archive
          </Link>
          <Link
            href="/timeline"
            className="border border-line px-5 py-2.5 text-sm text-foreground hover:border-muted"
          >
            View the Timeline
          </Link>
        </div>
      </section>
    </div>
  );
}
