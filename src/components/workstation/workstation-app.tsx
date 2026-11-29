"use client";

/* Workstation orchestrator: owns the runtime lifecycle, mission validation,
   progress persistence and panel layout (PRD §4.5). */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import type { Exhibit, Mission } from "@/types/models";
import { getRuntime } from "@/features/runtime/runtime-manager";
import { buildExhibitMounts } from "@/features/runtime/exhibit-mounts";
import { validateMission } from "@/features/missions/mission-engine";
import {
  completeMission,
  loadProgress,
  touchProgress,
} from "@/features/persistence/progress-store";
import { attachPreview } from "@/features/preview/preview-relay";
import { useWorkstation } from "@/stores/workstation";
import { TerminalPanel } from "./terminal-panel";
import { MissionSidebar } from "./mission-sidebar";
import { ContextPanel } from "./context-panel";
import { PreviewPanel } from "./preview-panel";
import { ScreenPanel } from "./screen-panel";

const BUSY_STATES = new Set(["checking", "downloading", "booting", "initializing"]);

function WorkstationInner({ exhibit }: { exhibit: Exhibit }) {
  const rt = useMemo(() => getRuntime(exhibit.slug), [exhibit.slug]);
  const store = useWorkstation();
  const {
    status,
    setStatus,
    setCompleted,
    markCompleted,
    setActiveMission,
    setChecking,
    setValidation,
    terminalKey,
    bumpTerminal,
    tab,
    setTab,
    checking,
  } = store;

  const searchParams = useSearchParams();
  const [launching, setLaunching] = useState(false);

  // Runtime status subscription (covers a runtime booted on a previous visit).
  useEffect(() => {
    setStatus(rt.getStatus());
    const unsub = rt.onStatus(setStatus);
    // Best-effort flush of guest writes when the tab goes away (the data disk
    // commits on fsync / every ~5 s; the Save button flushes immediately).
    const flush = () => {
      void rt.sync().catch(() => {});
    };
    window.addEventListener("pagehide", flush);
    return () => {
      unsub();
      window.removeEventListener("pagehide", flush);
    };
  }, [rt, setStatus]);

  // Load progress, remember the visit, pick the active mission.
  useEffect(() => {
    let mounted = true;
    void (async () => {
      const p = await loadProgress(exhibit.id);
      if (!mounted) return;
      if (p) setCompleted(p.completedMissions);
      const touched = await touchProgress(exhibit.id, exhibit.runtime.diskName);
      if (!mounted) return;
      const fromUrl = searchParams.get("mission");
      const firstUnfinished =
        touched.currentMissionId ??
        exhibit.missions.find((m) => !touched.completedMissions.includes(m.id))?.id ??
        exhibit.missions[0]?.id ??
        null;
      const wanted =
        fromUrl && exhibit.missions.some((m) => m.id === fromUrl) ? fromUrl : firstUnfinished;
      setActiveMission(wanted);
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exhibit.id]);

  const launch = useCallback(async () => {
    const s = rt.getStatus().state;
    if (launching || (s !== "idle" && s !== "stopped" && s !== "error")) return;
    setLaunching(true);
    setValidation(null);
    try {
      const mounts = await buildExhibitMounts(exhibit);
      await rt.boot({
        diskName: exhibit.runtime.diskName,
        memoryMb: exhibit.runtime.memoryMb,
        distroUrl: "/distro/alpine.erofs",
        mounts,
        installMode: exhibit.runtime.installMode,
        setupScript: exhibit.runtime.setupScript,
        setupMarker: `/home/user/.az-setup-${exhibit.slug}`,
      });
      attachPreview({ fetch: (input, init) => rt.fetchGuest(String(input), init) });
    } catch {
      // status already carries the error
    } finally {
      setLaunching(false);
    }
  }, [exhibit, launching, rt, setValidation]);

  const save = useCallback(async () => {
    try {
      await rt.sync();
    } catch { /* status shows the error */ }
  }, [rt]);

  const reset = useCallback(async () => {
    try {
      await rt.reset();
      bumpTerminal();
      setTab("terminal");
      setValidation(null);
    } catch { /* status shows the error */ }
  }, [rt, bumpTerminal, setTab, setValidation]);

  const checkMission = useCallback(
    async (mission: Mission) => {
      if (checking) return;
      setChecking(true);
      setValidation(null);
      try {
        const result = await validateMission(rt, mission);
        if (result.ok) {
          markCompleted(mission.id);
          await completeMission(exhibit.id, mission.id, exhibit.runtime.diskName);
          setValidation({ kind: "ok", text: mission.completionMessage });
        } else {
          setValidation({
            kind: "fail",
            text: `Not yet. Checked against the live guest:\n• ${result.failures.join("\n• ")}`,
          });
        }
      } catch (e) {
        setValidation({
          kind: "fail",
          text: `Validation could not run: ${e instanceof Error ? e.message : String(e)}`,
        });
      } finally {
        setChecking(false);
      }
    },
    [checking, exhibit.id, exhibit.runtime.diskName, markCompleted, rt, setChecking, setValidation],
  );

  const busy = BUSY_STATES.has(status.state);
  const showTerminal =
    status.state === "ready" ||
    status.state === "running" ||
    status.state === "syncing" ||
    status.state === "stopping";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* Workstation chrome */}
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-line px-4">
        <Link
          href={`/exhibits/${exhibit.slug}`}
          className="font-mono text-xs text-muted hover:text-gold"
        >
          ← {exhibit.title}
        </Link>
        <span className="hidden font-mono text-[10px] text-muted sm:inline">
          workstation
        </span>
        <div className="ml-auto flex items-center gap-2 font-mono text-[11px]" role="status" aria-live="polite">
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${
              status.state === "ready" || status.state === "running"
                ? "bg-unix"
                : status.state === "error"
                  ? "bg-danger"
                  : busy
                    ? "bg-gold"
                    : "bg-muted"
            }`}
          />
          <span className="text-muted">{status.message}</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void save()}
            disabled={!showTerminal}
            className="border border-line px-3 py-1.5 font-mono text-[11px] text-foreground transition-colors hover:border-muted disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => void reset()}
            disabled={status.state === "idle" || status.state === "stopping"}
            className="border border-line px-3 py-1.5 font-mono text-[11px] text-danger transition-colors hover:border-danger disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </header>

      {/* Three-panel layout */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)_340px]">
        <MissionSidebar exhibit={exhibit} rt={rt} />
        <main className="flex min-h-0 flex-col border-x border-line">
          {/* Tabs */}
          <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-2">
            <button
              type="button"
              onClick={() => setTab("terminal")}
              className={`px-3 py-1.5 font-mono text-[11px] ${
                tab === "terminal"
                  ? "border-b-2 border-gold text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Terminal
            </button>
            <button
              type="button"
              onClick={() => setTab("screen")}
              className={`px-3 py-1.5 font-mono text-[11px] ${
                tab === "screen"
                  ? "border-b-2 border-gold text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Screen
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`px-3 py-1.5 font-mono text-[11px] ${
                tab === "preview"
                  ? "border-b-2 border-gold text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Preview
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            {tab === "terminal" ? (
              showTerminal ? (
                <TerminalPanel key={terminalKey} runtime={rt} />
              ) : busy ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
                  <p className="font-mono text-xs text-gold">
                    {status.state}
                  </p>
                  <p className="text-sm text-muted">{status.message}</p>
                  {status.download?.total ? (
                    <div
                      className="h-1 w-64 bg-line"
                      role="progressbar"
                      aria-valuenow={Math.round(
                        (status.download.loaded / status.download.total) * 100,
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-1 bg-gold transition-all"
                        style={{
                          width: `${Math.min(100, (status.download.loaded / status.download.total) * 100)}%`,
                        }}
                      />
                    </div>
                  ) : null}
                  <p className="font-mono text-[11px] text-muted/70">
                    Real byte counts from the kernel, no estimates.
                  </p>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-6 px-10 text-center">
                  <h2 className="font-display text-3xl text-foreground">
                    {status.state === "error" ? "Environment failed to start" : "Ready to launch"}
                  </h2>
                  <p className="max-w-md text-sm leading-relaxed text-muted">
                    {status.state === "error"
                      ? status.error
                      : `${exhibit.description} The environment boots a real Linux kernel and keeps your files across reloads.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => void launch()}
                    disabled={launching}
                    className="border border-gold bg-gold px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
                    data-testid="launch-environment"
                  >
                    {status.state === "error" ? "Try again" : "Launch environment"}
                  </button>
                  <p className="font-mono text-[11px] text-muted/70">
                    Runs entirely in this tab · guest network disabled · reset anytime
                  </p>
                </div>
              )
            ) : tab === "screen" ? (
              <ScreenPanel runtime={rt} ready={showTerminal} />
            ) : (
              <PreviewPanel ready={showTerminal} />
            )}
          </div>
        </main>
        <ContextPanel exhibit={exhibit} onCheck={checkMission} />
      </div>
    </div>
  );
}

export function WorkstationApp({ exhibit }: { exhibit: Exhibit }) {
  return (
    <Suspense fallback={null}>
      <WorkstationInner exhibit={exhibit} />
    </Suspense>
  );
}

