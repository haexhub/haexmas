import { useEventListener } from "@vueuse/core";
import { deleteCommands, duplicateCommands, nudgeCommands } from "~/lib/studio/partEdits";
import { isTypingTarget, keyAction } from "~/lib/studio/keymap";
import { selectableId } from "~/lib/studio/selection";

/** Parts copied with Ctrl+C; Ctrl+V puts copies of them into the open project. */
const clipboard = ref<string[]>([]);

/** Keys of the editor (FR-052). The mapping from key to action is `lib/studio/keymap.ts`; this carries the actions out. */
export function useEditorKeyboard(options: { projectId: Ref<string>; cancel: () => boolean }) {
  const studio = useStudioStore();
  const { tool } = useEditorPrefs();
  const project = () => studio.doc.projects[options.projectId.value];

  /** The parts the selection stands for: selected parts and the parts of selected objects. */
  const selectedParts = () =>
    Object.values(studio.doc.parts).filter((p) => p.projectId === options.projectId.value && studio.selection.some((id) => id === p.id || id === p.objectId));

  async function copiesOf(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const out = await studio.run(duplicateCommands(ids), options.projectId.value).catch(() => undefined);
    if (out) studio.select(out.results.flatMap((r) => r.ids));
  }

  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    const parts = selectedParts();
    const action = keyAction(event, { typing: isTypingTarget(event.target), hasSelection: parts.length > 0 });
    if (!action) return;
    event.preventDefault();
    const scope = options.projectId.value;
    switch (action.type) {
      case "tool":
        tool.value = action.tool;
        break;
      case "undo":
        void studio.undo();
        break;
      case "redo":
        void studio.redo();
        break;
      case "escape":
        if (!options.cancel()) studio.select([]);
        break;
      case "delete":
        void studio.run(deleteCommands(parts.map((p) => p.id)), scope).then(() => studio.select([])).catch(() => undefined);
        break;
      case "duplicate":
        void copiesOf(parts.map((p) => p.id));
        break;
      case "copy":
        clipboard.value = parts.map((p) => p.id);
        break;
      case "paste":
        void copiesOf(clipboard.value.filter((id) => studio.doc.parts[id]?.projectId === scope));
        break;
      case "selectAll":
        studio.select([...new Set(Object.values(studio.doc.parts).filter((p) => p.projectId === scope).map(selectableId))]);
        break;
      case "nudge": {
        const step = (action.large ? project()?.stepLarge : project()?.stepSmall) ?? (action.large ? 5 : 0.5);
        void studio.run(nudgeCommands(parts, action.dx * step, action.dy * step), scope).catch(() => undefined);
        break;
      }
    }
  });
}
