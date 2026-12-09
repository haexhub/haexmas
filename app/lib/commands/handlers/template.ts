import { makeFassung } from "~/lib/catalog/fassung";
import { makePreview } from "~/lib/catalog/preview";
import { cleanTags, addTags } from "~/lib/catalog/tags";
import { addVariant } from "~/lib/catalog/variants";
import { derivePose } from "~/lib/document/pose";
import { removeRow } from "~/lib/document/rows";
import type { CatalogItem, Doc, Part, TemplateInstance } from "~/lib/document/types";
import { contourBounds } from "~/lib/geometry/contour";
import { allParamProperties, getTemplate, listTemplates, paramsSchema, resolveParams, type Template, type TemplatePart } from "~/lib/templates/template";
import "~/lib/templates/schwibbogen";
import { CommandError, invalid } from "../errors";
import type { CommandContext, CommandDef } from "../registry";
import { findLayer, findMaterial, findProject, projectLayers } from "./args";

const DEFAULT_MATERIAL = "default-material-sperrholz";

/** Key of the catalog part a template part stands for: the instance and the role, unique (data-model.md). */
export const templateKey = (instanceId: string, role: string): string => `${instanceId}:${role}`;

const findInstance = (draft: Doc, id: string, field = "instance"): TemplateInstance => {
  const found = draft.templateInstances[id];
  if (!found) {
    throw new CommandError({ code: "not_found", message: `There is no template instance "${id}". Take the id from read_project.`, path: `args.${field}` });
  }
  return found;
};

const itemOf = (draft: Doc, key: string): CatalogItem | undefined => Object.values(draft.catalogItems).find((item) => item.templateKey === key);

const sameContour = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Writes the shape of a template part into a catalog part. A changed contour raises the revision. */
function writeItem(item: CatalogItem, name: string, tp: TemplatePart): void {
  const bounds = contourBounds(tp.contour);
  if (!sameContour(item.contour, tp.contour)) {
    item.contour = tp.contour;
    item.width = bounds?.width ?? 0;
    item.height = bounds?.height ?? 0;
    item.preview = makePreview(tp.contour);
    item.revision += 1;
  }
  item.name = name;
}

function newItem(draft: Doc, instance: TemplateInstance, template: Template, tp: TemplatePart, ctx: CommandContext): CatalogItem {
  const id = ctx.newId();
  const bounds = contourBounds(tp.contour);
  const item: CatalogItem = {
    id,
    itemKind: "part",
    name: `${template.name.de} ${tp.name}`,
    partKind: "plate",
    contour: tp.contour,
    width: bounds?.width ?? 0,
    height: bounds?.height ?? 0,
    preview: makePreview(tp.contour),
    originKind: "template",
    originSource: null,
    originAuthor: null,
    originLicense: null,
    originAgent: null,
    originBrief: null,
    templateKey: templateKey(instance.id, tp.role),
    revision: 1,
  };
  draft.catalogItems[id] = item;
  addTags(draft, id, cleanTags([template.id]));
  return item;
}

/** Brings a placed part in line with the template: shape from the catalog part, position from the template. */
function follow(draft: Doc, part: Part, item: CatalogItem, tp: TemplatePart): void {
  const variant = draft.catalogVariants[part.variantId];
  if (variant && variant.itemId === item.id) part.fassung = makeFassung(draft, item, variant);
  part.catalogRevision = item.revision;
  part.x = tp.x;
  part.y = tp.y;
  part.pose = derivePose(draft, part);
}

const linkedParts = (draft: Doc, instanceId: string): Part[] => Object.values(draft.parts).filter((p) => p.templateInstanceId === instanceId);

function unlink(part: Part): void {
  part.templateInstanceId = null;
  part.templateRole = null;
}

export const describeTemplate = (t: Template) => ({
  id: t.id,
  name: t.name,
  description: t.description,
  parameters: t.params.map((p) => ({
    name: p.name,
    type: p.type,
    description: p.description,
    default: p.default,
    ...(p.min !== undefined ? { min: p.min } : {}),
    ...(p.max !== undefined ? { max: p.max } : {}),
    ...(p.enum ? { enum: p.enum } : {}),
  })),
  schema: paramsSchema(t),
});

