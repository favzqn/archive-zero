import { idbGet, idbPut, STORE_PROGRESS } from "./idb";
import type { VisitorProgress } from "@/types/models";

/* Visitor progress persistence (PRD §10): mission completion lives in IndexedDB,
   separate from the guest filesystem (the unkernel data disk). */

export async function loadProgress(exhibitId: string): Promise<VisitorProgress | null> {
  try {
    return (await idbGet<VisitorProgress>(STORE_PROGRESS, exhibitId)) ?? null;
  } catch {
    return null;
  }
}

export async function saveProgress(p: VisitorProgress): Promise<void> {
  await idbPut(STORE_PROGRESS, p.exhibitId, p);
}

/** Create-or-update the progress record on exhibit open. */
export async function touchProgress(
  exhibitId: string,
  environmentId: string,
): Promise<VisitorProgress> {
  const now = Date.now();
  const existing = await loadProgress(exhibitId);
  const next: VisitorProgress = existing
    ? { ...existing, lastVisitedAt: now, environmentId }
    : {
        exhibitId,
        completedMissions: [],
        startedAt: now,
        lastVisitedAt: now,
        totalTimeSpentSeconds: 0,
        environmentId,
      };
  await saveProgress(next);
  return next;
}

/** Mark a mission complete (idempotent). */
export async function completeMission(
  exhibitId: string,
  missionId: string,
  environmentId: string,
): Promise<VisitorProgress> {
  const now = Date.now();
  const existing = (await loadProgress(exhibitId)) ?? {
    exhibitId,
    completedMissions: [],
    startedAt: now,
    lastVisitedAt: now,
    totalTimeSpentSeconds: 0,
    environmentId,
  };
  const completedMissions = existing.completedMissions.includes(missionId)
    ? existing.completedMissions
    : [...existing.completedMissions, missionId];
  const next: VisitorProgress = {
    ...existing,
    completedMissions,
    currentMissionId: missionId,
    lastVisitedAt: now,
    environmentId,
  };
  await saveProgress(next);
  return next;
}

/** Clear mission progress (used by environment reset when the visitor asks). */
export async function clearProgress(exhibitId: string): Promise<void> {
  const { idbDelete } = await import("./idb");
  await idbDelete(STORE_PROGRESS, exhibitId);
}
