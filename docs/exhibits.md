# Exhibits reference

Four MVP exhibits, all on Alpine 3.24.4 (Linux 7.3.4 aarch64 via Unkernel).
Content lives in `src/content/exhibits/*.ts` and is zod-validated at load.

## EXHIBIT 001 — The Unix Machine (`unix-machine`)

- **Era**: Unix (1969–1989 context) · **Difficulty**: beginner · **~40 min**
- **Runtime**: Alpine, 512 MiB, no packages (all tools are in the base image),
  data disk `az-unix-machine`
- **Setup**: generates `~/exhibit-04/app.log` (200 lines: five ERROR types with
  distinct frequencies plus WARN/INFO noise) and the four mission workspaces
- **Missions**
  1. `unix-001` Welcome to the Machine — record user/hostname/home in a file
  2. `unix-002` The Filesystem — copy/move through a directory tree (validates
     final location *and* absence of the original)
  3. `unix-003` Permissions — write, `chmod +x`, execute a script directly
     (execve requires the x bit)
  4. `unix-004` The Unix Philosophy — top-5 ERROR types via pipes; checks all
     five codes present *and* exactly five unique lines
  5. `unix-005` Processes — background `sleep`, record `$!`, kill, verify death
     via `kill -0` on the recorded PID
- **Completion**: 4 of 5 missions (PRD); UI reports progress continuously

## EXHIBIT 002 — The Mainframe Ledger (`mainframe-ledger`)

- **Era**: mainframe (1959–1987-inspired) · **Difficulty**: intermediate · **~50 min**
- **Runtime**: Alpine, 768 MiB, offline packages `gnucobol` + `gcc` (28 .apk
  files, ~64 MB, installed first boot), data disk `az-mainframe-ledger`
- **Environment deviation (documented)**: PRD suggests Debian; Debian's image
  (78 MB) lacks `cobc`/`gcc` too and is 19× larger. Alpine ships
  `gnucobol 3.2-r0` — same GnuCOBOL toolchain, offline install, far smaller image.
- **Setup** generates (fictional data only): `customers.txt` (fixed-width
  29-char records), `transactions.csv` (5 valid + 2 invalid rows),
  `batch.csv` (480 valid + 20 `XFER` rows), `corrupt.csv` (60 rows, five
  deliberately broken lines at 7/19/33/44/61)
- **Missions**
  1. First COBOL program (`cobc -x`, four divisions, `DISPLAY`)
  2. Fixed-width record processing (`FD`, sequential `READ`)
  3. Banking ledger — balances (10001 → 425000), `INVALID 2` summary
  4. Overnight batch — exact summary `SUMMARY OK=480 FAIL=20 CREDIT=8136000 DEBIT=8160000`
     (totals pre-computed from the generated data)
  5. Find the corruption — report broken lines as `L07 L19 L33 L44 L61`

## EXHIBIT 003 — The Birth of the Web (`birth-of-the-web`)

- **Era**: early web (1990–1995-inspired) · **Difficulty**: beginner · **~40 min**
- **Runtime**: Alpine, 512 MiB, offline packages `python3` + `curl` (32 .apk
  files, ~20 MB), data disk `az-birth-of-the-web`, no guest network
- **Setup**: creates `~/web` and `~/web/site`
- **Missions**
  1. First web page (raw HTML by hand)
  2. HTTP request — `python3 -m http.server 8000` + `curl -sI` →
     `headers.txt` must contain `HTTP/1.0 200` and `Content-type`
  3. First web server — **custom check `preview-8000`**: the app fetches
     `http://localhost:8000/` through `vm.fetch()` (vsock) and requires 200 + `<h1>`
  4. Protocol inspection — captured `404` + notes mentioning GET / Content-Type
  5. Mini website — **custom check `mini-site`**: `/site/` links to about.html,
     both pages served live
- **Preview**: workstation *Preview* tab → `/vm/<vmId>/8000/` → service worker
  relay → `vm.fetch()` → guest loopback

## EXHIBIT 004 — The Relational Model (`relational-model`)

