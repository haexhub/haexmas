import { describe, expect, it } from "vitest";
import { layer, part, project } from "~~/tests/helpers/builders";
import { agent, runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { totalDepth } from "~/lib/document/depth";
import { boxInFrame, frameOf, objectParts, planePoints } from "~/lib/document/objects";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** Three 10 x 10 parts on two layers of different thickness. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project({ boundsW: 400, boundsH: 300 });
  d.layers.l1 = layer({ thickness: 4 });
  d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3 });
  d.parts.a = part({ id: "a", layerId: "l1", x: 100, y: 50 });
  d.parts.b = part({ id: "b", layerId: "l2", x: 130, y: 50 });
  d.parts.c = part({ id: "c", layerId: "l1", x: 160, y: 80 });
  return d;
};

const grouped = (d = doc()) => runCommands([{ command: "object.group", args: { parts: ["a", "b", "c"], name: "Gruppe" } }], d).doc;
const update = (d: Doc, args: Record<string, unknown>, actor = user) => runCommands([{ command: "object.update", args: { id: "id1", ...args } }], d, actor).doc;

const extent = (d: Doc, id = "id1") => {
  const points = planePoints(objectParts(d, id));
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

describe("object.group", () => {
  it("groups parts of different layers and puts the anchor in the middle of the bottom edge", () => {
    const d = grouped();
    expect(d.objects.id1).toMatchObject({ name: "Gruppe", projectId: "p1", x: 130, y: 50, rotation: 0, scale: 1, mirror: false, anchorX: 0.5, anchorY: 0 });
    expect(["a", "b", "c"].map((id) => d.parts[id]!.objectId)).toEqual(["id1", "id1", "id1"]);
    expect(d.parts.a!.layerId).toBe("l1");
    expect(d.parts.b!.layerId).toBe("l2");
    expect(d.parts.a).toMatchObject({ x: 100, y: 50 });
  });

  it("refuses fewer than two parts, parts of another project and parts that are in an object already", () => {
    expect(failure(() => runCommands([{ command: "object.group", args: { parts: ["a"], name: "x" } }], doc())).path).toBe("commands[0].args.parts");
    const d = doc();
    d.projects.p2 = project({ id: "p2" });
    d.parts.z = part({ id: "z", projectId: "p2" });
    expect(failure(() => runCommands([{ command: "object.group", args: { parts: ["a", "z"], name: "x" } }], d)).message).toMatch(/another project/);
    expect(failure(() => runCommands([{ command: "object.group", args: { parts: ["a", "b"], name: "x" } }], grouped())).message).toMatch(/Objects do not contain objects/);
  });

  it("records who grouped when an agent does", () => {
    const d = runCommands([{ command: "object.group", args: { parts: ["a", "b"], name: "x" } }], doc(), agent).doc;
    expect(d.objects.id1!.origin).toMatchObject({ kind: "agent", agent: "Claude" });
  });
});

describe("object.update", () => {
  it("puts the foot of the object where asked, to 0.01 mm (SC-012)", () => {
    const d = update(grouped(), { place: { x: 200, y: 100 } });
    const box = extent(d);
    expect((box.minX + box.maxX) / 2).toBeCloseTo(200, 2);
    expect(box.minY).toBeCloseTo(100, 2);
    expect(d.objects.id1).toMatchObject({ x: 200, y: 100 });
  });

  it("scales about the anchor and never touches thickness or the layers of the parts", () => {
    const before = grouped();
    const d = update(before, { scale: 2 });
    const box = extent(d);
    expect(box.minY).toBeCloseTo(50, 6);
    expect(box.maxY - box.minY).toBeCloseTo(2 * 40, 6);
    expect((box.minX + box.maxX) / 2).toBeCloseTo(130, 6);
    for (const id of ["a", "b", "c"]) {
      expect(d.parts[id]!.layerId).toBe(before.parts[id]!.layerId);
      expect(d.parts[id]!.fassung.material.thickness).toBe(before.parts[id]!.fassung.material.thickness);
    }
    // z is the back face of the layer: l1 starts at 0, l2 behind it at 4, whatever the scale.
    expect(["a", "b", "c"].map((id) => d.parts[id]!.pose.position[2])).toEqual([0, 4, 0]);
  });

  it("keeps the total depth of the project the same through twenty objects (SC-013)", () => {
    const d = emptyDoc();
    d.projects.p1 = project();
    d.layers.l1 = layer();
    d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3 });
    const commands = [];
    for (let i = 0; i < 20; i++) {
      d.parts[`a${i}`] = part({ id: `a${i}`, layerId: "l1", x: i * 12 });
      d.parts[`b${i}`] = part({ id: `b${i}`, layerId: "l2", x: i * 12 + 5 });
      commands.push({ command: "object.group", args: { parts: [`a${i}`, `b${i}`], name: `O${i}` } });
    }
    const out = runCommands(commands, d).doc;
    const layers = () => Object.values(out.layers);
    const depth = totalDepth(layers(), Object.values(out.parts));
    const moved = runCommands(Object.keys(out.objects).map((id) => ({ command: "object.update", args: { id, scale: 1.7, rotation: 30, place: { x: 5, y: 5 } } })), out).doc;
    expect(totalDepth(Object.values(moved.layers), Object.values(moved.parts))).toBeCloseTo(depth, 9);
  });

  it("rotates and mirrors the shape as a whole", () => {
    const base = grouped();
    const turned = update(base, { rotation: 90 });
    const box = extent(turned);
    // The group stands on its anchor (130, 50) and now points to the left: 40 wide became 40 tall.
    expect(box.maxX).toBeCloseTo(130 + 0, 6);
    expect(box.minX).toBeCloseTo(130 - 40, 6);
    const mirrored = update(base, { mirror: true });
    const m = extent(mirrored);
    // The parts span 95 to 165 around the anchor at 130, so the box stays, but the parts swap sides.
    expect(m.minX).toBeCloseTo(95, 6);
    expect(m.maxX).toBeCloseTo(165, 6);
    expect(mirrored.parts.a).toMatchObject({ mirror: true });
    expect(mirrored.parts.a!.x).toBeCloseTo(160, 6);
    expect(mirrored.parts.c!.x).toBeCloseTo(100, 6);
  });

  it("moves nothing when only the anchor changes, and the anchor lands on the box", () => {
    const base = grouped();
    const d = update(base, { anchor: { x: 0, y: 0 } });
    expect(extent(d)).toEqual(extent(base));
    expect(d.objects.id1).toMatchObject({ anchorX: 0, anchorY: 0, x: 95, y: 50 });
    const box = boxInFrame(frameOf(d.objects.id1!), objectParts(d, "id1"))!;
    expect(box.minX).toBeCloseTo(0, 6);
  });

  it("changes name, tags and visibility without moving", () => {
    const d = update(grouped(), { name: "Haus", tags: ["Dach", " dach "], visible: false });
    expect(d.objects.id1).toMatchObject({ name: "Haus", visible: false });
    expect(d.objects.id1!.tags).toEqual(["Dach"]);
    expect(d.parts.a!.x).toBe(100);
  });

  it("refuses an empty change, a scale of 0 and a missing object", () => {
    expect(failure(() => update(grouped(), {})).path).toBe("commands[0].args");
    expect(failure(() => update(grouped(), { scale: 0 })).path).toBe("commands[0].args.scale");
    expect(failure(() => runCommands([{ command: "object.update", args: { id: "nope", scale: 2 } }], doc())).code).toBe("not_found");
  });

  it("cuts parts of a template instance loose when they move", () => {
    const d = doc();
    d.parts.a!.templateInstanceId = "t1";
    d.parts.a!.templateRole = "bogenlage:1";
    const out = update(grouped(d), { place: { x: 10, y: 10 } });
    expect(out.parts.a!.templateInstanceId).toBeNull();
  });

  it("is refused for an agent when the user locked a part of the object", () => {
    const d = grouped(doc());
    const locked = { ...d, parts: { ...d.parts, b: { ...d.parts.b!, locked: true } } };
    expect(failure(() => update(locked, { scale: 2 }, agent)).code).toBe("locked");
    expect(update(locked, { scale: 2 }).objects.id1!.scale).toBe(2);
  });
});

