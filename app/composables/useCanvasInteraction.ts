import { snapMove, type Guide } from "~/lib/document/snap";
import { handleFrameOfObject, objectParts } from "~/lib/document/objects";
import type { Part } from "~/lib/document/types";
import { mapPartPlacement, type GroupFrame } from "~/lib/geometry/groupFrame";
import { placeContour, unionBounds, type Placement } from "~/lib/geometry/placement";
import type { Bounds } from "~/lib/geometry/contour";
import type { Scene } from "~/lib/render/scene";
import { nudgeCommands, resizeCommand, rotateCommand, scaleObjectCommand } from "~/lib/studio/partEdits";
import { clickSelect, rectSelect, selectableId, targetsOf, type Rect, type Target } from "~/lib/studio/selection";
import { moveBy, rotateByPointer, scaleByHandle, type Frame, type Handle, type Resolved } from "~/lib/studio/transform";

type Session =
  | { kind: "move"; start: { x: number; y: number }; screen: { x: number; y: number }; ids: string[]; targets: Target[]; boxes: Bounds[]; moved: boolean; others: Bounds[]; delta: { dx: number; dy: number } }
  | { kind: "scale"; target: Target; handle: Handle; frame: Frame; sizes?: [number, number][]; result?: Resolved }
  | { kind: "rotate"; target: Target; frame: Frame; start: { x: number; y: number }; result?: number }
  | { kind: "band"; shift: boolean; before: string[] };

const DRAG_THRESHOLD_PX = 3;
const SNAP_PIXELS = 6;
const ANGLE_STEP = 15;

/** The look of a part during a drag: only these values are drawn, nothing is written until the pointer is released (FR-053). */
export type Preview = Partial<Pick<Placement, "x" | "y" | "rotation" | "scaleX" | "scaleY" | "mirror">>;

const frameOfPart = (part: Part): Frame => ({ ...part, contour: part.fassung.contour });

/**
 * Mouse work on the drawing: click and rubber band select, drag moves with snapping, handles scale and
 * rotate. An object is one thing: it moves, turns and scales evenly as a whole; a double click goes into it
 * and selects its parts one by one. While the pointer is down, what is in hand is held back from agents.
 * On release one batch is run, so one drag is one step in the history. Esc or a lost pointer drops the drag.
 */
