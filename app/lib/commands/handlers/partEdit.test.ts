import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, part, project, variant } from "~~/tests/helpers/builders";
import { agent, runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { contourBounds } from "~/lib/geometry/contour";
import { placedBounds } from "~/lib/geometry/placement";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** Project p1 (layers l1, l2), catalog item i1 with variants v1 and v2, and part a (10 x 10, anchor middle bottom) at (100, 50). */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
  d.materials.m1 = material();
  d.catalogItems.i1 = catalogItem();
  d.catalogVariants.v1 = variant();
  d.catalogVariants.v2 = variant({ id: "v2", position: 1, colorId: "c2" });
  d.projects.p1 = project();
  d.layers.l1 = layer();
  d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3 });
  d.parts.a = part({ id: "a", x: 100, y: 50, catalogItemId: "i1", variantId: "v1" });
  d.parts.house = part({ id: "house", x: 300, y: 50 });
  return d;
};

const update = (args: Record<string, unknown>, d = doc(), actor = user) =>
  runCommands([{ command: "part.update", args: { id: "a", ...args } }], d, actor);

describe("part.update", () => {
  it("moves, rotates, mirrors, renames, hides and re-tags in one command", () => {
    const p = update({ place: { x: 10, y: 20 }, rotation: 45, mirror: true, name: " Baum ", visible: false, tags: ["Baum", "baum", "Tanne"] }).doc.parts.a!;
    expect(p).toMatchObject({ x: 10, y: 20, rotation: 45, mirror: true, name: "Baum", visible: false, tags: ["Baum", "Tanne"] });
  });

  it("scale is uniform, size sets both factors from the contour", () => {
    expect(update({ scale: 2 }).doc.parts.a).toMatchObject({ scaleX: 2, scaleY: 2 });
    expect(update({ size: { width: 25, height: 5 } }).doc.parts.a).toMatchObject({ scaleX: 2.5, scaleY: 0.5 });
    expect(failure(() => update({ scale: 2, size: { width: 1, height: 1 } })).code).toBe("invalid_input");
    expect(failure(() => update({ scale: -1 })).path).toBe("commands[0].args.scale");
    expect(failure(() => update({ size: { width: 0, height: 1 } })).path).toBe("commands[0].args.size.width");
  });

  it("places relative to another part, but not to itself", () => {
    const p = update({ place: { relativeTo: "house", edge: "left", offset: 10 } }).doc.parts.a!;
    // house box x 295..305, a is 10 wide: right edge at 285, anchor at 280.
    expect(p.x).toBe(280);
    expect(failure(() => update({ place: { relativeTo: "a", edge: "left" } })).path).toBe("commands[0].args.place.relativeTo");
  });

  it("a new anchor keeps the shape where it is", () => {
    const before = placedBounds(doc().parts.a!.fassung.contour, doc().parts.a!)!;
    const part = update({ anchor: { x: 0, y: 1 }, rotation: 0 }).doc.parts.a!;
    const after = placedBounds(part.fassung.contour, part)!;
    expect([part.anchorX, part.anchorY]).toEqual([0, 1]);
    expect(after.minX).toBeCloseTo(before.minX);
    expect(after.maxY).toBeCloseTo(before.maxY);
    expect(failure(() => update({ anchor: { x: 2, y: 0 } })).path).toBe("commands[0].args.anchor");
  });

  it("rotating around a moved anchor turns the part around that point", () => {
    const d = update({ anchor: { x: 0, y: 0 } }).doc;
    const turned = runCommands([{ command: "part.update", args: { id: "a", rotation: 90 } }], structuredClone(d)).doc.parts.a!;
    // Anchor at the bottom left corner (95, 50): turning 90 degrees puts the 10 x 10 box left of it, y 50..60.
    const box = placedBounds(turned.fassung.contour, turned)!;
    expect(box.maxX).toBeCloseTo(95);
    expect(box.minY).toBeCloseTo(50);
  });

  it("changes layer, own thickness and depth offset and derives the pose from them", () => {
    const p = update({ layer: "l2", ownThickness: 6, depthOffset: -0.5 }).doc.parts.a!;
    expect(p).toMatchObject({ layerId: "l2", ownThickness: 6, depthOffset: -0.5 });
    expect(p.pose.position).toEqual([100, 50, 3.5]);
    expect(update({ clearOwnThickness: true }, update({ ownThickness: 6 }).doc as Doc).doc.parts.a!.ownThickness).toBeNull();
    expect(failure(() => update({ ownThickness: 0 })).path).toBe("commands[0].args.ownThickness");
    expect(failure(() => update({ layer: "nope" })).code).toBe("not_found");
  });

  it("refuses a layer of another project", () => {
    const d = doc();
    d.layers.alien = layer({ id: "alien", projectId: "p2" });
    expect(failure(() => update({ layer: "alien" }, d)).path).toBe("commands[0].args.layer");
  });

  it("takes a fresh fassung when the variant changes", () => {
    const p = update({ variant: "v2" }).doc.parts.a!;
    expect(p.variantId).toBe("v2");
    expect(p.fassung.color.id).toBe("c2");
    expect(failure(() => update({ variant: "zz" })).validValues).toEqual(["v1", "v2"]);
  });

  it("needs a field, and a known part", () => {
    expect(failure(() => update({})).code).toBe("invalid_input");
    expect(failure(() => update({ id: "zz", name: "A" })).code).toBe("not_found");
  });

  it("mirror false and visible true count as a change", () => {
    expect(update({ mirror: false }).doc.parts.a!.mirror).toBe(false);
    expect(update({ visible: true }).doc.parts.a!.visible).toBe(true);
  });

  it("cuts the link to a template when position or size change, and says so", () => {
    const d = doc();
    d.parts.a = part({ id: "a", templateInstanceId: "t1", templateRole: "bogenlage:1" });
    const moved = update({ place: { x: 1, y: 1 } }, d);
    expect(moved.doc.parts.a).toMatchObject({ templateInstanceId: null, templateRole: null });
    expect(moved.results[0]!.summary).toContain("detached from its template");
    const renamed = update({ name: "X", visible: false }, d);
    expect(renamed.doc.parts.a).toMatchObject({ templateInstanceId: "t1", templateRole: "bogenlage:1" });
    expect(renamed.results[0]!.summary).not.toContain("detached");
  });
});

