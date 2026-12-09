import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { readVia } from "./session";

export const createDescribeCommandsTools = (deps: ToolDepsFn): ToolHandlers => ({
  describe_commands: defineTool(async (input) => {
    const d = await deps();
    return readVia(d, "catalog", "commands.describe", input.names === undefined ? {} : { names: input.names });
  }),
});
