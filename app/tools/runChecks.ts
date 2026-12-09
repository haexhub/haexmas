import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { resolveProject } from "./session";

/**
 * The checks come with the checks story (US5, `app/lib/checks/run.ts`). Until then the tool
 * answers an empty list and says so, so that an agent does not mistake it for "all clear".
 */
export const createRunChecksTools = (deps: ToolDepsFn): ToolHandlers => ({
  run_checks: defineTool(async (input) => {
    const d = await deps();
    await resolveProject(d, input.project);
    return {
      findings: [],
      checked: [],
      note: "The checks are not available yet: this empty list does not mean the project is free of problems.",
    };
  }),
});
