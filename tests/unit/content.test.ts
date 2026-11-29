import { describe, expect, it } from "vitest";
import { exhibits, exhibitBySlug } from "@/content/exhibits";
import { eras } from "@/content/eras";
import { timeline } from "@/content/timeline";
import { ExhibitSchema, MissionSchema } from "@/types/models";

describe("content", () => {
  it("has five available exhibits with unique slugs and ids", () => {
    expect(exhibits).toHaveLength(5);
    expect(new Set(exhibits.map((e) => e.slug)).size).toBe(5);
    expect(new Set(exhibits.map((e) => e.id)).size).toBe(5);
    expect(exhibits.every((e) => e.status === "available")).toBe(true);
  });

  it("every exhibit parses against the schema with five missions", () => {
    for (const e of exhibits) {
      expect(() => ExhibitSchema.parse(e)).not.toThrow();
      expect(e.missions).toHaveLength(5);
      expect(new Set(e.missions.map((m) => m.id)).size).toBe(5);
      for (const m of e.missions) expect(() => MissionSchema.parse(m)).not.toThrow();
    }
  });

  it("missions validate with known strategies and carry hints", () => {
    const known = new Set(["file", "command", "output", "script", "custom"]);
    for (const e of exhibits) {
      for (const m of e.missions) {
        expect(m.validation.length).toBeGreaterThan(0);
        for (const v of m.validation) expect(known.has(v.type)).toBe(true);
        expect(m.hints.length).toBeGreaterThan(0);
        expect(m.instructions.length).toBeGreaterThan(0);
      }
    }
  });

  it("each exhibit has its own persistent disk name", () => {
    const names = exhibits.map((e) => e.runtime.diskName);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((n) => n.startsWith("az-"))).toBe(true);
  });

  it("exhibits reference existing eras and references are well-formed", () => {
    for (const e of exhibits) {
      expect(eras.some((era) => era.id === e.eraId)).toBe(true);
      expect(e.references.length).toBeGreaterThan(0);
      for (const r of e.references) expect(r.url).toMatch(/^https?:\/\//);
    }
    expect(exhibitBySlug("unix-machine")?.title).toBe("The Unix Machine");
    expect(exhibitBySlug("nope")).toBeUndefined();
  });

  it("timeline entries carry sources and valid kinds", () => {
    expect(timeline.length).toBeGreaterThanOrEqual(13);
    for (const m of timeline) {
      expect(m.source.length).toBeGreaterThan(3);
      expect(["invention", "release", "era"]).toContain(m.kind);
    }
    const linked = timeline.filter((m) => m.exhibitSlug);
    for (const m of linked) expect(exhibitBySlug(m.exhibitSlug!)).toBeDefined();
  });
});
