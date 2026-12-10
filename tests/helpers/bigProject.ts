import { mulberry32 } from "./random";
import type { toolFixture } from "./toolDeps";

type Fixture = Awaited<ReturnType<typeof toolFixture>>;

/** A closed outline of `count` points that wobbles around a circle, so it never crosses itself. */
function wobble(count: number, radius: number, seed: number): number[][] {
  const next = mulberry32(seed);
  const waves = 3 + Math.floor(next() * 5);
  return Array.from({ length: count }, (_, k) => {
    const angle = (2 * Math.PI * k) / count;
    const r = radius * (1 + 0.12 * Math.sin(waves * angle));
    return [radius * 1.2 + r * Math.cos(angle), radius * 1.2 + r * Math.sin(angle)];
  });
}

/**
 * A project the size SC-009 talks about: `parts` parts on three layers, each with up to 500 contour points
 * (every fifth has a hole), built through the same commands an agent would use. Returns the ids to work with.
 */
export async function bigProject(t: Fixture, parts = 200): Promise<{ project: string; partIds: string[] }> {
  const layers = ["Hinten", "Mitte", "Vorn"];
  const commands: unknown[] = [
    { command: "catalog.seed_defaults" },
    { command: "project.create", args: { name: "Großes Projekt", bounds: { width: 2000, height: 1500 } } },
    ...layers.map((name) => ({ command: "layer.create", args: { project: { ref: "#1.ids[0]" }, name } })),
  ];
  const first = commands.length;
  for (let i = 0; i < parts; i++) {
    const points = 100 + ((i * 37) % 401);
    const radius = 20 + (i % 7) * 4;
    const outline = wobble(points, radius, i + 1);
    const hole = i % 5 === 0 ? [wobble(Math.min(points, 60), radius * 0.3, i + 1000).map(([x, y]) => [x! + radius * 0.6, y! + radius * 0.6])] : [];
    commands.push({ command: "catalog.create_part", args: { name: `Teil ${i}`, rings: [outline, ...hole], variant: { material: "default-material-sperrholz" } } });
  }
  for (let i = 0; i < parts; i++) {
    commands.push({
      command: "part.place",
      args: { project: { ref: "#1.ids[0]" }, item: { ref: `#${first + i}.ids[0]` }, layer: { ref: `#${2 + (i % 3)}.ids[0]` }, place: { x: 60 + (i % 20) * 90, y: 20 + Math.floor(i / 20) * 140 } },
    });
  }
  const out = await t.runner.run({ actor: { kind: "user", name: "" }, scope: "catalog", commands: commands as never });
  const project = out.results[1]!.ids[0]!;
  return { project, partIds: out.results.slice(first + parts).map((r) => r.ids[0]!) };
}
