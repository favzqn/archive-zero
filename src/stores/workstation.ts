import { create } from "zustand";
import type { RuntimeStatus } from "@/features/runtime/runtime-types";

/* Workstation UI state (client-only). Runtime instances live in the runtime
   manager; this store mirrors status + mission progress for the panels. */

export interface ValidationUi {
  kind: "ok" | "fail";
  text: string;
}

interface WorkstationState {
  status: RuntimeStatus;
  completedMissions: string[];
  activeMissionId: string | null;
  hintsShown: Record<string, number>;
  checking: boolean;
  validation: ValidationUi | null;
  /** Bumped to remount xterm after reset. */
  terminalKey: number;
  tab: "terminal" | "screen" | "preview";
  setStatus: (s: RuntimeStatus) => void;
  setCompleted: (list: string[]) => void;
  markCompleted: (missionId: string) => void;
  setActiveMission: (id: string | null) => void;
  showHint: (missionId: string, level: number) => void;
  setChecking: (b: boolean) => void;
  setValidation: (v: ValidationUi | null) => void;
  bumpTerminal: () => void;
  setTab: (t: "terminal" | "screen" | "preview") => void;
}

export const useWorkstation = create<WorkstationState>((set) => ({
  status: { state: "idle", message: "Not started" },
  completedMissions: [],
  activeMissionId: null,
  hintsShown: {},
  checking: false,
  validation: null,
  terminalKey: 0,
  tab: "terminal",
  setStatus: (status) => set({ status }),
  setCompleted: (completedMissions) => set({ completedMissions }),
  markCompleted: (missionId) =>
    set((s) =>
      s.completedMissions.includes(missionId)
        ? s
        : { completedMissions: [...s.completedMissions, missionId] },
    ),
  setActiveMission: (activeMissionId) => set({ activeMissionId, validation: null }),
  showHint: (missionId, level) =>
    set((s) => ({
      hintsShown: { ...s.hintsShown, [missionId]: Math.max(s.hintsShown[missionId] ?? 0, level) },
    })),
  setChecking: (checking) => set({ checking }),
  setValidation: (validation) => set({ validation }),
  bumpTerminal: () => set((s) => ({ terminalKey: s.terminalKey + 1 })),
  setTab: (tab) => set({ tab }),
}));
