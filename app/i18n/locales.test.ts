import { describe, expect, it } from "vitest";
import de from "./locales/de.json";
import en from "./locales/en.json";

type Tree = { [key: string]: string | Tree };

/** All leaf keys of a message tree as dotted paths. */
function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [prefix + key] : keys(value, `${prefix}${key}.`),
  );
}

describe("i18n locales", () => {
  it("has the same keys in German and English (SC-016)", () => {
    expect(keys(en as Tree).sort()).toEqual(keys(de as Tree).sort());
  });

  it("has no empty message", () => {
    const empty = [de, en].flatMap((tree) =>
      keys(tree as Tree).filter((k) => {
        const parts = k.split(".");
        let node: string | Tree = tree as Tree;
        for (const p of parts) node = (node as Tree)[p]!;
        return node === "";
      }),
    );
    expect(empty).toEqual([]);
  });
});
