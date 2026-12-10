import type { BatchCommand } from "~/lib/commands/applyBatch";
import type { Example } from "./types";

/** A fir tree of 50 x 95 mm: a trunk and three tiers. */
const FIR = [[22, 0], [22, 14], [0, 14], [15, 40], [5, 40], [18, 66], [9, 66], [25, 95], [41, 66], [32, 66], [45, 40], [35, 40], [50, 14], [28, 14], [28, 0]];

/** A house of 120 x 100 mm with a gable roof and two windows. */
const HOUSE = [
  [[0, 0], [120, 0], [120, 60], [60, 100], [0, 60]],
  [[20, 15], [45, 15], [45, 40], [20, 40]],
  [[75, 15], [100, 15], [100, 40], [75, 40]],
];

/** A star with five points, 60 x 57 mm. */
const star = (outer: number, inner: number): number[][] =>
  Array.from({ length: 10 }, (_, k) => {
    const radius = k % 2 === 0 ? outer : inner;
    const angle = Math.PI / 2 + (Math.PI * k) / 5;
    return [Math.round((outer + radius * Math.cos(angle)) * 100) / 100, Math.round((outer + radius * Math.sin(angle)) * 100) / 100];
  });

const MATERIAL = "default-material-sperrholz";

/**
 * The arch from the template with two layers of arch band and a winter scene in the layer between: a house, firs and a
 * star on a base board. The star hangs from the template's top anchor.
 */
export const schwibbogenExample: Example = {
  id: "schwibbogen",
  title: { de: "Schwibbogen mit Vorlage", en: "Arch with template" },
  description: {
    de: "Ein Bogen aus der Vorlage, zwei Lagen Bogenband und dazwischen eine Winterszene.",
    en: "An arch from the template with two layers of arch band and a winter scene between them.",
  },
  parts: [
    { key: "boden", name: "Boden", tags: ["Beispiel", "Boden"], shape: { kind: "rect", width: 520, height: 20 }, material: MATERIAL },
    { key: "haus", name: "Haus", tags: ["Beispiel", "Haus"], rings: HOUSE, material: MATERIAL },
    { key: "tanne", name: "Tanne", tags: ["Beispiel", "Baum", "Tanne"], polygon: FIR, material: MATERIAL },
    { key: "stern5", name: "Stern (fünfzackig)", tags: ["Beispiel", "Stern"], polygon: star(30, 12), material: MATERIAL },
  ],
  build(refs, name): BatchCommand[] {
    const place = (key: string, x: number, y: number, extra: Record<string, unknown> = {}): BatchCommand => ({
      command: "part.place",
      args: { project: { ref: "#0.ids[0]" }, item: refs[key]!.item, variant: refs[key]!.variant, layer: { ref: "#2.ids[0]" }, place: { x, y }, ...extra },
    });
    return [
      { command: "project.create", args: { name } },
      { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Hinten", thickness: 4 } },
      { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Mitte", thickness: 4 } },
      { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Vorn", thickness: 4 } },
      { command: "template.instantiate", args: { project: { ref: "#0.ids[0]" }, template: "schwibbogen", layers: [{ ref: "#1.ids[0]" }, { ref: "#3.ids[0]" }] } },
      place("boden", 300, 0, { name: "Boden" }),
      place("haus", 300, 20),
      place("tanne", 180, 20),
      place("tanne", 420, 20, { name: "Tanne rechts" }),
      place("tanne", 115, 20, { scale: 0.7, name: "Kleine Tanne links" }),
      place("tanne", 485, 20, { scale: 0.7, name: "Kleine Tanne rechts" }),
      { command: "part.place", args: { project: { ref: "#0.ids[0]" }, item: refs.stern5!.item, variant: refs.stern5!.variant, layer: { ref: "#2.ids[0]" }, place: { template: { ref: "#4.ids[0]" }, anchor: "arch-top", baseline: 290 }, scale: 1.2 } },
    ];
  },
};
