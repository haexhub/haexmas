import { describe, expect, it } from "vitest";
import { catalogItem } from "~~/tests/helpers/builders";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc } from "~/lib/document/types";
import { addTags, cleanTags, suggestTags, tagKey, tagRowId, tagsOf } from "./tags";

describe("tagKey and cleanTags", () => {
  it("compare ignoring case and surrounding spaces", () => {
    expect(tagKey("  Tanne ")).toBe("tanne");
    expect(tagKey("TANNE")).toBe(tagKey("tanne"));
    expect(tagKey("Bäumchen")).toBe("bäumchen");
  });

  it("treat precomposed and decomposed umlauts as one tag", () => {
    expect(tagKey("\u00c4")).toBe(tagKey("A\u0308"));
  });

  it("trim, keep the first spelling and count duplicates once", () => {
    expect(cleanTags([" Baum ", "baum", "Tanne"])).toEqual([
      { tag: "Baum", key: "baum" },
      { tag: "Tanne", key: "tanne" },
    ]);
  });

  it("rejects an empty tag with its position", () => {
    const error = failure(() => cleanTags(["Baum", "  "]));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("args.tags[1]");
  });
});

describe("addTags and tagsOf", () => {
  it("add only what is new, with a row id that is the same on every device", () => {
    const doc = emptyDoc();
    doc.catalogItems.i1 = catalogItem();
    expect(addTags(doc, "i1", cleanTags(["Baum", "Tanne"]))).toEqual(["Baum", "Tanne"]);
    expect(addTags(doc, "i1", cleanTags(["tanne", "Winter"]))).toEqual(["Winter"]);
    expect(doc.catalogItemTags[tagRowId("i1", "tanne")]).toEqual({ id: "i1:tanne", itemId: "i1", tag: "Tanne", tagKey: "tanne" });
    expect(tagsOf(doc, "i1")).toEqual(["Baum", "Tanne", "Winter"]);
  });
});

describe("suggestTags", () => {
  it("lists tags by use and filters by prefix ignoring case", () => {
    const doc = emptyDoc();
    for (const id of ["i1", "i2", "i3"]) doc.catalogItems[id] = catalogItem({ id });
    addTags(doc, "i1", cleanTags(["Tanne", "Baum"]));
    addTags(doc, "i2", cleanTags(["tanne"]));
    addTags(doc, "i3", cleanTags(["Turm"]));
    expect(suggestTags(doc).map((s) => [s.tag, s.count])).toEqual([["Tanne", 2], ["Baum", 1], ["Turm", 1]]);
    expect(suggestTags(doc, "TA").map((s) => s.tag)).toEqual(["Tanne"]);
    expect(suggestTags(doc, "x")).toEqual([]);
  });
});
