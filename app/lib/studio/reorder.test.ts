import { describe, expect, it } from "vitest";
import { reorderIds } from "./reorder";

describe("reorderIds", () => {
  const order = ["a", "b", "c", "d"];
  it("moves an id in front of another", () => {
    expect(reorderIds(order, "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(reorderIds(order, "a", "c")).toEqual(["b", "a", "c", "d"]);
  });
  it("moves an id to the end", () => {
    expect(reorderIds(order, "a", null)).toEqual(["b", "c", "d", "a"]);
  });
  it("leaves the order alone for nonsense", () => {
    expect(reorderIds(order, "x", "a")).toEqual(order);
    expect(reorderIds(order, "a", "x")).toEqual(order);
    expect(reorderIds(order, "a", "a")).toEqual(order);
  });
});
