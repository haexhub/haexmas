from pathlib import Path

CUT = "#E4002B"
ENGRAVE = "#0057B8"
MARK = "#00A651"


def n(v):
    s = f"{v:.3f}".rstrip("0").rstrip(".")
    return s if s not in ("-0", "") else "0"


class Sheet:
    def __init__(self, w, h, name, thickness, material, note=""):
        self.w = float(w)
        self.h = float(h)
        self.name = name
        self.thickness = float(thickness)
        self.material = material
        self.note = note
        self.items = []

    def cut(self, d):
        if d:
            self.items.append(("cut", d))
        return self

    def engrave(self, d):
        if d:
            self.items.append(("engrave", d))
        return self

    def svg(self, fill=False):
        head = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{n(self.w)}mm" '
            f'height="{n(self.h)}mm" viewBox="0 0 {n(self.w)} {n(self.h)}">'
        )
        out = [head, f"<title>{self.name}</title>"]
        for kind, color in (("cut", CUT), ("engrave", ENGRAVE)):
            items = [d for k, d in self.items if k == kind]
            if not items:
                continue
            if fill and kind == "cut":
                d = " ".join(items)
                out.append(
                    f'<g id="cut"><path d="{d}" fill="{color}" fill-opacity="0.16" '
                    f'fill-rule="evenodd" stroke="{color}" stroke-width="0.2"/></g>'
                )
                continue
            out.append(
                f'<g id="{kind}" fill="none" stroke="{color}" stroke-width="0.25">'
            )
            for d in items:
                out.append(f'<path d="{d}"/>')
            out.append("</g>")
        out.append("</svg>")
        return "\n".join(out)

    def save(self, path, fill=False):
        p = Path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(self.svg(fill=fill), encoding="utf-8")
        return p
