# Unkernel Integration Research

Researched 2026-11-28 against `pithings/unkernel` @ `v0.2.0-261127-3b71fa5`
(npm `unkernel@0.2.0-261127-3b71fa5`, Node 26 host). All API claims below were
read from the shipped sources (`js/`, `docs/1.sdk/`) and verified by running the
SDK locally (Node probes boot the real kernel).

## Verified capabilities

| Capability | API | Notes |
| --- | --- | --- |
| Boot kernel (browser) | `import { createKernel, checkSupport } from "unkernel"` | Browser entry via export condition (`dist/web.mjs`). `checkSupport()` tests WebAssembly, BigInt, working JSPI. |
| Boot kernel (Node) | `fetchDistro(name)` → local path | Node only. **Not available in browsers** (`js/web.ts` header: host images yourself). |
| Distro image (browser) | `createKernel({ distro: "/distro/alpine.erofs" })` | Page-relative or absolute https URL, read lazily with HTTP Range requests. Image must support `Accept-Ranges: bytes`. |
| Bundled kernel | `unkernel/unkernel.wasm` (npm) | Loaded via `new URL("./unkernel.wasm", import.meta.url)`; bundlers emit it as an asset. ~11 MB (~3.6 MB gz). |
| Console I/O | `vm.onOutput(cb)`, `vm.write(data)`, `vm.output` | Byte streams; `"\n"`/`"\r"` = Enter. First `output` access replays last 1 MiB since boot. |
| Terminal resize | `vm.resize(cols, rows)` | SIGWINCH to foreground process. |
| Run command | `vm.exec(file, args?, { cwd, env, input, encoding, user })` | `{ stdout, stderr, exitCode, signal }`, non-zero exit resolves too. Runs as `user` (uid 1000); `user: "root"` for root. **Mission-validation primitive.** |
| PTY sessions | `vm.spawn(file?, args?, { cols, rows })` | Full pty with `resize()`, `kill()`, `close()`. Not needed for MVP (console suffices). |
| Sync / stats / stop | `vm.sync()`, `vm.stats()`, `vm.stop()`, `await vm.exited` | `sync()` → `true` once persistent disks committed. `stop()` is not clean — prefer `poweroff`. |
| Worker execution | `createKernel({ worker: true })` | Kernel in a Web Worker, same API (`WorkerKernel`), marked *experimental*. Disks/network must be **specs** (plain data). |
| Persistent data disk | `disks: [{ kind: "data", template: "bundled", name }]` | ext4 data disk in IndexedDB store `kwdisk:<name>-<version>`; distro overlay changes land in `/data/distros/<name>/` → survive reloads. `name` isolates exhibits. |
| Reset data disk | `resetDataDisk({ name })` (`unkernel/web`) | Deletes the store; next boot starts from template. Stop kernel first. |
| Guest loopback → host | `vm.connect(port)`, `vm.fetch(url)` | Over vsock, **no guest network needed**. Web-preview bridge: guest `python3 -m http.server 8000` → `vm.fetch("http://localhost:8000/")`. |
| Host mounts in guest | `mounts: { "/path": objectTree }` | 9p; byte object trees are structured-cloneable → work in worker mode. `exec` waits for mounts. Delivers offline `.apk` packages + fixtures. |
| Guest networking | `net: wispBackend("wss://…")` or spec `{ kind:"net", backend:{ kind:"wisp", servers } }` | **Off unless passed.** Browser needs a Wisp proxy. No inbound, no UDP beyond DHCP/DNS. |
| Support check | `await checkSupport()` | `{ ok, wasm, bigint, jspi, problems[] }`. |
| Snapshot/restore | `vm.snapshot()` / `createKernel({ restore })` | **Out of MVP scope** (PRD: no live-memory snapshots). |

## Browser requirements

- **JSPI** (`WebAssembly.Suspending`/`promising`, round-trip verified): Chrome/Edge 137+, Firefox 153+, Safari 27+.
- WebAssembly + BigInt.
- **Cross-origin isolation** (COOP `same-origin` + COEP `require-corp`) for `SharedArrayBuffer`: shared-memory worker transport, SMP (`cpus > 1`), in-place `shm`. Single-CPU worker mode runs without it (message transport), but we ship the headers (as unkernel.dev does). Consequence: subresources must be same-origin or send CORP/CORS → self-hosted fonts/images only.
- Secure context (https/localhost) for service workers (preview bridge).
- Nested dedicated workers (Chrome, Firefox, Safari 15.5+) — available wherever JSPI is.

## Unsupported / not used

- `fetchDistro` in browser (Node only).
- Inbound guest connections, IPv6, guest UDP beyond DHCP/DNS.
- `vsock.raw` in worker mode; object (non-spec) disks/network in worker mode.
- Clean shutdown via `stop()` (use `poweroff`).
- Node-only APIs (`nodeFs`, `directBackend`, file disks) in the browser bundle.
- Live memory snapshots / process serialization (excluded by PRD).

## Hosted assets plan

