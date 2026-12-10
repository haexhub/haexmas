import { partAt, type Check, type Draft } from "./types";

/**
 * A part without a layer cannot be put in depth: an error. A part whose variant is gone from the catalog
 * keeps its copy of material and shape (FR-030), so it can still be made: a hint, since it can no longer be
 * refreshed or switched to another variant of the same catalog part (FR-062).
 */
export const checkMissingVariantOrLayer: Check = ({ doc, project, parts }) => {
  const out: Draft[] = [];
  for (const p of parts) {
    const layer = p.part.layerId === null ? undefined : doc.layers[p.part.layerId];
    if (!layer || layer.projectId !== project.id) {
      out.push({
        kind: "missing_variant_or_layer",
        severity: "error",
        itemId: p.part.id,
        at: partAt(p),
        message: `"${p.part.name}" is on no layer, so it has no depth. Move it to a layer with part.update.`,
        data: { name: p.part.name, missing: "layer" },
      });
    }
    const variant = doc.catalogVariants[p.part.variantId];
    if (!variant) {
      out.push({
        kind: "missing_variant_or_layer",
        severity: "hint",
        itemId: p.part.id,
        at: partAt(p),
        message: `The variant of "${p.part.name}" is no longer in the catalog. The part keeps its copy, but it cannot be refreshed. Replace it with part.replace to give it a variant again.`,
        data: { name: p.part.name, missing: "variant" },
      });
    }
  }
  return out;
};
