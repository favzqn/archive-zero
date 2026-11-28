import type { Exhibit } from "@/types/models";

/** Build the /mnt/exhibit object tree delivered over 9p: the first-boot setup
   script plus pre-fetched offline .apk packages (see scripts/fetch-apks.mjs).
   Plain data only — structured-cloneable into the kernel worker. */
export async function buildExhibitMounts(
  exhibit: Exhibit,
): Promise<Record<string, unknown> | undefined> {
  const { packages, setupScript } = exhibit.runtime;
  if (!packages.length && !setupScript) return undefined;

  const tree: Record<string, unknown> = {};
  if (setupScript) tree["setup.sh"] = setupScript;

  if (packages.length) {
    const base = `/exhibits/${exhibit.slug}/apks`;
    const idxRes = await fetch(`${base}/index.json`);
    if (!idxRes.ok) {
      throw new Error(
        `Offline packages for "${exhibit.slug}" are missing (${idxRes.status}). ` +
          `Run: npm run prepare:apks`,
      );
    }
    const idx = (await idxRes.json()) as { files: string[] };
    const apks: Record<string, Uint8Array> = {};
    for (const file of idx.files) {
      const res = await fetch(`${base}/${file}`);
      if (!res.ok) throw new Error(`Failed to fetch package ${file}: ${res.status}`);
      apks[file] = new Uint8Array(await res.arrayBuffer());
    }
    tree["apks"] = apks;
  }

  const mounts: Record<string, unknown> = { "/mnt/exhibit": tree };
  return mounts;
}
