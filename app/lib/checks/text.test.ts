import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findingText } from "./text";
import { CHECK_KINDS } from "./types";

const locale = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../i18n/locales/${name}.json`, import.meta.url)), "utf8")) as { checks: { kinds: Record<string, string>; reasons: Record<string, string> } };

describe("findingText", () => {
  it("names the sentence of the kind, and for a missing part the one for what is missing", () => {
    expect(findingText({ kind: "thin_web", data: { width: 1 } }).key).toBe("checks.kinds.thin_web");
    expect(findingText({ kind: "missing_variant_or_layer", data: { missing: "layer" } }).key).toBe("checks.kinds.missing_variant_or_layer_layer");
    expect(findingText({ kind: "invalid_contour", data: { reason: "no_area" } }).params.reason).toBe("checks.reasons.no_area");
  });

  it("has a sentence in both languages for every kind", () => {
    for (const name of ["de", "en"]) {
      const { kinds } = locale(name).checks;
      for (const kind of CHECK_KINDS) {
        const keys = kind === "missing_variant_or_layer" ? ["missing_variant_or_layer_layer", "missing_variant_or_layer_variant"] : [kind];
        for (const key of keys) expect(kinds[key], `${name}: ${key}`).toBeTruthy();
      }
      for (const reason of ["too_few_points", "no_area", "self_intersection", "rings_intersect", "not_finite"]) expect(locale(name).checks.reasons[reason]).toBeTruthy();
    }
  });
});
