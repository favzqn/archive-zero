# Architecture

## Principles

1. **Unkernel stays an SDK dependency.** No forks, no kernel patches. One
   adapter module (`src/features/runtime/unkernel-runtime.ts`) is the only file
   that imports `unkernel/web`; everything else speaks the
   `ExhibitRuntime` interface (PRD §6.3).
2. **Validation inspects guest state.** Missions pass only when files,
   outputs, exit codes or live HTTP responses say so — never because a button
   was pressed.
3. **Persistence has two independent planes.**
   - *Guest filesystem* → per-exhibit unkernel data disk (IndexedDB store
     `kwdisk:az-<slug>-v1`), reset via `resetDataDisk({ name })`.
   - *Mission progress* → app IndexedDB database `archive-zero`, store
     `progress`. Survives environment resets by design.
4. **Nothing boots on page load.** Landing, archive, timeline and exhibit
   detail are static. The kernel starts only when the visitor presses
   *Launch environment* on the workstation.

Who calls whom at runtime:

```mermaid
graph LR
    UI[Workstation UI] --> RT["ExhibitRuntime interface"]
    RT --> UN[UnkernelRuntime adapter]
    UN --> SDK["unkernel/web"]
    SDK --> KW[Linux kernel in a Web Worker]
    UI --> ME[Mission engine]
    ME --> RT
    UI --> PR[Preview relay]
    PR -->|vm.fetch over vsock| RT
    UI --> PG[Progress store]
    PG --> IDB[(IndexedDB)]
```

## Runtime lifecycle

```
idle → checking → downloading → booting → initializing → ready ⇄ running
                                                     ↕ sync: syncing
                                          stopping → stopped
                                          any → error
```

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> checking: launch
    checking --> downloading
    downloading --> booting
    booting --> initializing
    initializing --> ready
    ready --> running: command in flight
    running --> ready
    ready --> syncing: Save
    syncing --> ready
    ready --> stopping: Reset
    stopping --> stopped
    checking --> error: unsupported browser
    booting --> error: boot failure
    error --> idle: relaunch
    stopped --> idle: relaunch
```

- `checkSupport()` gates everything; failures land in `error` with the SDK's
  own explanation (JSPI missing, …).
- `onProgress` maps real SDK stages (`download` with byte counts, `compile`,
  `memory`, `instantiate`, `start`) onto states — no fabricated percentages.
- `boot()` is idempotent: concurrent calls share one boot promise
  (double-click safe).
- Console output is pumped from `vm.output` (replays the last 1 MiB since
  boot) into a capped history buffer so terminals attached late still see the
  login prompt.

## Worker mode

`createKernel({ worker: true })` runs the kernel off the main thread. Disks and
mounts cross as structured-cloneable specs/trees. Worker mode is experimental
in the SDK; on failure the adapter falls back to an inline kernel (logged).

## First-boot setup

1. `buildExhibitMounts()` fetches the setup script and any pre-fetched `.apk`
   files from `public/exhibits/<slug>/apks/` and returns a plain object tree.
2. The tree is mounted read-only at `/mnt/exhibit` (9p over vsock).
3. After boot, as root:
   `apk add --no-network --allow-untrusted /mnt/exhibit/apks/*.apk` →
   `sh /mnt/exhibit/setup.sh` → `touch /home/user/.az-setup-<slug>`.
4. The marker short-circuits setup on every later boot.

Packages are fetched once at authoring time by `scripts/fetch-apks.mjs`
(boots Alpine in Node with `directBackend()` networking and runs
`apk fetch --recursive`). Runtime exhibits never touch the network.

## Preview bridge

Adapted from unkernel's MIT `web/public/vm-sw.js`:

```
iframe → /vm/<vmId>/<port>/<path>
   → service worker relays {kw-vm-fetch} + MessagePort to open pages
   → page owning <vmId> answers accept → head → chunk… → end via vm.fetch()
   → Response streams back into the iframe
```

```mermaid
sequenceDiagram
    participant F as Preview iframe
    participant S as Service worker
    participant P as Page holding the kernel
    participant G as Guest port 8000
    F->>S: GET /vm/id/8000/
    S->>P: relay over a MessagePort
    P->>G: HTTP request over vsock
    G-->>P: status, headers, body
    P-->>S: head, chunks, end
    S-->>F: streamed Response
```

Root-relative subresource requests of preview documents are relayed the same
way, so multi-page sites with relative links work without URL rewriting.
WebSockets are out of MVP scope (previews serve static files / `python3 -m
http.server` only).

## Error handling

- `BootError` and setup failures set `status.error` and render in the launch
  panel with a retry.
- Mission validation wraps each check; a crashed check becomes a failure
  line, never an unhandled rejection.
- Storage writes tolerate a missing/closed IndexedDB (progress load falls back
  to empty).

## Testing pyramid

| Layer | What | Where |
| --- | --- | --- |
| Unit | content schemas, mission strategies (stub runtime), runtime lifecycle (mocked SDK) | `tests/unit/` (Vitest) |
| E2E | real kernel boot → `uname -a` → file → reload → persistence → mission validation → reset → wiped | `tests/e2e/` (Playwright, real Chromium) |

Mocks exist only in unit tests; the e2e suite runs the actual WebAssembly
kernel and fails if a required browser capability is missing.
