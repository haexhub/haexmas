from shapes import circle, parabola_pts, poly, rect, star
from svgkit import Sheet


def _base(cfg, name, material):
    w, h = cfg.motiv_w, cfg.motiv_h + 12
    s = Sheet(w, h, name, cfg.t4, material)
    top = 10.0
    k = cfg.motiv_k
    cx = w / 2
    pts = [(0, h - 12), (0, top + k * (cx ** 2))]
    pts += parabola_pts(cx, top, k, 0, cx)[1:]
    pts += parabola_pts(cx, top, k, cx, w)[1:]
    pts += [(w, h - 12), (w - 104, h - 12), (w - 104, h), (w - 110, h), (w - 110, h - 12)]
    pts += [(110, h - 12), (110, h), (104, h), (104, h - 12)]
    s.cut(poly(pts))
    return s


def _tanne(cx, by, h, w):
    d = ""
    for i in range(3):
        top = by - h * (1 - i * 0.26)
        base = by - h * (0.58 - i * 0.26)
        half = w * (0.58 - i * 0.13) / 2
        d += poly([(cx, top), (cx + half, base), (cx - half, base)]) + " "
    return d


def _stadt(s):
    by = 259
    houses = [
        (18, 40, 92, "flat"), (60, 30, 128, "gable"), (92, 46, 70, "flat"),
        (140, 26, 158, "spire"), (168, 50, 100, "gable"), (220, 36, 82, "flat"),
        (258, 40, 122, "gable"), (300, 30, 96, "flat"), (332, 46, 140, "gable"),
        (380, 20, 76, "flat"),
    ]
    d = f"M 18 {by}"
    for x, w, hh, roof in houses:
        top = by - hh
        d += f" L {x} {top}"
        if roof == "gable":
            d += f" L {x + w / 2} {top - 18} L {x + w} {top}"
        elif roof == "spire":
            d += f" L {x + w / 2} {top - 34} L {x + w} {top}"
        else:
            d += f" L {x + w} {top}"
        d += f" L {x + w} {by}"
    s.engrave(d)
    for x, w, hh, roof in houses:
        for i in range(2):
            fx = x + w * (0.28 + 0.34 * i)
            s.cut(rect(fx - 3, by - hh * 0.62, 6, 9))
    s.cut(circle(153, by - 158 + 22, 6))


def _wald(s):
    for cx, hh, ww in ((60, 150, 74), (140, 190, 88), (225, 160, 78),
                       (305, 205, 92), (375, 165, 72)):
        s.cut(_tanne(cx, 259, hh, ww))
    s.engrave("M 10 250 L 390 250")


def _mond(s):
    s.cut(circle(120, 120, 62))
    s.cut(circle(150, 100, 52))
    for cx, cy, r in ((250, 70, 14), (300, 130, 10), (350, 80, 16),
                      (270, 180, 9), (340, 200, 12), (200, 200, 8)):
        s.cut(star(cx, cy, r, r * 0.42))
    s.engrave("M 30 240 Q 120 210 210 240 T 390 240")


def _engel(s):
    s.engrave(circle(120, 90, 18))
    s.engrave(poly([(120, 108), (150, 200), (90, 200)]))
    s.engrave(poly([(120, 120), (60, 90), (55, 150), (110, 160)]))
    s.engrave(poly([(120, 120), (180, 90), (185, 150), (130, 160)]))
    s.engrave(circle(280, 80, 16))
    s.engrave(poly([(280, 96), (305, 190), (255, 190)]))
    s.engrave(rect(262, 40, 36, 10))
    s.cut(star(200, 60, 12, 5))
    s.cut(star(340, 150, 10, 4))
    s.engrave("M 30 245 L 370 245")


def motiv(cfg, kind):
    names = {
        "stadt": ("motiv_stadt", "Sperrholz 4 mm Rot"),
        "wald": ("motiv_wald", "Sperrholz 4 mm Gruen"),
        "mond": ("motiv_mond", "Sperrholz 4 mm Gold"),
        "engel": ("motiv_engel", "Sperrholz 4 mm Natur"),
    }
    name, material = names[kind]
    s = _base(cfg, name, material)
    {"stadt": _stadt, "wald": _wald, "mond": _mond, "engel": _engel}[kind](s)
    return s
