import { useEventListener } from "@vueuse/core";

export interface SvgImport {
  name: string;
  text: string;
}

const isSvgFile = (file: File): boolean => file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");
const looksLikeSvg = (text: string): boolean => /<svg[\s>]/i.test(text);
const nameOf = (file: string): string => file.replace(/\.svg$/i, "").replace(/[_-]+/g, " ").trim();

/**
 * Takes an SVG file dropped on the page or SVG text pasted from the clipboard and hands it over as `pending`.
 * The page then asks for material and color of the first variant before it creates the catalog part.
 */
export function useSvgDrop(options: { enabled?: Ref<boolean> } = {}) {
  const pending = ref<SvgImport | null>(null);
  const dragging = ref(false);
  const active = () => options.enabled?.value ?? true;

  async function take(file: File): Promise<void> {
    const text = await file.text();
    if (!looksLikeSvg(text)) return;
    pending.value = { name: nameOf(file.name) || "SVG", text };
  }

  useEventListener(window, "dragover", (event: DragEvent) => {
    if (!active() || !event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragging.value = true;
  });
  useEventListener(window, "dragleave", (event: DragEvent) => {
    if (event.relatedTarget === null) dragging.value = false;
  });
  useEventListener(window, "drop", (event: DragEvent) => {
    dragging.value = false;
    if (!active()) return;
    const file = [...(event.dataTransfer?.files ?? [])].find(isSvgFile);
    if (!file) return;
    event.preventDefault();
    void take(file);
  });
  useEventListener(window, "paste", (event: ClipboardEvent) => {
    if (!active()) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
    const file = [...(event.clipboardData?.files ?? [])].find(isSvgFile);
    if (file) {
      event.preventDefault();
      void take(file);
      return;
    }
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (looksLikeSvg(text)) {
      event.preventDefault();
      pending.value = { name: "SVG", text };
    }
  });

  return { pending, dragging, clear: () => (pending.value = null) };
}
