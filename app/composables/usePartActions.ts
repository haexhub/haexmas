import { toast } from "vue-sonner";
import { deleteCommands, duplicateCommands } from "~/lib/studio/partEdits";

/** The part whose catalog part is being replaced; the dialog sits in the right-hand area and listens to this. */
const replaceTarget = ref<string | null>(null);

/** What the list, the context menu and the property panel do with parts: one place, so they all run the same commands (FR-056, FR-028, FR-058). */
export function usePartActions(projectId: Ref<string>) {
  const studio = useStudioStore();
  const { t } = useI18n();
  const run = (commands: Parameters<typeof studio.run>[0], scope: string = projectId.value) => studio.run(commands, scope).catch(() => undefined);

  async function duplicate(ids: string[]): Promise<void> {
    const out = await run(duplicateCommands(ids));
    if (out) studio.select(out.results.flatMap((r) => r.ids));
  }

  async function remove(ids: string[]): Promise<void> {
    // No question asked: undo catches it (FR-056).
    if (await run(deleteCommands(ids))) studio.select(studio.selection.filter((id) => !ids.includes(id)));
  }

  async function promote(id: string): Promise<void> {
    const name = studio.doc.parts[id]?.name ?? "";
    // The catalog is shared by all projects, so the step goes into the catalog's own history.
    const out = await run([{ command: "catalog.promote", args: { part: id } }], "catalog");
    if (out) toast.success(t("property.promoted", { name }));
  }

  async function replaceWith(id: string, itemId: string, variantId: string): Promise<void> {
    replaceTarget.value = null;
    await run([{ command: "part.replace", args: { id, item: itemId, variant: variantId } }]);
  }

  /** Moves a part to another layer. */
  const moveToLayer = (id: string, layerId: string) => run([{ command: "part.update", args: { id, layer: layerId } }]);

  return { duplicate, remove, promote, replaceWith, moveToLayer, replaceTarget, requestReplace: (id: string) => (replaceTarget.value = id) };
}
