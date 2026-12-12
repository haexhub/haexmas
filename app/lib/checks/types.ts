import type { Bounds } from "~/lib/geometry/contour";
import type { Doc, Kontur, Part, Project } from "~/lib/document/types";

/** The kinds of checks (FR-062, contracts/tools.md `run_checks`). */
export const CHECK_KINDS = [
  "outside_bounds",
  "sheet_format",
  "size_not_offered",
  "color_not_offered",
  "loose_island",
  "thin_web",
  "invalid_contour",
  "missing_variant_or_layer",
  "overlap_same_depth",
] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

/**
 * A finding is a message, not a ban: the design stays savable (FR-064). `error` stops the part from
 * being made, `hint` is something to look at. `data` holds the numbers of the message so that the
 * interface can write the sentence in the language of the user; `message` is the English text for agents.
 */
export interface Finding {
  /** Stable for the same finding, so a list can keep its place between two runs. */
  id: string;
  kind: CheckKind;
  severity: "error" | "hint";
  /** The part the finding is about. */
  itemId: string;
  /** Place in mm in the project plane, origin bottom left. */
  at: { x: number; y: number };
  message: string;
  data: Record<string, number | string>;
}

export type Draft = Omit<Finding, "id">;

/** A visible part with what most checks need, worked out once. */
export interface Prepared {
  part: Part;
  /** The contour in the project plane. */
  placed: Kontur;
  /** Its box in the project plane; null when the contour has no point. */
  box: Bounds | null;
  /** False when the contour itself is not valid; the geometry checks leave such a part to `invalid_contour`. */
  valid: boolean;
}

export interface CheckInput {
  doc: Doc;
  project: Project;
  parts: Prepared[];
}

export type Check = (input: CheckInput) => Draft[];

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** The middle of a box, rounded to 0.01 mm. */
export const centerOf = (box: Bounds): { x: number; y: number } => ({ x: round2((box.minX + box.maxX) / 2), y: round2((box.minY + box.maxY) / 2) });

/** Where a part is, for a finding without a more exact place. */
export const partAt = (p: Prepared): { x: number; y: number } => (p.box ? centerOf(p.box) : { x: round2(p.part.x), y: round2(p.part.y) });
