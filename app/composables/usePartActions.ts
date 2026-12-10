import { toast } from "vue-sonner";
import { deleteCommands, duplicateCommands } from "~/lib/studio/partEdits";
import { targetsOf } from "~/lib/studio/selection";

/** The part whose catalog part is being replaced; the dialog sits in the right-hand area and listens to this. */
const replaceTarget = ref<string | null>(null);

/** What the list, the context menu and the property panel do with parts: one place, so they all run the same commands (FR-056, FR-028, FR-058). */
export function usePartActions(projectId: Ref<string>) {
  const studio = useStudioStore();
  const { t } = useI18n();
  const run = (commands: Parameters<typeof studio.run>[0], scope: string = projectId.value) => studio.run(commands, scope).catch(() => undefined);

  /** Ids of parts and objects; an object brings its parts. */
  const targets = (ids: string[]) => targetsOf(studio.doc, ids);

  async function duplicate(ids: string[]): Promise<void> {
    const out = await run(duplicateCommands(targets(ids)));
    // The copy of an object is the object itself, not the parts that came along.
    if (out) studio.select(out.results.map((r) => r.ids[0]!));
  }

  async function remove(ids: string[]): Promise<void> {
    // No question asked: undo catches it (FR-056).
    if (await run(deleteCommands(targets(ids)))) studio.select(studio.selection.filter((id) => !!studio.doc.parts[id] || !!studio.doc.objects[id]));
  }

  /** Puts loose parts into one object (Ctrl+G). */
  async function group(ids: string[]): Promise<void> {
    const parts = targets(ids).filter((t) => t.kind === "part" && !studio.doc.parts[t.id]?.objectId).map((t) => t.id);
    if (parts.length < 2) return void toast.error(t("objects.needTwo"));
    const count = Object.values(studio.doc.objects).filter((o) => o.projectId === projectId.value).length;
    const out = await run([{ command: "object.group", args: { parts, name: t("objects.newName", { n: count + 1 }) } }]);
    if (out) studio.select([out.results[0]!.ids[0]!]);
  }

  /** Takes objects apart (Ctrl+Shift+G): the parts stay selected. */
  async function ungroup(ids: string[]): Promise<void> {
    const objects = targets(ids).filter((x) => x.kind === "object");
    if (objects.length === 0) return;
    const out = await run(objects.map((o) => ({ command: "object.ungroup", args: { id: o.id } })));
    if (out) studio.select(out.results.flatMap((r) => r.ids));
  }

  const lock = (ids: string[], locked: boolean) => {
    const found = targets(ids);
    const objects = found.filter((x) => x.kind === "object").map((x) => x.id);
    const parts = found.filter((x) => x.kind === "part").map((x) => x.id);
    return run([
      ...(parts.length > 0 ? [{ command: "part.lock", args: { ids: parts, locked } }] : []),
      ...(objects.length > 0 ? [{ command: "object.lock", args: { ids: objects, locked } }] : []),
    ]);
  };

  async function promote(id: string): Promise<void> {
    const name = studio.doc.parts[id]?.name ?? studio.doc.objects[id]?.name ?? "";
    // The catalog is shared by all projects, so the step goes into the catalog's own history.
    const out = await run([{ command: "catalog.promote", args: studio.doc.objects[id] ? { object: id } : { part: id } }], "catalog");
    if (out) toast.success(t("property.promoted", { name }));
  }

  async function replaceWith(id: string, itemId: string, variantId: string): Promise<void> {
    replaceTarget.value = null;
    await run([{ command: "part.replace", args: { id, item: itemId, variant: variantId } }]);
  }

  /** Moves a part to another layer. */
  const moveToLayer = (id: string, layerId: string) => run([{ command: "part.update", args: { id, layer: layerId } }]);

  return { duplicate, remove, group, ungroup, lock, promote, replaceWith, moveToLayer, replaceTarget, requestReplace: (id: string) => (replaceTarget.value = id) };
}
