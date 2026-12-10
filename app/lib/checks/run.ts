import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { contourBounds, validateContour } from "~/lib/geometry/contour";
import { placeContour } from "~/lib/geometry/placement";
import type { Doc } from "~/lib/document/types";
import { invalid } from "~/lib/commands/errors";
import { checkOutsideBounds } from "./bounds";
import { checkColorNotOffered } from "./colorOffered";
import { checkInvalidContour } from "./invalidContour";
import { checkLooseIsland } from "./looseIsland";
import { checkMissingVariantOrLayer } from "./missing";
import { checkOverlapSameDepth } from "./overlap";
import { checkSheetFormat } from "./sheetFormat";
import { checkSizeNotOffered } from "./sizeOffered";
import { checkThinWeb } from "./thinWeb";
import { CHECK_KINDS, type Check, type CheckKind, type Draft, type Finding, type Prepared } from "./types";

const CHECKS: Record<CheckKind, Check> = {
  outside_bounds: checkOutsideBounds,
  sheet_format: checkSheetFormat,
  size_not_offered: checkSizeNotOffered,
  color_not_offered: checkColorNotOffered,
  loose_island: checkLooseIsland,
  thin_web: checkThinWeb,
  invalid_contour: checkInvalidContour,
  missing_variant_or_layer: checkMissingVariantOrLayer,
  overlap_same_depth: checkOverlapSameDepth,
};

export interface CheckResult {
  findings: Finding[];
  /** The kinds that ran. */
  checked: CheckKind[];
}

/** The kinds named, or all; an unknown kind is refused with the valid ones. */
export function kindsOf(kinds: readonly string[] | undefined, path = "args.kinds"): CheckKind[] {
  if (kinds === undefined || kinds.length === 0) return [...CHECK_KINDS];
  kinds.forEach((kind, i) => {
    if (!(CHECK_KINDS as readonly string[]).includes(kind)) throw invalid(`There is no check "${kind}".`, `${path}[${i}]`, [...CHECK_KINDS]);
  });
  return CHECK_KINDS.filter((kind) => kinds.includes(kind));
}

/** The visible parts of a project, each with its contour in the plane. Hidden parts are not made, so they are not checked. */
function prepare(doc: Doc, projectId: string): Prepared[] {
  return Object.values(doc.parts)
    .filter((part) => part.projectId === projectId && part.visible)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((part) => {
      const valid = validateContour(part.fassung.contour) === null;
      const placed = valid ? placeContour(part.fassung.contour, part) : { rings: [] };
      return { part, placed, box: valid ? contourBounds(placed) : null, valid };
    });
}

/** `checkProject` for callers that cannot wait: the geometry library loads once, then every call is synchronous. */
export async function runChecks(doc: Doc, projectId: string, kinds?: readonly string[]): Promise<CheckResult> {
  await initGeometry();
  return checkProject(doc, projectId, kinds);
}

/**
 * Runs the checks on a project (FR-062, FR-064). Errors come first, then hints, each in the order of the
 * kinds and by part. The geometry library must be loaded (`initGeometry`, or use `runChecks`).
 */
export function checkProject(doc: Doc, projectId: string, kinds?: readonly string[]): CheckResult {
  const project = doc.projects[projectId];
  if (!project) throw invalid(`There is no project "${projectId}".`, "args.project");
  const wanted = kindsOf(kinds);
  const input = { doc, project, parts: prepare(doc, projectId) };
  const drafts: Draft[] = wanted.flatMap((kind) => CHECKS[kind](input));
  const seen = new Map<string, number>();
  const findings = drafts
    .map((draft): Finding => {
      const key = `${draft.kind}:${draft.itemId}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      return { ...draft, id: n === 0 ? key : `${key}:${n}` };
    })
    .sort((a, b) => Number(b.severity === "error") - Number(a.severity === "error") || CHECK_KINDS.indexOf(a.kind) - CHECK_KINDS.indexOf(b.kind) || (a.itemId < b.itemId ? -1 : 1));
  return { findings, checked: wanted };
}
