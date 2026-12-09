/**
 * The nine tools and what each may do (contracts/tools.md). `manifest.test.ts` holds the manifest
 * to this table. Only `delete_items` is destructive: the host asks before every call (FR-033).
 */
export type ToolEffect = "read" | "change" | "destructive";

export const TOOL_EFFECTS = {
  list_projects: "read",
  read_project: "read",
  search_catalog: "read",
  get_preview: "read",
  run_checks: "read",
  describe_commands: "read",
  apply_commands: "change",
  undo_redo: "change",
  delete_items: "destructive",
} as const satisfies Record<string, ToolEffect>;

export type ToolName = keyof typeof TOOL_EFFECTS;
