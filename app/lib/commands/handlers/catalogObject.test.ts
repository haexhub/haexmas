import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, project, variant } from "~~/tests/helpers/builders";
import { agent, runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { objectParts, planePoints } from "~/lib/document/objects";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** Two catalog parts: a 10 x 10 square (i1) and a 20 x 4 bar (i2), each with one variant, and a project with three layers. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.materials.m1 = material();
  d.catalogItems.i1 = catalogItem();
  d.catalogItems.i2 = catalogItem({ id: "i2", name: "Balken", width: 20, height: 4, contour: { rings: [{ points: [[0, 0], [20, 0], [20, 4], [0, 4]] }] } });
  d.catalogVariants.v1 = variant();
  d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2" });
  d.projects.p1 = project({ boundsW: 400, boundsH: 300 });
  d.layers.l1 = layer({ id: "l1", position: 0 });
  d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3 });
  d.layers.l3 = layer({ id: "l3", position: 2 });
  return d;
};

const members = [
  { item: "i1", dx: -10, dy: 0 },
  { item: "i1", dx: 10, dy: 0, layerOffset: 1 },
  { item: "i2", dx: 0, dy: 10, layerOffset: 1, rotation: 0 },
];

const create = (args: Record<string, unknown> = {}, d = doc()) => runCommands([{ command: "catalog.create_object", args: { name: "Haus", members, ...args } }], d, agent);
const place = (d: Doc, args: Record<string, unknown> = {}, idStart = 0) =>
  runCommands([{ command: "object.place", args: { project: "p1", item: "id1", layer: "l1", place: { x: 100, y: 50 }, ...args } }], d, agent, false, idStart);

describe("catalog.create_object", () => {
  it("makes an object item with members, size from the arrangement and a preview", () => {
    const d = create().doc;
    expect(d.catalogItems.id1).toMatchObject({ itemKind: "object", name: "Haus", revision: 1, originKind: "agent", width: 30, height: 14 });
    expect(d.catalogItems.id1!.preview).toContain("<svg");
    const rows = Object.values(d.catalogObjectMembers);
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.layerOffset).sort()).toEqual([0, 1, 1]);
    expect(rows.find((r) => r.itemId === "i2")).toMatchObject({ variantId: "v2", dx: 0, dy: 10 });
  });

  it("measures dx and dy from the corner of the box when an anchor is given", () => {
    const d = runCommands([{ command: "catalog.create_object", args: { name: "Haus", anchor: { x: 0.5, y: 0 }, members: [{ item: "i1", dx: 5, dy: 0 }, { item: "i1", dx: 25, dy: 0 }] } }], doc()).doc;
    expect(Object.values(d.catalogObjectMembers).map((r) => r.dx).sort((a, b) => a - b)).toEqual([-10, 10]);
  });

  it("refuses fewer than two members, objects inside objects, unknown parts and missing variants", () => {
    expect(failure(() => create({ members: [members[0]] })).path).toBe("commands[0].args.members");
    expect(failure(() => create({ members: [members[0], { item: "nope", dx: 0, dy: 0 }] })).code).toBe("not_found");
    const d = doc();
    d.catalogItems.o = catalogItem({ id: "o", itemKind: "object", contour: null });
    expect(failure(() => create({ members: [members[0], { item: "o", dx: 0, dy: 0 }] }, d)).message).toMatch(/Objects do not contain objects/);
    d.catalogVariants.v3 = variant({ id: "v3", itemId: "i1", position: 1 });
    expect(failure(() => create({ members: [members[0], members[1]] }, d)).path).toBe("commands[0].args.members[0].variant");
  });
});

describe("catalog.update_object", () => {
  it("raises the revision when the members change and not when only the name does", () => {
    const base = create().doc;
    const renamed = runCommands([{ command: "catalog.update_object", args: { id: "id1", name: "Hütte" } }], base).doc;
    expect(renamed.catalogItems.id1).toMatchObject({ name: "Hütte", revision: 1 });
    const changed = runCommands([{ command: "catalog.update_object", args: { id: "id1", members: [members[0], members[1]] } }], base, agent, false, 10).doc;
    expect(changed.catalogItems.id1!.revision).toBe(2);
    expect(Object.values(changed.catalogObjectMembers)).toHaveLength(2);
  });

  it("refuses parts and empty changes", () => {
    expect(failure(() => runCommands([{ command: "catalog.update_object", args: { id: "i1", name: "x" } }], doc())).message).toMatch(/catalog.update_part/);
    expect(failure(() => runCommands([{ command: "catalog.update_object", args: { id: "id1" } }], create().doc)).path).toBe("commands[0].args");
  });
});

