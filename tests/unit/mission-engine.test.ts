import { describe, expect, it } from "vitest";
import { validateMission } from "@/features/missions/mission-engine";
import type { ExhibitRuntime, CommandResult } from "@/features/runtime/runtime-types";
import type { Mission } from "@/types/models";

/* Mission validation against a stub runtime — proves each strategy's logic
   without a kernel (the real integration runs in Playwright). */

interface StubFile {
  exists: boolean;
  content?: string;
}

function stubRuntime(
  files: Record<string, StubFile> = {},
  outputs: Record<string, CommandResult> = {},
): ExhibitRuntime {
  const run = (command: string, args: string[]): CommandResult => {
    const script = args[0] === "-c" ? (args[1] ?? "") : "";
    const fileTest =
      /^test (! -e|-e|-f) '([^']+)'(?: && grep -qF -- '([^']+)' '([^']+)')?$/.exec(script.trim());
    if (fileTest) {
      const [, op, path, contains] = fileTest;
      const target = files[path];
      if (op === "! -e") return { stdout: "", stderr: "", exitCode: target ? 1 : 0 };
      if (!target?.exists) return { stdout: "", stderr: "", exitCode: 1 };
      if (contains !== undefined && !(target.content ?? "").includes(contains)) {
        return { stdout: "", stderr: "", exitCode: 1 };
      }
      return { stdout: "", stderr: "", exitCode: 0 };
    }
    const key = `${command} ${args.join(" ")}`;
    if (outputs[key]) return outputs[key];
    return { stdout: "", stderr: "", exitCode: 0 };
  };
  return {
    boot: async () => {},
    execute: async (command, args = []) => run(command, args),
    writeInput: () => {},
    onOutput: () => () => {},
    resize: () => {},
    sync: async () => {},
    getStats: () => null,
    stop: async () => {},
    reset: async () => {},
    getStatus: () => ({ state: "ready", message: "ready" }),
    onStatus: () => () => {},
    fetchGuest: async () => new Response("", { status: 404 }),
    readFrame: async () => null,
    inputOpen: () => false,
    sendDomKey: () => {},
    sendDomButton: () => {},
    sendPointerTo: () => {},
    sendWheel: () => {},
    releaseInput: () => {},
  };
}

const baseMission: Mission = {
  id: "t-1",
  title: "Test",
  description: "d",
  difficulty: "beginner",
  estimatedMinutes: 1,
  instructions: ["i"],
  learningObjectives: ["o"],
  hints: [{ level: 1, content: "h" }],
  validation: [],
  completionMessage: "done",
};

describe("validateMission", () => {
  it("passes file-exists checks", async () => {
    const rt = stubRuntime({ "/a.txt": { exists: true } });
    const m = {
      ...baseMission,
      validation: [{ type: "file" as const, configuration: { path: "/a.txt", absent: false } }],
    };
    expect((await validateMission(rt, m)).ok).toBe(true);
  });

  it("fails file-exists when missing, passes absent when missing", async () => {
    const rt = stubRuntime({});
    const missing = {
      ...baseMission,
      validation: [{ type: "file" as const, configuration: { path: "/x", absent: false } }],
    };
    const absent = {
      ...baseMission,
      validation: [{ type: "file" as const, configuration: { path: "/x", absent: true } }],
    };
    expect((await validateMission(rt, missing)).ok).toBe(false);
    expect((await validateMission(rt, absent)).ok).toBe(true);
  });

  it("checks file contents", async () => {
    const rt = stubRuntime({ "/n.txt": { exists: true, content: "hello unkernel" } });
    const ok = {
      ...baseMission,
      validation: [
        { type: "file" as const, configuration: { path: "/n.txt", contains: "unkernel", absent: false } },
      ],
    };
    const bad = {
      ...baseMission,
      validation: [
        { type: "file" as const, configuration: { path: "/n.txt", contains: "missing", absent: false } },
      ],
    };
    expect((await validateMission(rt, ok)).ok).toBe(true);
    expect((await validateMission(rt, bad)).ok).toBe(false);
  });

  it("checks command exit codes", async () => {
    const rt = stubRuntime({}, { "sh -c false": { stdout: "", stderr: "", exitCode: 1 } });
    const pass = {
      ...baseMission,
      validation: [
        { type: "command" as const, configuration: { command: "sh", args: ["-c", "true"], exitCode: 0 } },
      ],
    };
    const fail = {
      ...baseMission,
      validation: [
        { type: "command" as const, configuration: { command: "sh", args: ["-c", "false"], exitCode: 0 } },
      ],
    };
    expect((await validateMission(rt, pass)).ok).toBe(true);
    expect((await validateMission(rt, fail)).ok).toBe(false);
  });

  it("matches output as substring and regex", async () => {
    const rt = stubRuntime(
      {},
      {
        "sh -c echo": { stdout: "line1\nline2\n", stderr: "", exitCode: 0 },
        "sh -c bad": { stdout: "nope", stderr: "", exitCode: 0 },
      },
    );
    const sub = {
      ...baseMission,
      validation: [
        { type: "output" as const, configuration: { command: "sh", args: ["-c", "echo"], pattern: "line2", regex: false } },
      ],
    };
    const re = {
      ...baseMission,
      validation: [
        { type: "output" as const, configuration: { command: "sh", args: ["-c", "echo"], pattern: "^line1$", regex: true } },
      ],
    };
    const miss = {
      ...baseMission,
      validation: [
        { type: "output" as const, configuration: { command: "sh", args: ["-c", "bad"], pattern: "line1", regex: false } },
      ],
    };
    expect((await validateMission(rt, sub)).ok).toBe(true);
    expect((await validateMission(rt, re)).ok).toBe(true);
    expect((await validateMission(rt, miss)).ok).toBe(false);
  });

  it("rejects unknown custom checks", async () => {
    const rt = stubRuntime();
    const custom = {
      ...baseMission,
      validation: [{ type: "custom" as const, configuration: { check: "no-such-check" } }],
    };
    const result = await validateMission(rt, custom);
    expect(result.ok).toBe(false);
    expect(result.failures[0]).toContain("Unknown check");
  });

  it("aggregates multiple validation checks", async () => {
    const rt = stubRuntime({ "/ok": { exists: true } });
    const m = {
      ...baseMission,
      validation: [
        { type: "file" as const, configuration: { path: "/ok", absent: false } },
        { type: "file" as const, configuration: { path: "/nope", absent: false } },
      ],
    };
    const r = await validateMission(rt, m);
    expect(r.ok).toBe(false);
    expect(r.failures).toHaveLength(1);
  });
});
