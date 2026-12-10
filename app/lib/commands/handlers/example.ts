import { EXAMPLES, exampleSource, getExample, type ExampleRef } from "~/lib/examples";
import { invalid } from "../errors";
import { runInline } from "../applyBatch";
import { CommandRegistry, type CommandDef } from "../registry";

/**
 * `project.create_example` (FR-004): makes one of the example projects. It is made of other commands (create the
 * catalog parts it needs, then build the project), run as one step. The catalog parts are made once and found again
 * by the source text that names their key, so a second example or a second run does not copy them.
 */
export function exampleCommands(all: () => readonly CommandDef[]): CommandDef[] {
  let registry: CommandRegistry | null = null;
  const commands = (): CommandRegistry => {
    if (!registry) {
      registry = new CommandRegistry();
      for (const def of all()) if (def.name !== "project.create_example") registry.register(def);
    }
    return registry;
  };

  return [
    {
      name: "project.create_example",
      effect: "change",
      actors: "both",
      description: {
        de: "Legt ein Beispielprojekt mit den nötigen Katalogteilen an: schwibbogen (mit Vorlage) oder stern (ohne Vorlage)",
        en: "Creates an example project with the catalog parts it needs: schwibbogen (with a template) or stern (without one)",
      },
      input: {
        type: "object",
        required: ["example"],
        properties: {
          example: { type: "string", enum: EXAMPLES.map((e) => e.id), description: "Which example: schwibbogen (an arch from the template with a winter scene) or stern (a flat star of two layers and two materials)." },
          name: { type: "string", description: "Name of the project. Default: the name of the example." },
        },
      },
      run(draft, args: { example: string; name?: string }, ctx) {
        const example = getExample(args.example);
        if (!example) throw invalid(`There is no example "${args.example}".`, "args.example", EXAMPLES.map((e) => e.id));
        const registry = commands();
        const name = args.name?.trim() || example.title.de;
        const results = [];

        if (Object.keys(draft.materials).length === 0 && Object.keys(draft.colors).length === 0) {
          results.push(...runInline(draft, registry, [{ command: "catalog.seed_defaults" }], ctx));
        }

        // The catalog parts: the ones made earlier are found by their source text, the others are made now.
        const refs: Record<string, ExampleRef> = {};
        for (const part of example.parts) {
          const found = Object.values(draft.catalogItems).find((i) => i.originSource === exampleSource(part.key));
          const variant = found ? Object.values(draft.catalogVariants).filter((v) => v.itemId === found.id).sort((a, b) => a.position - b.position)[0] : undefined;
          if (found && variant) {
            refs[part.key] = { item: found.id, variant: variant.id };
            continue;
          }
          const contour = part.polygon ? { polygon: part.polygon } : part.rings ? { rings: part.rings } : { shape: part.shape };
          const made = runInline(draft, registry, [
            { command: "catalog.create_part", args: { name: part.name, tags: part.tags, ...contour, origin: { kind: "hand", source: exampleSource(part.key) }, variant: { material: part.material } } },
          ], ctx)[0]!;
          refs[part.key] = { item: made.ids[0]!, variant: made.ids[1]! };
        }

        const built = runInline(draft, registry, example.build(refs, name), ctx);
        const projectId = built[0]!.ids[0]!;
        return { ids: [projectId], summary: `Example "${example.title.en}" created as project "${name}" with ${built.filter((r) => r.command === "part.place").length} parts` };
      },
    },
  ];
}
