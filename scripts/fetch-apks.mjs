#!/usr/bin/env node
/* Fetch offline .apk packages for an exhibit: boots Alpine via unkernel (Node,
   with host networking), runs `apk fetch --recursive` inside the guest, and the
   files land through a host mount in public/exhibits/<slug>/apks/ together
   with index.json. The browser installs them offline (apk mode: `apk add
   --no-network`; extract mode: untar straight into /).
   Usage: node scripts/fetch-apks.mjs <slug> <pkg> [pkg...] [--drop=regex,regex]
   --drop deletes fetched files whose names match (e.g. llvm,spirv:63 MB of
   mesa's shader compiler, never loaded without GL clients). */
import { mkdir, readdir, writeFile, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createKernel, fetchDistro, directBackend, nodeFs } from "unkernel";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const dropArg = args.find((a) => a.startsWith("--drop="));
const drop = dropArg ? dropArg.slice("--drop=".length).split(",").filter(Boolean) : [];
const pkgs = args.filter((a) => !a.startsWith("--drop="));
const slug = pkgs.shift();
if (!slug || !pkgs.length) {
  console.error("usage: node scripts/fetch-apks.mjs <slug> <pkg> [pkg...] [--drop=regex,...]");
  process.exit(1);
}

const outDir = join(ROOT, "public", "exhibits", slug, "apks");
await mkdir(outDir, { recursive: true });
// Start clean: stale packages from an earlier run would ride along in index.json.
for (const f of await readdir(outDir)) {
  if (f.endsWith(".apk") || f === "index.json") await unlink(join(outDir, f));
}

const distro = await fetchDistro("alpine");
console.log(`booting ${distro} to fetch: ${pkgs.join(", ")}`);
const vm = await createKernel({
  distro,
  net: directBackend(),
  mounts: { "/mnt/apks": nodeFs(outDir) },
  log: () => {},
});
vm.onOutput((b) => process.stdout.write(b));

const sh = async (cmd) => {
  const { stdout, stderr, exitCode } = await vm.exec("sh", ["-c", cmd], { user: "root" });
  if (exitCode !== 0) throw new Error(`${cmd}\n${stdout}\n${stderr}`);
  return stdout;
};

await sh("/etc/kw-apk-enable"); // re-enable the community repo (gnucobol lives there)
// apk-tools 3: --recursive runs the solver, fetching the dependency closure.
await sh(`apk fetch --recursive --output /mnt/apks ${pkgs.join(" ")}`);
await vm.sync();

const files = (await readdir(outDir)).filter((f) => f.endsWith(".apk")).sort();
if (!files.length) throw new Error("no .apk files fetched");

// Drop optional heavies the exhibit never loads (see --drop).
const kept = [];
for (const f of files) {
  if (drop.some((re) => new RegExp(re, "i").test(f))) {
    await unlink(join(outDir, f));
    console.log(`dropped ${f}`);
  } else {
    kept.push(f);
  }
}
if (!kept.length) throw new Error("every fetched package was dropped");

// buildExhibitMounts expects { files: string[] }
await writeFile(join(outDir, "index.json"), JSON.stringify({ packages: pkgs, files: kept }, null, 2));
console.log(`wrote ${kept.length} packages to public/exhibits/${slug}/apks/`);

vm.write("poweroff\n");
await vm.exited;
