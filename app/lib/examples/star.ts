import type { BatchCommand } from "~/lib/commands/applyBatch";
import type { Example } from "./types";

/** A star with `points` tips of radius `outer`, notches of radius `inner`, standing on a tip, in a box of 2 x outer. */
const star = (points: number, outer: number, inner: number): number[][] =>
  Array.from({ length: points * 2 }, (_, k) => {
    const radius = k % 2 === 0 ? outer : inner;
    const angle = Math.PI / 2 + (Math.PI * k) / points;
    return [Math.round((outer + radius * Math.cos(angle)) * 100) / 100, Math.round((outer + radius * Math.sin(angle)) * 100) / 100];
  });

/**
 * A flat star of two layers and two materials, with no template: a large star of plywood and a small one of clear acrylic
 * on top of it. It shows how a design is built from catalog parts alone.
 */
export const starExample: Example = {
  id: "stern",
  title: { de: "Flacher Stern", en: "Flat star" },
  description: {
    de: "Ein großer Stern aus Sperrholz und ein kleiner aus klarem Acryl davor, ohne Vorlage.",
    en: "A large star of plywood with a small one of clear acrylic in front of it, without a template.",
  },
  parts: [
    { key: "stern8-gross", name: "Stern groß (achtzackig)", tags: ["Beispiel", "Stern"], polygon: star(8, 80, 40), material: "default-material-sperrholz" },
    { key: "stern8-klein", name: "Stern klein (achtzackig)", tags: ["Beispiel", "Stern"], polygon: star(8, 40, 20), material: "default-material-acryl-klar" },
  ],
  build(refs, name): BatchCommand[] {
    const part = (key: string, layer: string, y: number): BatchCommand => ({
      command: "part.place",
      args: { project: { ref: "#0.ids[0]" }, item: refs[key]!.item, variant: refs[key]!.variant, layer: { ref: layer }, place: { x: 100, y } },
    });
    return [
      { command: "project.create", args: { name, bounds: { width: 200, height: 200 } } },
      { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Hinten", thickness: 4 } },
      { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Vorn", thickness: 3 } },
      part("stern8-gross", "#1.ids[0]", 20),
      part("stern8-klein", "#2.ids[0]", 60),
    ];
  },
};
