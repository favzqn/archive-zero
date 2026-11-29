import { z } from "zod";
import { ExhibitSchema, type Exhibit } from "@/types/models";
import { unixExhibit } from "./unix";
import { mainframeExhibit } from "./mainframe";
import { earlyWebExhibit } from "./early-web";
import { relationalExhibit } from "./databases";

/* All available exhibits, zod-validated at module load. */

const all = [unixExhibit, mainframeExhibit, earlyWebExhibit, relationalExhibit];

export const exhibits: Exhibit[] = z.array(ExhibitSchema).parse(all);

export const exhibitBySlug = (slug: string): Exhibit | undefined =>
  exhibits.find((e) => e.slug === slug);

export const exhibitById = (id: string): Exhibit | undefined =>
  exhibits.find((e) => e.id === id);

export const exhibitsForEra = (eraId: string): Exhibit[] =>
  exhibits.filter((e) => e.eraId === eraId);
