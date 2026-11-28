# ARCHIVE.ZERO

**Explore the machines that built the digital world.**

An interactive computing museum: three executable exhibits where visitors run
real Linux environments — compiled to WebAssembly with
[Unkernel](https://github.com/pithings/unkernel) — directly in the browser,
while learning the history behind the technology.

| Exhibit | What you do |
| --- | --- |
| **The Unix Machine** | Navigate a real filesystem, chain pipes, drive processes with signals |
| **The Mainframe Ledger** | Write, compile and run COBOL: records, ledgers, overnight batches |
| **The Birth of the Web** | Hand-write HTML, serve it with Python, inspect HTTP with curl, preview live through a vsock bridge |

No accounts. No server-side compute. No simulated terminals — every command is
a real Linux binary executing on your device.

## Stack

- **Next.js 16** (App Router, Turbopack) + **TypeScript** (strict) + **Tailwind CSS 4**
- **Unkernel** (`unkernel/web`) — Linux kernel → WebAssembly, run in a Web Worker
- **xterm.js** — terminal rendering
- **Zustand** — workstation state · **Zod** — content/data validation
- **IndexedDB** (hand-rolled wrapper) — mission progress; per-exhibit unkernel
  data disks (`kwdisk:az-<slug>-v1`) — guest filesystem persistence
- **Vitest** — unit tests · **Playwright** — e2e against the real kernel

## Getting started

```sh
npm install            # also downloads public/distro/alpine.erofs (pinned, sha256-verified)
npm run dev            # http://localhost:3000
```

Requirements: Node 24+, a browser with **JSPI** (Chrome/Edge 137+, Firefox 153+,
Safari 27+). The server sends the COOP/COEP headers the kernel needs for shared
memory.

### Regenerating runtime assets

```sh
npm run prepare:distro   # re-fetch/verify public/distro/alpine.erofs
npm run prepare:apks     # re-fetch offline .apk packages (boots Alpine in Node
                         # with host networking, apk fetch --recursive)
```

Both asset sets are committed so builds are deterministic and offline.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop / production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest (content schemas, mission engine, runtime lifecycle) |
| `npm run test:e2e` | Playwright: real boot → commands → persistence → mission → reset |
| `npm run prepare:distro` / `prepare:apks` | Rebuild pinned runtime assets |

## How it works

```
src/features/runtime/     ExhibitRuntime interface + UnkernelRuntime adapter
                          (the only module importing the SDK)
src/features/missions/    validation engine — vm.exec() probes on the live guest
src/features/preview/     SW relay: /vm/<id>/<port>/* → page → vm.fetch() → guest loopback
src/features/persistence/ IndexedDB progress (separate from guest fs state)
src/content/              eras, timeline, exhibits + missions (zod-validated)
src/app/(museum)/         landing, archive, timeline, about, exhibit detail
src/app/exhibits/…        workstation (terminal/preview tabs, mission sidebar, context panel)
```

- **Boot**: `checkSupport()` → `createKernel({ worker: true, distro, disks: [{ kind: "data", template: "bundled", name }] })`
- **First boot**: setup script + offline `apk add --no-network` delivered over a
  9p mount, guarded by a marker file (skipped on later boots)
- **Missions**: validated against guest files, command output and exit codes —
  never by trusting a button press
- **Preview**: adapted from unkernel's MIT service worker; the guest's
  `python3 -m http.server` is reached through `vm.fetch()` over vsock — no
  guest network involved

## Documentation

- [`docs/unkernel-integration-research.md`](docs/unkernel-integration-research.md) — verified SDK capabilities, browser requirements, risks
- [`docs/architecture.md`](docs/architecture.md) — system design
- [`docs/exhibits.md`](docs/exhibits.md) — exhibit & mission reference
- [`docs/historical-sources.md`](docs/historical-sources.md) — sources behind historical claims

## Privacy & security

Everything runs locally: no analytics, no telemetry, terminal input never leaves
the page, guest networking is disabled in all exhibits. Progress lives in your
browser's IndexedDB. The browser sandbox is not a perfect boundary — don't paste
secrets into the guest.

## Licenses

MIT (this application's code). Third-party: Unkernel (GPL-2.0 kernel / MIT SDK),
Alpine Linux packages, GnuCOBOL (GPL-3.0), Python (PSF), xterm.js (MIT),
fonts (SIL OFL). The preview service worker is derived from unkernel's MIT
`vm-sw.js`. See the About page for attribution.
