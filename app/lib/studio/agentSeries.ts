import type { RunEvent } from "~/lib/commands/run";

/** A run of changes by one agent that the user sees as one thing (FR-049): it can be undone as a whole. */
export interface AgentSeries {
  agent: string;
  scope: string;
  /** Ids the agent's commands created or changed. */
  ids: Set<string>;
  /** History steps the series wrote: undoing it takes back this many. */
  steps: number;
}

/**
 * Folds a finished run into the series in progress. Returns the series after the run, or null when there is none:
 * a run by the user, a read, or a run that wrote nothing ends the series, because undo could no longer take back only the agent's steps.
 * A different agent or another history scope starts a new series.
 */
export function foldRun(current: AgentSeries | null, event: RunEvent): AgentSeries | null {
  const { actor } = event.input;
  if (actor.kind !== "agent") return null;
  if (event.output.historySeq === null) return current;
  const same = current && current.agent === actor.name && current.scope === event.output.scope;
  const series: AgentSeries = same ? current : { agent: actor.name, scope: event.output.scope, ids: new Set(), steps: 0 };
  for (const result of event.output.results) for (const id of result.ids) series.ids.add(id);
  series.steps += 1;
  return series;
}
