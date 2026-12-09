from shapes import parabola_pts, poly, rect, slot, star
from svgkit import Sheet


def _open_path(w, h, x0, x1, top, shoulder, k):
    cx = (x0 + x1) / 2
    pts = [(x0, h), (x0, shoulder)]
    pts += parabola_pts(cx, top, k, x0, cx)[1:]
    pts += parabola_pts(cx, top, k, cx, x1)[1:]
    pts += [(x1, h)]
    return poly(pts)


def bogenlage(cfg, variant):
    w, h = cfg.bogen_w, cfg.bogen_h
    s = Sheet(w, h, f"bogen_{variant}", cfg.t6, "Sperrholz 6 mm Nuss")
    s.cut(rect(0, 0, w, h))
    s.cut(_open_path(w, h, 110, 490, 95, 315, cfg.k_open))
    for x in (100, 300, 500):
        s.cut(slot(x - cfg.slot6 / 2, 0, cfg.slot6, 10))
    if variant == "mitte":
        for cx in (70, 530):
            s.cut(star(cx, 60, 16, 7))
    if variant == "vorn":
        for cx, cy, r in ((60, 70, 14), (540, 70, 14), (300, 40, 10)):
            s.cut(star(cx, cy, r, r * 0.45))
    s.engrave(_open_path(w, h, 110, 490, 95, 315, cfg.k_open))
    for cx in (40, 560):
        s.engrave(star(cx, 200, 10, 4))
    return s


def bodenplatte(cfg):
    s = Sheet(cfg.W, cfg.D, "bodenplatte", cfg.t6, "Sperrholz 6 mm Nuss")
    s.cut(rect(0, 0, cfg.W, cfg.D))
    for z in cfg.layer_z:
        s.cut(slot(cfg.foot_x, z, 110, cfg.slot6))
    for z in cfg.motiv_z:
        for x in (200, 400):
            s.cut(slot(x - cfg.slot4 / 2, z, cfg.slot4, 20))
    for z in (120, 150):
        s.cut(slot(cfg.tower_x0, z, cfg.tower_x1 - cfg.tower_x0, cfg.slot6))
    s.cut(f"M 306 140 A 4 4 0 1 0 314 140 A 4 4 0 1 0 306 140 Z")
    return s


def bahntraeger(cfg):
    s = Sheet(cfg.rail_len, 80, "bahn_traeger", cfg.t6, "Sperrholz 6 mm Nuss")
    s.cut(rect(0, 0, cfg.rail_len, 80))
    for x in (100, 300, 500):
        s.cut(slot(x - cfg.slot6 / 2, 30, cfg.slot6, 20))
    for z in (20, 60):
        s.cut(slot(10, z, cfg.rail_len - 20, cfg.slot4))
    return s
