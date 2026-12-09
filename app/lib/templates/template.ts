import { invalid } from "~/lib/commands/errors";
import type { Localized } from "~/lib/commands/registry";
import type { Schema } from "~/lib/commands/schema";
import type { Kontur } from "~/lib/document/types";

/**
 * A template is a named recipe with described parameters and a pure function from parameters to
 * parts (research R10). The core knows templates only through this interface, so further
 * templates (star, lamp, pyramid) and later user-written ones need no change to it (FR-006).
 */

export interface TemplateParam {
  name: string;
  type: "number" | "string";
  description: Localized;
  default: number | string;
  min?: number;
  max?: number;
  enum?: string[];
}

/** One part a template wants: its role is stable across parameter changes, it identifies the catalog part and the link. */
export interface TemplatePart {
  /** For example `bogenlage:1`. */
  role: string;
  name: string;
  contour: Kontur;
  /** Where the anchor of the part goes (middle of the bottom edge) in the project plane. */
  x: number;
  y: number;
}

export type TemplateParams = Record<string, number | string>;

export interface Template {
  id: string;
  name: Localized;
  description: Localized;
  params: TemplateParam[];
  /** The part list for the given layer count. A part goes on each chosen layer, in order from the back. */
  parts(params: TemplateParams, layerCount: number): TemplatePart[];
  /** Named points of the template in the project plane, for placing other parts relative to it (FR-045). */
  anchors(params: TemplateParams): Record<string, { x: number; y: number }>;
  /** A build space that fits the result, offered when a project has none (FR-008). */
  suggestBounds?(params: TemplateParams): { width: number; height: number };
  /** Rules that involve several parameters. Returns the first problem as `{ param, message }`, or null. */
  check?(params: TemplateParams): { param: string; message: string } | null;
}

/** The parameter description as a schema of the manifest subset, for `describe_commands`. */
export function paramsSchema(template: Template): Schema {
  const properties: Record<string, Schema> = {};
  for (const p of template.params) {
    const range = p.min !== undefined || p.max !== undefined ? ` Range ${p.min ?? "-"} to ${p.max ?? "-"}.` : "";
    properties[p.name] = {
      type: p.type,
      description: `${p.description.en}${range} Default ${String(p.default)}.`,
      ...(p.enum ? { enum: p.enum } : {}),
    };
  }
  return { type: "object", description: `Parameters of the template ${template.id}.`, properties };
}

/**
 * The parameters of all templates as one set of properties, for the `params` argument of the
 * template commands (their input schema is static, the templates are not). The same name in two
 * templates must have the same type; enum values are joined, and an enum only one of them has is dropped.
 */
export function allParamProperties(): Record<string, Schema> {
  const merged: Record<string, { type: "number" | "string"; texts: string[]; enum?: string[]; open: boolean }> = {};
  for (const template of listTemplates()) {
    for (const p of template.params) {
      const range = p.min !== undefined || p.max !== undefined ? ` Range ${p.min ?? "-"} to ${p.max ?? "-"}.` : "";
      const text = `${template.id}: ${p.description.en}${range} Default ${String(p.default)}.`;
      const known = merged[p.name];
      if (!known) {
        merged[p.name] = { type: p.type, texts: [text], enum: p.enum ? [...p.enum] : undefined, open: p.enum === undefined };
        continue;
      }
      if (known.type !== p.type) throw new Error(`Parameter "${p.name}" is a ${known.type} in one template and a ${p.type} in ${template.id}.`);
      known.texts.push(text);
      if (p.enum === undefined) known.open = true;
      else known.enum = [...new Set([...(known.enum ?? []), ...p.enum])];
    }
  }
  return Object.fromEntries(
    Object.entries(merged).map(([name, m]) => [name, { type: m.type, description: m.texts.join(" "), ...(m.open || !m.enum ? {} : { enum: m.enum }) } satisfies Schema]),
  );
}

/**
 * Checks `raw` against the description of the template and fills in defaults. A mistake names the
 * parameter, the valid values or range, and where it is (`path` is the argument that holds them).
 */
export function resolveParams(template: Template, raw: Record<string, unknown> | undefined, path = "args.params"): TemplateParams {
  const given = raw ?? {};
  const known = template.params.map((p) => p.name);
  for (const key of Object.keys(given)) {
    if (!known.includes(key)) throw invalid(`The template ${template.id} has no parameter "${key}".`, `${path}.${key}`, known);
  }
  const params: TemplateParams = {};
  for (const p of template.params) {
    const value = given[p.name] ?? p.default;
    const where = `${path}.${p.name}`;
    if (p.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) throw invalid(`${p.name} must be a number.`, where);
      if ((p.min !== undefined && value < p.min) || (p.max !== undefined && value > p.max)) {
        throw invalid(`${p.name} must be between ${p.min ?? "-∞"} and ${p.max ?? "∞"}, got ${value}.`, where, [p.min ?? null, p.max ?? null].filter((v) => v !== null));
      }
    } else {
      if (typeof value !== "string") throw invalid(`${p.name} must be text.`, where);
      if (p.enum && !p.enum.includes(value)) throw invalid(`${p.name} must be one of ${p.enum.join(", ")}, got ${value}.`, where, p.enum);
    }
    params[p.name] = value;
  }
  const problem = template.check?.(params);
  if (problem) throw invalid(problem.message, `${path}.${problem.param}`);
  return params;
}

const templates = new Map<string, Template>();

export function registerTemplate(template: Template): void {
  if (templates.has(template.id)) throw new Error(`Template "${template.id}" is registered twice.`);
  templates.set(template.id, template);
}

export function getTemplate(id: string, path = "args.template"): Template {
  const found = templates.get(id);
  if (!found) throw invalid(`There is no template "${id}".`, path, [...templates.keys()].sort());
  return found;
}

export function listTemplates(): Template[] {
  return [...templates.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}
