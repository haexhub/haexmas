import { beforeAll, describe, expect, it } from "vitest";
import { placeContour, placedBounds } from "~/lib/geometry/placement";
import { snapMove } from "~/lib/document/snap";
import { renderPreview } from "~/lib/render/preview";
import { buildScene, contourToPath } from "~/lib/render/scene";
import { bigProject } from "~~/tests/helpers/bigProject";
import { toolFixture } from "~~/tests/helpers/toolDeps";

/**
 * SC-009, SC-005 and SC-002 on a project with 200 parts of up to 500 contour points. There is no browser here, so the
 * view is measured by the work it does: the scene and the path of every part (what `StudioCanvas.vue` computes), the
 * tool answer, and one frame of a drag. What the browser then paints is not part of these numbers.
 */

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let partIds: string[];

const USER = { kind: "user", name: "" } as const;
const ms = (from: number) => performance.now() - from;

/** All the SVG paths of the view, as the canvas builds them. */
const drawAll = () => buildScene(t.store.doc, project).items.map((item) => contourToPath(item.contour));

beforeAll(async () => {
  t = await toolFixture();
  ({ project, partIds } = await bigProject(t));
}, 120_000);

describe("project with 200 parts", () => {
  it("is as big as the requirement says", () => {
    const parts = Object.values(t.store.doc.parts);
    expect(parts).toHaveLength(200);
    const points = parts.map((p) => p.fassung.contour.rings.reduce((n, r) => n + r.points.length, 0));
    expect(Math.max(...points)).toBeGreaterThan(450);
    expect(Math.max(...points)).toBeLessThanOrEqual(560);
  });

  it("shows a single change in under 1 s (SC-009)", async () => {
    const start = performance.now();
    await t.runner.run({ actor: USER, scope: project, commands: [{ command: "part.update", args: { id: partIds[7]!, place: { x: 500, y: 500 } } }] });
    const paths = drawAll();
    const took = ms(start);
    expect(paths).toHaveLength(200);
    expect(took).toBeLessThan(1000);
  });

  it("answers the overview of the document in under 2 s (SC-009)", async () => {
    const start = performance.now();
    const answer = await t.call("read_project", { project });
    const took = ms(start);
    expect(answer.ok, JSON.stringify(answer).slice(0, 300)).toBe(true);
    expect(took).toBeLessThan(2000);
    // The overview of 200 parts is more than one answer holds: it is the first page, and says where the next one starts.
    expect(answer.totalParts).toBe(200);
    expect(answer.parts.length + (answer.nextOffset === undefined ? 0 : 1)).toBeGreaterThan(0);
    if (answer.nextOffset !== undefined) expect(answer.nextOffset).toBe(answer.parts.length);
  });

  it("shows a change by an agent in under 1 s (SC-002)", async () => {
    const start = performance.now();
    const answer = await t.apply([{ command: "part.update", args: { id: partIds[3]!, rotation: 15 } }], { project });
    const paths = drawAll();
    const took = ms(start);
    expect(answer.ok, JSON.stringify(answer).slice(0, 300)).toBe(true);
    expect(paths).toHaveLength(200);
    expect(took).toBeLessThan(1000);
  });

  it("follows the mouse in under 100 ms a frame while dragging (SC-005)", () => {
    const doc = t.store.doc;
    const scene = buildScene(doc, project);
    const held = doc.parts[partIds[11]!]!;
    const targets = scene.items.filter((i) => i.id !== held.id).map((i) => i.bounds);
    // As in the canvas: the outlines are written once, a frame only writes the held one again.
    const drawn = new Map(scene.items.map((item) => [item.id, contourToPath(item.contour)] as const));
    const frames: number[] = [];
    for (let k = 1; k <= 40; k++) {
      const start = performance.now();
      const moved = { ...held, x: held.x + k * 3, y: held.y + k * 2 };
      const box = placedBounds(held.fassung.contour, moved)!;
      const snapped = snapMove(box, { grid: 5, tolerance: 2, targets });
      const now = { ...moved, x: moved.x + snapped.dx, y: moved.y + snapped.dy };
      const paths = new Map(drawn).set(held.id, contourToPath(placeContour(held.fassung.contour, now)));
      frames.push(ms(start));
      expect(paths.size).toBe(200);
    }
    frames.sort((a, b) => a - b);
    const p95 = frames[Math.floor(frames.length * 0.95)]!;
    expect(p95).toBeLessThan(100);
  });
  it("draws 200 textured parts in a few colors within the size limit, or says it dropped the patterns (SC-006)", () => {
    // The seeded plywood has the color Natur, which carries a texture: every one of the 200 parts is textured.
    const texturedParts = Object.values(t.store.doc.parts).filter((p) => p.fassung.color.texture);
    expect(texturedParts).toHaveLength(200);
    const start = performance.now();
    const preview = renderPreview(t.store.doc, project);
    const took = ms(start);
    expect(["kept", "dropped"]).toContain(preview.textures);
    expect(new TextEncoder().encode(preview.svg).length).toBeLessThanOrEqual(48 * 1024);
    // One pattern per pair of texture and color, not one per part.
    if (preview.textures === "kept") expect(preview.svg.match(/<pattern /g)?.length ?? 0).toBeLessThanOrEqual(1);
    else expect(preview.svg).not.toContain("<pattern");
    expect(took).toBeLessThan(2000);
  });
});
