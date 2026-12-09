import { toast } from "vue-sonner";
import { foldRun, type AgentSeries } from "~/lib/studio/agentSeries";

const NOTICE_ID = "agent-series";
const MAX_UNDO_STEPS = 20;

/**
 * One notice per series of changes by an agent: "{name} changed {n} parts", updated while the series
 * goes on, with a button that takes the whole series back (FR-049). Mount it once, in the app.
 */
export function useAgentNotice(): void {
  const studio = useStudioStore();
  const { t } = useI18n();
  let series: AgentSeries | null = null;

  watch(
    () => studio.lastRun,
    (event) => {
      if (!event) return;
      series = foldRun(series, event);
      if (!series) {
        toast.dismiss(NOTICE_ID);
        return;
      }
      const current = series;
      // Only parts count; the ids of layers, materials and the like are no "Teile".
      const parts = [...current.ids].filter((id) => studio.doc.parts[id]).length;
      const message = parts > 0 ? t("agent.changedParts", { name: current.agent, n: parts }, parts) : t("agent.changed", { name: current.agent });
      toast(message, {
        id: NOTICE_ID,
        duration: 12000,
        action: {
          label: t("editor.undo"),
          onClick: () => {
            const steps = Math.min(current.steps, MAX_UNDO_STEPS);
            series = null;
            void studio.run([{ command: "history.undo", args: { steps } }], current.scope).catch(() => undefined);
          },
        },
      });
    },
  );
}
