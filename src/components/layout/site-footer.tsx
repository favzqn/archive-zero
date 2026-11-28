import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-4">
        <div>
          <p className="font-mono text-sm tracking-[0.2em] text-foreground">
            ARCHIVE<span className="text-gold">.ZERO</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Explore the machines that built the digital world. Real Linux,
            real commands, real history — inside your browser.
          </p>
        </div>
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-gold">Museum</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/archive" className="hover:text-foreground">Exhibits</Link></li>
            <li><Link href="/timeline" className="hover:text-foreground">Timeline</Link></li>
            <li><Link href="/about" className="hover:text-foreground">About</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-gold">Technology</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <a href="https://github.com/pithings/unkernel" target="_blank" rel="noreferrer" className="hover:text-foreground">
                Unkernel (Linux → WebAssembly)
              </a>
            </li>
            <li><Link href="/about" className="hover:text-foreground">Documentation</Link></li>
            <li>
              <a href="https://github.com/pithings/unkernel" target="_blank" rel="noreferrer" className="hover:text-foreground">
                GitHub repository
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-gold">Credits</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Unkernel © Pooya Parsa (MIT / GPL-2.0)</li>
            <li>Alpine Linux, GnuCOBOL, Python (their licenses)</li>
            <li>Fonts: Instrument Serif, IBM Plex (OFL)</li>
            <li className="pt-2 font-mono text-xs">MIT licensed · Educational use</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center font-mono text-xs text-muted">
        ARCHIVE.ZERO — an interactive computing museum. All financial data in
        exhibits is fictional. Guest environments run locally; nothing is uploaded.
      </div>
    </footer>
  );
}
