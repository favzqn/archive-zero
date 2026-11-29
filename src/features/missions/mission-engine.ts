/* Mission validation against actual guest state (PRD §8.3, §9).
   Independent of React; every check runs through the runtime's execute(). */

import type { ExhibitRuntime } from "@/features/runtime/runtime-types";
import type { Mission, MissionValidation } from "@/types/models";

export interface MissionValidationResult {
  ok: boolean;
  failures: string[];
}

type CustomCheck = (
  rt: ExhibitRuntime,
  config: Record<string, unknown>,
) => Promise<{ ok: boolean; detail?: string }>;

/** Named custom checks (validation.type === "custom"). */
export const customChecks: Record<string, CustomCheck> = {
  // The guest's python http.server on 8000 must answer with the visitor's page.
  "preview-8000": async (rt) => {
    try {
      const res = await rt.fetchGuest("http://localhost:8000/");
      const body = await res.text();
      const ok = res.status === 200 && body.includes("<h1>");
      return { ok, detail: `GET / → ${res.status}${ok ? "" : " (expected 200 with an <h1>)"}` };
    } catch (e) {
      return {
        ok: false,
        detail: `No server answered on guest port 8000 (${(e as Error).message}). Start: cd ~/web && python3 -m http.server 8000 &`,
      };
    }
  },
  // Multi-page site: /site/ links to about.html and about.html exists.
  "mini-site": async (rt) => {
    try {
      const idx = await rt.fetchGuest("http://localhost:8000/site/");
      const idxBody = await idx.text();
      const about = await rt.fetchGuest("http://localhost:8000/site/about.html");
      const aboutBody = await about.text();
      const ok =
        idx.status === 200 &&
        about.status === 200 &&
        /href=["']about\.html["']/.test(idxBody) &&
        aboutBody.includes("</html>");
      return {
        ok,
        detail: `index ${idx.status} (link: ${/href=["']about\.html["']/.test(idxBody)}), about ${about.status}`,
      };
    } catch (e) {
      return { ok: false, detail: `Preview failed: ${(e as Error).message}` };
    }
  },
};

/** Count RGBA pixels matching pred. */
const countPixels = (
  data: Uint8ClampedArray,
  pred: (r: number, g: number, b: number) => boolean,
): number => {
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (pred(data[i], data[i + 1], data[i + 2])) n++;
  }
  return n;
};

/** Read frames with retries while X repaints (readFrame waits for fresh frames). */
async function frameCheck(
  rt: ExhibitRuntime,
  pred: (r: number, g: number, b: number) => boolean,
  threshold: number,
  label: string,
): Promise<{ ok: boolean; detail: string }> {
  let last = -1;
  for (let i = 0; i < 30; i++) {
    const f = await rt.readFrame();
    if (f) {
      last = countPixels(f.data, pred);
      if (last >= threshold) return { ok: true, detail: `${last} ${label}` };
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  // Diagnose: is the display server even running?
  let xState = "unknown";
  try {
    const p = await rt.execute("sh", ["-c", "pidof Xorg >/dev/null && echo up || echo down"]);
    xState = p.stdout.trim() || "unknown";
  } catch { /* runtime gone */ }
  return {
    ok: false,
    detail:
      last < 0
        ? `no frame from the guest display (X: ${xState})`
        : `${last} ${label}, need ${threshold} (X: ${xState})`,
  };
}

/** GUI custom checks (exhibit graphical-desktop): pixel-level guest state. */
const guiChecks: Record<string, CustomCheck> = {
  // X + a client window drawn: bright pixels on the black root.
  "x-display": (rt) =>
    frameCheck(rt, (r, g, b) => r + g + b > 60, 20000, "lit pixels"),
  // xsetroot -solid navy: blue-dominant root pixels.
  "x-root-color": (rt) =>
    frameCheck(rt, (r, g, b) => b > 90 && b > r + 40 && b > g + 20, 5000, "blue pixels"),
};

/** Shell-quote a string as a POSIX single-quoted literal. */
const shq = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

async function runCheck(
  rt: ExhibitRuntime,
  v: MissionValidation,
): Promise<{ ok: boolean; detail?: string }> {
  switch (v.type) {
    case "file": {
      const { path, contains, absent } = v.configuration;
      const expr = absent
        ? `test ! -e ${shq(path)}`
        : contains !== undefined
          ? `test -f ${shq(path)} && grep -qF -- ${shq(contains)} ${shq(path)}`
          : `test -e ${shq(path)}`;
      const r = await rt.execute("sh", ["-c", expr]);
      return {
        ok: r.exitCode === 0,
        detail:
          r.exitCode === 0
            ? undefined
            : absent
              ? `${path} should not exist`
              : contains !== undefined
                ? `${path} missing or does not contain ${JSON.stringify(contains)}`
                : `${path} does not exist`,
      };
    }
    case "command": {
      const { command, args, exitCode } = v.configuration;
      const r = await rt.execute(command, args);
      return {
        ok: r.exitCode === exitCode,
        detail:
          r.exitCode === exitCode
            ? undefined
            : `${command} ${args.join(" ")} → exit ${r.exitCode}, expected ${exitCode}${r.stderr ? ` (${r.stderr.slice(0, 200)})` : ""}`,
      };
    }
    case "output": {
      const { command, args, pattern, regex } = v.configuration;
      const r = await rt.execute(command, args);
      const haystack = `${r.stdout}\n${r.stderr}`;
      let matched: boolean;
      try {
        matched = regex ? new RegExp(pattern, "m").test(haystack) : haystack.includes(pattern);
      } catch {
        matched = false;
      }
      return {
        ok: r.exitCode === 0 && matched,
        detail:
          r.exitCode === 0 && matched
            ? undefined
            : r.exitCode !== 0
              ? `${command} exited ${r.exitCode}`
              : `output does not match ${JSON.stringify(pattern)}`,
      };
    }
    case "script": {
      const { path, exitCode } = v.configuration;
      const r = await rt.execute(path, []);
      return {
        ok: r.exitCode === exitCode,
        detail: r.exitCode === exitCode ? undefined : `${path} exited ${r.exitCode}, expected ${exitCode} (is it executable?)`,
      };
    }
    case "custom": {
      const fn = customChecks[v.configuration.check] ?? guiChecks[v.configuration.check];
      if (!fn) return { ok: false, detail: `Unknown check "${v.configuration.check}"` };
      const r = await fn(rt, v.configuration);
      return { ok: r.ok, detail: r.detail };
    }
  }
}

/** Run every validation for a mission against the live guest. */
export async function validateMission(
  rt: ExhibitRuntime,
  mission: Mission,
): Promise<MissionValidationResult> {
  const failures: string[] = [];
  for (const v of mission.validation) {
    try {
      const r = await runCheck(rt, v);
      if (!r.ok) failures.push(r.detail ?? `${v.type} check failed`);
    } catch (e) {
      failures.push(`check error: ${(e as Error).message}`);
    }
  }
  return { ok: failures.length === 0, failures };
}
