import type { MainModule, PathsD } from "clipper2-wasm/dist/clipper2z";
import type { Kontur } from "~/lib/document/types";
import type { Point } from "./contour";

/**
 * The one place that knows the geometry library (research R6): Clipper2 as WebAssembly. The first
 * choice, the pure-JavaScript port `clipper2-js`, failed the bench in `clipperAdapter.test.ts`
 * (wrong results for offsets and for random polygons), so this adapter wraps `clipper2-wasm`.
 * Everything else works with `Kontur` in millimetres. Coordinates go in as doubles with three
 * decimals (micrometres) and the contour is combined under the even-odd rule.
 *
 * Call `initGeometry()` once before the first use. Every C++ object made here is deleted here.
 */

/** Decimals kept: 3 = micrometres. */
const PRECISION = 3;
/** Largest deviation of round corners from the true arc, in millimetres. */
const ARC_TOLERANCE = 0.01;
/** Miter corners longer than this many times the offset are cut off. */
const MITER_LIMIT = 2;

export type Join = "miter" | "round" | "square";

let module: MainModule | null = null;
let loading: Promise<void> | null = null;

/** Load the WebAssembly module. Safe to call again; resolves when it is ready. */
export function initGeometry(): Promise<void> {
  loading ??= import("clipper2-wasm/dist/es/clipper2z").then(async ({ default: factory }) => {
    module = await factory();
  });
  return loading;
}

function lib(): MainModule {
  if (!module) throw new Error("The geometry library is not loaded: call initGeometry() first.");
  return module;
}

function toPaths(m: MainModule, contour: Kontur): PathsD {
  const paths = new m.PathsD();
  for (const ring of contour.rings) {
    const path = m.MakePathD(ring.points.flat());
    paths.push_back(path);
    path.delete();
  }
  return paths;
}

function fromPaths(paths: PathsD): Kontur {
  const rings = [];
  for (let i = 0; i < paths.size(); i++) {
    const path = paths.get(i);
    const flat = Array.from(path.view());
    path.delete();
    const points: Point[] = [];
    // `view()` has three numbers per point: x, y and z (unused).
    for (let k = 0; k + 2 < flat.length; k += 3) points.push([flat[k]!, flat[k + 1]!]);
    if (points.length >= 3) rings.push({ points });
  }
  return { rings };
}

/** Run `operation` on temporary paths and always free them. */
function withPaths<T>(contours: Kontur[], operation: (m: MainModule, paths: PathsD[]) => PathsD, convert: (result: PathsD) => T): T {
  const m = lib();
  const inputs = contours.map((c) => toPaths(m, c));
  let result: PathsD | null = null;
  try {
    result = operation(m, inputs);
    return convert(result);
  } finally {
    result?.delete();
    for (const input of inputs) input.delete();
  }
}

/** Parts of `subject` that are not in `clip`. */
export function difference(subject: Kontur, clip: Kontur): Kontur {
  return withPaths([subject, clip], (m, [a, b]) => m.DifferenceD(a!, b!, m.FillRule.EvenOdd, PRECISION), fromPaths);
}

/** What `subject` and `clip` have in common. */
export function intersection(subject: Kontur, clip: Kontur): Kontur {
  return withPaths([subject, clip], (m, [a, b]) => m.IntersectD(a!, b!, m.FillRule.EvenOdd, PRECISION), fromPaths);
}

export function union(subject: Kontur, clip: Kontur): Kontur {
  return withPaths([subject, clip], (m, [a, b]) => m.UnionD(a!, b!, m.FillRule.EvenOdd, PRECISION), fromPaths);
}

/** Combine the rings of one contour under the even-odd rule (outer rings and holes, oriented consistently). */
export function normalize(contour: Kontur): Kontur {
  return withPaths([contour], (m, [a]) => m.UnionSelfD(a!, m.FillRule.EvenOdd, PRECISION), fromPaths);
}

/** Grow (`delta` > 0) or shrink (`delta` < 0) a contour by `delta` millimetres; holes move the other way. Miter corners longer than `miterLimit` times `delta` are cut off. */
export function offset(contour: Kontur, delta: number, join: Join = "miter", miterLimit: number = MITER_LIMIT): Kontur {
  return withPaths(
    [contour],
    (m, [a]) => {
      const merged = m.UnionSelfD(a!, m.FillRule.EvenOdd, PRECISION);
      try {
        const type = join === "miter" ? m.JoinType.Miter : join === "round" ? m.JoinType.Round : m.JoinType.Square;
        return m.InflatePathsD(merged, delta, type, m.EndType.Polygon, miterLimit, PRECISION, ARC_TOLERANCE);
      } finally {
        merged.delete();
      }
    },
    fromPaths,
  );
}

/** Area of a contour in square millimetres, rings combined under the even-odd rule. */
export function area(contour: Kontur): number {
  return withPaths([contour], (m, [a]) => m.UnionSelfD(a!, m.FillRule.EvenOdd, PRECISION), (merged) => Math.abs(lib().AreaPathsD(merged)));
}
