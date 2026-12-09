import { invalid } from "../errors";
import type { Schema } from "../schema";

/**
 * The `place` argument shared by the part commands (contracts/commands.md). This is the absolute
 * form; relative forms (`relativeTo`, `bounds`, `template`) are added with the placement logic
 * of the agent story.
 */
export type PlaceSpec = { x: number; y: number };

export const placeSchema: Schema = {
  type: "object",
  description: "Where the anchor point of the part goes, in mm in the project plane (origin bottom left, y up).",
  required: ["x", "y"],
  properties: {
    x: { type: "number", description: "x in mm." },
    y: { type: "number", description: "y in mm." },
  },
};

export function resolvePlace(place: PlaceSpec, path = "args.place"): { x: number; y: number } {
  if (!Number.isFinite(place.x) || !Number.isFinite(place.y)) throw invalid("place needs finite numbers for x and y.", path);
  return { x: place.x, y: place.y };
}