describe("locks (FR-039)", () => {
  const locked = (): Doc => {
    const d = doc();
    d.parts.a = part({ id: "a", locked: true });
    return d;
  };

  it("stop an agent with locked, naming the part", () => {
    const error = failure(() => update({ place: { x: 0, y: 0 } }, locked(), agent));
    expect(error.code).toBe("locked");
    expect(error.message).toContain("a");
  });

  it("do not stop the user, and a locked part stays locked", () => {
    expect(update({ place: { x: 0, y: 0 } }, locked()).doc.parts.a).toMatchObject({ x: 0, locked: true });
  });

  it("an agent cannot lock or unlock: the command is unknown to it", () => {
    const error = failure(() => runCommands([{ command: "part.lock", args: { ids: ["a"], locked: true } }], doc(), agent));
    expect(error.code).toBe("unknown_command");
  });

  it("part.lock sets and releases the flag for the user and validates ids", () => {
    const out = runCommands([{ command: "part.lock", args: { ids: ["a", "house"], locked: true } }], doc());
    expect([out.doc.parts.a!.locked, out.doc.parts.house!.locked]).toEqual([true, true]);
    const back = runCommands([{ command: "part.lock", args: { ids: ["a"], locked: false } }], structuredClone(out.doc));
    expect(back.doc.parts.a!.locked).toBe(false);
    expect(failure(() => runCommands([{ command: "part.lock", args: { ids: ["a", "zz"], locked: true } }], doc())).path).toBe("commands[0].args.ids[1]");
  });
});

describe("part.duplicate", () => {
  it("copies independently, unlocked, unlinked and out of its object, shifted by the large step", () => {
    const d = doc();
    d.parts.a = part({ id: "a", x: 100, y: 50, locked: true, objectId: "o1", templateInstanceId: "t1", templateRole: "r", tags: ["Baum"] });
    const out = runCommands([{ command: "part.duplicate", args: { id: "a" } }], d);
    const copy = out.doc.parts.id1!;
    expect(copy).toMatchObject({ x: 105, y: 55, locked: false, objectId: null, templateInstanceId: null, templateRole: null, tags: ["Baum"], name: "Teil" });
    expect(copy.fassung).toEqual(out.doc.parts.a!.fassung);
    expect(copy.fassung).not.toBe(out.doc.parts.a!.fassung);
    const moved = runCommands([{ command: "part.update", args: { id: "id1", scale: 3 } }], structuredClone(out.doc));
    expect(moved.doc.parts.a!.scaleX).toBe(1);
  });

  it("goes to the given place", () => {
    expect(runCommands([{ command: "part.duplicate", args: { id: "a", place: { x: 7, y: 8 } } }], doc()).doc.parts.id1).toMatchObject({ x: 7, y: 8 });
  });
});

describe("part.delete", () => {
  it("is destructive and removes only that part", () => {
    expect(failure(() => runCommands([{ command: "part.delete", args: { id: "a" } }], doc(), agent)).code).toBe("needs_destructive");
    const out = runCommands([{ command: "part.delete", args: { id: "a" } }], doc(), user, true);
    expect(Object.keys(out.doc.parts)).toEqual(["house"]);
  });
});

describe("contour bounds stay sane after update chains", () => {
  it("keeps the part's box where a scale around the anchor puts it", () => {
    const p = update({ scale: 2 }).doc.parts.a!;
    const box = placedBounds(p.fassung.contour, p)!;
    expect(contourBounds(p.fassung.contour)!.width).toBe(10);
    expect(box.minX).toBeCloseTo(90);
    expect(box.maxX).toBeCloseTo(110);
    expect(box.minY).toBeCloseTo(50);
  });
});
