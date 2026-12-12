import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, project, variant } from "~~/tests/helpers/builders";
import { agent, runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { setVariantColors } from "~/lib/catalog/variantColors";
import { objectParts } from "~/lib/document/objects";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** A square (i1, variant v1 in Natur, Grün, Rot) and a bar (i2, variant v2 in Weiß); a project with two layers. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.natur = color({ id: "natur", name: "Natur" });
  d.colors.gruen = color({ id: "gruen", name: "Grün", value: "#2e6b3a" });
  d.colors.rot = color({ id: "rot", name: "Rot", value: "#aa2222" });
  d.colors.weiss = color({ id: "weiss", name: "Weiß", value: "#f5f5f0" });
  d.materials.m1 = material({ colorId: "natur" });
  d.catalogItems.i1 = catalogItem();
  d.catalogItems.i2 = catalogItem({ id: "i2", name: "Balken", width: 20, height: 4, contour: { rings: [{ points: [[0, 0], [20, 0], [20, 4], [0, 4]] }] } });
  d.catalogVariants.v1 = variant();
  d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2" });
  setVariantColors(d, "v1", ["natur", "gruen", "rot"]);
  setVariantColors(d, "v2", ["weiss"]);
  d.projects.p1 = project({ boundsW: 400, boundsH: 300 });
  d.layers.l1 = layer({ id: "l1", position: 0 });
  d.layers.l2 = layer({ id: "l2", position: 1 });
  return d;
};

const members = (extra: Record<string, unknown> = {}) => [
  { item: "i1", dx: -10, dy: 0, color: "gruen" },
  { item: "i2", dx: 10, dy: 0, ...extra },
];
const create = (m: unknown[] = members(), d = doc()) => runCommands([{ command: "catalog.create_object", args: { name: "Haus", members: m } }], d, agent);
const placeIn = (d: Doc, idStart = 10) =>
  runCommands([{ command: "object.place", args: { project: "p1", item: "id1", layer: "l1", place: { x: 100, y: 50 } } }], d, agent, false, idStart).doc;
const colorsOf = (d: Doc) => Object.values(d.parts).map((p) => `${p.catalogItemId}:${p.fassung.color.id}`).sort();

describe("members of a catalog object with a color", () => {
  it("stores the color per member; no color means the first one of the variant", () => {
    const d = create().doc;
    const rows = Object.values(d.catalogObjectMembers);
    expect(rows.find((r) => r.itemId === "i1")!.colorId).toBe("gruen");
    expect(rows.find((r) => r.itemId === "i2")!.colorId).toBeNull();
  });

  it("places the object in one go, every part in the color of its member, without asking (FR-007)", () => {
    expect(colorsOf(placeIn(create().doc))).toEqual(["i1:gruen", "i2:weiss"]);
  });

  it("an object from before colors (null) places its parts in the first color of their variants", () => {
    expect(colorsOf(placeIn(create([{ item: "i1", dx: -10, dy: 0 }, { item: "i2", dx: 10, dy: 0 }]).doc))).toEqual(["i1:natur", "i2:weiss"]);
  });

  it("refuses a color the variant is not offered in and names the ones it is", () => {
    const error = failure(() => create(members({ color: "rot" })));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("commands[0].args.members[1].color");
    expect(error.validValues).toEqual(["weiss"]);
  });

  it("catalog.update_object checks changed members the same way and stores the new color", () => {
    const base = create().doc;
    const bad = [{ item: "i1", dx: 0, dy: 0, color: "weiss" }, { item: "i2", dx: 10, dy: 0 }];
    expect(failure(() => runCommands([{ command: "catalog.update_object", args: { id: "id1", members: bad } }], structuredClone(base), agent)).path).toBe("commands[0].args.members[0].color");
    const ok = [{ item: "i1", dx: 0, dy: 0, color: "rot" }, { item: "i2", dx: 10, dy: 0 }];
    const out = runCommands([{ command: "catalog.update_object", args: { id: "id1", members: ok } }], structuredClone(base), agent).doc;
    expect(colorsOf(placeIn(out, 50))).toEqual(["i1:rot", "i2:weiss"]);
  });

  it("refuses to place when a member's color is not offered any more, and says to update the object", () => {
    const d = structuredClone(create().doc);
    setVariantColors(d, "v1", ["natur"]);
    expect(failure(() => placeIn(d)).message).toContain("Update the object");
  });

  it("promoting an object keeps the color of each part", () => {
    let d = placeIn(create().doc);
    const objectId = Object.keys(d.objects)[0]!;
    d = runCommands([{ command: "catalog.promote", args: { object: objectId, name: "Kopie" } }], d, agent, false, 100).doc;
    const copy = Object.values(d.catalogItems).find((i) => i.name === "Kopie")!;
    const rows = Object.values(d.catalogObjectMembers).filter((m) => m.objectId === copy.id);
    expect(rows.map((r) => `${r.itemId}:${r.colorId}`).sort()).toEqual(["i1:gruen", "i2:weiss"]);
    expect(objectParts(d, objectId)).toHaveLength(2);
  });
});