- **Era**: The Data Age (1970–1990-inspired) · **Difficulty**: intermediate · **~40 min**
- **Runtime**: Alpine, 512 MiB, offline package `sqlite` (5 .apk files, ~2.5 MB),
  data disk `az-relational-model`, no guest network
- **Setup** generates `~/db/customers.csv` (5 fictional customers) and
  `~/db/orders.csv` (12 fictional orders; totals: 10001 = 37500, 10002 = 72700,
  10003 = 120000, 10004 = 23800, 10005 = 41000; grand total 295000)
- **Missions**
  1. `db-001` First query: create table, `.import` the CSV; validator runs
     `SELECT COUNT(*)` against the visitor's database and expects `^5$`
  2. `db-002` Schema and constraints: PRIMARY KEY / NOT NULL / CHECK; validator
     checks `.schema` for the clauses and probes that a `-1` balance insert exits 1
  3. `db-003` The join: `top-customers.sql` must contain `JOIN`; validator runs
     it and expects `ZENITH TEXTILES|120000`
  4. `db-004` Aggregates: `report.sql` must contain `GROUP BY`; validator runs
     it and expects `10001|37500` and `10003|120000`
  5. `db-005` Sales report: `sales.txt` must contain `TOTAL` and `295000`
- **Labeled as a modern recreation**: SQLite teaches Codd's model; it is not
  IBM System R

## EXHIBIT 005 — The Graphical Desktop (`graphical-desktop`)

- **Era**: The Personal Computer Age (1973–1995-inspired) · **Difficulty**: intermediate · **~45 min**
- **Runtime**: Alpine, 768 MiB, offline packages `xorg-server`,
  `xf86-video-fbdev`, `xf86-input-evdev`, `xterm`, `twm`, `xsetroot`
  (75 .apk files, **27 MB** after `--drop=llvm,spirv` removed mesa's 63 MB
  shader compiler, which never loads without GL clients), **install mode
  `extract`** (tar straight into `/`, bypassing apk's solver), data disk
  `az-graphical-desktop`, no guest network
- **Display**: every boot attaches an 800×600 framebuffer; the workstation's
  **Screen** tab renders `vm.readFrame()` to a canvas and routes DOM input to
  evdev while X holds the devices
- **Missions**
  1. `gui-001` Start X + xterm → custom check `x-display` (≥20000 lit pixels,
     with repaint retries)
  2. `gui-002` Type a command inside the GUI xterm → file `~/gui/typed.txt`
     proves the evdev input path
  3. `gui-003` Start twm → `pidof twm` exits 0
  4. `gui-004` Second xterm window → `pidof xterm | wc -w` ≥ 2
  5. `gui-005` `xsetroot -solid navy` → custom check `x-root-color`
     (≥5000 blue-dominant pixels)
- **Feasibility proven** with `scripts/probe-x11.mjs` (kept): boots Alpine in
  Node, installs the X closure, dumps the framebuffer to a PNG

## Validation strategies

| Type | Mechanism |
| --- | --- |
| `file` | `test -e/-f` and/or `grep -qF` through `vm.exec`; `absent: true` inverts |
| `command` | exit-code equality (e.g. guard scripts) |
| `output` | exit 0 + substring or regex match on stdout+stderr |
| `script` | executed directly by path (requires execute permission) |
| `custom` | named check in `mission-engine.ts` (`preview-8000`, `mini-site`, `x-display`, `x-root-color`) |

```mermaid
flowchart LR
    A[Check mission] --> B[validateMission]
    B --> C{validation strategy}
    C -->|file| D["test -f, grep -qF"]
    C -->|command| E[compare exit code]
    C -->|output| F[match stdout]
    C -->|script| G[execute by path]
    C -->|custom| H["vm.fetch, framebuffer pixels"]
    D --> I{every check passes}
    E --> I
    F --> I
    G --> I
    H --> I
    I -->|yes| J[Mark complete in IndexedDB]
    I -->|no| K[Report the failing checks]
```

All checks run against the live guest; failures report which check failed and
why. Hints are progressive (level 1, 2) and cost nothing.
