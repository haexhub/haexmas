import { useEventListener } from "@vueuse/core";
import { nudgeCommands } from "~/lib/studio/partEdits";
import { isTypingTarget, keyAction } from "~/lib/studio/keymap";
import { selectableId, targetsOf } from "~/lib/studio/selection";

/** Things copied with Ctrl+C; Ctrl+V puts copies of them into the open project. */
const clipboard = ref<string[]>([]);

/** Keys of the editor (FR-052). The mapping from key to action is `lib/studio/keymap.ts`; this carries the actions out. */
export function useEditorKeyboard(options: { projectId: Ref<string>; cancel: () => boolean }) {
  const studio = useStudioStore();
  const { tool } = useEditorPrefs();
  const project = () => studio.doc.projects[options.projectId.value];
  const actions = usePartActions(options.projectId);

  const inProject = (id: string) => (studio.doc.parts[id]?.projectId ?? studio.doc.objects[id]?.projectId) === options.projectId.value;
  /** The things the selection stands for: objects as a whole and loose parts. */
  const targets = () => targetsOf(studio.doc, studio.selection.filter(inProject));

  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    const picked = targets();
    const action = keyAction(event, { typing: isTypingTarget(event.target), hasSelection: picked.length > 0 });
    if (!action) return;
    event.preventDefault();
    const ids = picked.map((t) => t.id);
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
        void actions.remove(ids);
        break;
      case "duplicate":
        void actions.duplicate(ids);
        break;
      case "group":
        void actions.group(ids);
        break;
      case "ungroup":
        void actions.ungroup(ids);
        break;
      case "copy":
        clipboard.value = ids;
        break;
      case "paste": {
        const copies = clipboard.value.filter((id) => inProject(id));
        if (copies.length > 0) void actions.duplicate(copies);
        break;
      }
      case "selectAll":
        studio.select([
          ...new Set(
            Object.values(studio.doc.parts)
              .filter((p) => p.projectId === options.projectId.value)
              .map((p) => selectableId(p, studio.entered)),
          ),
        ]);
        break;
      case "nudge": {
        const step = (action.large ? project()?.stepLarge : project()?.stepSmall) ?? (action.large ? 5 : 0.5);
        void studio.run(nudgeCommands(picked, action.dx * step, action.dy * step), options.projectId.value).catch(() => undefined);
        break;
      }
    }
  });
}
