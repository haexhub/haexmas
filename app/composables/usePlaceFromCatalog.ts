import { toast } from "vue-sonner";
import { planPlace, type PlaceChoice, type PlaceRequest } from "~/lib/studio/placeFromCatalog";

/** A part waiting for the user to say which variant and color. Shared, so the page and the panel see the same question. */
const pending = ref<{ request: PlaceRequest; choices: PlaceChoice[] } | null>(null);

/**
 * Putting a catalog part into the work (FR-047): drops from the panel, the plus button, and the
 * question for the variant when the part has several. The command is the same one an agent runs.
 */
export function usePlaceFromCatalog() {
  const studio = useStudioStore();
  const { t } = useI18n();

  async function run(request: PlaceRequest): Promise<void> {
    const plan = planPlace(studio.doc, request);
    const name = studio.doc.catalogItems[request.itemId]?.name ?? "";
    if (plan.kind === "choose") {
      pending.value = { request, choices: plan.choices };
      return;
    }
    if (plan.kind === "refused") {
      toast.error(plan.reason === "no_layer" ? t("catalog.noLayer") : plan.reason === "too_few_layers" ? t("catalog.tooFewLayers", { name }) : t("catalog.noVariant", { name }));
      return;
    }
    pending.value = null;
    const out = await studio.run([plan.command], request.projectId);
    const id = out.results[0]?.ids[0];
    if (id) studio.select([id]);
  }

  /** Where the middle of a new part goes when it is not dropped: the middle of the build space, else the origin. */
  function centerOf(projectId: string): { x: number; y: number } {
    const project = studio.doc.projects[projectId];
    return project?.boundsW != null && project.boundsH != null ? { x: project.boundsW / 2, y: project.boundsH / 2 } : { x: 0, y: 0 };
  }

  const place = (projectId: string, itemId: string, at?: { x: number; y: number }) =>
    run({ projectId, itemId, ...(at ?? centerOf(projectId)), layerId: studio.activeLayer });
  const choose = (variantId: string, colorId: string | null) =>
    pending.value ? run({ ...pending.value.request, variantId, ...(colorId ? { colorId } : {}) }) : Promise.resolve();
  const cancel = () => (pending.value = null);

  return { pending, place, choose, cancel };
}