| Asset | Size | Where |
| --- | --- | --- |
| `unkernel.wasm` | ~11 MB | npm package → Next emits as static asset |
| `alpine.erofs` | 4.05 MB | `public/distro/alpine.erofs`, fetched at install time from the GitHub release (pinned tag + SHA-256 from `distros.json`), git-ignored |
| `.apk` packages (python3, gnucobol, gcc, …) | TBD (~30–60 MB) | `runtime/apks/<exhibit>/`, produced by a documented Node script running `apk fetch` inside a booted guest with `directBackend()` networking |

GitHub release assets are **not** CORS-enabled (302 → `release-assets.githubusercontent.com`
without `Access-Control-Allow-Origin`) → cannot be fetched cross-origin from the
browser. Same-origin hosting in `public/` required. Image read with Range
requests; verify `next start` serves Range (fallback: pass pre-fetched bytes as
the `distro` value).


## Integration approach (final)

1. **Headers**: `next.config.ts` sets COOP/COEP/CORP for all routes.
2. **Runtime adapter** (`src/features/runtime/`): `ExhibitRuntime` interface
   (PRD §6.3) implemented by `UnkernelRuntime` wrapping `createKernel`. UI never
   imports `unkernel` directly.
   - `worker: true` (kernel off main thread), inline fallback if worker boot
     fails (logged).
   - Per exhibit: `distro: "/distro/alpine.erofs"`,
     `disks: [{ kind: "data", template: "bundled", name: "az-<slug>" }]`,
     `memoryMiB` from exhibit config, `onProgress` → real lifecycle states
     (no fake percentages).
   - Lifecycle: `idle → checking → downloading → booting → initializing → ready
     ⇄ running → syncing → stopping → stopped | error`.
3. **Terminal**: xterm.js ↔ `vm.onOutput` / `vm.write` / `vm.resize` (fit addon).
4. **Mission validation**: `vm.exec()` probes (file exists, file content, exit
   codes, command output, process table). Independent of React.
5. **Fixtures + packages**: `mounts` object trees deliver exhibit scripts,
   sample data and offline `.apk` files; setup runs
   `apk add --no-network --allow-untrusted /mnt/exhibit/apks/*.apk` — the exact
   pattern unkernel's own image build uses (`guest/distro/alpine/build.sh`).
6. **Preview bridge**: adapted from unkernel's MIT `web/public/vm-sw.js`:
   intercepts `/vm/<vmId>/<port>/<path>` in an iframe, relays to the page, page
   answers with `vm.fetch()`, streams chunks back. WebSocket shim omitted (MVP
   serves static files / `python3 -m http.server` only).
7. **Persistence**: guest fs via `kind:"data"` specs; progress in a separate
   IndexedDB database via a small hand-rolled wrapper (no extra dependency).
8. **Reset**: stop kernel → `resetDataDisk({ name: "az-<slug>" })` → boot again.

## Environment decisions (verified by probes)

- **All three exhibits run Alpine 3.24.4** (`alpine.erofs`, 4 MB). Deviation
  from PRD "Debian-based" mainframe: Debian's image is 78 MB and also lacks
  `cobc`, `python3`, `gcc`; Alpine has `gnucobol 3.2-r0` (community),
  `gcc 15.2.0-r5`, `python3 3.14.10-r2` (main). Same GnuCOBOL toolchain;
  documented on the exhibit page.
- Stock Alpine probe: **all 22 Unix-mission tools present with no installs**
  (`ls cd pwd cat less head tail grep find sort uniq wc cut chmod chown ps kill
  sleep mkdir touch cp mv rm tar awk sed`, plus `curl wget nc vi busybox apk`).
  Missing: `python3`, `cobc`, `gcc`, `make`, busybox `httpd`.
- Boot: prompt in ~0.3 s locally; `vm.stats()` counters (`switches`,
  `jit.compiled`) confirm a real kernel, not a simulation.

## Known risks

1. **Turbopack asset emission** of `unkernel.wasm` via `new URL(...)` — verify
   in PoC; fallback: copy wasm to `public/` and pass `kernel: "/unkernel.wasm"`
   (the `kernel` option accepts a URL).
2. **Range support** for `/distro/alpine.erofs` in `next dev` — verify;
   fallback: pass pre-fetched bytes.
3. **Worker mode experimental** (SDK warning) — inline fallback kept.
4. **Offline `.apk` install** — mirrors unkernel's build-time install; verify
   `cobc -x` compiles hello-world with no network in the mainframe PoC.
5. **COEP `require-corp`** blocks cross-origin subresources without CORP — all
   assets self-hosted; external links are navigations (allowed).
6. **Storage quota**: overlay + data disk + ~50 MB packages in IndexedDB —
   estimate ≤ 150 MB/exhibit; handle `QuotaExceededError`.
7. **JSPI-only browsers**: `checkSupport()` gates the launch button with
   `problems[]`; archive/timeline stay readable (no auto-boot on detail pages).

## Recommended implementation order

Matches PRD §18: feasibility PoC (boot + xterm + persistence + reset in a real
browser) → design system + museum pages → runtime adapter + workstation →
exhibits (Unix → Mainframe → Early Web with preview SW) → tests + docs.
