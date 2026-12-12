import { buildContour, contourFields, givenSources, type ContourArgs } from "~/lib/catalog/contourSource";
import { DEFAULT_COLORS, DEFAULT_MATERIALS } from "~/lib/catalog/defaults";
import { makePreview } from "~/lib/catalog/preview";
import { addTags, cleanTags } from "~/lib/catalog/tags";
import { addVariant, sizeSchema, sourceSchema, type SizeSpec, type SourceSpec } from "~/lib/catalog/variants";
import { colorsSchema } from "./variant";
import { contourBounds } from "~/lib/geometry/contour";
import { removeRow } from "~/lib/document/rows";
import type { CatalogItem, Doc, Kontur } from "~/lib/document/types";
import { invalid } from "../errors";
import type { Actor, CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findItem, inUse } from "./args";

const isEmptyCatalog = (draft: Doc): boolean =>
  Object.keys(draft.colors).length === 0 &&
  Object.keys(draft.materials).length === 0 &&
  Object.keys(draft.catalogItems).length === 0;

const seedCommands: CommandDef[] = [
  {
    name: "catalog.seed_defaults",
    effect: "change",
    actors: "both",
    description: {
      de: "Legt mitgelieferte Materialien und Farben an, wenn der Katalog noch leer ist",
      en: "Creates the bundled materials and colors if the catalog is still empty",
    },
    input: { type: "object", properties: {} },
    run(draft) {
      if (!isEmptyCatalog(draft)) {
        return { ids: [], summary: "The catalog is not empty, nothing was added" };
      }
      for (const color of DEFAULT_COLORS) draft.colors[color.id] = { ...color };
      for (const material of DEFAULT_MATERIALS) draft.materials[material.id] = { ...material };
      return {
        ids: [...DEFAULT_MATERIALS.map((m) => m.id), ...DEFAULT_COLORS.map((c) => c.id)],
        summary: `${DEFAULT_MATERIALS.length} materials and ${DEFAULT_COLORS.length} colors added`,
      };
    },
  },
];

type OriginArgs = {
  kind?: "hand" | "import";
  source?: string;
  author?: string;
  license?: string;
};

const originSchema: Schema = {
  type: "object",
  description: "Where the shape comes from. Free text, never checked or fetched.",
  properties: {
    kind: { type: "string", enum: ["hand", "import"], description: "hand or import. Default: import for svg and svgPath, otherwise hand." },
    source: { type: "string", description: "Where it was found, for example a link or a book." },
    author: { type: "string", description: "Who made it." },
    license: { type: "string", description: "Under which terms it may be used." },
  },
};

const present = (value: string | undefined): string | null => (value?.trim() ? value.trim() : null);

/** Origin columns. A tool call by an agent also records the agent and its brief (FR-029). */
function originColumns(origin: OriginArgs | undefined, actor: Actor, viaImport: boolean) {
  const imported = origin?.kind === "import" || (origin?.kind === undefined && (viaImport || !!origin?.source || !!origin?.author || !!origin?.license));
  const kind: CatalogItem["originKind"] = actor.kind === "agent" ? "agent" : imported ? "import" : "hand";
  return {
    originKind: kind,
    originSource: present(origin?.source),
    originAuthor: present(origin?.author),
    originLicense: present(origin?.license),
    originAgent: kind === "agent" ? actor.name || null : null,
    originBrief: kind === "agent" ? actor.brief?.trim() || null : null,
  };
}

function dimensions(kontur: Kontur) {
  const bounds = contourBounds(kontur);
  return { width: bounds?.width ?? 0, height: bounds?.height ?? 0 };
}

const warningText = (warnings: string[]): string => (warnings.length > 0 ? ` Repairs: ${warnings.join("; ")}.` : "");

