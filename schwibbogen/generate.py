import json
from pathlib import Path

from config import CFG
from parts import antrieb, bahn, bogen, figuren, motive

ROOT = Path(__file__).parent
OUT = ROOT / "out"


def collect():
    items = []
    for v in ("hinten", "mitte", "vorn"):
        items.append((bogen.bogenlage(CFG, v), 1, "Bogen"))
    items.append((bogen.bodenplatte(CFG), 1, "Bogen"))
    items.append((bogen.bahntraeger(CFG), 1, "Bahn"))
    for k in ("stadt", "wald", "mond", "engel"):
        items.append((motive.motiv(CFG, k), 1, "Motive"))
    items.append((bahn.schiene(CFG), 2, "Bahn"))
    items.append((bahn.wagen(CFG), 1, "Bahn"))
    items.append((bahn.rolle(CFG), 4, "Bahn"))
    items.append((bahn.rollenhalter(CFG), 4, "Bahn"))
    items.append((bahn.seilfuehrung(CFG), 2, "Antrieb"))
    items.append((figuren.schlitten(CFG), 1, "Figuren"))
    items.append((figuren.rentier(CFG), 2, "Figuren"))
    items.append((figuren.weihnachtsmann(CFG), 1, "Figuren"))
    items.append((figuren.stern(CFG), 3, "Figuren"))
    items.append((antrieb.zahnrad(CFG, 36), 1, "Antrieb"))
    items.append((antrieb.zahnrad(CFG, 12), 1, "Antrieb"))
    items.append((antrieb.kurbel(CFG), 1, "Antrieb"))
    items.append((antrieb.trommel(CFG), 2, "Antrieb"))
    items.append((antrieb.lagerbock(CFG), 2, "Antrieb"))
    return items


def main():
    items = collect()
    (OUT / "teile").mkdir(parents=True, exist_ok=True)
    (OUT / "preview").mkdir(parents=True, exist_ok=True)
    index = []
    for sheet, qty, group in items:
        sheet.save(OUT / "teile" / f"{sheet.name}.svg")
        sheet.save(OUT / "preview" / f"{sheet.name}.svg", fill=True)
        index.append({
            "name": sheet.name,
            "group": group,
            "qty": qty,
            "w": round(sheet.w, 1),
            "h": round(sheet.h, 1),
            "t": sheet.thickness,
            "material": sheet.material,
            "paths": len(sheet.items),
        })
    (OUT / "index.json").write_text(
        json.dumps(index, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    from preview import front, page
    (OUT / "front.svg").write_text(front(CFG), encoding="utf-8")
    (ROOT / "preview.html").write_text(page(CFG, index), encoding="utf-8")
    total = sum(i["qty"] for i in index)
    print(f"{len(index)} Teiletypen, {total} Einzelteile, {sum(i['paths'] for i in index)} Pfade")
    for i in index:
        print(f"  {i['name']:<18} {i['qty']}x  {i['w']:>6} x {i['h']:>6} mm  {i['material']}")


if __name__ == "__main__":
    main()
