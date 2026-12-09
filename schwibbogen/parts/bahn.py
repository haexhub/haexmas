from shapes import circle, poly, rect, slot
from svgkit import Sheet


def schiene(cfg):
    s = Sheet(cfg.rail_len, 20, "schiene", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(rect(0, 0, cfg.rail_len, 20))
    s.cut(slot(20, 10 - cfg.slot4 / 2, cfg.rail_len - 40, cfg.slot4))
    s.engrave(f"M 0 4 L {cfg.rail_len} 4")
    s.engrave(f"M 0 16 L {cfg.rail_len} 16")
    return s


def wagen(cfg):
    s = Sheet(70, 70, "wagen", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(rect(0, 0, 70, 70))
    for x in (10, 60):
        for z in (20, 60):
            s.cut(slot(x - cfg.slot4 / 2, z - 11, cfg.slot4, 22))
    for z in (20, 60):
        s.cut(circle(35, z, cfg.slot4 / 2))
    s.engrave(rect(8, 8, 54, 54))
    return s


def rolle(cfg):
    s = Sheet(24, 24, "rolle", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(circle(12, 12, 10))
    s.cut(circle(12, 12, cfg.slot4 / 2))
    s.engrave(circle(12, 12, 6))
    return s


def rollenhalter(cfg):
    s = Sheet(26, 26, "rollenhalter", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(rect(0, 0, 26, 26))
    s.cut(circle(13, 13, cfg.slot4 / 2))
    s.cut(slot(13 - cfg.slot4 / 2, 0, cfg.slot4, 8))
    return s


def seilfuehrung(cfg):
    s = Sheet(40, 30, "seilfuehrung", cfg.t4, "Sperrholz 4 mm Natur")
    s.cut(poly([(0, 0), (40, 0), (40, 30), (0, 30)]))
    s.cut(circle(10, 15, 6))
    s.cut(circle(30, 15, 6))
    return s
