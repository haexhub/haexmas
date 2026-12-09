import type { Kontur, Ring } from "~/lib/document/types";

export type Point = [number, number];

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/** Why a contour is not valid (data-model.md, "Kontur"). */
export interface ContourProblem {
  kind: "too_few_points" | "no_area" | "self_intersection" | "rings_intersect" | "not_finite";
  /** Index of the ring. */
  ring: number;
  /** A point where the problem shows, in millimetres. */
  at: Point;
  message: string;
}

const EPS = 1e-9;

/** Signed area of a ring (positive when counter-clockwise). */
export function ringArea(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[(i + 1) % points.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

export function ringBounds(points: readonly Point[]): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/** Bounding box of all rings, or null for a contour without points. */
export function contourBounds(contour: Kontur): Bounds | null {
  const all = contour.rings.flatMap((r) => r.points);
  return all.length === 0 ? null : ringBounds(all);
}

/** Ray casting. Points on the edge count as inside or outside without a guarantee. */
export function pointInRing(point: Point, ring: readonly Point[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Drop repeated points, including a last point that repeats the first. */
export function normalizeRing(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out.at(-1);
    if (!last || Math.abs(last[0] - p[0]) > EPS || Math.abs(last[1] - p[1]) > EPS) out.push([p[0], p[1]]);
  }
  const first = out[0];
  const last = out.at(-1);
  if (out.length > 1 && first && last && Math.abs(first[0] - last[0]) <= EPS && Math.abs(first[1] - last[1]) <= EPS) out.pop();
  return out;
}

const cross = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Intersection point of two segments when they cross properly or touch inside an edge (shared end points do not count). */
function segmentCrossing(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  const sameEnd = (a: Point, b: Point) => Math.abs(a[0] - b[0]) <= EPS && Math.abs(a[1] - b[1]) <= EPS;
  if (sameEnd(p1, p3) || sameEnd(p1, p4) || sameEnd(p2, p3) || sameEnd(p2, p4)) {
    // Adjacent edges only overlap when they are collinear and point back over each other.
    return null;
  }
  if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) {
    const t = d1 / (d1 - d2);
    return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])];
  }
  return null;
}

const edge = (ring: readonly Point[], i: number): [Point, Point] => [ring[i]!, ring[(i + 1) % ring.length]!];

function firstCrossing(a: readonly Point[], b: readonly Point[], same: boolean): Point | null {
  for (let i = 0; i < a.length; i++) {
    const [p1, p2] = edge(a, i);
    for (let j = same ? i + 2 : 0; j < b.length; j++) {
      if (same && i === 0 && j === a.length - 1) continue; // the closing edge touches the first
      const [p3, p4] = edge(b, j);
      const hit = segmentCrossing(p1, p2, p3, p4);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * The first reason a contour is invalid, or null. A ring needs 3 points and an area, may not cross
 * itself, and rings may not cross each other (holes and islands lie inside or outside, never across).
 */
export function validateContour(contour: Kontur): ContourProblem | null {
  const rings = contour.rings;
  if (rings.length === 0) return { kind: "too_few_points", ring: 0, at: [0, 0], message: "The contour has no ring." };

  for (const [index, ring] of rings.entries()) {
    const points = ring.points as Point[];
    const bad = points.find((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]));
    if (bad) return { kind: "not_finite", ring: index, at: [0, 0], message: `Ring ${index} has a point that is not a number.` };
    if (points.length < 3) {
      return { kind: "too_few_points", ring: index, at: points[0] ?? [0, 0], message: `Ring ${index} needs at least 3 points, it has ${points.length}.` };
    }
    const hit = firstCrossing(points, points, true);
    if (hit) return { kind: "self_intersection", ring: index, at: hit, message: `Ring ${index} crosses itself at (${hit[0].toFixed(2)}, ${hit[1].toFixed(2)}).` };
    if (Math.abs(ringArea(points)) <= EPS) {
      return { kind: "no_area", ring: index, at: points[0]!, message: `Ring ${index} encloses no area.` };
    }
  }
  for (let a = 0; a < rings.length; a++) {
    for (let b = a + 1; b < rings.length; b++) {
      const hit = firstCrossing(rings[a]!.points as Point[], rings[b]!.points as Point[], false);
      if (hit) {
        return { kind: "rings_intersect", ring: b, at: hit, message: `Rings ${a} and ${b} cross at (${hit[0].toFixed(2)}, ${hit[1].toFixed(2)}).` };
      }
    }
  }
  return null;
}

export interface RingNode {
  index: number;
  /** 0 = outer ring, 1 = hole in it, 2 = island in the hole, ... */
  depth: number;
  /** Index of the smallest ring that contains this one, or null. */
  parent: number | null;
}

/** Nesting of the rings by containment (even depth = filled, odd depth = hole). Assumes a valid contour. */
export function nestRings(contour: Kontur): RingNode[] {
  const rings = contour.rings.map((r: Ring) => r.points as Point[]);
  const areas = rings.map((r) => Math.abs(ringArea(r)));
  return rings.map((ring, index) => {
    const probe = ring[0]!;
    const containers = rings
      .map((other, i) => ({ i, area: areas[i]! }))
      .filter(({ i }) => i !== index && pointInRing(probe, rings[i]!) && areas[i]! > areas[index]!)
      .sort((a, b) => a.area - b.area);
    return { index, depth: containers.length, parent: containers[0]?.i ?? null };
  });
}

/** Area under the even-odd rule: outer rings count, holes subtract, islands add again. */
export function contourArea(contour: Kontur): number {
  const rings = contour.rings.map((r) => Math.abs(ringArea(r.points as Point[])));
  return nestRings(contour).reduce((sum, node) => sum + (node.depth % 2 === 0 ? 1 : -1) * rings[node.index]!, 0);
}

/** Close an open path by adding nothing but dropping a repeated end point; true when the input was closed explicitly. */
export function closeRing(points: readonly Point[]): { ring: Point[]; wasOpen: boolean } {
  const ring = normalizeRing(points);
  const first = points[0];
  const last = points.at(-1);
  const closed = !!first && !!last && points.length > 1 && Math.abs(first[0] - last[0]) <= EPS && Math.abs(first[1] - last[1]) <= EPS;
  return { ring, wasOpen: !closed };
}

/** The contour moved so that its bounding box starts at (0, 0). */
export function toOrigin(contour: Kontur): Kontur {
  const bounds = contourBounds(contour);
  if (!bounds) return contour;
  return {
    rings: contour.rings.map((ring) => ({
      points: ring.points.map(([x, y]): Point => [round3(x - bounds.minX), round3(y - bounds.minY)]),
    })),
  };
}

const round3 = (n: number): number => Math.round(n * 1e4) / 1e4;
