import { describe, expect, it } from "vitest";
import { makeGroupPreview, makePreview } from "~/lib/catalog/preview";
import { tilePicture } from "./tilePicture";

const rect = { rings: [{ points: [[0, 0], [40, 0], [40, 20], [0, 20]] as [number, number][] }] };
const decode = (url: string) => decodeURIComponent(url.slice("data:image/svg+xml,".length));

describe("tilePicture", () => {
  it("fills the part with the color when there is no texture", () => {
    const svg = decode(tilePicture(makePreview(rect), "#336699"));
    expect(svg).toContain('fill="#336699"');
    expect(svg).not.toContain("currentColor");
    expect(svg).not.toContain("<pattern");
  });

  it("fills it with the pattern on the color when there is one, and keeps the shape", () => {
    const preview = makePreview(rect);
    const svg = decode(tilePicture(preview, "#d9b27c", "wood-light"));
    expect(svg).toContain('<defs><pattern id="tile-texture"');
    expect(svg).toContain('fill="url(#tile-texture)"');
    expect(svg).toContain('fill="#d9b27c"');
    expect(svg).not.toContain("currentColor");
    expect(svg).toContain('viewBox="0 0 40 20"');
    expect(svg).toMatch(/ d="M[^"]*Z" fill="url\(#tile-texture\)"/);
  });

  it("keeps the tile of the pattern the same size on a small and a large part (a cut-out, not a shrunken pattern)", () => {
    const big = { rings: [{ points: [[0, 0], [200, 0], [200, 100], [0, 100]] as [number, number][] }] };
    const widthOf = (svg: string) => /<pattern [^>]*width="([\d.]+)"/.exec(svg)![1];
    expect(widthOf(decode(tilePicture(makePreview(rect), "#d9b27c", "veneer")))).toBe(widthOf(decode(tilePicture(makePreview(big), "#d9b27c", "veneer"))));
  });

  it("treats an unknown texture as a plain color", () => {
    const svg = decode(tilePicture(makePreview(rect), "#336699", "marble"));
    expect(svg).toContain('fill="#336699"');
    expect(svg).not.toContain("<pattern");
  });

  it("fills every part of a group preview", () => {
    const svg = decode(tilePicture(makeGroupPreview([rect, rect]), "#336699", "plywood"));
    expect(svg.match(/fill="url\(#tile-texture\)"/g)).toHaveLength(2);
    expect(svg.match(/<pattern /g)).toHaveLength(1);
  });

  it("leaves an empty preview empty and one without the foot as it is", () => {
    expect(tilePicture("", "#336699", "veneer")).toBe("");
    const own = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0" fill="#ff0000"/></svg>';
    expect(decode(tilePicture(own, "#336699", "veneer"))).toBe(own);
  });

  it("puts no raw markup in the address text", () => {
    const url = tilePicture(makePreview(rect), "#d9b27c", "wood-dark");
    expect(url.startsWith("data:image/svg+xml,")).toBe(true);
    expect(url.slice("data:image/svg+xml,".length)).not.toMatch(/[<>"]/);
  });

  it("cannot be broken out of by a color", () => {
    const svg = decode(tilePicture(makePreview(rect), 'red" onload="x'));
    expect(svg).not.toContain('onload="x');
  });
});
