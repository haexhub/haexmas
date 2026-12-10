import { variantColors } from "~/lib/catalog/variantColors";
import { partAt, type Check, type Draft } from "./types";

/**
 * A part in a color its variant is not offered in (any more): the catalog changed after the part was
 * placed, or the part was made by hand in another color. A hint, because the copy is still valid
 * (FR-008). A part without a catalog part or variant is left alone: `missing_variant_or_layer` says so.
 */
export const checkColorNotOffered: Check = ({ doc, parts }) => {
  const out: Draft[] = [];
  for (const p of parts) {
    const variant = doc.catalogVariants[p.part.variantId];
    if (!variant || variant.itemId !== p.part.catalogItemId) continue;
    const offered = variantColors(doc, variant);
    if (offered.length === 0 || offered.some((c) => c.id === p.part.fassung.color.id)) continue;
    const names = offered.map((c) => c.name).join(", ");
    out.push({
      kind: "color_not_offered",
      severity: "hint",
      itemId: p.part.id,
      at: partAt(p),
      message: `"${p.part.name}" is in the color "${p.part.fassung.color.name}", which its variant is not offered in. The variant offers: ${names}.`,
      data: { name: p.part.name, color: p.part.fassung.color.name, offered: names },
    });
  }
  return out;
};
