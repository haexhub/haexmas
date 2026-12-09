from shapes import circle, poly, rect
from svgkit import Sheet


def schlitten(cfg):
    s = Sheet(150, 80, "schlitten", cfg.t4, "Sperrholz 4 mm Rot")
    body = [
        (8, 74), (140, 74), (146, 64), (140, 58), (128, 58), (128, 12),
        (110, 12), (110, 40), (24, 40), (24, 66), (16, 74),
    ]
    s.cut(poly(body))
    s.engrave("M 24 52 L 108 52")
    s.engrave("M 30 60 L 100 60")
    s.engrave("M 116 20 L 124 20")
    s.cut(circle(20, 74, 3))
    s.cut(circle(136, 74, 3))
    return s


def rentier(cfg):
    s = Sheet(70, 62, "rentier", cfg.t4, "Sperrholz 4 mm Braun")
    body = [
        (10, 40), (12, 28), (52, 28), (58, 42), (50, 50), (16, 50),
        (16, 62), (20, 62), (20, 50), (26, 50), (26, 62), (30, 62),
        (30, 50), (40, 50), (40, 62), (44, 62), (44, 50), (48, 50),
        (48, 62), (52, 62), (52, 50), (50, 50),
    ]
    s.cut(poly(body))
    s.cut(poly([(50, 18), (64, 18), (66, 32), (52, 34)]))
    s.engrave("M 56 18 L 54 6 L 48 2")
    s.engrave("M 56 18 L 60 4 L 66 2")
    s.engrave("M 58 18 L 62 10")
    s.cut(circle(60, 26, 2))
    return s


def weihnachtsmann(cfg):
    s = Sheet(48, 74, "weihnachtsmann", cfg.t4, "Sperrholz 4 mm Rot")
    s.cut(circle(24, 20, 11))
    s.cut(poly([(10, 20), (38, 20), (36, 40), (24, 48), (12, 40)]))
    s.cut(poly([(8, 40), (40, 40), (44, 70), (4, 70)]))
    s.cut(poly([(13, 14), (35, 14), (38, 2), (24, 8)]))
    s.cut(rect(2, 42, 8, 22))
    s.cut(rect(38, 42, 8, 22))
    s.engrave(circle(20, 18, 2))
    s.engrave(circle(28, 18, 2))
    s.engrave("M 18 26 Q 24 32 30 26")
    s.engrave("M 24 48 L 24 70")
    return s


def stern(cfg):
    s = Sheet(40, 40, "stern", cfg.t4, "Sperrholz 4 mm Gold")
    s.cut(poly([(20, 2), (25, 15), (39, 15), (28, 24), (32, 38),
                (20, 29), (8, 38), (12, 24), (1, 15), (15, 15)]))
    s.cut(circle(20, 20, 3))
    return s
