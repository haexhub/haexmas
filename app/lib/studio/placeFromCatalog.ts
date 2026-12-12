import type { BatchCommand } from "~/lib/commands/applyBatch";
import { membersBox } from "~/lib/commands/handlers/catalogObject";
import { variantColors } from "~/lib/catalog/variantColors";
import type { CatalogVariant, Color, Doc } from "~/lib/document/types";

export interface PlaceRequest {
  projectId: string;
  itemId: string;
  /** Where the middle of the part should be, in mm in the project plane. */
  x: number;
  y: number;
  variantId?: string;
  /** The color of the variant; with a variant that has one color only, it is that one. */
  colorId?: string;
  /** The layer the part goes on; default the one the user picked, else the front-most. */
  layerId?: string | null;
}

/** One way to have a part: a variant in one of its colors (`null` for a variant that names none). */
export interface PlaceChoice {
  variant: CatalogVariant;
  color: Color | null;
}

export type PlacePlan =
  | { kind: "place"; command: BatchCommand }
  /** The part can be had in several variants or colors and none was named: ask which. */
  | { kind: "choose"; choices: PlaceChoice[] }
  | { kind: "refused"; reason: "no_item" | "no_variant" | "no_layer" | "too_few_layers" };

/**
 * What dropping a catalog part into the work means (FR-047): the command that places it, or the
 * question that is still open. The part lands with its middle on the pointer; its anchor is the
 * middle of the bottom edge, so the position is half a height lower.
 */
export function planPlace(doc: Doc, request: PlaceRequest): PlacePlan {
  const item = doc.catalogItems[request.itemId];
  if (!item) return { kind: "refused", reason: "no_item" };
  if (item.itemKind === "object") return planPlaceObject(doc, request, item.id);
  const variants = Object.values(doc.catalogVariants)
    .filter((v) => v.itemId === item.id)
    .sort((a, b) => a.position - b.position);
  if (variants.length === 0) return { kind: "refused", reason: "no_variant" };

  const all = variants.flatMap((variant): PlaceChoice[] => {
    const colors = variantColors(doc, variant);
    return colors.length === 0 ? [{ variant, color: null }] : colors.map((color): PlaceChoice => ({ variant, color }));
  });
  // The part is placed without a question when exactly one way to have it is left (FR-004).
  const named = all.filter((c) => (request.variantId === undefined || c.variant.id === request.variantId) && (request.colorId === undefined || c.color?.id === request.colorId));
  if (named.length !== 1) {
    const ofVariant = all.filter((c) => c.variant.id === request.variantId);
    return { kind: "choose", choices: named.length > 1 ? named : ofVariant.length > 0 ? ofVariant : all };
  }
  const { variant, color } = named[0]!;

  const layers = Object.values(doc.layers)
    .filter((l) => l.projectId === request.projectId)
    .sort((a, b) => a.position - b.position);
  const chosen = layers.find((l) => l.id === request.layerId) ?? layers[layers.length - 1];
  if (!chosen) return { kind: "refused", reason: "no_layer" };

  return {
    kind: "place",
    command: {
      command: "part.place",
      args: {
        project: request.projectId,
        item: item.id,
        variant: variant.id,
        ...(color ? { color: color.id } : {}),
        layer: chosen.id,
        place: { x: Math.round(request.x * 100) / 100, y: Math.round((request.y - item.height / 2) * 100) / 100 },
      },
    },
  };
}

/**
 * A catalog object lands with its middle on the pointer. Its members sit on layers around the base layer, so the base
 * is the layer the user picked if all members find a layer, else the lowest layer that works.
 */
function planPlaceObject(doc: Doc, request: PlaceRequest, itemId: string): PlacePlan {
  const members = Object.values(doc.catalogObjectMembers).filter((m) => m.objectId === itemId);
  if (members.length === 0) return { kind: "refused", reason: "no_variant" };
  const layers = Object.values(doc.layers)
    .filter((l) => l.projectId === request.projectId)
    .sort((a, b) => a.position - b.position);
  if (layers.length === 0) return { kind: "refused", reason: "no_layer" };
  const offsets = members.map((m) => m.layerOffset);
  const fits = (index: number) => index + Math.min(...offsets) >= 0 && index + Math.max(...offsets) < layers.length;
  const picked = layers.findIndex((l) => l.id === request.layerId);
  const base = picked >= 0 && fits(picked) ? picked : layers.findIndex((_, i) => fits(i));
  if (base < 0) return { kind: "refused", reason: "too_few_layers" };
  const box = membersBox(doc, members);
  if (!box) return { kind: "refused", reason: "no_variant" };
  return {
    kind: "place",
    command: {
      command: "object.place",
      args: {
        project: request.projectId,
        item: itemId,
        layer: layers[base]!.id,
        place: { x: Math.round((request.x - (box.minX + box.width / 2)) * 100) / 100, y: Math.round((request.y - (box.minY + box.height / 2)) * 100) / 100 },
      },
    },
  };
}
