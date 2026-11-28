import { UnkernelRuntime } from "./unkernel-runtime";
import type { ExhibitRuntime } from "./runtime-types";

/* One runtime per exhibit slug (PRD §6.5 isolation). Module-level singleton so
   unmounted components can re-attach and React strict-mode double effects
   share one environment. */

const runtimes = new Map<string, ExhibitRuntime>();

export function getRuntime(slug: string): ExhibitRuntime {
  let rt = runtimes.get(slug);
  if (!rt) {
    rt = new UnkernelRuntime();
    runtimes.set(slug, rt);
  }
  return rt;
}

export function peekRuntime(slug: string): ExhibitRuntime | undefined {
  return runtimes.get(slug);
}
