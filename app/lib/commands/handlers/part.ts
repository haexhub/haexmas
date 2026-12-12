import { sheetFit } from "~/lib/checks/sheetFormat";
import { keptColor, makeFassung } from "~/lib/catalog/fassung";
import { makePreview } from "~/lib/catalog/preview";
import { addTags, cleanTags, tagsOf } from "~/lib/catalog/tags";
import { setVariantColors } from "~/lib/catalog/variantColors";
import { derivePose } from "~/lib/document/pose";
import type { CatalogItem, CatalogVariant, Doc, Fassung, Part } from "~/lib/document/types";
import { contourBounds } from "~/lib/geometry/contour";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { promoteObject } from "./catalogObject";
import { colorArg, findItem, findLayer, findProject, positive } from "./args";
import { placeSchema, resolvePlace, type PlaceSpec } from "./place";

const sizeArg: Schema = {
  type: "object",
  description: "Size of the part in mm instead of scale. It should be one of the sizes the variant offers; another size is accepted and run_checks reports it as size_not_offered.",
  required: ["width", "height"],
  properties: {
    width: { type: "number", description: "Width in mm, greater than 0." },
    height: { type: "number", description: "Height in mm, greater than 0." },
  },
};

/** The variant a part uses: the one named, or the only one the item has. */
function chooseVariant(draft: Doc, item: CatalogItem, variantId: string | undefined): CatalogVariant {
  const variants = Object.values(draft.catalogVariants)
    .filter((v) => v.itemId === item.id)
    .sort((a, b) => a.position - b.position);
  if (variants.length === 0) {
    throw invalid(`"${item.name}" has no variant yet, so it cannot be placed. Create one first with variant.create.`, "args.item");
  }
  if (variantId !== undefined) {
    const found = variants.find((v) => v.id === variantId);
    if (!found) throw invalid(`"${item.name}" has no variant "${variantId}".`, "args.variant", variants.map((v) => v.id));
    return found;
  }
  if (variants.length > 1) {
    throw invalid(`"${item.name}" has ${variants.length} variants; say which one with variant.`, "args.variant", variants.map((v) => v.id));
  }
  return variants[0]!;
}

/** Scale factors from `scale` or `size`; a fixed-size variant starts at its first size. */
function scaleOf(item: CatalogItem, fassung: Fassung, args: { scale?: number; size?: { width: number; height: number } }) {
  if (args.scale !== undefined && args.size !== undefined) throw invalid("Use either scale or size, not both.", "args.size");
  if (args.scale !== undefined) {
    const scale = positive(args.scale, "scale");
    return { scaleX: scale, scaleY: scale };
  }
  const size =
    args.size ?? (fassung.size.mode === "fixed" && fassung.size.sizes?.[0] ? { width: fassung.size.sizes[0][0], height: fassung.size.sizes[0][1] } : undefined);
  if (!size) return { scaleX: 1, scaleY: 1 };
  positive(size.width, "size.width");
  positive(size.height, "size.height");
  if (item.width === 0 || item.height === 0) throw invalid("This part has no size to scale from.", "args.size");
  return { scaleX: size.width / item.width, scaleY: size.height / item.height };
}

