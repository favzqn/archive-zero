# ARCHIVE.ZERO

**Explore the machines that built the digital world.**

![ARCHIVE.ZERO landing page with a live terminal transcript from the Unix exhibit](docs/images/landing.png)

ARCHIVE.ZERO is an interactive computing museum. Five exhibits, each one a
working Linux environment that boots in your browser through
[Unkernel](https://github.com/pithings/unkernel) (a real Linux kernel compiled
to WebAssembly), paired with the history behind the technology.

| Exhibit | What you do there |
| --- | --- |
| **The Unix Machine** | Navigate a real filesystem, chain pipes, send signals to processes |
| **The Mainframe Ledger** | Write, compile and run COBOL: fixed-width records, ledgers, overnight batches |
| **The Birth of the Web** | Hand-write HTML, serve it with Python's HTTP server, inspect requests with curl, preview the live site through a vsock bridge |
| **The Relational Model** | Create a database with SQLite, enforce constraints, join and aggregate tables, export a report |
| **The Graphical Desktop** | Run X.Org on the guest framebuffer, open windows, type into them from the Screen tab, add twm, repaint the root window |

Every command executes as a real Linux binary on your device. There is no
account system, no backend, and no simulated terminal. Progress stays in your
browser's IndexedDB; the exhibits never touch the network at runtime.

## Stack

- **Next.js 16** (App Router, Turbopack), **TypeScript** in strict mode, **Tailwind CSS 4**
- **Unkernel** (`unkernel/web`): the kernel runs in a Web Worker, one isolated
  IndexedDB data disk per exhibit (`kwdisk:az-<slug>-v1`)
- **xterm.js** for the terminal, **Zustand** for workstation state, **Zod** for
  content validation
- **Vitest** (22 unit tests) and **Playwright** (7 end-to-end tests that boot
  the real kernel and execute real commands)

## Getting started

```sh
npm install    # also downloads public/distro/alpine.erofs (pinned tag, sha256 verified)
npm run dev    # http://localhost:3000
```

You need Node 24+ and a browser with JSPI: Chrome/Edge 137+, Firefox 153+ or
Safari 27+. The dev server sends the COOP/COEP headers the kernel needs for
shared memory.

### Regenerating runtime assets

```sh
npm run prepare:distro   # re-fetch and verify public/distro/alpine.erofs
npm run prepare:apks     # re-fetch the offline .apk packages; boots Alpine in
                         # Node with host networking and runs apk fetch
```

Both asset sets are committed, so builds stay deterministic and work offline.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop / production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit tests: content schemas, mission engine, runtime lifecycle |
| `npm run test:e2e` | Playwright: boot, execute, persist, validate, reset against the real kernel |
| `npm run prepare:distro` / `prepare:apks` | Rebuild the pinned runtime assets |

## Layout

```
src/features/runtime/     ExhibitRuntime interface; UnkernelRuntime is the only
                          module that imports the SDK
src/features/missions/    validation engine running vm.exec() probes on the live guest
src/features/preview/     service worker relay: /vm/<id>/<port>/* → page → vm.fetch()
                          → guest loopback
src/features/persistence/ IndexedDB progress store, separate from guest disk state
src/content/              eras, timeline, exhibits and missions (zod validated)
src/app/(museum)/         landing, archive, timeline, about, exhibit detail
src/app/exhibits/…        workstation: terminal and preview tabs, mission sidebar,
                          context panel
```

Boot sequence: `checkSupport()` → `createKernel({ worker: true, distro, disks:
[{ kind: "data", template: "bundled", name }] })` → first boot runs
`apk add --no-network` and the exhibit setup script as the `user` account,
guarded by a marker file so later boots skip it.

```mermaid
flowchart TD
    A[Launch environment] --> B{checkSupport passes}
    B -->|JSPI missing| E[Error with the SDK diagnostics]
    B -->|ok| C[Stage setup script and apk files]
    C --> D["createKernel: worker, distro, data disk, display"]
    D --> F{Marker file exists}
    F -->|yes, later boots| J[Environment ready]
    F -->|no, first boot| G["Install packages as root: apk add or tar"]
    G --> H["Run setup.sh as user so HOME is /home/user"]
    H --> I[Touch the marker file]
    I --> J
    J --> K[Terminal replays console output since boot]
```

Missions validate against guest state: files must exist, commands must exit
zero, output must match, HTTP endpoints must answer. A button press proves
nothing on its own.

The preview bridge is adapted from unkernel's MIT service worker. The guest's
`python3 -m http.server 8000` is reached through `vm.fetch()` over vsock, with
no guest network involved.

## Screenshots

| | |
| --- | --- |
| ![Archive explorer with five exhibits](docs/images/archive.png) | ![Exhibit detail page](docs/images/exhibit-detail.png) |
| **Archive** — search and filter the collection | **Exhibit pages** — history, missions, references |
| ![X.Org rendering in the Screen tab](docs/images/workstation-screen.png) | |
| **Workstation** — X.Org + xterm + twm on the guest framebuffer, rendered in the Screen tab | |

## Documentation

- [`docs/unkernel-integration-research.md`](docs/unkernel-integration-research.md): verified SDK capabilities, browser requirements, risks
- [`docs/architecture.md`](docs/architecture.md): system design
- [`docs/runtime.md`](docs/runtime.md): launch, save, reset, known limitations
- [`docs/exhibits.md`](docs/exhibits.md): exhibit and mission reference
- [`docs/historical-sources.md`](docs/historical-sources.md): sources behind the historical claims

## Privacy

Everything runs locally. No analytics, no telemetry; terminal input never
leaves the page; guest networking is disabled in every exhibit. Progress lives
in IndexedDB. The browser sandbox is imperfect, so treat the guest like any
local dev tool and keep secrets out of it.

## Licenses

[MIT](LICENSE) for this application's code. Third-party: Unkernel (GPL-2.0 kernel, MIT
SDK), Alpine Linux packages, GnuCOBOL (GPL-3.0), Python (PSF), xterm.js (MIT),
fonts under the SIL Open Font License. The preview service worker derives from
unkernel's MIT `vm-sw.js`. The About page carries the full attribution.
