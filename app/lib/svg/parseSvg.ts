import svgpath from "svgpath";
import { CommandError, invalid } from "~/lib/commands/errors";
import { ringBounds, normalizeRing, type Bounds, type Point } from "~/lib/geometry/contour";
import { flattenCubic, flattenQuad } from "~/lib/geometry/flatten";
import type { Kontur } from "~/lib/document/types";

export interface ParsedSvg {
  kontur: Kontur;
  /** Things that were ignored or changed on the way, for the person who imports. */
  warnings: string[];
  bounds: Bounds;
  pointCount: number;
}

export interface ParseOptions {
  /** Largest distance between curve and line segments, in millimetres (FR-037). Default 0.05. */
  maxDeviation?: number;
}

/** Above this the import asks first (FR-037 edge case "very large file"). */
export const LARGE_POINT_COUNT = 20000;
export const MAX_TEXT_LENGTH = 5_000_000;

const DEFAULT_DEVIATION = 0.05;

/** Unit factors to millimetres for the units an SVG width can carry. */
const UNIT_TO_MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6 };

const SKIPPED = new Set(["defs", "clippath", "mask", "symbol", "style", "script", "metadata", "title", "desc", "marker", "pattern"]);
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "polygon", "polyline"]);

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * Read an SVG file into a contour in millimetres: origin bottom left, y up (the SVG's y points down).
 * Shapes become rings, several shapes or sub-paths become one contour (outline and holes, even-odd).
 * Without an explicit unit, one user unit is one millimetre. The result starts at (0, 0).
 */
export function parseSvg(text: string, options: ParseOptions = {}): ParsedSvg {
  if (text.length > MAX_TEXT_LENGTH) {
    throw invalid(`The SVG is larger than ${MAX_TEXT_LENGTH / 1_000_000} MB and is not imported.`, "svg");
  }
  const document = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = document.documentElement;
  if (document.querySelector("parsererror") || root.localName.toLowerCase() !== "svg") {
    throw invalid("This is not a readable SVG file.", "svg");
  }

  const warnings: string[] = [];
  const scale = millimetresPerUnit(root);
  const paths: { d: string; transforms: string[] }[] = [];
  collect(root, [], paths, warnings);
  return build(paths.map((p) => ({ ...p, scale })), warnings, options);
}

/** Read the `d` attribute of one path (what an agent sends as `svgPath`). One user unit is one millimetre. */
export function parseSvgPath(d: string, options: ParseOptions = {}): ParsedSvg {
  if (d.length > MAX_TEXT_LENGTH) throw invalid("The path is too large to import.", "svgPath");
  return build([{ d, transforms: [], scale: 1 }], [], options);
}

function millimetresPerUnit(root: Element): number {
  const width = root.getAttribute("width")?.trim();
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!width) return 1;
  const match = /^([0-9.]+)\s*(mm|cm|in|pt|pc)$/i.exec(width);
  if (!match) return 1;
  const mm = Number(match[1]) * UNIT_TO_MM[match[2]!.toLowerCase()]!;
  const viewBoxWidth = viewBox && viewBox.length === 4 && Number.isFinite(viewBox[2]) ? viewBox[2]! : undefined;
  return viewBoxWidth && viewBoxWidth > 0 ? mm / viewBoxWidth : UNIT_TO_MM[match[2]!.toLowerCase()]!;
}

function collect(node: Element, inherited: string[], out: { d: string; transforms: string[] }[], warnings: string[]): void {
  for (const child of Array.from(node.children)) {
    const name = child.localName.toLowerCase();
    if (SKIPPED.has(name)) continue;
    const own = child.getAttribute("transform");
    // Innermost transform first: it is applied to the points first.
    const transforms = own ? [own, ...inherited] : inherited;
    if (name === "g" || name === "a" || name === "svg") {
      collect(child, transforms, out, warnings);
    } else if (SHAPES.has(name)) {
      const d = shapeToPath(child, name, warnings);
      if (d) out.push({ d, transforms });
    } else if (name === "line") {
      warnings.push("A <line> has no area and was ignored.");
    } else {
      warnings.push(`The element <${name}> is not a shape and was ignored.`);
    }
  }
}

const num = (el: Element, attr: string, fallback = 0): number => {
  const value = Number.parseFloat(el.getAttribute(attr) ?? "");
  return Number.isFinite(value) ? value : fallback;
};

