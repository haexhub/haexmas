import { snapMove, type Guide } from "~/lib/document/snap";
import type { Part } from "~/lib/document/types";
import { placeContour, unionBounds, type Placement } from "~/lib/geometry/placement";
import type { Bounds } from "~/lib/geometry/contour";
import type { Scene } from "~/lib/render/scene";
import { moveCommands, resizeCommand, rotateCommand } from "~/lib/studio/partEdits";
import { clickSelect, rectSelect, selectableId, type Rect } from "~/lib/studio/selection";
import { moveBy, rotateByPointer, scaleByHandle, type Frame, type Handle } from "~/lib/studio/transform";

type Session =
  | { kind: "move"; start: { x: number; y: number }; screen: { x: number; y: number }; ids: string[]; boxes: Bounds[]; moved: boolean; targets: Bounds[] }
  | { kind: "scale"; id: string; handle: Handle; frame: Frame; sizes?: [number, number][] }
  | { kind: "rotate"; id: string; frame: Frame; start: { x: number; y: number } }
  | { kind: "band"; shift: boolean; before: string[] };

const DRAG_THRESHOLD_PX = 3;
const SNAP_PIXELS = 6;
const ANGLE_STEP = 15;

/** The look of a part during a drag: only these values are drawn, nothing is written until the pointer is released (FR-053). */
export type Preview = Partial<Pick<Placement, "x" | "y" | "rotation" | "scaleX" | "scaleY">>;

const frameOf = (part: Part): Frame => ({ ...part, contour: part.fassung.contour });