export const catalogPartCommands: CommandDef[] = [
  {
    name: "catalog.create_part",
    effect: "change",
    actors: "both",
    description: {
      de: "Legt ein Katalogteil aus SVG, Pfad, Polygon, Ringen oder einer Grundform an, mit Tags und optional einer ersten Ausführung",
      en: "Creates a catalog part from SVG, a path, a polygon, rings or a basic shape, with tags and optionally a first variant",
    },
    input: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", description: "Name of the part, not empty." },
        tags: { type: "array", description: "Tags for searching, for example Baum, Tanne.", items: { type: "string" } },
        ...contourFields,
        origin: originSchema,
        variant: {
          type: "object",
          description: "The first variant. Without it the part is a draft that cannot be placed yet.",
          properties: {
            material: { type: "string", description: "Id of the material. Required for plate parts." },
            color: { type: "string", description: "Id of the one color the variant can be had in. The same as colors with one entry." },
            colors: colorsSchema,
            size: sizeSchema,
            sources: { type: "array", description: "Where to buy it, with prices.", items: sourceSchema },
          },
        },
      },
    },
    run(
      draft,
      args: ContourArgs & {
        name: string;
        tags?: string[];
        origin?: OriginArgs;
        variant?: { material?: string; color?: string; colors?: string[]; size?: SizeSpec; sources?: SourceSpec[] };
      },
      ctx,
    ) {
      const name = args.name.trim();
      if (name === "") throw invalid("name must not be empty.", "args.name");
      const tags = cleanTags(args.tags ?? []);
      const { kontur, warnings } = buildContour(args);
      const viaImport = args.svg !== undefined || args.svgPath !== undefined;
      const id = ctx.newId();
      draft.catalogItems[id] = {
        id,
        itemKind: "part",
        name,
        partKind: "plate",
        contour: kontur,
        ...dimensions(kontur),
        preview: makePreview(kontur),
        ...originColumns(args.origin, ctx.actor, viaImport),
        templateKey: null,
        revision: 1,
      };
      addTags(draft, id, tags);
      const ids = [id];
      if (args.variant) ids.push(...addVariant(draft, id, args.variant, ctx, "args.variant"));
      const size = dimensions(kontur);
      return {
        ids,
        summary:
          `Part "${name}" created, ${size.width.toFixed(1)} x ${size.height.toFixed(1)} mm` +
          (args.variant ? "." : " as a draft: add a variant before placing it.") +
          warningText(warnings),
      };
    },
  },
  {
    name: "catalog.update_part",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert Name oder Herkunft eines Katalogteils oder ersetzt seine Kontur (erhöht die Revision)",
      en: "Changes name or origin of a catalog part or replaces its contour (raises the revision)",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the catalog part." },
        name: { type: "string", description: "New name, not empty." },
        ...contourFields,
        origin: originSchema,
      },
    },
    run(draft, args: ContourArgs & { id: string; name?: string; origin?: OriginArgs }, ctx) {
      const item = findItem(draft, args.id, "id");
      if (item.itemKind !== "part") throw invalid("Only catalog parts have a contour; use catalog.update_object for objects.", "args.id");
      const changed: string[] = [];
      let warnings: string[] = [];
      if (args.name !== undefined) {
        if (args.name.trim() === "") throw invalid("name must not be empty.", "args.name");
        item.name = args.name.trim();
        changed.push("name");
      }
      if (givenSources(args).length > 0) {
        const built = buildContour(args);
        warnings = built.warnings;
        item.contour = built.kontur;
        Object.assign(item, dimensions(built.kontur), { preview: makePreview(built.kontur) });
        item.revision += 1;
        changed.push("contour");
      }
      if (args.origin !== undefined) {
        Object.assign(item, originColumns(args.origin, ctx.actor, item.originKind === "import"));
        changed.push("origin");
      }
      if (changed.length === 0) throw invalid("Give at least one field to change.", "args", ["name", ...Object.keys(contourFields), "origin"]);
      return { ids: [item.id], summary: `Part "${item.name}": ${changed.join(", ")} changed` + warningText(warnings) };
    },
  },
  {
    name: "catalog.delete_item",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht ein Katalogteil oder Katalogobjekt mit Ausführungen und Tags; Projekte behalten ihre Fassung",
      en: "Deletes a catalog part or object with its variants and tags; projects keep their copy",
    },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the catalog item." } } },
    run(draft, args: { id: string }) {
      const item = findItem(draft, args.id, "id");
      const usedBy = Object.values(draft.catalogObjectMembers).filter((m) => m.itemId === item.id);
      if (usedBy.length > 0) {
        const objects = [...new Set(usedBy.map((m) => `object ${m.objectId}`))];
        throw inUse("Catalog part", item.name, objects);
      }
      const variantIds = new Set(Object.values(draft.catalogVariants).filter((v) => v.itemId === item.id).map((v) => v.id));
      for (const source of Object.values(draft.variantSources)) if (variantIds.has(source.variantId)) removeRow(draft.variantSources, source.id);
      for (const row of Object.values(draft.catalogVariantColors)) if (variantIds.has(row.variantId)) removeRow(draft.catalogVariantColors, row.id);
      for (const id of variantIds) removeRow(draft.catalogVariants, id);
      for (const tag of Object.values(draft.catalogItemTags)) if (tag.itemId === item.id) removeRow(draft.catalogItemTags, tag.id);
      for (const member of Object.values(draft.catalogObjectMembers)) if (member.objectId === item.id) removeRow(draft.catalogObjectMembers, member.id);
      removeRow(draft.catalogItems, item.id);
      return { ids: [item.id], summary: `"${item.name}" deleted from the catalog; projects keep their copy` };
    },
  },
];

export const catalogCommands: CommandDef[] = [...seedCommands, ...catalogPartCommands];
