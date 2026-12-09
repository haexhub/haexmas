import { addTags, cleanTags, tagKey, tagRowId } from "~/lib/catalog/tags";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findItem } from "./args";

const items: Schema = { type: "array", description: "Ids of catalog items.", items: { type: "string" } };
const tags: Schema = { type: "array", description: "Tags, each not empty. Upper and lower case count as the same tag.", items: { type: "string" } };

export const tagCommands: CommandDef[] = [
  {
    name: "tag.add",
    effect: "change",
    actors: "both",
    description: { de: "Gibt Katalogeinträgen Tags", en: "Adds tags to catalog items" },
    input: { type: "object", required: ["items", "tags"], properties: { items, tags } },
    run(draft, args: { items: string[]; tags: string[] }) {
      const cleaned = cleanTags(args.tags);
      if (cleaned.length === 0) throw invalid("Give at least one tag.", "args.tags");
      let added = 0;
      for (const [index, id] of args.items.entries()) added += addTags(draft, findItem(draft, id, `items[${index}]`).id, cleaned).length;
      return { ids: args.items, summary: `${added} tags added` };
    },
  },
  {
    name: "tag.remove",
    effect: "change",
    actors: "both",
    description: { de: "Nimmt Tags von Katalogeinträgen", en: "Removes tags from catalog items" },
    input: { type: "object", required: ["items", "tags"], properties: { items, tags } },
    run(draft, args: { items: string[]; tags: string[] }) {
      const cleaned = cleanTags(args.tags);
      let removed = 0;
      for (const [index, id] of args.items.entries()) {
        const item = findItem(draft, id, `items[${index}]`);
        for (const { key } of cleaned) {
          const rowId = tagRowId(item.id, key);
          if (!draft.catalogItemTags[rowId]) continue;
          removeRow(draft.catalogItemTags, rowId);
          removed += 1;
        }
      }
      return { ids: args.items, summary: `${removed} tags removed` };
    },
  },
  {
    name: "tag.rename_all",
    effect: "change",
    actors: "both",
    description: {
      de: "Benennt ein Tag in allen Katalogeinträgen um; kommt das neue schon vor, werden beide zusammengeführt",
      en: "Renames a tag on every catalog item; if the new one exists already, the two are merged",
    },
    input: {
      type: "object",
      required: ["from", "to"],
      properties: {
        from: { type: "string", description: "The tag to rename." },
        to: { type: "string", description: "The new name, not empty." },
      },
    },
    run(draft, args: { from: string; to: string }) {
      const fromKey = tagKey(args.from);
      const [target] = cleanTags([args.to], "args.to");
      const rows = Object.values(draft.catalogItemTags).filter((row) => row.tagKey === fromKey);
      if (rows.length === 0) {
        const known = [...new Set(Object.values(draft.catalogItemTags).map((row) => row.tag))].sort();
        throw invalid(`No item has the tag "${args.from}".`, "args.from", known);
      }
      const ids: string[] = [];
      for (const row of rows) {
        ids.push(row.itemId);
        const newId = tagRowId(row.itemId, target!.key);
        if (newId === row.id) {
          row.tag = target!.tag; // only the spelling changes
        } else if (draft.catalogItemTags[newId]) {
          removeRow(draft.catalogItemTags, row.id); // the item has the new tag already: merge
          draft.catalogItemTags[newId]!.tag = target!.tag;
        } else {
          removeRow(draft.catalogItemTags, row.id);
          draft.catalogItemTags[newId] = { id: newId, itemId: row.itemId, tag: target!.tag, tagKey: target!.key };
        }
      }
      return { ids, summary: `"${args.from}" renamed to "${target!.tag}" on ${rows.length} items` };
    },
  },
];