export const templateCommands: CommandDef[] = [
  {
    name: "template.list",
    effect: "read",
    actors: "both",
    description: {
      de: "Listet die Vorlagen mit ihren Parametern (Name, Typ, Grenzen, Standardwert)",
      en: "Lists the templates with their parameters (name, type, range, default)",
    },
    input: { type: "object", properties: {} },
    run() {
      const templates = listTemplates().map(describeTemplate);
      return { ids: templates.map((t) => t.id), summary: `${templates.length} templates`, data: { templates } };
    },
  },
  {
    name: "template.instantiate",
    effect: "change",
    actors: "both",
    description: {
      de: "Legt eine Vorlage in einem Projekt an: je gewählter Ebene ein Teil, je Teil ein Katalogteil mit Herkunft Vorlage",
      en: "Instantiates a template in a project: one part per chosen layer, each with its own catalog part of origin template",
    },
    input: {
      type: "object",
      required: ["project", "template"],
      properties: {
        project: { type: "string", description: "Id of the project." },
        template: { type: "string", description: "Id of the template, from template.list." },
        params: { type: "object", description: "Parameter values by name, as template.list describes them. Missing ones take the default.", properties: allParamProperties() },
        layers: { type: "array", description: "Ids of the layers that get a part, back to front. Default: every layer of the project.", items: { type: "string" } },
        material: { type: "string", description: `Id of the material of the parts. Default ${DEFAULT_MATERIAL}, else the first material.` },
        color: { type: "string", description: "Id of a color that replaces the material's color." },
      },
    },
    run(draft, args: { project: string; template: string; params?: Record<string, unknown>; layers?: string[]; material?: string; color?: string }, ctx) {
      const project = findProject(draft, args.project);
      const template = getTemplate(args.template, "args.template");
      const params = resolveParams(template, args.params);

      const layerIds = args.layers ?? projectLayers(draft, project.id).map((l) => l.id);
      if (layerIds.length === 0) throw invalid("The project has no layers. Create one with layer.create first, or name them in layers.", "args.layers");
      layerIds.forEach((id, i) => {
        if (findLayer(draft, id, "layers").projectId !== project.id) throw invalid(`Layer "${id}" belongs to another project.`, `args.layers[${i}]`);
      });
      if (new Set(layerIds).size !== layerIds.length) throw invalid("A layer is named twice in layers.", "args.layers");

      const materialId = args.material ?? (draft.materials[DEFAULT_MATERIAL] ? DEFAULT_MATERIAL : Object.keys(draft.materials).sort()[0]);
      if (materialId === undefined) throw invalid("There is no material yet. Run catalog.seed_defaults or create one with material.create.", "args.material");
      findMaterial(draft, materialId, "material");

      const instanceId = ctx.newId();
      const instance: TemplateInstance = { id: instanceId, projectId: project.id, templateId: template.id, params };
      draft.templateInstances[instanceId] = instance;

      const ids = [instanceId];
      template.parts(params, layerIds.length).forEach((tp, index) => {
        const item = newItem(draft, instance, template, tp, ctx);
        const variantIds = addVariant(draft, item.id, { material: materialId, color: args.color }, ctx);
        const variantId = variantIds[0]!;
        const layer = draft.layers[layerIds[index]!]!;
        const id = ctx.newId();
        const row: Part = {
          id,
          projectId: project.id,
          objectId: null,
          layerId: layer.id,
          catalogItemId: item.id,
          variantId,
          catalogRevision: item.revision,
          fassung: makeFassung(draft, item, draft.catalogVariants[variantId]!),
          name: tp.name,
          tags: [],
          ownThickness: null,
          depthOffset: 0,
          anchorX: 0.5,
          anchorY: 0,
          x: tp.x,
          y: tp.y,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          mirror: false,
          pose: { position: [0, 0, 0], orientation: [0, 0, 0, 1] },
          visible: true,
          locked: false,
          templateInstanceId: instanceId,
          templateRole: tp.role,
          origin: { kind: "template", template: { instanceId, role: tp.role } },
        };
        row.pose = derivePose(draft, row);
        draft.parts[id] = row;
        ids.push(id);
      });

      let note = "";
      const suggested = template.suggestBounds?.(params);
      if (suggested && project.boundsW === null && project.boundsH === null) {
        project.boundsW = suggested.width;
        project.boundsH = suggested.height;
        note = `; build space set to ${suggested.width} x ${suggested.height} mm`;
      }
      return { ids, summary: `${template.name.en} placed on ${layerIds.length} layer(s)${note}` };
    },
  },
  {
    name: "template.set_params",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert Parameter einer Vorlageninstanz; verknüpfte Teile folgen, gelöste nicht, die Katalogteile bleiben dieselben",
      en: "Changes parameters of a template instance; linked parts follow, detached ones do not, the catalog parts stay the same",
    },
    input: {
      type: "object",
      required: ["instance", "params"],
      properties: {
        instance: { type: "string", description: "Id of the template instance." },
        params: { type: "object", description: "The parameters to change by name; the others keep their value.", properties: allParamProperties() },
      },
    },
    run(draft, args: { instance: string; params: Record<string, unknown> }) {
      const instance = findInstance(draft, args.instance);
      const template = getTemplate(instance.templateId, "args.instance");
      if (Object.keys(args.params).length === 0) throw invalid("Give at least one parameter to change.", "args.params", template.params.map((p) => p.name));
      const params = resolveParams(template, { ...instance.params, ...args.params });

      const prefix = `${instance.id}:`;
      const items = Object.values(draft.catalogItems).filter((i) => i.templateKey?.startsWith(prefix));
      const parts = template.parts(params, items.length);
      let followed = 0;
      for (const tp of parts) {
        const item = itemOf(draft, templateKey(instance.id, tp.role));
        if (!item) continue;
        writeItem(item, `${template.name.de} ${tp.name}`, tp);
        for (const part of linkedParts(draft, instance.id)) {
          if (part.templateRole === tp.role) {
            follow(draft, part, item, tp);
            followed += 1;
          }
        }
      }
      const detached = items.length - followed;
      instance.params = params;
      return {
        ids: [instance.id],
        summary: `${followed} part(s) follow the new parameters${detached > 0 ? `; ${detached} detached or removed part(s) keep their shape` : ""}`,
      };
    },
  },
  {
    name: "template.detach",
    effect: "change",
    actors: "both",
    description: {
      de: "Löst Teile von ihrer Vorlage: alle einer Instanz oder einzelne; sie behalten ihre Form und folgen nicht mehr",
      en: "Detaches parts from their template: all of an instance or single ones; they keep their shape and no longer follow",
    },
    input: {
      type: "object",
      properties: {
        instance: { type: "string", description: "Id of the template instance: detaches all its parts and removes the instance." },
        parts: { type: "array", description: "Ids of single parts to detach.", items: { type: "string" } },
      },
    },
    run(draft, args: { instance?: string; parts?: string[] }) {
      if ((args.instance === undefined) === (args.parts === undefined)) {
        throw invalid("Give either instance or parts, not both and not neither.", "args", ["instance", "parts"]);
      }
      if (args.instance !== undefined) {
        const instance = findInstance(draft, args.instance);
        const parts = linkedParts(draft, instance.id);
        parts.forEach(unlink);
        removeRow(draft.templateInstances, instance.id);
        return { ids: parts.map((p) => p.id), summary: `${parts.length} part(s) detached, instance removed` };
      }
      const ids = args.parts!.map((id, i) => {
        const part = draft.parts[id];
        if (!part) throw invalid(`There is no part "${id}".`, `args.parts[${i}]`);
        if (part.templateInstanceId === null) throw invalid(`Part "${part.name}" is not linked to a template.`, `args.parts[${i}]`);
        unlink(part);
        return id;
      });
      return { ids, summary: `${ids.length} part(s) detached` };
    },
  },
  {
    name: "template.remove",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Entfernt eine Vorlageninstanz samt ihren Teilen im Projekt (oder löst sie mit detachParts); Katalogteile bleiben",
      en: "Removes a template instance with its parts in the project (or detaches them with detachParts); catalog parts stay",
    },
    input: {
      type: "object",
      required: ["instance"],
      properties: {
        instance: { type: "string", description: "Id of the template instance." },
        detachParts: { type: "boolean", description: "Keep the parts as ordinary parts instead of deleting them." },
      },
    },
    run(draft, args: { instance: string; detachParts?: boolean }) {
      const instance = findInstance(draft, args.instance);
      const parts = linkedParts(draft, instance.id);
      for (const part of parts) {
        if (args.detachParts) unlink(part);
        else removeRow(draft.parts, part.id);
      }
      removeRow(draft.templateInstances, instance.id);
      return {
        ids: parts.map((p) => p.id),
        summary: args.detachParts ? `Instance removed, ${parts.length} part(s) kept` : `Instance removed with ${parts.length} part(s); the catalog parts stay`,
      };
    },
  },
];
