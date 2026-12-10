import type { BatchCommand } from "~/lib/commands/applyBatch";
import { membersBox } from "~/lib/commands/handlers/catalogObject";
import type { CatalogVariant, Doc } from "~/lib/document/types";

export interface PlaceRequest {
  projectId: string;
  itemId: string;
  /** Where the middle of the part should be, in mm in the project plane. */
  x: number;
  y: number;
  variantId?: string;
  /** The layer the part goes on; default the one the user picked, else the front-most. */
  layerId?: string | null;
}

export type PlacePlan =
  | { kind: "place"; command: BatchCommand }
  /** The part has several variants and none was named: ask which. */
  | { kind: "choose"; variants: CatalogVariant[] }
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

  const variant = request.variantId ? variants.find((v) => v.id === request.variantId) : variants.length === 1 ? variants[0] : undefined;
  if (!variant) return variants.length > 1 || request.variantId ? { kind: "choose", variants } : { kind: "refused", reason: "no_variant" };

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
