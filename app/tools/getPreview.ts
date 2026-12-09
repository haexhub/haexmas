import { renderPreview, type PreviewOptions } from "~/lib/render/preview";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { resolveProject } from "./session";

export const createGetPreviewTools = (deps: ToolDepsFn): ToolHandlers => ({
  get_preview: defineTool(async (input) => {
    const d = await deps();
    const project = await resolveProject(d, input.project);
    const options: PreviewOptions = {
      layers: input.layers as string[] | undefined,
      ids: input.ids as string[] | undefined,
      region: input.region as PreviewOptions["region"],
    };
    return { ...renderPreview(d.store.doc, project, options) };
  }),
});
