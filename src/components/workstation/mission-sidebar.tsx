"use client";

import type { Exhibit } from "@/types/models";
import type { ExhibitRuntime } from "@/features/runtime/runtime-types";
import { useWorkstation } from "@/stores/workstation";

/* Left sidebar: exhibit identity, mission navigation, environment status. */

export function MissionSidebar({ exhibit, rt }: { exhibit: Exhibit; rt: ExhibitRuntime }) {
  const status = useWorkstation((s) => s.status);
  const completed = useWorkstation((s) => s.completedMissions);
  const activeMissionId = useWorkstation((s) => s.activeMissionId);
  const setActiveMission = useWorkstation((s) => s.setActiveMission);

  const stats = status.state === "ready" || status.state === "running" ? rt.getStats() : null;

  return (
    <aside className="flex min-h-0 flex-col overflow-y-auto bg-surface" aria-label="Missions">
      <div className="border-b border-line p-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted">Exhibit</p>
        <h2 className="mt-1 font-display text-xl text-foreground">{exhibit.title}</h2>
        <p className="mt-1 font-mono text-[11px] text-muted">{exhibit.period}</p>
        <p className="mt-3 font-mono text-[11px] text-muted">
          Progress:{" "}
          <span className="text-gold">
            {completed.length}/{exhibit.missions.length}
          </span>{" "}
          missions
        </p>
        <div className="mt-2 h-1 bg-line" aria-hidden>
          <div
            className="h-1 bg-gold transition-all"
            style={{
              width: `${exhibit.missions.length ? (completed.length / exhibit.missions.length) * 100 : 0}%`,
            }}
          />
        </div>
      </div>

      <nav className="flex-1 p-2" aria-label="Mission list">
        <ol className="space-y-1">
          {exhibit.missions.map((m, i) => {
            const done = completed.includes(m.id);
            const active = m.id === activeMissionId;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setActiveMission(m.id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex w-full items-start gap-2 border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-gold/60 bg-background"
                      : "border-transparent hover:border-line hover:bg-background/60"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 font-mono text-[10px] ${done ? "text-unix" : "text-muted"}`}
                  >
                    {done ? "✓" : String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-foreground">{m.title}</span>
                    <span className="mt-0.5 block font-mono text-[10px] text-muted">
                      {m.difficulty} · {m.estimatedMinutes} min
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="border-t border-line p-4 font-mono text-[11px] text-muted">
        <p className="flex items-center justify-between">
          <span>environment</span>
          <span
            className={
              status.state === "ready" || status.state === "running" ? "text-unix" : "text-muted"
            }
          >
            {status.state}
          </span>
        </p>
        {stats && (
          <>
            <p className="mt-1 flex items-center justify-between">
              <span>memory</span>
              <span className="text-foreground">{stats.memoryMiB} MiB</span>
            </p>
            <p className="mt-1 flex items-center justify-between">
              <span>syscalls</span>
              <span className="text-foreground">{stats.switches}</span>
            </p>
            <p className="mt-1 flex items-center justify-between">
              <span>disk reads</span>
              <span className="text-foreground">{stats.blockReads}</span>
            </p>
          </>
        )}
        <p className="mt-2 leading-relaxed text-muted/70">
          disk: {exhibit.runtime.diskName}
          <br />
          net: {exhibit.runtime.networkEnabled ? "enabled" : "disabled"}
        </p>
      </div>
    </aside>
  );
}
