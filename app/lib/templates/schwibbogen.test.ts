import { describe, expect, it } from "vitest";
import { failure } from "~~/tests/helpers/failure";
import { contourArea, contourBounds, validateContour } from "~/lib/geometry/contour";
import { archContour, schwibbogen } from "./schwibbogen";
import { allParamProperties, getTemplate, listTemplates, paramsSchema, registerTemplate, resolveParams, type Template } from "./template";

const arch = (shape: "ellipse" | "parabola", width = 600, height = 400, band = 40) => archContour({ width, height, shape, band });

describe("archContour", () => {
  it("fills the box width x height and starts at the origin", () => {
    for (const shape of ["ellipse", "parabola"] as const) {
      const bounds = contourBounds(arch(shape))!;
      expect([bounds.minX, bounds.minY]).toEqual([0, 0]);
      expect(bounds.width).toBeCloseTo(600, 3);
      expect(bounds.height).toBeCloseTo(400, 3);
    }
  });

  it("is one valid ring without holes (the band is open at the bottom)", () => {
    for (const shape of ["ellipse", "parabola"] as const) {
      const contour = arch(shape);
      expect(contour.rings).toHaveLength(1);
      expect(validateContour(contour)).toBeNull();
    }
  });

  it("has the area of the band between the outer and inner curve (ellipse)", () => {
    // Half ellipse of semi-axes a, b has the area pi a b / 2.
    const exact = (Math.PI * 300 * 400) / 2 - (Math.PI * 260 * 360) / 2;
    expect(contourArea(arch("ellipse"))).toBeGreaterThan(exact * 0.9995);
    expect(contourArea(arch("ellipse"))).toBeLessThan(exact);
  });

  it("has the area of the band between the outer and inner curve (parabola)", () => {
    // The area under y = rise (1 - u^2) over 2 * half is (4 / 3) half rise.
    const exact = (4 / 3) * 300 * 400 - (4 / 3) * 260 * 360;
    expect(Math.abs(contourArea(arch("parabola")) - exact) / exact).toBeLessThan(0.0005);
  });

  it("is as wide as the band at the legs and as thick at the apex", () => {
    const points = arch("ellipse").rings[0]!.points;
    const apexOuter = Math.max(...points.map(([, y]) => y));
    const inner = points.filter(([x, y]) => Math.abs(x - 300) < 1 && y < apexOuter - 1);
    expect(apexOuter).toBeCloseTo(400, 3);
    expect(Math.max(...inner.map(([, y]) => y))).toBeCloseTo(360, 1);
    const legs = points.filter(([, y]) => y === 0).map(([x]) => x).sort((a, b) => a - b);
    expect(legs).toEqual([0, 40, 560, 600]);
  });

  it("uses more points for a bigger arch and a tighter deviation, and stays bounded", () => {
    const small = archContour({ width: 100, height: 60, shape: "ellipse", band: 10 }).rings[0]!.points.length;
    const big = archContour({ width: 2000, height: 1500, shape: "ellipse", band: 40 }).rings[0]!.points.length;
    expect(big).toBeGreaterThan(small);
    expect(archContour({ width: 2000, height: 1500, shape: "parabola", band: 40 }, 1e-9).rings[0]!.points.length).toBeLessThan(1500);
  });
});

describe("schwibbogen template", () => {
  const params = { width: 600, height: 400, shape: "ellipse", band: 40 };

  it("makes one part per chosen layer with the role bogenlage:N, centered on the baseline", () => {
    const parts = schwibbogen.parts(params, 3);
    expect(parts.map((p) => p.role)).toEqual(["bogenlage:1", "bogenlage:2", "bogenlage:3"]);
    expect(parts.map((p) => p.name)).toEqual(["Bogenlage 1", "Bogenlage 2", "Bogenlage 3"]);
    expect(parts[0]).toMatchObject({ x: 300, y: 0 });
  });

  it("offers anchors for placing figures, and a build space that fits", () => {
    expect(schwibbogen.anchors(params)).toEqual({
      "arch-center": { x: 300, y: 0 },
      "arch-left": { x: 20, y: 0 },
      "arch-right": { x: 580, y: 0 },
      "arch-top": { x: 300, y: 380 },
    });
    expect(schwibbogen.suggestBounds!(params)).toEqual({ width: 600, height: 400 });
  });

  it("is registered and found by its id", () => {
    expect(getTemplate("schwibbogen")).toBe(schwibbogen);
    expect(listTemplates().map((t) => t.id)).toContain("schwibbogen");
    expect(failure(() => getTemplate("stern")).validValues).toContain("schwibbogen");
  });
});

describe("resolveParams", () => {
  it("fills in the defaults", () => {
    expect(resolveParams(schwibbogen, {})).toEqual({ width: 600, height: 400, shape: "ellipse", band: 40 });
    expect(resolveParams(schwibbogen, undefined)).toEqual({ width: 600, height: 400, shape: "ellipse", band: 40 });
    expect(resolveParams(schwibbogen, { width: 800, shape: "parabola" })).toEqual({ width: 800, height: 400, shape: "parabola", band: 40 });
  });

  it("names the parameter and the valid values or range", () => {
    const shape = failure(() => resolveParams(schwibbogen, { shape: "dreieck" }));
    expect(shape.path).toBe("args.params.shape");
    expect(shape.validValues).toEqual(["ellipse", "parabola"]);
    const width = failure(() => resolveParams(schwibbogen, { width: 50 }));
    expect(width.path).toBe("args.params.width");
    expect(width.validValues).toEqual([100, 2000]);
    expect(failure(() => resolveParams(schwibbogen, { width: "breit" })).message).toContain("number");
    expect(failure(() => resolveParams(schwibbogen, { farbe: "rot" })).validValues).toEqual(["width", "height", "shape", "band"]);
  });

  it("checks rules across parameters (band against width and height)", () => {
    expect(failure(() => resolveParams(schwibbogen, { width: 100, band: 60 })).path).toBe("args.params.band");
    expect(failure(() => resolveParams(schwibbogen, { height: 50, band: 60 })).message).toContain("height");
  });

  it("describes itself as a schema in the manifest subset", () => {
    const schema = paramsSchema(schwibbogen);
    expect(schema.properties!.shape).toMatchObject({ type: "string", enum: ["ellipse", "parabola"] });
    expect(schema.properties!.width!.description).toContain("Range 100 to 2000");
    expect(Object.keys(schema)).toEqual(["type", "description", "properties"]);
  });
});

describe("allParamProperties", () => {
  it("offers every parameter of every template with its type and the choices", () => {
    const all = allParamProperties();
    expect(Object.keys(all)).toEqual(expect.arrayContaining(["width", "height", "shape", "band"]));
    expect(all.shape).toMatchObject({ type: "string", enum: ["ellipse", "parabola"] });
    expect(all.width!.description).toContain("schwibbogen:");
  });

  it("joins a parameter two templates share, and refuses one that is a number in one and text in the other", () => {
    const other = (id: string, type: "number" | "string", values?: string[]): Template => ({
      ...schwibbogen,
      id,
      params: [{ name: "shape", type, description: { de: "Form", en: "Shape" }, default: type === "number" ? 1 : "stern", ...(values ? { enum: values } : {}) }],
    });
    registerTemplate(other("stern-test", "string", ["stern", "ellipse"]));
    expect(allParamProperties().shape!.enum).toEqual(["ellipse", "parabola", "stern"]);
    registerTemplate(other("kaputt-test", "number"));
    expect(() => allParamProperties()).toThrow(/shape/);
  });
});
