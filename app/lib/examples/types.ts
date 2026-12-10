import type { BatchCommand } from "~/lib/commands/applyBatch";

/** A catalog part an example needs. It is created once and found again by its key, so a second example does not copy it. */
export interface ExamplePart {
  key: string;
  name: string;
  tags: string[];
  /** The outline: one polygon, or rings (outline and holes), in mm, y up. */
  polygon?: number[][];
  rings?: number[][][];
  shape?: { kind: "rect" | "ellipse" | "polygon"; width: number; height: number; sides?: number };
  /** Id of the material of its first variant. */
  material: string;
}

export interface ExampleRef {
  item: string;
  variant: string;
}

/** An example project (FR-004): what it needs from the catalog and the commands that build it. */
export interface Example {
  id: string;
  title: { de: string; en: string };
  description: { de: string; en: string };
  parts: ExamplePart[];
  /** The commands that make the project, given the catalog parts by key. The first command creates the project. */
  build(refs: Record<string, ExampleRef>, name: string): BatchCommand[];
}

/** The source text of a catalog part made for an example; the key of the part is in it, and `findPart` looks for it. */
export const exampleSource = (key: string): string => `Beispielprojekt (${key})`;