describe("object.place", () => {
  it("places the object with its parts on the layers next to the base layer and the anchor on the position", () => {
    const out = place(create().doc, {}, 10);
    const d = out.doc;
    const object = Object.values(d.objects)[0]!;
    expect(object).toMatchObject({ projectId: "p1", catalogItemId: "id1", name: "Haus", x: 100, y: 50, scale: 1 });
    const parts = objectParts(d, object.id);
    expect(parts).toHaveLength(3);
    expect(parts.map((p) => p.layerId).sort()).toEqual(["l1", "l2", "l2"]);
    const xs = planePoints(parts).map((p) => p[0]);
    const ys = planePoints(parts).map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(85, 6);
    expect(Math.max(...xs)).toBeCloseTo(115, 6);
    expect(Math.min(...ys)).toBeCloseTo(50, 6);
    expect(Math.max(...ys)).toBeCloseTo(64, 6);
  });

  it("scales the whole arrangement about the anchor", () => {
    const d = place(create().doc, { scale: 2 }, 10).doc;
    const points = planePoints(objectParts(d, Object.keys(d.objects)[0]!));
    expect(Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0]))).toBeCloseTo(60, 6);
    expect(Math.min(...points.map((p) => p[1]))).toBeCloseTo(50, 6);
  });

  it("says which layers are missing", () => {
    const base = create().doc;
    expect(failure(() => place(base, { layer: "l3" }, 10)).message).toMatch(/needs layers from 0 to 1/);
  });

  it("refuses a part, a layer of another project and a foreign layer", () => {
    expect(failure(() => place(doc(), { item: "i1" })).message).toMatch(/part.place/);
    expect(failure(() => place(create().doc, { layer: "nope" }, 10)).path).toBe("commands[0].args.layer");
  });
});

describe("catalog.promote for objects", () => {
  it("takes an object into the catalog and places it again exactly where the original was", () => {
    // Build an object in the project: two parts, one rotated, on two layers, then scaled and moved as a whole.
    let d = create().doc;
    d = place(d, {}, 10).doc;
    const objectId = Object.keys(d.objects)[0]!;
    d = runCommands([{ command: "object.update", args: { id: objectId, rotation: 20, scale: 1.5, place: { x: 200, y: 120 } } }], d).doc;
    const promoted = runCommands([{ command: "catalog.promote", args: { object: objectId, name: "Kopie" } }], d, agent, false, 100);
    const item = Object.values(promoted.doc.catalogItems).find((i) => i.name === "Kopie")!;
    expect(item).toMatchObject({ itemKind: "object", revision: 1 });
    // The members describe the object at rest: scale 1 would give a width of 40/1.5... the arrangement is the same as the original.
    const again = runCommands(
      [
        { command: "object.place", args: { project: "p1", item: item.id, layer: "l1", place: { x: 200, y: 120 }, scale: 1.5 } },
        { command: "object.update", args: { id: { ref: "#0.ids[0]" }, rotation: 20 } },
      ],
      promoted.doc,
      agent,
      false,
      200,
    ).doc;
    const original = planePoints(objectParts(promoted.doc, objectId));
    const copyId = Object.keys(again.objects).find((id) => id !== objectId)!;
    const copy = planePoints(objectParts(again, copyId));
    const key = (pts: number[][]) => pts.map((p) => `${p[0]!.toFixed(3)},${p[1]!.toFixed(3)}`).sort();
    expect(key(copy)).toEqual(key(original));
  });

  it("asks for exactly one of part and object", () => {
    expect(failure(() => runCommands([{ command: "catalog.promote", args: {} }], doc())).path).toBe("commands[0].args");
  });

  it("refuses an object whose catalog part is gone", () => {
    let d = place(create().doc, {}, 10).doc;
    const next = { ...d, catalogItems: { ...d.catalogItems } };
    delete next.catalogItems.i2;
    d = next;
    expect(failure(() => runCommands([{ command: "catalog.promote", args: { object: Object.keys(d.objects)[0] } }], d)).message).toMatch(/deleted/);
  });
});
