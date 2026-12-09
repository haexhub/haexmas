from math import cos, radians, sin

from svgkit import n


def poly(pts, close=True):
    if not pts:
        return ""
    d = f"M {n(pts[0][0])} {n(pts[0][1])}"
    for x, y in pts[1:]:
        d += f" L {n(x)} {n(y)}"
    return d + (" Z" if close else "")


def rect(x, y, w, h):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])


def circle(cx, cy, r):
    return (
        f"M {n(cx - r)} {n(cy)} A {n(r)} {n(r)} 0 1 0 {n(cx + r)} {n(cy)} "
        f"A {n(r)} {n(r)} 0 1 0 {n(cx - r)} {n(cy)} Z"
    )


def slot(x, y, w, h):
    return rect(x, y, w, h)


def parabola_pts(cx, ytop, k, x0, x1, steps=24):
    pts = []
    for i in range(steps + 1):
        x = x0 + (x1 - x0) * i / steps
        pts.append((x, ytop + k * (x - cx) ** 2))
    return pts


def star(cx, cy, ro, ri, points=5, rot=-90):
    pts = []
    for i in range(points * 2):
        a = radians(rot + i * 180.0 / points)
        r = ro if i % 2 == 0 else ri
        pts.append((cx + r * cos(a), cy + r * sin(a)))
    return poly(pts)


def gear(cx, cy, teeth, module, hole=0.0):
    r = module * teeth / 2.0
    ra = r + module
    rf = r - 1.25 * module
    step = 360.0 / teeth
    pts = []
    for i in range(teeth):
        a = i * step
        for frac, rad in ((0.0, rf), (0.16, ra), (0.34, ra), (0.5, rf)):
            ang = radians(a + frac * step)
            pts.append((cx + rad * cos(ang), cy + rad * sin(ang)))
    d = poly(pts)
    if hole:
        d += " " + circle(cx, cy, hole)
    return d


def arc(cx, cy, r, a0, a1, steps=24):
    pts = []
    for i in range(steps + 1):
        a = radians(a0 + (a1 - a0) * i / steps)
        pts.append((cx + r * cos(a), cy + r * sin(a)))
    return poly(pts, close=False)
