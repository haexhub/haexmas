import { CommandError, invalid } from "~/lib/commands/errors";
import type { Schema } from "~/lib/commands/schema";
import type { Kontur } from "~/lib/document/types";
import { normalizeRing, toOrigin, validateContour, type Point } from "~/lib/geometry/contour";
import { parseSvg, parseSvgPath } from "~/lib/svg/parseSvg";
import { shapeContour, type ShapeSpec } from "./shapes";

/** The ways a contour reaches the catalog; exactly one is given (contracts/commands.md, `catalog.create_part`). */
export type ContourArgs = {
  svg?: string;
  svgPath?: string;
  polygon?: number[][];
  rings?: number[][][];
  shape?: ShapeSpec;
  maxDeviation?: number;
};

export const CONTOUR_SOURCES = ["svg", "svgPath", "polygon", "rings", "shape"] as const;

const point: Schema = { type: "array", description: "[x, y] in mm.", items: { type: "number" } };

export const contourFields: Record<string, Schema> = {
  svg: { type: "string", description: "The text of a whole SVG file. Units of its width are honored, otherwise 1 unit is 1 mm." },
  svgPath: { type: "string", description: "The d attribute of one SVG path; 1 unit is 1 mm, y points down as in SVG." },
  polygon: { type: "array", description: "One closed outline as points [x, y] in mm, y points up.", items: point },
  rings: {
    type: "array",
    description: "Outline and holes: a list of rings, each a list of points [x, y] in mm, y points up. Even-odd rule.",
    items: { type: "array", items: point },
  },
  shape: {
    type: "object",
    description: "A basic shape: rect, ellipse, or a regular polygon with `sides` corners that is inscribed in the ellipse of the given width and height.",
    required: ["kind", "width", "height"],
    properties: {
      kind: { type: "string", enum: ["rect", "ellipse", "polygon"], description: "rect, ellipse or polygon." },
      width: { type: "number", description: "Width in mm, greater than 0. For a polygon the width of its ellipse; the outline itself can be narrower." },
      height: { type: "number", description: "Height in mm, greater than 0. For a polygon the height of its ellipse; the outline itself can be lower." },
      sides: { type: "number", description: "Corners of a regular polygon, at least 3." },
    },
  },
  maxDeviation: {
    type: "number",
    description: "How far curves may differ from the straight pieces that replace them, in mm. Default 0.05.",
  },
};

function toRing(raw: number[][], path: string): { points: Point[] } {
  const points = raw.map((entry, index): Point => {
    const [x, y] = entry;
    if (entry.length !== 2 || x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw invalid(`${path}[${index}] must be [x, y] with two numbers.`, `${path}[${index}]`);
    }
    return [x, y];
  });
  return { points: normalizeRing(points) };
}

/** How many of the contour sources are present in the arguments. */
export const givenSources = (args: ContourArgs): string[] => CONTOUR_SOURCES.filter((name) => args[name] !== undefined);

/** Reads the contour source of a command into a validated contour that starts at (0, 0). */
export function buildContour(args: ContourArgs): { kontur: Kontur; warnings: string[] } {
  const given = givenSources(args);
  if (given.length !== 1) {
    throw invalid(
      given.length === 0 ? "Give the contour as one of: svg, svgPath, polygon, rings, shape." : `Give only one contour source, got ${given.join(" and ")}.`,
      "args",
      [...CONTOUR_SOURCES],
    );
  }
  const maxDeviation = args.maxDeviation ?? 0.05;
  if (!(maxDeviation > 0)) throw invalid(`maxDeviation must be greater than 0, got ${maxDeviation}.`, "args.maxDeviation");

  let kontur: Kontur;
  let warnings: string[] = [];
  try {
    if (args.svg !== undefined) ({ kontur, warnings } = parseSvg(args.svg, { maxDeviation }));
    else if (args.svgPath !== undefined) ({ kontur, warnings } = parseSvgPath(args.svgPath, { maxDeviation }));
    else if (args.polygon !== undefined) kontur = { rings: [toRing(args.polygon, "args.polygon")] };
    else if (args.rings !== undefined) kontur = { rings: args.rings.map((ring, i) => toRing(ring, `args.rings[${i}]`)) };
    else kontur = shapeContour(args.shape!, maxDeviation);
  } catch (error) {
    // The SVG reader names its field without the `args.` prefix.
    if (error instanceof CommandError && error.path && !error.path.startsWith("args")) {
      throw new CommandError({ code: error.code, message: error.message, path: `args.${error.path}`, validValues: error.validValues });
    }
    throw error;
  }

  kontur = toOrigin(kontur);
  const problem = validateContour(kontur);
  if (problem) {
    throw new CommandError({
      code: "invalid_contour",
      message: `${problem.message} Fix the outline and try again.`,
      path: "args",
    });
  }
  return { kontur, warnings };
}
