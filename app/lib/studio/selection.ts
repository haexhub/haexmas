import type { Bounds } from "~/lib/geometry/contour";

/** What the selection needs to know about a drawn part. */
export interface Pickable {
  id: string;
  objectId: string | null;
  bounds: Bounds;
}

/** An object is selected as a whole: a click on one of its parts selects the object (FR-054). */
export const selectableId = (item: Pick<Pickable, "id" | "objectId">): string => item.objectId ?? item.id;

/** Click on a part (`hit`) or on empty space (null). Shift adds the part or takes it out again. */
export function clickSelect(current: readonly string[], hit: string | null, shift: boolean): string[] {
  if (hit === null) return shift ? [...current] : [];
  if (!shift) return [hit];
  return current.includes(hit) ? current.filter((id) => id !== hit) : [...current, hit];
}

export interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** A rectangle dragged from any corner to any other, as a box in the plane. */
export function rectBox(rect: Rect): Pick<Bounds, "minX" | "minY" | "maxX" | "maxY"> {
  return { minX: Math.min(rect.x1, rect.x2), maxX: Math.max(rect.x1, rect.x2), minY: Math.min(rect.y1, rect.y2), maxY: Math.max(rect.y1, rect.y2) };
}

/** The parts a rubber band touches, as selectable ids without duplicates. Shift keeps what was selected. */
export function rectSelect(items: readonly Pickable[], rect: Rect, current: readonly string[], shift: boolean): string[] {
  const box = rectBox(rect);
  const hit = items
    .filter((item) => item.bounds.minX <= box.maxX && item.bounds.maxX >= box.minX && item.bounds.minY <= box.maxY && item.bounds.maxY >= box.minY)
    .map(selectableId);
  return [...new Set(shift ? [...current, ...hit] : hit)];
}
