import { useIntersectionObserver } from "@vueuse/core";
import { svgDataUrl } from "~/lib/catalog/previewUrl";
import { projectThumbnail } from "~/lib/document/projectThumbnail";
import { exampleThumbnail } from "~/lib/examples/thumbnail";
import { initGeometry } from "~/lib/geometry/clipperAdapter";

/** What a tile shows a picture of. A project's `version` (its change time) says when the picture is stale. */
export type ThumbnailSource = { kind: "project"; id: string; version: string | null } | { kind: "example"; id: string };

/** Finished pictures by source, for the life of the window: going back to the list does not draw them again. */
const cache = new Map<string, string>();

/** One picture at a time and one turn of the event loop between them, so a long list never blocks the page. */
let queue: Promise<unknown> = Promise.resolve();
const later = <T>(job: () => Promise<T>): Promise<T> => {
  const result = queue.then(() => new Promise<void>((resolve) => setTimeout(resolve)).then(job));
  queue = result.catch(() => undefined);
  return result;
};

const keyOf = (source: ThumbnailSource): string => (source.kind === "example" ? `example:${source.id}` : `project:${source.id}:${source.version ?? ""}`);

/**
 * The picture of a project or of an example as an image source: `undefined` while it is drawn, `""` when there is
 * nothing to show. Drawing starts when the tile is on screen, not when the list is built.
 */
export function useThumbnail(source: MaybeRefOrGetter<ThumbnailSource>) {
  const studio = useStudioStore();
  const url = ref<string | undefined>();
  const target = ref<HTMLElement | null>(null);
  const visible = ref(false);

  useIntersectionObserver(target, ([entry]) => {
    if (entry?.isIntersecting) visible.value = true;
  });

  watch(
    [() => toValue(source), visible],
    async ([current, shown]) => {
      if (!shown) return;
      const key = keyOf(current);
      const known = cache.get(key);
      if (known !== undefined) {
        url.value = known;
        return;
      }
      url.value = undefined;
      const svg = await later(async () => {
        await initGeometry();
        return current.kind === "example" ? exampleThumbnail(current.id) : projectThumbnail(studio.services().store.storage, current.id);
      }).catch(() => "");
      const made = svg === "" ? "" : svgDataUrl(svg);
      cache.set(key, made);
      if (keyOf(toValue(source)) === key) url.value = made;
    },
    { immediate: true },
  );

  return { url, target };
}