export function useCanvasInteraction(options: {
  projectId: Ref<string>;
  el: Ref<HTMLElement | null>;
  viewport: ReturnType<typeof useViewport>;
  scene: ComputedRef<Scene>;
  snap: Ref<boolean>;
  space: ComputedRef<{ width: number; height: number } | null>;
}) {
  const studio = useStudioStore();
  const { viewport } = options;

  const preview = shallowRef(new Map<string, Preview>());
  const band = ref<Rect | null>(null);
  const guides = ref<Guide[]>([]);
  /** The frame of the one selected thing while it is in hand, so that the handles follow it. */
  const live = shallowRef<Frame | null>(null);
  const busy = ref(false);
  let session: Session | null = null;
  let held: string[] = [];

  const plane = (event: { clientX: number; clientY: number }) => viewport.toPlane(event);
  const grid = () => studio.doc.projects[options.projectId.value]?.grid;
  const pickable = (item: { id: string; objectId: string | null }) => selectableId(item, studio.entered);

  function hold(ids: string[]): void {
    held = ids;
    studio.holdParts(ids);
  }

  function finish(): void {
    if (held.length > 0) studio.releaseParts(held);
    held = [];
    session = null;
    preview.value = new Map();
    live.value = null;
    band.value = null;
    guides.value = [];
    busy.value = false;
  }

  const capture = (event: PointerEvent) => options.el.value?.setPointerCapture(event.pointerId);

  /** Ids to hold while a target is in hand: the target and, for an object, its parts. */
  const holdIds = (targets: Target[]) => targets.flatMap((t) => (t.kind === "object" ? [t.id, ...objectParts(studio.doc, t.id).map((p) => p.id)] : [t.id]));

  function onPartDown(id: string, event: PointerEvent): void {
    viewport.handlers.onPointerDown(event);
    if (viewport.panMode.value || event.button !== 0) return;
    const item = options.scene.value.items.find((i) => i.id === id);
    if (!item) return;
    const target = pickable(item);
    const next = clickSelect(studio.selection, target, event.shiftKey);
    if (event.shiftKey || !studio.selection.includes(target)) studio.select(next);
    if (!next.includes(target)) return;
    capture(event);
    const targets = targetsOf(studio.doc, next);
    const inHand = new Set(targets.flatMap((t) => (t.kind === "object" ? objectParts(studio.doc, t.id).map((p) => p.id) : [t.id])));
    const moving = options.scene.value.items.filter((i) => inHand.has(i.id));
    const others: Bounds[] = options.scene.value.items.filter((i) => !inHand.has(i.id)).map((i) => i.bounds);
    const space = options.space.value;
    if (space) others.push({ minX: 0, minY: 0, maxX: space.width, maxY: space.height, width: space.width, height: space.height });
    session = { kind: "move", start: plane(event), screen: { x: event.clientX, y: event.clientY }, ids: moving.map((i) => i.id), targets, boxes: moving.map((i) => i.bounds), moved: false, others, delta: { dx: 0, dy: 0 } };
  }

  /** Double click on a part of an object goes into the object: its parts are selected one by one. */
  function onPartDouble(id: string): void {
    const part = studio.doc.parts[id];
    if (!part?.objectId) return;
    studio.entered = part.objectId;
    studio.select([id]);
  }

  function onBackgroundDown(event: PointerEvent): void {
    viewport.handlers.onPointerDown(event);
    if (viewport.panMode.value || event.button !== 0) return;
    capture(event);
    const at = plane(event);
    band.value = { x1: at.x, y1: at.y, x2: at.x, y2: at.y };
    session = { kind: "band", shift: event.shiftKey, before: [...studio.selection] };
    if (!event.shiftKey) studio.select([]);
  }

  /** The one target the handles work on, or null. */
  const singleTarget = computed<Target | null>(() => {
    const targets = targetsOf(studio.doc, studio.selection).filter((t) => (t.kind === "object" ? studio.doc.objects[t.id]?.projectId : studio.doc.parts[t.id]?.projectId) === options.projectId.value);
    return targets.length === 1 ? targets[0]! : null;
  });

  function frameOfTarget(target: Target): Frame | null {
    if (target.kind === "part") {
      const part = studio.doc.parts[target.id];
      return part ? frameOfPart(part) : null;
    }
    const object = studio.doc.objects[target.id];
    return object ? handleFrameOfObject(object, objectParts(studio.doc, object.id)) : null;
  }

  function onHandleDown(handle: Handle | "rotate", event: PointerEvent): void {
    if (event.button !== 0) return;
    const target = singleTarget.value;
    const frame = target ? frameOfTarget(target) : null;
    if (!target || !frame) return;
    capture(event);
    hold(holdIds([target]));
    if (handle === "rotate") {
      session = { kind: "rotate", target, frame, start: plane(event) };
    } else {
      const size = target.kind === "part" ? studio.doc.parts[target.id]?.fassung.size : undefined;
      session = { kind: "scale", target, handle, frame, sizes: size?.mode === "fixed" ? size.sizes : undefined };
    }
  }

  /** Draws every part of an object as the group takes it from `from` to `to`. */
  function previewObject(objectId: string, from: GroupFrame, to: GroupFrame): void {
    preview.value = new Map(objectParts(studio.doc, objectId).map((p) => [p.id, mapPartPlacement(from, to, p)] as const));
  }

  const groupOf = (frame: Frame): GroupFrame => ({ x: frame.x, y: frame.y, rotation: frame.rotation, scale: frame.scaleX, mirror: frame.mirror });

  function onPointerMove(event: PointerEvent): void {
    viewport.handlers.onPointerMove(event);
    const s = session;
    if (!s) return;
    const at = plane(event);
    if (s.kind === "band") {
      band.value = { ...band.value!, x2: at.x, y2: at.y };
      return;
    }
    if (s.kind === "move") {
      if (!s.moved) {
        if (Math.hypot(event.clientX - s.screen.x, event.clientY - s.screen.y) < DRAG_THRESHOLD_PX) return;
        s.moved = true;
        hold(holdIds(s.targets));
      }
      let dx = at.x - s.start.x;
      let dy = at.y - s.start.y;
      const box = unionBounds(s.boxes)!;
      const pull = snapMove(
        { minX: box.minX + dx, maxX: box.maxX + dx, minY: box.minY + dy, maxY: box.maxY + dy },
        { grid: grid(), tolerance: SNAP_PIXELS / viewport.view.value.scale, targets: s.others, disabled: !options.snap.value || event.altKey },
      );
      dx += pull.dx;
      dy += pull.dy;
      s.delta = { dx, dy };
      guides.value = pull.guides;
      preview.value = new Map(s.ids.map((id) => [id, moveBy(studio.doc.parts[id]!, dx, dy)] as const));
      const only = s.targets.length === 1 ? frameOfTarget(s.targets[0]!) : null;
      live.value = only ? { ...only, ...moveBy(only, dx, dy) } : null;
      return;
    }
    if (s.kind === "scale") {
      const handle = s.handle;
      const corner = handle.hx !== 0.5 && handle.hy !== 0.5;
      // An object scales evenly; a part's corners keep its proportions unless Shift frees them.
      const proportional = s.target.kind === "object" ? true : corner !== event.shiftKey;
      const r = scaleByHandle(s.frame, handle, at, { proportional, sizes: s.sizes });
      s.result = r;
      live.value = { ...s.frame, x: r.x, y: r.y, scaleX: r.scaleX, scaleY: s.target.kind === "object" ? r.scaleX : r.scaleY };
      if (s.target.kind === "object") previewObject(s.target.id, groupOf(s.frame), { ...groupOf(s.frame), x: r.x, y: r.y, scale: r.scaleX });
      else preview.value = new Map([[s.target.id, r]]);
      return;
    }
    const rotation = rotateByPointer(s.frame, s.start, at, event.shiftKey ? ANGLE_STEP : undefined);
    s.result = rotation;
    live.value = { ...s.frame, rotation };
    if (s.target.kind === "object") previewObject(s.target.id, groupOf(s.frame), { ...groupOf(s.frame), rotation });
    else preview.value = new Map([[s.target.id, { rotation }]]);
  }

  async function commit(s: Session, event: PointerEvent): Promise<void> {
    if (s.kind === "band") {
      const r = band.value;
      const small = r && Math.hypot(r.x2 - r.x1, r.y2 - r.y1) * viewport.view.value.scale < DRAG_THRESHOLD_PX;
      if (r && !small) studio.select(rectSelect(options.scene.value.items, r, s.before, s.shift, studio.entered));
      return;
    }
    if (s.kind === "move") {
      if (!s.moved) {
        // A click on a part of a larger selection narrows the selection to that part.
        if (!event.shiftKey && s.targets.length > 1) {
          const hit = document.elementFromPoint(event.clientX, event.clientY)?.getAttribute("data-part");
          const item = options.scene.value.items.find((i) => i.id === hit);
          if (item) studio.select([pickable(item)]);
        }
        return;
      }
      await studio.run(nudgeCommands(s.targets, s.delta.dx, s.delta.dy), options.projectId.value).catch(() => undefined);
      return;
    }
    if (s.kind === "scale" && s.result) {
      const command = s.target.kind === "object" ? scaleObjectCommand(s.target.id, s.result) : resizeCommand(s.target.id, s.result);
      await studio.run([command], options.projectId.value).catch(() => undefined);
    } else if (s.kind === "rotate" && s.result !== undefined) {
      await studio.run([rotateCommand(s.target.id, s.result, s.target.kind)], options.projectId.value).catch(() => undefined);
    }
  }

  async function onPointerUp(event: PointerEvent): Promise<void> {
    viewport.handlers.onPointerUp(event);
    const s = session;
    if (!s || busy.value) return;
    busy.value = true;
    try {
      await commit(s, event);
    } finally {
      finish();
    }
  }

  /** Esc: drop what is in hand and change nothing; else go out of an object; else clear the selection. */
  function cancel(): boolean {
    if (session) {
      finish();
      return true;
    }
    if (studio.entered) {
      const object = studio.entered;
      studio.entered = null;
      studio.select([object]);
      return true;
    }
    return false;
  }

  /** Frame of the one selected thing for the handles, as it looks right now (during a drag: as it will be). */
  const handleFrame = computed<Frame | null>(() => {
    const target = singleTarget.value;
    return target ? (live.value ?? frameOfTarget(target)) : null;
  });

  const previewContour = (part: Part) => placeContour(part.fassung.contour, { ...part, ...(preview.value.get(part.id) ?? {}) });

  return { preview, band, guides, handleFrame, onPartDown, onPartDouble, onBackgroundDown, onHandleDown, onPointerMove, onPointerUp, cancel, previewContour };
}
