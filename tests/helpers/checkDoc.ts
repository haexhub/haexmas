import { emptyDoc, type Doc, type Fassung, type Part, type Project } from "~/lib/document/types";
import { fassung, layer, part, project } from "./builders";

/** A one-project document for the check tests: a build space of 300 x 200 mm, layer `l1` (4 mm), and the parts given. */
export function checkDoc(parts: Partial<Part>[], over: { project?: Partial<Project> } = {}): Doc {
  const doc = emptyDoc();
  doc.projects.p1 = project({ boundsW: 300, boundsH: 200, ...over.project });
  doc.layers.l1 = layer();
  doc.layers.l2 = layer({ id: "l2", name: "Vorn", position: 1 });
  doc.catalogVariants.v1 = { id: "v1", itemId: "i1", position: 0, materialId: "m1", colorId: null, sizeMode: "free", sizeMinW: null, sizeMinH: null, sizeMaxW: null, sizeMaxH: null, sizes: [] };
  parts.forEach((over, i) => {
    const row = part({ id: `p${i}`, name: `Teil ${i}`, ...over });
    doc.parts[row.id] = row;
  });
  return doc;
}

export const rect = (w: number, h: number) => ({ rings: [{ points: [[0, 0], [w, 0], [w, h], [0, h]] as [number, number][] }] });
export const box = (x0: number, y0: number, x1: number, y1: number) => ({ points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as [number, number][] });

/** A fassung with this contour and, optionally, other fields. */
export const shape = (contour: Fassung["contour"], over: Partial<Fassung> = {}): Fassung => fassung({ contour, ...over });
