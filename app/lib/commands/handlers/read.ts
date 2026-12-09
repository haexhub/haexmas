import { readProject } from "~/lib/document/projectView";
import { listTemplates } from "~/lib/templates/template";
import "~/lib/templates/schwibbogen";
import { invalid } from "../errors";
import { MAX_ANSWER_BYTES, MAX_COMMANDS_PER_CALL } from "../limits";
import type { CommandDef } from "../registry";
import { findProject } from "./args";
import { placeSchema } from "./place";
import { describeTemplate } from "./template";

/**
 * The read commands behind `read_project` and `describe_commands` (contracts/tools.md). They
 * change nothing, so they leave no history step. `commands.describe` needs the list of all
 * commands, which includes itself, so it is handed over as a function.
 */
export function readCommands(all: () => readonly CommandDef[]): CommandDef[] {
  return [
    {
      name: "project.read",
      effect: "read",
      actors: "both",
      description: {
        de: "Liest den Stand eines Projekts: Ebenen mit Tiefe, Vorlageninstanzen, Objekte und Teile; mit depth full auch die Konturen",
        en: "Reads the state of a project: layers with depth, template instances, objects and parts; with depth full also the contours",
      },
      input: {
        type: "object",
        required: ["project"],
        properties: {
          project: { type: "string", description: "Id of the project." },
          depth: { type: "string", enum: ["overview", "full"], description: "overview (default) has no contour points; full adds them." },
          ids: { type: "array", items: { type: "string" }, description: "With full: only these parts and objects." },
          limit: { type: "integer", description: "At most this many parts per answer. Use it with offset when the answer would be too large." },
          offset: { type: "integer", description: "Skip this many parts (the nextOffset of the previous answer)." },
        },
      },
      run(draft, args: { project: string; depth?: "overview" | "full"; ids?: string[]; limit?: number; offset?: number }) {
        const project = findProject(draft, args.project);
        args.ids?.forEach((id, i) => {
          const known = draft.parts[id]?.projectId === project.id || draft.objects[id]?.projectId === project.id;
          if (!known) throw invalid(`There is no part or object "${id}" in this project.`, `args.ids[${i}]`);
        });
        if (args.limit !== undefined && args.limit < 1) throw invalid(`limit must be at least 1, got ${args.limit}.`, "args.limit");
        if (args.offset !== undefined && args.offset < 0) throw invalid(`offset must not be negative, got ${args.offset}.`, "args.offset");
        const view = readProject(draft, project.id, { depth: args.depth, ids: args.ids, limit: args.limit, offset: args.offset });
        return {
          ids: [project.id],
          summary: `Project "${project.name}": ${view.layers.length} layers, ${view.totalParts} parts${view.nextOffset !== undefined ? ` (showing ${view.parts.length}, next offset ${view.nextOffset})` : ""}`,
          data: view,
        };
      },
    },
    {
      name: "commands.describe",
      effect: "read",
      actors: "both",
      description: {
        de: "Beschreibt die Befehle mit Schema, die Vorlagen mit Parametern, die Platzierungsangaben und die Grenzen",
        en: "Describes the commands with their schema, the templates with their parameters, the placement forms and the limits",
      },
      input: { type: "object", properties: { names: { type: "array", items: { type: "string" }, description: "Only these commands. Default: all." } } },
      run(_draft, args: { names?: string[] }) {
        const offered = all().filter((c) => c.actors !== "user");
        const known = offered.map((c) => c.name).sort();
        args.names?.forEach((name, i) => {
          if (!known.includes(name)) throw invalid(`There is no command "${name}".`, `args.names[${i}]`, known);
        });
        const commands = offered
          .filter((c) => !args.names || args.names.includes(c.name))
          .sort((a, b) => (a.name < b.name ? -1 : 1))
          .map(({ name, effect, actors, description, input }) => ({ name, effect, actors, description, input }));
        return {
          ids: commands.map((c) => c.name),
          summary: `${commands.length} commands`,
          data: {
            commands,
            templates: listTemplates().map(describeTemplate),
            placement: placeSchema,
            limits: { maxCommandsPerCall: MAX_COMMANDS_PER_CALL, maxAnswerBytes: MAX_ANSWER_BYTES },
          },
        };
      },
    },
  ];
}
