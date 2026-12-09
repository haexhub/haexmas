import type { Kontur } from "~/lib/document/types";
import type { Point } from "~/lib/geometry/contour";
import { ellipseSegments } from "~/lib/catalog/shapes";
import { registerTemplate, type Template, type TemplateParams } from "./template";

/** How far the polygon may lie from the true curve, in mm (research R10). */
export const ARCH_DEVIATION = 0.05;

export type ArchShape = "ellipse" | "parabola";

export interface ArchParams {
  width: number;
  height: number;
  shape: ArchShape;
  band: number;
}

const MIN_POINTS = 16;
const MAX_POINTS = 720;

/** Points of the arch curve for x from the left leg to the right leg, standing on y = 0, apex at (cx, rise). */
function curve(cx: number, halfWidth: number, rise: number, shape: ArchShape, points: number): Point[] {
  const result: Point[] = [];
  for (let k = 0; k <= points; k++) {
    if (shape === "ellipse") {
      const t = Math.PI - (Math.PI * k) / points;
      result.push([cx + halfWidth * Math.cos(t), rise * Math.sin(t)]);
    } else {
      const u = -1 + (2 * k) / points;
      result.push([cx + halfWidth * u, rise * (1 - u * u)]);
    }
  }
  return result;
}

/** An even number of segments puts a vertex on the apex, so the arch is mirror symmetric. */
const even = (n: number): number => n + (n % 2);

/** Number of segments for one curve so that the polygon stays within `deviation` of it. */
function segmentsFor(halfWidth: number, rise: number, shape: ArchShape, deviation: number): number {
  if (shape === "ellipse") return even(Math.max(MIN_POINTS, Math.ceil(ellipseSegments(Math.max(halfWidth, rise), deviation) / 2)));
  // Parabola y = rise (1 - u^2): sagitta of a chord of width dx is |y''| dx^2 / 8 with |y''| = 2 rise / halfWidth^2.
  const curvature = (2 * rise) / (halfWidth * halfWidth);
  const dx = Math.sqrt((8 * deviation) / curvature);
  return even(Math.min(MAX_POINTS, Math.max(MIN_POINTS, Math.ceil((2 * halfWidth) / dx))));
}

/**
 * The arch: the surface between an outer and an inner curve, one ring that stands on the
 * baseline y = 0 and is open at the bottom. The band is as wide as `band` at the legs and as thick
 * as `band` at the apex. Origin bottom left, x from 0 to `width`, y from 0 to `height`.
 */
export function archContour(params: ArchParams, deviation = ARCH_DEVIATION): Kontur {
  const { width, height, shape, band } = params;
  const cx = width / 2;
  const outerHalf = width / 2;
  const innerHalf = width / 2 - band;
  const innerRise = height - band;
  const outer = curve(cx, outerHalf, height, shape, segmentsFor(outerHalf, height, shape, deviation));
  const inner = curve(cx, innerHalf, innerRise, shape, segmentsFor(innerHalf, innerRise, shape, deviation));
  // Outer arc left to right, then the inner arc right to left; the straight pieces on y = 0 close the ring.
  return { rings: [{ points: [...outer, ...inner.reverse()].map(([x, y]): Point => [round(x), round(y)]) }] };
}

const round = (n: number): number => Math.round(n * 1e4) / 1e4;

const asArch = (params: TemplateParams): ArchParams => ({
  width: params.width as number,
  height: params.height as number,
  shape: params.shape as ArchShape,
  band: params.band as number,
});

export const schwibbogen: Template = {
  id: "schwibbogen",
  name: { de: "Schwibbogen", en: "Schwibbogen (arch)" },
  description: {
    de: "Ein Bogen aus Lagen: je gewählter Ebene ein Teil mit der Kontur des Bogenbandes",
    en: "An arch made of layers: one part with the contour of the arch band on each chosen layer",
  },
  params: [
    { name: "width", type: "number", description: { de: "Breite des Bogens in mm", en: "Width of the arch in mm" }, default: 600, min: 100, max: 2000 },
    { name: "height", type: "number", description: { de: "Höhe des Bogens in mm", en: "Height of the arch in mm" }, default: 400, min: 50, max: 2000 },
    {
      name: "shape",
      type: "string",
      description: { de: "Bogenform: Ellipsenbogen (Halbkreis als Sonderfall) oder Parabelbogen", en: "Arch shape: ellipse (a semicircle is the special case) or parabola" },
      default: "ellipse",
      enum: ["ellipse", "parabola"],
    },
    { name: "band", type: "number", description: { de: "Stärke des Bogenbandes in mm", en: "Thickness of the arch band in mm" }, default: 40, min: 5, max: 500 },
  ],
  check(params) {
    const { width, height, band } = asArch(params);
    if (band >= width / 2) return { param: "band", message: `band must be less than half the width (${width / 2}), got ${band}.` };
    if (band >= height) return { param: "band", message: `band must be less than the height (${height}), got ${band}.` };
    return null;
  },
  parts(params, layerCount) {
    const arch = asArch(params);
    const contour = archContour(arch);
    return Array.from({ length: layerCount }, (_, index) => ({
      role: `bogenlage:${index + 1}`,
      name: `Bogenlage ${index + 1}`,
      contour,
      x: arch.width / 2,
      y: 0,
    }));
  },
  anchors(params) {
    const { width, height, band } = asArch(params);
    return {
      "arch-center": { x: width / 2, y: 0 },
      "arch-left": { x: band / 2, y: 0 },
      "arch-right": { x: width - band / 2, y: 0 },
      "arch-top": { x: width / 2, y: height - band / 2 },
    };
  },
  suggestBounds(params) {
    const { width, height } = asArch(params);
    return { width, height };
  },
};

registerTemplate(schwibbogen);