export const partCommands: CommandDef[] = [
  {
    name: "part.place",
    effect: "change",
    actors: "both",
    description: {
      de: "Setzt ein Katalogteil in einer Ausführung auf eine Ebene eines Projekts",
      en: "Places a catalog part in one of its variants on a layer of a project",
    },
    input: {
      type: "object",
      required: ["project", "item", "layer", "place"],
      properties: {
        project: { type: "string", description: "Id of the project." },
        item: { type: "string", description: "Id of the catalog part." },
        variant: { type: "string", description: "Id of the variant. Optional when the part has only one." },
        color: colorArg,
        layer: { type: "string", description: "Id of the layer." },
        place: placeSchema,
        scale: { type: "number", description: "Uniform scale factor, greater than 0 (default 1)." },
        rotation: { type: "number", description: "Rotation in degrees, counter-clockwise." },
        size: sizeArg,
        name: { type: "string", description: "Name of the part. Default: the catalog name." },
      },
    },
    run(
      draft,
      args: {
        project: string;
        item: string;
        variant?: string;
        color?: string;
        layer: string;
        place: PlaceSpec;
        scale?: number;
        rotation?: number;
        size?: { width: number; height: number };
        name?: string;
      },
      ctx,
    ) {
      const project = findProject(draft, args.project);
      const item = findItem(draft, args.item);
      const variant = chooseVariant(draft, item, args.variant);
      const layer = findLayer(draft, args.layer, "layer");
      if (layer.projectId !== project.id) throw invalid(`Layer "${layer.id}" belongs to another project.`, "args.layer");
      const fassung = makeFassung(draft, item, variant, args.color);
      const scale = scaleOf(item, fassung, args);
      const rotation = args.rotation ?? 0;
      const { x, y } = resolvePlace(draft, args.place, {
        projectId: project.id,
        contour: fassung.contour,
        placement: { anchorX: 0.5, anchorY: 0, rotation, ...scale, mirror: false },
      });
      const id = ctx.newId();
      const row: Part = {
        id,
        projectId: project.id,
        objectId: null,
        layerId: layer.id,
        catalogItemId: item.id,
        variantId: variant.id,
        catalogRevision: item.revision,
        fassung,
        name: args.name?.trim() || item.name,
        tags: tagsOf(draft, item.id),
        ownThickness: null,
        depthOffset: 0,
        anchorX: 0.5,
        anchorY: 0,
        x,
        y,
        rotation,
        ...scale,
        mirror: false,
        pose: { position: [0, 0, 0], orientation: [0, 0, 0, 1] },
        visible: true,
        locked: false,
        templateInstanceId: null,
        templateRole: null,
        origin: {
          kind: ctx.actor.kind === "agent" ? "agent" : item.originKind === "import" ? "import" : "hand",
          ...(item.originSource ? { source: item.originSource } : {}),
          ...(item.originAuthor ? { author: item.originAuthor } : {}),
          ...(item.originLicense ? { license: item.originLicense } : {}),
          ...(ctx.actor.kind === "agent" ? { agent: ctx.actor.name, ...(ctx.actor.brief ? { brief: ctx.actor.brief } : {}) } : {}),
        },
      };
      row.pose = derivePose(draft, row);
      draft.parts[id] = row;
      return { ids: [id], summary: `"${row.name}" placed on layer "${layer.name}"` };
    },
  },
  {
    name: "part.refresh",
    effect: "change",
    actors: "both",
    description: {
      de: "Aktualisiert ein Teil aus dem Katalog; Position, Skalierung und Dicke bleiben",
      en: "Refreshes a part from the catalog; position, scale and thickness stay",
    },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the part." } } },
    run(draft, args: { id: string }) {
      const part = draft.parts[args.id];
      if (!part) throw invalid(`There is no part "${args.id}".`, "args.id");
      const item = draft.catalogItems[part.catalogItemId];
      if (!item) throw invalid(`The catalog part of "${part.name}" was deleted, so there is nothing to refresh from.`, "args.id");
      const variant = draft.catalogVariants[part.variantId];
      if (!variant || variant.itemId !== item.id) {
        const left = Object.values(draft.catalogVariants).filter((v) => v.itemId === item.id).map((v) => v.id);
        throw invalid(`The variant of "${part.name}" was deleted. Change it with part.update first.`, "args.id", left);
      }
      part.fassung = makeFassung(draft, item, variant, keptColor(draft, variant, part.fassung.color.id));
      part.catalogRevision = item.revision;
      return { ids: [part.id], summary: `"${part.name}" refreshed to revision ${item.revision}` };
    },
  },
  {
    name: "part.replace",
    effect: "change",
    actors: "both",
    description: {
      de: "Ersetzt die Kontur eines Teils durch ein anderes Katalogteil; die Platzierung bleibt",
      en: "Replaces a part's shape with another catalog part; the placement stays",
    },
    input: {
      type: "object",
      required: ["id", "item"],
      properties: {
        id: { type: "string", description: "Id of the part." },
        item: { type: "string", description: "Id of the catalog part that takes its place." },
        variant: { type: "string", description: "Id of its variant. Optional when it has only one." },
        color: { type: "string", description: "Id of the color, one of those the variant is offered in. Default: the color the part has if the variant offers it, else the first one." },
      },
    },
    run(draft, args: { id: string; item: string; variant?: string; color?: string }) {
      const part = draft.parts[args.id];
      if (!part) throw invalid(`There is no part "${args.id}".`, "args.id");
      const item = findItem(draft, args.item);
      const variant = chooseVariant(draft, item, args.variant);
      part.fassung = makeFassung(draft, item, variant, args.color ?? keptColor(draft, variant, part.fassung.color.id));
      part.catalogItemId = item.id;
      part.variantId = variant.id;
      part.catalogRevision = item.revision;
      const fit = sheetFit(part);
      const note = fit && !fit.fits ? `; it is ${Math.round(fit.width * 10) / 10} x ${Math.round(fit.height * 10) / 10} mm and does not fit on a sheet of ${fit.material} (${Math.round(fit.sheet.width * 10) / 10} x ${Math.round(fit.sheet.height * 10) / 10} mm)` : "";
      return { ids: [part.id], summary: `"${part.name}" now uses "${item.name}"${note}` };
    },
  },
  {
    name: "catalog.promote",
    effect: "change",
    actors: "both",
    description: {
      de: "Übernimmt ein Teil aus dem Projekt als neues Katalogteil mit seiner Ausführung",
      en: "Takes a part from a project into the catalog as a new catalog part with its variant",
    },
    input: {
      type: "object",
      properties: {
        part: { type: "string", description: "Id of the part in the project. Give part or object." },
        object: { type: "string", description: "Id of an object in the project: it becomes a catalog object with its parts as members. Give part or object." },
        name: { type: "string", description: "Name in the catalog. Default: the part's name." },
        tags: { type: "array", description: "Tags. Default: the part's tags.", items: { type: "string" } },
      },
    },
    run(draft, args: { part?: string; object?: string; name?: string; tags?: string[] }, ctx) {
      if ((args.part === undefined) === (args.object === undefined)) throw invalid("Give either part or object.", "args", ["part", "object"]);
      if (args.object !== undefined) return promoteObject(draft, args.object, args.name, args.tags, ctx);
      const part = draft.parts[args.part!];
      if (!part) throw invalid(`There is no part "${args.part}".`, "args.part");
      const name = (args.name ?? part.name).trim();
      if (name === "") throw invalid("name must not be empty.", "args.name");
      const { material, color } = part.fassung;
      if (!draft.materials[material.id]) {
        throw invalid(`The material "${material.name}" of this part is no longer in the catalog. Create it again first.`, "args.part");
      }
      const flip = part.mirror ? -1 : 1;
      const contour = {
        rings: part.fassung.contour.rings.map((ring) => ({
          points: ring.points.map(([px, py]): [number, number] => [px * part.scaleX * flip, py * part.scaleY]),
        })),
      };
      const bounds = contourBounds(contour)!;
      const moved = {
        rings: contour.rings.map((ring) => ({
          points: ring.points.map(([px, py]): [number, number] => [Math.round((px - bounds.minX) * 1e4) / 1e4, Math.round((py - bounds.minY) * 1e4) / 1e4]),
        })),
      };
      const itemId = ctx.newId();
      draft.catalogItems[itemId] = {
        id: itemId,
        itemKind: "part",
        name,
        partKind: "plate",
        contour: moved,
        width: bounds.width,
        height: bounds.height,
        preview: makePreview(moved),
        originKind: part.origin.kind,
        originSource: part.origin.source ?? null,
        originAuthor: part.origin.author ?? null,
        originLicense: part.origin.license ?? null,
        originAgent: part.origin.agent ?? null,
        originBrief: part.origin.brief ?? null,
        templateKey: null,
        revision: 1,
      };
      const variantId = ctx.newId();
      draft.catalogVariants[variantId] = {
        id: variantId,
        itemId,
        position: 0,
        materialId: material.id,
        colorId: null,
        sizeMode: "free",
        sizeMinW: null,
        sizeMinH: null,
        sizeMaxW: null,
        sizeMaxH: null,
        sizes: [],
      };
      setVariantColors(draft, variantId, draft.colors[color.id] ? [color.id] : []);
      addTags(draft, itemId, cleanTags(args.tags ?? part.tags));
      return {
        ids: [itemId, variantId],
        summary: `"${name}" added to the catalog (${bounds.width.toFixed(1)} x ${bounds.height.toFixed(1)} mm)`,
      };
    },
  },
];
