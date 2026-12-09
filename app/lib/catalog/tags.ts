import { invalid } from "~/lib/commands/errors";
import type { Doc } from "~/lib/document/types";

/**
 * Tags of catalog items (data-model.md, catalog_item_tags). A tag keeps the spelling of the
 * person who wrote it; `tag_key` is the lower-case form that is compared and searched.
 */

export const tagKey = (tag: string): string => tag.normalize("NFC").trim().toLowerCase();

/** Row id of a tag on an item. The same tag added on two devices is one row. */
export const tagRowId = (itemId: string, key: string): string => `${itemId}:${key}`;

/** Trims, rejects empty tags, drops duplicates (the first spelling wins). */
export function cleanTags(tags: readonly string[], path = "args.tags"): { tag: string; key: string }[] {
  const seen = new Set<string>();
  const result: { tag: string; key: string }[] = [];
  tags.forEach((raw, index) => {
    const tag = raw.normalize("NFC").trim();
    if (tag === "") throw invalid("A tag must not be empty.", `${path}[${index}]`);
    const key = tagKey(tag);
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ tag, key });
  });
  return result;
}

/** Adds the tags an item does not have yet. Returns the tags that were new. */
export function addTags(draft: Doc, itemId: string, tags: readonly { tag: string; key: string }[]): string[] {
  const added: string[] = [];
  for (const { tag, key } of tags) {
    const id = tagRowId(itemId, key);
    if (draft.catalogItemTags[id]) continue;
    draft.catalogItemTags[id] = { id, itemId, tag, tagKey: key };
    added.push(tag);
  }
  return added;
}

export function tagsOf(doc: Doc, itemId: string): string[] {
  return Object.values(doc.catalogItemTags)
    .filter((row) => row.itemId === itemId)
    .map((row) => row.tag)
    .sort((a, b) => a.localeCompare(b));
}

export interface TagSuggestion {
  tag: string;
  key: string;
  count: number;
}

/** Existing tags with the number of items that carry them, most used first. `prefix` filters by key. */
export function suggestTags(doc: Doc, prefix = ""): TagSuggestion[] {
  const start = tagKey(prefix);
  const byKey = new Map<string, TagSuggestion>();
  for (const row of Object.values(doc.catalogItemTags)) {
    if (!row.tagKey.startsWith(start)) continue;
    const entry = byKey.get(row.tagKey);
    if (entry) entry.count += 1;
    else byKey.set(row.tagKey, { tag: row.tag, key: row.tagKey, count: 1 });
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}
