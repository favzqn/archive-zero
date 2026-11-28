#!/usr/bin/env node
/* Fetch offline .apk packages for an exhibit: boots Alpine via unkernel (Node,
   with host networking), runs `apk fetch --deps` inside the guest, and the
   files land through a host mount in public/exhibits/<slug>/apks/ together
   with index.json. The browser later installs them with
   `apk add --no-network` (no guest network at runtime).
   Usage: node scripts/fetch-apks.mjs <slug> <pkg> [pkg...] */
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createKernel, fetchDistro, directBackend, nodeFs } from "unkernel";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [slug, ...pkgs] = process.argv.slice(2);
if (!slug || !pkgs.length) {
  console.error("usage: node scripts/fetch-apks.mjs <slug> <pkg> [pkg...]");
  process.exit(1);
}

const outDir = join(ROOT, "public", "exhibits", slug, "apks");
await mkdir(outDir, { recursive: true });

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
// buildExhibitMounts expects { files: string[] }
await writeFile(join(outDir, "index.json"), JSON.stringify({ packages: pkgs, files }, null, 2));
console.log(`wrote ${files.length} packages to public/exhibits/${slug}/apks/`);

vm.write("poweroff\n");
await vm.exited;
