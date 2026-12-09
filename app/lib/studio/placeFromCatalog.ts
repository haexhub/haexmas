import type { BatchCommand } from "~/lib/commands/applyBatch";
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
  | { kind: "refused"; reason: "no_item" | "no_variant" | "no_layer" };

/**
 * What dropping a catalog part into the work means (FR-047): the command that places it, or the
 * question that is still open. The part lands with its middle on the pointer; its anchor is the
 * middle of the bottom edge, so the position is half a height lower.
 */
export function planPlace(doc: Doc, request: PlaceRequest): PlacePlan {
  const item = doc.catalogItems[request.itemId];
  if (!item) return { kind: "refused", reason: "no_item" };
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
