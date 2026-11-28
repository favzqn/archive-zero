#!/usr/bin/env node
/* Download the pinned Alpine distro image into public/distro/ for browser use.
   GitHub release assets are not CORS-enabled, so the app must host the image
   same-origin (docs/unkernel-integration-research.md). Verifies size + SHA-256
   against the release's distros.json. Idempotent. */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TAG = process.env.UNKERNEL_TAG ?? "v0.2.0-261127-3b71fa5";
const BASE = `https://github.com/pithings/unkernel/releases/download/${TAG}/`;
const OUT_DIR = join(ROOT, "public", "distro");
const DISTRO = "alpine.erofs";

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const out = join(OUT_DIR, DISTRO);

  const indexRes = await fetch(`${BASE}distros.json`);
  if (!indexRes.ok) throw new Error(`distros.json: ${indexRes.status}`);
  const index = await indexRes.json();
  const entry = index.distros.find((d) => d.name === "alpine");
  if (!entry) throw new Error("alpine not in distros.json");

  try {
    const s = await stat(out);
    if (s.size === entry.size) {
      const hash = createHash("sha256").update(await readFile(out)).digest("hex");
      if (hash === entry.sha256) {
        console.log(`distro up to date: public/distro/${DISTRO} (${entry.size} bytes)`);
        return;
      }
    }
  } catch { /* not downloaded yet */ }

  console.log(`downloading ${BASE}${DISTRO} …`);
  const res = await fetch(`${BASE}${DISTRO}`);
  if (!res.ok) throw new Error(`${DISTRO}: ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== entry.size || hash !== entry.sha256) {
    throw new Error(`checksum mismatch: got ${bytes.length} bytes sha256=${hash}`);
  }
  await writeFile(out, bytes);
  console.log(`wrote public/distro/${DISTRO} (${bytes.length} bytes, sha256 ok)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
