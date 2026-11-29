import { z } from "zod";

/* Data models (PRD §8), zod-validated. */

export const DifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);
export type Difficulty = z.infer<typeof DifficultySchema>;

/* Authoring types (input, defaults optional) for content files; runtime types
   (output) are what components consume after zod parse. */
export type MissionValidationInput = z.input<typeof MissionValidationSchema>;
export type MissionInput = z.input<typeof MissionSchema>;
export type ExhibitInput = z.input<typeof ExhibitSchema>;

export const HistoricalReferenceSchema = z.object({
  id: z.string(),
  title: z.string(),
  organization: z.string().optional(),
  url: z.string().url(),
  publicationYear: z.number().int().optional(),
  referenceType: z.enum(["documentation", "book", "article", "archive", "primary-source"]),
});
export type HistoricalReference = z.infer<typeof HistoricalReferenceSchema>;

/** Mission validation against actual guest state (PRD §8.3, §9). */
export const MissionValidationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("file"),
    configuration: z.object({
      path: z.string(),
      contains: z.string().optional(),
      /** True: the path must NOT exist. */
      absent: z.boolean().default(false),
    }),
  }),
  z.object({
    type: z.literal("command"),
    configuration: z.object({
      command: z.string(),
      args: z.array(z.string()).default([]),
      exitCode: z.number().int().default(0),
    }),
  }),
  z.object({
    type: z.literal("output"),
    configuration: z.object({
      command: z.string(),
      args: z.array(z.string()).default([]),
      pattern: z.string(),
      regex: z.boolean().default(false),
    }),
  }),
  z.object({
    type: z.literal("script"),
    configuration: z.object({
      path: z.string(),
      exitCode: z.number().int().default(0),
    }),
  }),
  z.object({
    type: z.literal("custom"),
    configuration: z.object({
      check: z.string(),
    }),
  }),
]);
export type MissionValidation = z.infer<typeof MissionValidationSchema>;

export const MissionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  difficulty: DifficultySchema,
  estimatedMinutes: z.number().positive(),
  instructions: z.array(z.string()),
  learningObjectives: z.array(z.string()),
  hints: z.array(z.object({ level: z.number().int().positive(), content: z.string() })),
  validation: z.array(MissionValidationSchema).min(1),
  completionMessage: z.string(),
});
export type Mission = z.infer<typeof MissionSchema>;

export const ExhibitRuntimeSchema = z.object({
  distro: z.literal("alpine"),
  memoryMb: z.number().int().positive(),
  networkEnabled: z.boolean(),
  persistent: z.boolean(),
  /** Unique IndexedDB data-disk name — one per exhibit (PRD §6.5). */
  diskName: z.string(),
  /** Offline .apk packages installed at first boot (runtime/apks/<slug>/). */
  packages: z.array(z.string()).default([]),
  /**
   * "apk" resolves the closure with apk's solver; "extract" untars packages
   * straight into / (used when the closure carries optional heavies like
   * mesa's LLVM that no exhibit loads).
   */
  installMode: z.enum(["apk", "extract"]).default("apk"),
  /** Shell script run once on first boot, guarded by a marker on the data disk. */
  setupScript: z.string().optional(),
});
export type ExhibitRuntime = z.infer<typeof ExhibitRuntimeSchema>;

export const ExhibitSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  subtitle: z.string(),
  eraId: z.string(),
  period: z.string(),
  difficulty: DifficultySchema,
  estimatedMinutes: z.number().positive(),
  description: z.string(),
  historicalContext: z.string(),
  whyItMattered: z.array(z.string()),
  learningObjectives: z.array(z.string()),
  technologies: z.array(z.string()),
  category: z.enum([
    "Operating Systems",
    "Programming Languages",
    "Mainframes",
    "Networking",
    "Databases",
    "Personal Computing",
    "Internet History",
    "Software Engineering",
  ]),
  availableTools: z.array(z.string()),
  environmentNotes: z.string(),
  runtime: ExhibitRuntimeSchema,
  missions: z.array(MissionSchema),
  references: z.array(HistoricalReferenceSchema),
  status: z.enum(["available", "coming-soon"]),
  accent: z.enum(["unix", "mainframe", "web", "data", "desk"]),
});
export type Exhibit = z.infer<typeof ExhibitSchema>;

export const EraSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  startYear: z.number(),
  endYear: z.number().optional(),
  description: z.string(),
  introduction: z.string(),
  exhibitIds: z.array(z.string()),
});
export type Era = z.infer<typeof EraSchema>;

export const TimelineMilestoneSchema = z.object({
  id: z.string(),
  year: z.string(),
  sortYear: z.number(),
  title: z.string(),
  detail: z.string(),
  kind: z.enum(["invention", "release", "era"]),
  exhibitSlug: z.string().optional(),
  source: z.string(),
});
export type TimelineMilestone = z.infer<typeof TimelineMilestoneSchema>;

/** Visitor progress (PRD §8.4), stored in IndexedDB. */
export interface VisitorProgress {
  exhibitId: string;
  completedMissions: string[];
  currentMissionId?: string;
  startedAt: number;
  lastVisitedAt: number;
  totalTimeSpentSeconds: number;
  environmentId: string;
}
