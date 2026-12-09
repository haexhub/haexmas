from shapes import circle, gear, poly, rect
from svgkit import Sheet


def zahnrad(cfg, teeth):
    module = 1.5
    ra = module * teeth / 2 + module
    size = 2 * ra + 4
    s = Sheet(size, size, f"zahnrad_{teeth}", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(gear(size / 2, size / 2, teeth, module, hole=2.1))
    s.engrave(circle(size / 2, size / 2, module * teeth / 2))
    return s


def kurbel(cfg):
    s = Sheet(76, 26, "kurbel", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(poly([(4, 8), (58, 8), (66, 13), (58, 18), (4, 18)]))
    s.cut(circle(8, 13, 2.1))
    s.cut(circle(60, 13, 2.1))
    s.cut(rect(64, 9, 10, 8))
    s.engrave("M 12 13 L 56 13")
    return s


def trommel(cfg):
    s = Sheet(48, 48, "trommel", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(circle(24, 24, 22))
    s.cut(circle(24, 24, 2.1))
    for a in (0, 90, 180, 270):
        s.cut(rect(23, 4, 2, 40))
    s.engrave(circle(24, 24, 14))
    return s


def lagerbock(cfg):
    s = Sheet(40, 40, "lagerbock", cfg.t6, "Sperrholz 6 mm Nuss")
    s.cut(poly([(0, 40), (0, 18), (10, 6), (30, 6), (40, 18), (40, 40)]))
    s.cut(circle(20, 22, 2.1))
    s.cut(rect(4, 34, 32, 6))
    return s
