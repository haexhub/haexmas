import { describe, expect, it } from "vitest";
import { layer, part } from "~~/tests/helpers/builders";
import { emptyDoc } from "./types";
import { derivePose } from "./pose";

describe("derivePose", () => {
  const doc = () => {
    const d = emptyDoc();
    d.layers.back = layer({ id: "back", position: 0, thickness: 4 });
    d.layers.front = layer({ id: "front", position: 1, thickness: 3, gap: 2 });
    return d;
  };

  it("puts z on the back face of the layer plus the depth offset", () => {
    expect(derivePose(doc(), part({ layerId: "back", x: 10, y: 20 })).position).toEqual([10, 20, 0]);
    expect(derivePose(doc(), part({ layerId: "front", depthOffset: 0.5 })).position[2]).toBe(6.5);
  });

  it("turns the rotation into a quaternion about the depth axis", () => {
    const pose = derivePose(doc(), part({ layerId: "back", rotation: 90 }));
    expect(pose.orientation[2]).toBeCloseTo(Math.SQRT1_2);
    expect(pose.orientation[3]).toBeCloseTo(Math.SQRT1_2);
    expect(derivePose(doc(), part({ layerId: "back", rotation: 0 })).orientation).toEqual([0, 0, 0, 1]);
  });

  it("uses z 0 for a part without a known layer", () => {
    expect(derivePose(doc(), part({ layerId: null })).position[2]).toBe(0);
  });
});
