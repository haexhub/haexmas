import { describe, expect, it } from "vitest";
import { validate, type Schema } from "./schema";

const schema: Schema = {
  type: "object",
  required: ["name", "kind"],
  properties: {
    name: { type: "string" },
    kind: { type: "string", enum: ["plate", "print"] },
    count: { type: "integer" },
    scale: { type: "number" },
    visible: { type: "boolean" },
    sizes: { type: "array", items: { type: "array", items: { type: "number" } } },
    place: { type: "object", required: ["x"], properties: { x: { type: "number" }, y: { type: "number" } } },
  },
};

describe("validate", () => {
  it("accepts a valid input", () => {
    expect(validate(schema, { name: "Tanne", kind: "plate", count: 3, scale: 1.5, visible: true, sizes: [[10, 20]] })).toBeNull();
  });

  it("names a missing required field and the fields that exist", () => {
    const problem = validate(schema, { kind: "plate" });
    expect(problem).toMatchObject({ code: "invalid_input", path: "name" });
    expect(problem?.validValues).toEqual(["name", "kind", "count", "scale", "visible", "sizes", "place"]);
  });

  it("rejects a value outside the enum and lists the valid values", () => {
    const problem = validate(schema, { name: "x", kind: "laser" });
    expect(problem).toMatchObject({ path: "kind", validValues: ["plate", "print"] });
    expect(problem?.message).toContain("plate, print");
  });

  it("rejects a wrong type with the path of the field", () => {
    expect(validate(schema, { name: 5, kind: "plate" })).toMatchObject({ path: "name" });
    expect(validate(schema, { name: "x", kind: "plate", visible: "yes" })).toMatchObject({ path: "visible" });
  });

  it("separates integers from numbers and refuses NaN and Infinity", () => {
    expect(validate(schema, { name: "x", kind: "plate", count: 1.5 })).toMatchObject({ path: "count" });
    expect(validate(schema, { name: "x", kind: "plate", scale: NaN })).toMatchObject({ path: "scale" });
    expect(validate(schema, { name: "x", kind: "plate", scale: Infinity })).toMatchObject({ path: "scale" });
  });

  it("reports the path inside nested lists and objects", () => {
    expect(validate(schema, { name: "x", kind: "plate", sizes: [[1, 2], [3, "a"]] })).toMatchObject({ path: "sizes[1][1]" });
    expect(validate(schema, { name: "x", kind: "plate", place: { y: 1 } })).toMatchObject({ path: "place.x" });
  });

  it("rejects fields the schema does not know", () => {
    expect(validate(schema, { name: "x", kind: "plate", colour: "red" })).toMatchObject({ path: "colour" });
  });

  it("rejects null, arrays and strings where an object is expected", () => {
    for (const bad of [null, [], "text", 4]) expect(validate(schema, bad)).toMatchObject({ code: "invalid_input" });
  });

  it("ignores a field that is explicitly undefined", () => {
    expect(validate(schema, { name: "x", kind: "plate", count: undefined })).toBeNull();
  });
});
