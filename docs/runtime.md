# Runtime operations

How the Linux execution engine behaves in ARCHIVE.ZERO. Design details live in
[architecture.md](architecture.md); verified SDK capabilities in
[unkernel-integration-research.md](unkernel-integration-research.md).

## Launch

1. Visitor presses **Launch environment** on `/exhibits/<slug>/workstation`.
2. `checkSupport()` — JSPI/WebAssembly/BigInt. Failure renders the SDK's own
   explanation with a retry.
3. Exhibit fixtures are fetched from `public/exhibits/<slug>/` (setup script +
   offline `.apk` files) and staged as a plain object tree.
4. `createKernel({ worker: true, distro: "/distro/alpine.erofs", disks:
   [{ kind: "data", template: "bundled", name: "az-<slug>" }], mounts })`.
5. First boot only: `apk add --no-network …` (root) → `setup.sh` (user
   `user`, so `$HOME=/home/user`) → marker `~/.az-setup-<slug>`.
6. Status → `ready`; the terminal replays console output since boot.

Target: first launch well under 10 s after assets are cached (kernel ~11 MB,
distro 4 MB read lazily with Range requests). Real byte progress is shown while
downloading; there are no fabricated percentages.

## During use

- **Terminal** — xterm.js ↔ console (`vm.output` replay, `vm.write`,
  `vm.resize` on fit). Output history is capped at 1 MiB.
- **Validation** — mission checks run `vm.exec()` probes; they never type into
  the visitor's terminal.
- **Preview** — `/vm/<vmId>/8000/*` requests are relayed by `public/vm-sw.js`
  to the page, which answers with `vm.fetch()` against the guest loopback.
- **Save** — explicit `vm.sync()` (also attempted on `pagehide`). The data disk
  also commits on guest fsync / ext4's ~5 s journal cadence.

## Reset

`stop()` (graceful `poweroff`, 4 s race, then `stop()`) →
`resetDataDisk({ name: "az-<slug>" })` → status `idle`. The next launch boots a
clean machine. **Mission progress is not touched** — it lives in a separate
IndexedDB store by design.

## Isolation

| Exhibit | Data disk (IndexedDB) | Fixtures |
| --- | --- | --- |
| unix-machine | `kwdisk:az-unix-machine-v1` | `~/exhibit-01…05`, generated log |
| mainframe-ledger | `kwdisk:az-mainframe-ledger-v1` | `~/cobol/*` datasets |
| birth-of-the-web | `kwdisk:az-birth-of-the-web-v1` | `~/web`, `~/web/site` |

One kernel per tab per exhibit; the runtime manager reuses the instance across
remounts and rejects duplicate boots.

## Known limitations

- Worker mode is experimental in the SDK; an inline fallback exists (logged).
- No live memory snapshots / process serialization (excluded from MVP).
- Guest networking is off; no outbound internet from exhibits.
- `stop()` without `poweroff` is abrupt — the UI always powers off first.
- Data written moments before a hard tab kill may not be committed; use
  **Save** before reloading immediately after critical work.
- Preview bridge serves HTTP only (no WebSockets) — fine for static sites and
  `python3 -m http.server`.
