import type { Point } from "./contour";
import type { Placement } from "./placement";

/** The frame of an object: where its anchor is, and how the whole group is turned, scaled and mirrored. */
export interface GroupFrame {
  x: number;
  y: number;
  /** Degrees, counter-clockwise. */
  rotation: number;
  /** Uniform, greater than 0. */
  scale: number;
  /** Along the vertical axis of the group, before the rotation (as for a part). */
  mirror: boolean;
}

type PartPlacement = Pick<Placement, "x" | "y" | "rotation" | "scaleX" | "scaleY" | "mirror">;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Group-local coordinates of a plane point, in the group's own scale: the inverse of `fromLocal`. */
export function toLocal(frame: GroupFrame, p: Point): Point {
  const dx = p[0] - frame.x;
  const dy = p[1] - frame.y;
  const cos = Math.cos(rad(-frame.rotation));
  const sin = Math.sin(rad(-frame.rotation));
  const lx = dx * cos - dy * sin;
  return [(frame.mirror ? -lx : lx) / frame.scale, (dx * sin + dy * cos) / frame.scale];
}

export function fromLocal(frame: GroupFrame, l: Point): Point {
  const lx = (frame.mirror ? -l[0] : l[0]) * frame.scale;
  const ly = l[1] * frame.scale;
  const cos = Math.cos(rad(frame.rotation));
  const sin = Math.sin(rad(frame.rotation));
  return [frame.x + lx * cos - ly * sin, frame.y + lx * sin + ly * cos];
}

/** Where a plane point goes when the group moves from frame `from` to frame `to`. */
export const mapPoint = (from: GroupFrame, to: GroupFrame, p: Point): Point => fromLocal(to, toLocal(from, p));

/** Normalised to -180 < a <= 180 and rounded to 1e-6 so that sums of angles do not leave dust. */
export function wrapAngle(a: number): number {
  const wrapped = ((((a + 180) % 360) + 360) % 360) - 180;
  const r = Math.round((wrapped === -180 ? 180 : wrapped) * 1e6) / 1e6;
  return r + 0;
}

/**
 * The placement of a part of the group after the group moved from `from` to `to`: its anchor goes where the
 * group takes it, its size follows the scale, and a mirror of the group mirrors the part and flips the
 * direction of its rotation (a part turned by φ is turned by θ + θ' - φ afterwards).
 */
export function mapPartPlacement(from: GroupFrame, to: GroupFrame, part: PartPlacement): PartPlacement {
  const [x, y] = mapPoint(from, to, [part.x, part.y]);
  const factor = to.scale / from.scale;
  const flipped = from.mirror !== to.mirror;
  return {
    x,
    y,
    scaleX: part.scaleX * factor,
    scaleY: part.scaleY * factor,
    mirror: flipped ? !part.mirror : part.mirror,
    rotation: wrapAngle(flipped ? to.rotation + from.rotation - part.rotation : part.rotation + to.rotation - from.rotation),
  };
}
