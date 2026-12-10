import { CHECK_KINDS } from "~/lib/checks/types";
import { checkProject } from "~/lib/checks/run";
import { readProject } from "~/lib/document/projectView";
import { listTemplates } from "~/lib/templates/template";
import "~/lib/templates/schwibbogen";
import { invalid } from "../errors";
import { MAX_ANSWER_BYTES, MAX_COMMANDS_PER_CALL } from "../limits";
import type { CommandDef } from "../registry";
import { findProject } from "./args";
import { placeSchema } from "./place";
import { describeTemplate } from "./template";

/** Room kept in an answer for what the tool adds around the data (ok, summary, ids). */
const ANSWER_MARGIN = 4 * 1024;
const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/**
 * The view as asked. When no `limit` is given and the whole view would not fit into one answer, the first page that
 * fits is returned with `nextOffset`, so that a project of 200 parts is read without a detour through `too_large` (SC-009).
 */
function readFitting(draft: Parameters<typeof readProject>[0], projectId: string, options: Parameters<typeof readProject>[2] & object) {
  const whole = readProject(draft, projectId, options);
  if (options.limit !== undefined || bytes(whole) <= MAX_ANSWER_BYTES - ANSWER_MARGIN) return whole;
  // The parts are about the same size, so the share that fits is close to the budget over the whole; shrink from there.
  const budget = MAX_ANSWER_BYTES - ANSWER_MARGIN;
  let limit = Math.max(1, Math.floor((whole.parts.length * budget) / bytes(whole)));
  let page = readProject(draft, projectId, { ...options, limit });
  while (limit > 1 && bytes(page) > budget) {
    limit = Math.max(1, Math.floor(limit * 0.9));
    page = readProject(draft, projectId, { ...options, limit });
  }
  return page;
}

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
        const view = readFitting(draft, project.id, { depth: args.depth, ids: args.ids, limit: args.limit, offset: args.offset });
        return {
          ids: [project.id],
          summary: `Project "${project.name}": ${view.layers.length} layers, ${view.totalParts} parts${view.nextOffset !== undefined ? ` (showing ${view.parts.length}, next offset ${view.nextOffset})` : ""}`,
          data: view,
        };
      },
    },
    {
      name: "checks.run",
      effect: "read",
      actors: "both",
      description: {
        de: "Prüft ein Projekt auf Fehler, die die Fertigung verhindern, und auf Hinweise; liefert Befunde mit Teil, Stelle in mm und Erklärung",
        en: "Checks a project for problems that stop it from being made, and for hints; answers findings with part, place in mm and an explanation",
      },
      input: {
        type: "object",
        required: ["project"],
        properties: {
          project: { type: "string", description: "Id of the project." },
          kinds: { type: "array", items: { type: "string", enum: [...CHECK_KINDS] }, description: "Only these kinds of checks. Default: all." },
        },
      },
      run(draft, args: { project: string; kinds?: string[] }) {
        const project = findProject(draft, args.project);
        const result = checkProject(draft, project.id, args.kinds);
        const errors = result.findings.filter((f) => f.severity === "error").length;
        return {
          ids: result.findings.map((f) => f.itemId),
          summary: result.findings.length === 0 ? "No problems found" : `${errors} errors, ${result.findings.length - errors} hints`,
          data: result,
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
