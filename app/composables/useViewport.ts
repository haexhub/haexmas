import { useEventListener, useResizeObserver } from "@vueuse/core";
import { panBy, pinch, fitBox, viewMatrix, wheelFactor, zoomAt, toPlane, type Box, type Viewport } from "~/lib/render/viewport";

/**
 * Zoom and pan of a drawing view (DESIGN.md: wheel zooms to the pointer, space plus drag or the
 * middle button pans, two fingers pinch). The arithmetic is in `lib/render/viewport.ts`; this
 * wires it to the events of one element.
 */
export function useViewport(container: Ref<HTMLElement | null>, handTool: Ref<boolean> = ref(false)) {
  const view = ref<Viewport>({ scale: 1, tx: 0, ty: 0 });
  const size = ref({ width: 0, height: 0 });
  const panning = ref(false);
  const spaceDown = ref(false);
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchDistance = 0;
  let fitted = false;
  /** Dragging pans: while space is held, or when the hand tool is chosen. */
  const panMode = computed(() => spaceDown.value || handTool.value);

  const local = (event: { clientX: number; clientY: number }) => {
    const rect = container.value!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  useResizeObserver(container, ([entry]) => {
    if (!entry) return;
    size.value = { width: entry.contentRect.width, height: entry.contentRect.height };
  });

  /** Show `box` (mm) in the middle of the view. */
  function fit(box: Box): void {
    if (size.value.width === 0 || size.value.height === 0) return;
    view.value = fitBox(box, size.value.width, size.value.height);
    fitted = true;
  }

  /** Fit once, the first time there is both a size and something to show. */
  function fitOnce(box: Box | null): void {
    if (!fitted && box) fit(box);
  }

  function zoomBy(factor: number): void {
    view.value = zoomAt(view.value, size.value.width / 2, size.value.height / 2, factor);
  }

  function onWheel(event: WheelEvent): void {
    event.preventDefault();
    const at = local(event);
    // A pinch on a trackpad arrives as a wheel with ctrlKey; it zooms like the wheel does.
    view.value = zoomAt(view.value, at.x, at.y, wheelFactor(event.deltaY * (event.deltaMode === 1 ? 16 : 1)));
  }

  function onPointerDown(event: PointerEvent): void {
    pointers.set(event.pointerId, local(event));
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = pinch(a!, b!).distance;
    }
    if (event.button === 1 || panMode.value) {
      panning.value = true;
      container.value?.setPointerCapture(event.pointerId);
      event.preventDefault();
    }
  }

  function onPointerMove(event: PointerEvent): void {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = local(event);
    pointers.set(event.pointerId, now);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const next = pinch(a!, b!);
      if (pinchDistance > 0) view.value = zoomAt(view.value, next.cx, next.cy, next.distance / pinchDistance);
      pinchDistance = next.distance;
    } else if (panning.value) {
      view.value = panBy(view.value, now.x - before.x, now.y - before.y);
    }
  }

  function onPointerUp(event: PointerEvent): void {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
    if (pointers.size === 0) panning.value = false;
  }

  const editing = (event: KeyboardEvent): boolean => {
    const target = event.target as HTMLElement | null;
    return !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
  };
  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    if (event.code === "Space" && !editing(event)) {
      spaceDown.value = true;
      event.preventDefault();
    }
  });
  useEventListener(window, "keyup", (event: KeyboardEvent) => {
    if (event.code === "Space") spaceDown.value = false;
  });

  return {
    view,
    size,
    panning,
    spaceDown,
    panMode,
    matrix: computed(() => viewMatrix(view.value)),
    fit,
    fitOnce,
    zoomBy,
    toPlane: (event: { clientX: number; clientY: number }) => {
      const at = local(event);
      return toPlane(view.value, at.x, at.y);
    },
    handlers: { onWheel, onPointerDown, onPointerMove, onPointerUp },
  };
}
