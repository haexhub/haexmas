import { beforeAll, describe, expect, it } from "vitest";
import { checkDoc, rect, shape } from "~~/tests/helpers/checkDoc";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { runChecks } from "./run";

beforeAll(initGeometry);
const found = async (doc: ReturnType<typeof checkDoc>, kind: string) => (await runChecks(doc, "p1", [kind])).findings;

describe("overlap_same_depth", () => {
  it("hints at two parts that lie over each other in the same layer, at the overlap", async () => {
    const out = await found(checkDoc([{ fassung: shape(rect(30, 30)), x: 40, y: 60 }, { fassung: shape(rect(30, 30)), x: 60, y: 60 }]), "overlap_same_depth");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "overlap_same_depth", severity: "hint", itemId: "p0", at: { x: 50, y: 75 }, data: { otherId: "p1", area: 300 } });
  });

  it("does not report parts that only touch", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(30, 30)), x: 40, y: 60 }, { fassung: shape(rect(30, 30)), x: 70, y: 60 }]), "overlap_same_depth")).toEqual([]);
  });

  it("does not report parts in different layers", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(30, 30)), x: 40, y: 60 }, { fassung: shape(rect(30, 30)), x: 40, y: 60, layerId: "l2" }]), "overlap_same_depth")).toEqual([]);
  });

  it("reports parts in different layers that an offset brings to the same depth", async () => {
    const out = await found(checkDoc([{ fassung: shape(rect(30, 30)), x: 40, y: 60 }, { fassung: shape(rect(30, 30)), x: 40, y: 60, layerId: "l2", depthOffset: -4 }]), "overlap_same_depth");
    expect(out).toHaveLength(1);
  });

  it("does not report a part lying in the hole of another", async () => {
    const frame = { rings: [{ points: [[0, 0], [60, 0], [60, 60], [0, 60]] as [number, number][] }, { points: [[10, 10], [50, 10], [50, 50], [10, 50]] as [number, number][] }] };
    expect(await found(checkDoc([{ fassung: shape(frame), x: 100, y: 10 }, { fassung: shape(rect(20, 20)), x: 100, y: 20 }]), "overlap_same_depth")).toEqual([]);
  });
});

describe("missing_variant_or_layer", () => {
  it("reports a part without a layer as an error and one without a variant as a hint", async () => {
    const out = await found(
      checkDoc([{ fassung: shape(rect(10, 10)), x: 50, y: 50, layerId: null }, { fassung: shape(rect(10, 10)), x: 90, y: 50, variantId: "gone" }, { fassung: shape(rect(10, 10)), x: 130, y: 50 }]),
      "missing_variant_or_layer",
    );
    expect(out.map((f) => [f.itemId, f.severity, f.data.missing])).toEqual([["p0", "error", "layer"], ["p1", "hint", "variant"]]);
  });

  it("treats a layer of another project as none", async () => {
    const doc = checkDoc([{ fassung: shape(rect(10, 10)), x: 50, y: 50 }]);
    doc.layers.l1!.projectId = "other";
    expect((await found(doc, "missing_variant_or_layer"))[0]?.data.missing).toBe("layer");
  });
});

describe("size_not_offered", () => {
  const fixed = { mode: "fixed" as const, sizes: [[20, 20], [40, 40]] as [number, number][] };

  it("reports a size outside the fixed list, with the sizes offered", async () => {
    const out = await found(checkDoc([{ fassung: shape(rect(20, 20), { size: fixed }), scaleX: 1.5, scaleY: 1.5, x: 50, y: 50 }]), "size_not_offered");
    expect(out).toHaveLength(1);
    expect(out[0]!.message).toContain("20 x 20 mm, 40 x 40 mm");
    expect(out[0]!.data).toMatchObject({ width: 30, height: 30 });
  });

  it("accepts an offered size", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(20, 20), { size: fixed }), scaleX: 2, scaleY: 2, x: 50, y: 50 }]), "size_not_offered")).toEqual([]);
  });

  it("checks the limits of a free size", async () => {
    const limits = { mode: "free" as const, min: { w: 10, h: 10 }, max: { w: 50, h: 50 } };
    expect(await found(checkDoc([{ fassung: shape(rect(20, 20), { size: limits }), scaleX: 3, scaleY: 3, x: 50, y: 50 }]), "size_not_offered")).toHaveLength(1);
    expect(await found(checkDoc([{ fassung: shape(rect(20, 20), { size: limits }), scaleX: 0.4, scaleY: 0.4, x: 50, y: 50 }]), "size_not_offered")).toHaveLength(1);
    expect(await found(checkDoc([{ fassung: shape(rect(20, 20), { size: limits }), scaleX: 1, scaleY: 1, x: 50, y: 50 }]), "size_not_offered")).toEqual([]);
  });

  it("does not stop at a free size without limits", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(20, 20)), scaleX: 30, scaleY: 30, x: 50, y: 50 }]), "size_not_offered")).toEqual([]);
  });
});

describe("color_not_offered", () => {
  const withColors = (offered: string[], partColor = "gruen") => {
    const doc = checkDoc([{ catalogItemId: "i1", variantId: "v1", fassung: shape(rect(10, 10), { color: { id: partColor, name: partColor === "gruen" ? "Grün" : "Rot", value: "#2e6b3a", transparency: "opaque" } }), x: 50, y: 50 }]);
    for (const id of offered) {
      doc.colors[id] = { id, name: id === "gruen" ? "Grün" : "Natur", value: "#000000", transparency: "opaque", texture: null };
      doc.catalogVariantColors[`v1:${id}`] = { id: `v1:${id}`, variantId: "v1", colorId: id, position: Object.keys(doc.catalogVariantColors).length };
    }
    return doc;
  };

  it("is silent while the variant still offers the color of the part", async () => {
    expect(await found(withColors(["natur", "gruen"]), "color_not_offered")).toEqual([]);
  });

  it("hints at a part whose color the variant does not offer, naming the colors it does", async () => {
    const out = await found(withColors(["natur"], "rot"), "color_not_offered");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "color_not_offered", severity: "hint", itemId: "p0", data: { color: "Rot", offered: "Natur" } });
    expect(out[0]!.message).toContain("The variant offers: Natur");
  });

  it("is silent without a variant in the catalog, and for a variant that offers no color at all", async () => {
    const gone = withColors(["natur"], "rot");
    gone.catalogVariants = {};
    expect(await found(gone, "color_not_offered")).toEqual([]);
    expect(await found(withColors([], "rot"), "color_not_offered")).toEqual([]);
  });
});