/**
 * Mouse work on the drawing: click and rubber band select, drag moves with snapping, handles scale and
 * rotate. While the pointer is down, the parts in hand are held back from agents. On release one batch is
 * run, so one drag is one step in the history. Esc or a lost pointer drops the drag without a command.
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
  const busy = ref(false);
  let session: Session | null = null;
  let held: string[] = [];

  const plane = (event: { clientX: number; clientY: number }) => viewport.toPlane(event);
  const screenOf = (event: { clientX: number; clientY: number }) => ({ x: event.clientX, y: event.clientY });
  const grid = () => studio.doc.projects[options.projectId.value]?.grid;

  /** Parts that move with the selection: the selected parts and the parts of selected objects. */
  const selectedParts = () => options.scene.value.items.filter((item) => studio.selection.includes(selectableId(item)));

  function hold(ids: string[]): void {
    held = ids;
    studio.holdParts(ids);
  }

  function finish(): void {
    if (held.length > 0) studio.releaseParts(held);
    held = [];
    session = null;
    preview.value = new Map();
    band.value = null;
    guides.value = [];
    busy.value = false;
  }

  function capture(event: PointerEvent): void {
    options.el.value?.setPointerCapture(event.pointerId);
  }

  function onPartDown(id: string, event: PointerEvent): void {
    viewport.handlers.onPointerDown(event);
    if (viewport.panMode.value || event.button !== 0) return;
    const item = options.scene.value.items.find((i) => i.id === id);
    if (!item) return;
    const target = selectableId(item);
    const next = clickSelect(studio.selection, target, event.shiftKey);
    if (event.shiftKey || !studio.selection.includes(target)) studio.select(next);
    if (!next.includes(target)) return;
    capture(event);
    const moving = options.scene.value.items.filter((i) => next.includes(selectableId(i)));
    const ids = moving.map((i) => i.id);
    const moveSet = new Set(ids);
    const targets: Bounds[] = options.scene.value.items.filter((i) => !moveSet.has(i.id)).map((i) => i.bounds);
    const space = options.space.value;
    if (space) targets.push({ minX: 0, minY: 0, maxX: space.width, maxY: space.height, width: space.width, height: space.height });
    session = { kind: "move", start: plane(event), screen: screenOf(event), ids, boxes: moving.map((i) => i.bounds), moved: false, targets };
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

  function onHandleDown(handle: Handle | "rotate", event: PointerEvent): void {
    if (event.button !== 0) return;
    const [item] = selectedParts();
    const part = item ? studio.doc.parts[item.id] : undefined;
    if (!part) return;
    capture(event);
    hold([part.id]);
    const frame = frameOf(part);
    if (handle === "rotate") {
      session = { kind: "rotate", id: part.id, frame, start: plane(event) };
    } else {
      const size = part.fassung.size;
      session = { kind: "scale", id: part.id, handle, frame, sizes: size.mode === "fixed" ? size.sizes : undefined };
    }
  }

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
        hold(s.ids);
      }
      let dx = at.x - s.start.x;
      let dy = at.y - s.start.y;
      const box = unionBounds(s.boxes)!;
      const moving = { minX: box.minX + dx, maxX: box.maxX + dx, minY: box.minY + dy, maxY: box.maxY + dy };
      const pull = snapMove(moving, { grid: grid(), tolerance: SNAP_PIXELS / viewport.view.value.scale, targets: s.targets, disabled: !options.snap.value || event.altKey });
      dx += pull.dx;
      dy += pull.dy;
      guides.value = pull.guides;
      preview.value = new Map(
        s.ids.map((id) => {
          const part = studio.doc.parts[id]!;
          return [id, moveBy(part, dx, dy)] as const;
        }),
      );
      return;
    }
    if (s.kind === "scale") {
      const corner = s.handle.hx !== 0.5 && s.handle.hy !== 0.5;
      const r = scaleByHandle(s.frame, s.handle, at, { proportional: corner !== event.shiftKey, sizes: s.sizes });
      preview.value = new Map([[s.id, r]]);
      return;
    }
    preview.value = new Map([[s.id, { rotation: rotateByPointer(s.frame, s.start, at, event.shiftKey ? ANGLE_STEP : undefined) }]]);
  }

  async function commit(s: Session, event: PointerEvent): Promise<void> {
    if (s.kind === "band") {
      const r = band.value;
      const small = r && Math.hypot(r.x2 - r.x1, r.y2 - r.y1) * viewport.view.value.scale < DRAG_THRESHOLD_PX;
      if (r && !small) studio.select(rectSelect(options.scene.value.items, r, s.before, s.shift));
      return;
    }
    const entries = [...preview.value.entries()];
    if (s.kind === "move" && !s.moved) {
      // A click on a part of a larger selection narrows the selection to that part.
      if (!event.shiftKey && s.ids.length > 1) {
        const hit = document.elementFromPoint(event.clientX, event.clientY)?.getAttribute("data-part");
        const item = options.scene.value.items.find((i) => i.id === hit);
        if (item) studio.select([selectableId(item)]);
      }
      return;
    }
    if (entries.length === 0) return;
    const commands =
      s.kind === "move"
        ? moveCommands(entries.map(([id, p]) => ({ id, x: p.x!, y: p.y! })))
        : s.kind === "scale"
          ? [resizeCommand(s.id, preview.value.get(s.id) as Parameters<typeof resizeCommand>[1])]
          : [rotateCommand(s.id, preview.value.get(s.id)!.rotation!)];
    await studio.run(commands, options.projectId.value).catch(() => undefined);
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

  /** Esc: drop what is in hand and change nothing. Returns true when there was something to drop. */
  function cancel(): boolean {
    if (!session) return false;
    finish();
    return true;
  }

  /** Handles of the selected part for the drawing: the frame, or null when nothing or several parts are selected. */
  const handleFrame = computed<Frame | null>(() => {
    const items = selectedParts();
    if (items.length !== 1) return null;
    const part = studio.doc.parts[items[0]!.id];
    if (!part) return null;
    return { ...frameOf(part), ...(preview.value.get(part.id) ?? {}) };
  });

  const placedFor = (part: Part): Preview | undefined => preview.value.get(part.id);
  const previewContour = (part: Part) => placeContour(part.fassung.contour, { ...part, ...(placedFor(part) ?? {}) });

  return { preview, band, guides, handleFrame, onPartDown, onBackgroundDown, onHandleDown, onPointerMove, onPointerUp, cancel, previewContour };
}