describe("object.ungroup, duplicate, lock and delete", () => {
  it("ungroups without moving the parts", () => {
    const moved = update(grouped(), { place: { x: 200, y: 100 } });
    const d = runCommands([{ command: "object.ungroup", args: { id: "id1" } }], moved).doc;
    expect(d.objects.id1).toBeUndefined();
    expect(d.parts.a).toMatchObject({ objectId: null, x: moved.parts.a!.x, y: moved.parts.a!.y });
  });

  it("duplicates with all parts, independent of the original, shifted by the large step", () => {
    const d = runCommands([{ command: "object.duplicate", args: { id: "id1" } }], grouped(), user, false, 1).doc;
    const copy = Object.values(d.objects).find((o) => o.id !== "id1")!;
    expect(copy).toMatchObject({ x: 135, y: 55, locked: false });
    const copies = objectParts(d, copy.id);
    expect(copies).toHaveLength(3);
    expect(copies.every((p) => p.objectId === copy.id && p.id !== "a")).toBe(true);
    expect(d.parts.a!.x).toBe(100);
  });

  it("locks only for the user and the lock stops agents", () => {
    expect(failure(() => runCommands([{ command: "object.lock", args: { ids: ["id1"], locked: true } }], grouped(), agent)).code).toBe("unknown_command");
    const locked = runCommands([{ command: "object.lock", args: { ids: ["id1"], locked: true } }], grouped(), user).doc;
    expect(failure(() => update(locked, { scale: 2 }, agent)).code).toBe("locked");
  });

  it("deletes the object with its parts", () => {
    const d = runCommands([{ command: "object.delete", args: { id: "id1" } }], grouped()).doc;
    expect(Object.keys(d.objects)).toEqual([]);
    expect(Object.keys(d.parts)).toEqual([]);
  });
});
