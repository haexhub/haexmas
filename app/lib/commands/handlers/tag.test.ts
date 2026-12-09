import { describe, expect, it } from "vitest";
import { catalogItem } from "~~/tests/helpers/builders";
import { runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { addTags, cleanTags, tagsOf } from "~/lib/catalog/tags";
import { emptyDoc, type Doc } from "~/lib/document/types";

const doc = (): Doc => {
  const d = emptyDoc();
  for (const id of ["i1", "i2"]) d.catalogItems[id] = catalogItem({ id });
  addTags(d, "i1", cleanTags(["Baum", "Tanne"]));
  addTags(d, "i2", cleanTags(["Tanne", "Fichte"]));
  return d;
};

describe("tag.add", () => {
  it("tags several items at once and ignores tags they have", () => {
    const out = runCommands([{ command: "tag.add", args: { items: ["i1", "i2"], tags: ["tanne", "Winter"] } }], doc());
    expect(tagsOf(out.doc, "i1")).toEqual(["Baum", "Tanne", "Winter"]);
    expect(tagsOf(out.doc, "i2")).toEqual(["Fichte", "Tanne", "Winter"]);
    expect(out.results[0]!.summary).toBe("2 tags added");
  });

  it("rejects an empty tag, an empty list and an unknown item", () => {
    expect(failure(() => runCommands([{ command: "tag.add", args: { items: ["i1"], tags: [" "] } }], doc())).path).toBe("commands[0].args.tags[0]");
    expect(failure(() => runCommands([{ command: "tag.add", args: { items: ["i1"], tags: [] } }], doc())).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "tag.add", args: { items: ["zz"], tags: ["A"] } }], doc())).path).toBe("commands[0].args.items[0]");
  });
});

describe("tag.remove", () => {
  it("removes by key and tolerates tags an item does not have", () => {
    const out = runCommands([{ command: "tag.remove", args: { items: ["i1", "i2"], tags: ["BAUM", "Fichte"] } }], doc());
    expect(tagsOf(out.doc, "i1")).toEqual(["Tanne"]);
    expect(tagsOf(out.doc, "i2")).toEqual(["Tanne"]);
  });
});

describe("tag.rename_all", () => {
  it("renames on every item that has the tag", () => {
    const out = runCommands([{ command: "tag.rename_all", args: { from: "tanne", to: "Nadelbaum" } }], doc());
    expect(tagsOf(out.doc, "i1")).toEqual(["Baum", "Nadelbaum"]);
    expect(tagsOf(out.doc, "i2")).toEqual(["Fichte", "Nadelbaum"]);
    expect(out.doc.catalogItemTags["i1:nadelbaum"]).toMatchObject({ itemId: "i1", tag: "Nadelbaum", tagKey: "nadelbaum" });
    expect(out.doc.catalogItemTags["i1:tanne"]).toBeUndefined();
  });

  it("merges when the target exists, an item that has both keeps one", () => {
    const d = doc();
    addTags(d, "i1", cleanTags(["Fichte"]));
    const out = runCommands([{ command: "tag.rename_all", args: { from: "Tanne", to: "fichte" } }], d);
    expect(tagsOf(out.doc, "i1")).toEqual(["Baum", "fichte"]);
    expect(tagsOf(out.doc, "i2")).toEqual(["fichte"]);
    expect(Object.values(out.doc.catalogItemTags).filter((r) => r.tagKey === "fichte")).toHaveLength(2);
  });

  it("changes only the spelling when from and to differ in case", () => {
    const out = runCommands([{ command: "tag.rename_all", args: { from: "tanne", to: "TANNE" } }], doc());
    expect(tagsOf(out.doc, "i1")).toEqual(["Baum", "TANNE"]);
    expect(out.doc.catalogItemTags["i1:tanne"]!.tag).toBe("TANNE");
  });

  it("names the existing tags when from is unknown, and rejects an empty target", () => {
    const error = failure(() => runCommands([{ command: "tag.rename_all", args: { from: "Kiefer", to: "X" } }], doc()));
    expect(error.code).toBe("invalid_input");
    expect(error.validValues).toEqual(["Baum", "Fichte", "Tanne"]);
    expect(failure(() => runCommands([{ command: "tag.rename_all", args: { from: "Tanne", to: " " } }], doc())).path).toBe("commands[0].args.to[0]");
  });
});
