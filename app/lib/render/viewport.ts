/**
 * The mapping between the project plane (mm, y up) and the screen (pixels, y down) for the view.
 * Pure arithmetic, so zooming to the pointer and fitting can be tested without a browser.
 */

export interface Viewport {
  /** Pixels per mm. */
  scale: number;
  /** Screen position of the plane's origin. */
  tx: number;
  ty: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MIN_SCALE = 0.02;
export const MAX_SCALE = 200;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export const toScreen = (v: Viewport, x: number, y: number): { x: number; y: number } => ({ x: x * v.scale + v.tx, y: -y * v.scale + v.ty });

export const toPlane = (v: Viewport, sx: number, sy: number): { x: number; y: number } => ({ x: (sx - v.tx) / v.scale, y: -(sy - v.ty) / v.scale });

/** The CSS/SVG matrix for the group that holds the drawing in plane coordinates. */
export const viewMatrix = (v: Viewport): string => `matrix(${v.scale} 0 0 ${-v.scale} ${v.tx} ${v.ty})`;

/** Zoom by `factor` so that the plane point under the screen point (sx, sy) stays under it. */
export function zoomAt(v: Viewport, sx: number, sy: number, factor: number): Viewport {
  const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
  const real = scale / v.scale;
  return { scale, tx: sx - (sx - v.tx) * real, ty: sy - (sy - v.ty) * real };
}

export const panBy = (v: Viewport, dx: number, dy: number): Viewport => ({ ...v, tx: v.tx + dx, ty: v.ty + dy });

/** Show `box` (mm) centred in a screen of `width` x `height` pixels with `margin` pixels around it. */
export function fitBox(box: Box, width: number, height: number, margin = 32): Viewport {
  const w = Math.max(box.width, 1e-6);
  const h = Math.max(box.height, 1e-6);
  const scale = clamp(Math.min((width - 2 * margin) / w, (height - 2 * margin) / h), MIN_SCALE, MAX_SCALE);
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  return { scale, tx: width / 2 - centerX * scale, ty: height / 2 + centerY * scale };
}

/**
 * Shows the plane point (x, y) in the middle of a screen of `width` x `height` pixels. The scale stays, unless
 * it is below `minScale` pixels per mm: then the view zooms in to it, so that a small place can be seen.
 */
export function centerOn(v: Viewport, x: number, y: number, width: number, height: number, minScale = 0): Viewport {
  const scale = clamp(Math.max(v.scale, minScale), MIN_SCALE, MAX_SCALE);
  return { scale, tx: width / 2 - x * scale, ty: height / 2 + y * scale };
}

/** Factor for one step of the mouse wheel; smooth for trackpads that send small deltas. */
export const wheelFactor = (deltaY: number): number => Math.exp(-clamp(deltaY, -200, 200) * 0.0015);

/** Scale and centre of two touch points, for pinch zoom. */
export function pinch(a: { x: number; y: number }, b: { x: number; y: number }): { distance: number; cx: number; cy: number } {
  return { distance: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
}