function shapeToPath(el: Element, name: string, warnings: string[]): string | null {
  switch (name) {
    case "path":
      return el.getAttribute("d");
    case "rect": {
      const [x, y, w, h] = [num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height")];
      if (w <= 0 || h <= 0) return null;
      const rx = Math.min(num(el, "rx", num(el, "ry")), w / 2);
      const ry = Math.min(num(el, "ry", rx), h / 2);
      if (rx <= 0 || ry <= 0) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case "circle":
    case "ellipse": {
      const cx = num(el, "cx");
      const cy = num(el, "cy");
      const rx = name === "circle" ? num(el, "r") : num(el, "rx");
      const ry = name === "circle" ? rx : num(el, "ry");
      if (rx <= 0 || ry <= 0) return null;
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    default: {
      const numbers = (el.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
      if (numbers.length < 6 || numbers.some((n) => !Number.isFinite(n))) return null;
      const pairs: string[] = [];
      for (let i = 0; i + 1 < numbers.length; i += 2) pairs.push(`${numbers[i]} ${numbers[i + 1]}`);
      if (name === "polyline") warnings.push("A <polyline> was closed to a polygon.");
      return `M${pairs.join("L")}Z`;
    }
  }
}

interface Source {
  d: string;
  transforms: string[];
  scale: number;
}

function build(sources: Source[], warnings: string[], options: ParseOptions): ParsedSvg {
  const tolerance = options.maxDeviation ?? DEFAULT_DEVIATION;
  if (!(tolerance > 0)) throw invalid("maxDeviation must be larger than 0.", "maxDeviation");
  const rings: Point[][] = [];

  for (const { d, transforms, scale } of sources) {
    let path = svgpath(d);
    for (const t of transforms) path = path.transform(t);
    // Millimetres, y up. Done before the curves are cut into segments so the tolerance is in mm.
    path = path.matrix([scale, 0, 0, -scale, 0, 0]).abs().unarc().unshort();
    if (path.err) throw invalid(`The path is not valid: ${path.err}`, "svgPath");
    rings.push(...flattenPath(path.segments as unknown as (string | number)[][], tolerance, warnings));
  }

  if (rings.length === 0) throw new CommandError({ code: "invalid_contour", message: "The SVG contains no shape with an area.", path: "svg" });

  const all = rings.flat();
  const box = ringBounds(all);
  const shifted = rings.map((ring) => ring.map(([x, y]): Point => [round(x - box.minX), round(y - box.minY)]));
  const cleaned = shifted.map(normalizeRing).filter((ring) => ring.length >= 3);
  const pointCount = cleaned.reduce((n, r) => n + r.length, 0);
  if (pointCount > LARGE_POINT_COUNT) {
    warnings.push(`The contour has ${pointCount} points. Large contours slow the editor down; consider a coarser maxDeviation.`);
  }
  return {
    kontur: { rings: cleaned.map((points) => ({ points })) },
    warnings,
    bounds: ringBounds(cleaned.flat()),
    pointCount,
  };
}

/** Rings of one absolute path (only M L H V C Q Z remain after normalising). */
function flattenPath(segments: (string | number)[][], tolerance: number, warnings: string[]): Point[][] {
  const rings: Point[][] = [];
  let ring: Point[] = [];
  let current: Point = [0, 0];
  let start: Point = [0, 0];
  let closed = true;

  const flush = () => {
    // A lone start point left over after Z is not a ring.
    if (ring.length >= 3) {
      rings.push(ring);
      if (!closed) warnings.push("An open path was closed.");
    }
    ring = [];
  };

  for (const segment of segments) {
    const command = segment[0] as string;
    const n = segment.slice(1) as number[];
    switch (command) {
      case "M":
        flush();
        current = start = [n[0]!, n[1]!];
        ring = [current];
        closed = false;
        break;
      case "L":
        current = [n[0]!, n[1]!];
        ring.push(current);
        break;
      case "H":
        current = [n[0]!, current[1]];
        ring.push(current);
        break;
      case "V":
        current = [current[0], n[0]!];
        ring.push(current);
        break;
      case "C": {
        const points = flattenCubic(current, [n[0]!, n[1]!], [n[2]!, n[3]!], [n[4]!, n[5]!], tolerance);
        ring.push(...points);
        current = points.at(-1)!;
        break;
      }
      case "Q": {
        const points = flattenQuad(current, [n[0]!, n[1]!], [n[2]!, n[3]!], tolerance);
        ring.push(...points);
        current = points.at(-1)!;
        break;
      }
      case "Z":
      case "z":
        closed = true;
        flush();
        current = start;
        // A path may continue after Z without a new M, from the start point.
        ring = [start];
        closed = false;
        break;
      default:
        break;
    }
  }
  flush();
  return rings;
}
