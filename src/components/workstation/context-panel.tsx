"use client";

import type { Exhibit, Mission } from "@/types/models";
import { useWorkstation } from "@/stores/workstation";

/* Right panel: mission instructions, objectives, progressive hints, validation. */

interface Props {
  exhibit: Exhibit;
  onCheck: (mission: Mission) => Promise<void>;
}

export function ContextPanel({ exhibit, onCheck }: Props) {
  const activeMissionId = useWorkstation((s) => s.activeMissionId);
  const completed = useWorkstation((s) => s.completedMissions);
  const hintsShown = useWorkstation((s) => s.hintsShown);
  const showHint = useWorkstation((s) => s.showHint);
  const checking = useWorkstation((s) => s.checking);
  const validation = useWorkstation((s) => s.validation);
  const setActiveMission = useWorkstation((s) => s.setActiveMission);
  const status = useWorkstation((s) => s.status);

  const mission = exhibit.missions.find((m) => m.id === activeMissionId);
  const canCheck =
    mission && (status.state === "ready" || status.state === "running") && !checking;

  if (!mission) {
    return (
      <aside className="overflow-y-auto bg-surface p-5" aria-label="Mission context">
        <p className="text-sm text-muted">Select a mission from the list.</p>
      </aside>
    );
  }

  const done = completed.includes(mission.id);
  const revealed = hintsShown[mission.id] ?? 0;
  const nextMission =
    exhibit.missions[exhibit.missions.findIndex((m) => m.id === mission.id) + 1];

  return (
    <aside className="overflow-y-auto bg-surface" aria-label="Mission context">
      <div className="border-b border-line p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="font-mono text-[10px] text-gold">
            {mission.difficulty} · ~{mission.estimatedMinutes} min
          </p>
          {done && (
            <span className="font-mono text-[10px] text-unix">
              ✓ done
            </span>
          )}
        </div>
        <h2 className="mt-2 font-display text-2xl leading-snug text-foreground">
          {mission.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{mission.description}</p>
      </div>

      <section className="border-b border-line p-5">
        <h3 className="font-mono text-[10px] text-muted">Instructions</h3>
        <ol className="mt-3 space-y-3">
          {mission.instructions.map((step, i) => (
            <li key={step.slice(0, 24)} className="flex gap-3 text-sm leading-relaxed text-muted">
              <span className="font-mono text-[11px] text-gold">{i + 1}.</span>
              <span>{renderInlineCode(step)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-b border-line p-5">
        <h3 className="font-mono text-[10px] text-muted">
          Learning objectives
        </h3>
        <ul className="mt-3 space-y-2">
          {mission.learningObjectives.map((o) => (
            <li key={o} className="flex gap-2 text-sm leading-relaxed text-muted">
              <span aria-hidden className="mt-2 h-1 w-3 shrink-0 bg-gold/70" />
              {o}
            </li>
          ))}
        </ul>
      </section>

      <section className="border-b border-line p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-[10px] text-muted">Hints</h3>
          {revealed < mission.hints.length && (
            <button
              type="button"
              onClick={() => showHint(mission.id, revealed + 1)}
              className="border border-line px-2.5 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-gold hover:text-gold"
            >
              Reveal hint {revealed + 1}
            </button>
          )}
        </div>
        {mission.hints.slice(0, revealed).map((h) => (
          <p
            key={h.level}
            className="mt-3 border-l-2 border-gold/60 bg-background px-3 py-2 text-sm leading-relaxed text-muted"
          >
            <span className="font-mono text-[10px] text-gold">Hint {h.level} · </span>
            {h.content}
          </p>
        ))}
        {revealed === 0 && (
          <p className="mt-3 text-xs text-muted/70">Try first. Hints cost nothing.</p>
        )}
      </section>

      <section className="p-5">
        <h3 className="font-mono text-[10px] text-muted">
          Completion check
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-muted/80">
          Validates against the live guest environment:{" "}
          {Array.from(new Set(mission.validation.map((v) => v.type))).join(", ")}.
        </p>
        <button
          type="button"
          onClick={() => void onCheck(mission)}
          disabled={!canCheck}
          data-testid="check-mission"
          className="mt-4 w-full border border-gold bg-gold px-4 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {checking ? "Checking the guest…" : done ? "Check again" : "Check mission"}
        </button>
        {!canCheck && (
          <p className="mt-2 font-mono text-[10px] text-muted/70">
            Launch the environment to validate.
          </p>
        )}

        {validation && (
          <div
            role="status"
            className={`mt-4 whitespace-pre-line border px-3 py-3 text-xs leading-relaxed ${
              validation.kind === "ok"
                ? "border-unix/60 bg-unix/10 text-unix"
                : "border-danger/60 bg-danger/10 text-danger"
            }`}
            data-testid="validation-result"
          >
            {validation.kind === "ok" ? "✓ Mission complete. " : ""}
            {validation.text}
          </div>
        )}

        {done && nextMission && (
          <button
            type="button"
            onClick={() => setActiveMission(nextMission.id)}
            className="mt-3 w-full border border-line px-4 py-2.5 text-sm text-foreground transition-colors hover:border-gold hover:text-gold"
          >
            Next: {nextMission.title} →
          </button>
        )}
        {done && !nextMission && (
          <p className="mt-4 text-sm leading-relaxed text-muted">
            All missions in this exhibit complete. You can still explore the
            environment freely, or reset for a clean machine.
          </p>
        )}
      </section>
    </aside>
  );
}

/** Render `code spans` inside instruction text. */
function renderInlineCode(text: string): React.ReactNode {
  const blocks = text.split(/(```[\s\S]*?```)/g);
  return blocks.map((block, i) => {
    if (block.startsWith("```") && block.endsWith("```") && block.length > 6) {
      const body = block.slice(3, -3).replace(/^[a-z]+\n/, "");
      return (
        <pre
          key={i}
          className="mt-2 overflow-x-auto border border-line bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground"
        >
          {body.trim()}
        </pre>
      );
    }
    const parts = block.split(/(`[^`]+`)/g);
    return (
      <span key={i}>
        {parts.map((part, j) =>
          part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
            <code
              key={j}
              className="border border-line bg-background px-1.5 py-0.5 font-mono text-[11px] text-gold"
            >
              {part.slice(1, -1)}
            </code>
          ) : (
            <span key={j}>{part}</span>
          ),
        )}
      </span>
    );
  });
}
