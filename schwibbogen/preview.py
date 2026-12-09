from shapes import poly, rect
from svgkit import n

CSS = """
:root{--bg:#14100c;--card:#1e1813;--line:#3a2f24;--ink:#f3e9dc;--muted:#b9a68f;--warm:#e8a33d;--red:#c8452f}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(1200px 600px at 50% -10%,#2a2018,#14100c 60%);color:var(--ink);font-family:ui-sans-serif,system-ui,"Segoe UI",sans-serif}
header{padding:48px 28px 24px;max-width:1180px;margin:0 auto}
h1{margin:0 0 8px;font-size:clamp(28px,4vw,44px);letter-spacing:-.02em}
.sub{color:var(--muted);max-width:70ch;line-height:1.6}
.stats{display:flex;gap:28px;flex-wrap:wrap;margin-top:22px}
.stat b{display:block;font-size:26px;color:var(--warm)}
.stat span{color:var(--muted);font-size:13px}
main{max-width:1180px;margin:0 auto;padding:0 28px 64px}
section{margin-top:44px}
h2{font-size:20px;border-bottom:1px solid var(--line);padding-bottom:10px}
.stage{background:linear-gradient(180deg,#1b1510,#120e0a);border:1px solid var(--line);border-radius:16px;padding:18px;overflow:auto}
.stage svg{width:100%;height:auto;display:block}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:8px}
.card img{width:100%;height:150px;object-fit:contain;background:#0f0c09;border-radius:8px;padding:6px}
.card .nm{font-weight:600;font-size:14px}
.card .mt{color:var(--muted);font-size:12px;line-height:1.5}
.badge{display:inline-block;background:#2b2118;color:var(--warm);border-radius:999px;padding:2px 9px;font-size:11px;margin-right:6px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line)}
th{color:var(--muted);font-weight:500}
.note{color:var(--muted);font-size:13px;line-height:1.7}
"""


def front(cfg):
    bw, bh = cfg.bogen_w, cfg.bogen_h
    from parts.bogen import _open_path
    d = rect(0, 0, bw, bh) + " " + _open_path(bw, bh, 110, 490, 95, 315, cfg.k_open)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 {cfg.W + 20} {cfg.H + 20}">']
    out.append(f'<rect x="-10" y="-10" width="{cfg.W + 20}" height="{cfg.H + 20}" fill="#0f0c09"/>')
    for i, k in enumerate(("stadt", "wald", "mond", "engel")):
        from parts.motive import motiv
        m = motiv(cfg, k)
        d = m.items[0][1]
        out.append(f'<g transform="translate({n(cfg.open_x0 - 10)},{n(cfg.open_top - 10)})" opacity="0.55">')
        out.append(f'<path d="{d}" fill="{"#b8452f" if k == "stadt" else "#4f7a4a" if k == "wald" else "#d9a441" if k == "mond" else "#e6dccb"}" fill-rule="evenodd" stroke="#5a4632" stroke-width="0.8"/>')
        out.append("</g>")
    out.append(f'<g transform="translate({n(cfg.foot_x)},{n(cfg.crown_y)})">')
    out.append(f'<path d="{d}" fill="#d9c4a4" fill-rule="evenodd" stroke="#8a6f52" stroke-width="1"/>')
    out.append("</g>")
    out.append(f'<path d="{poly([(cfg.rail_x0, cfg.rail_y0), (cfg.rail_x1, cfg.rail_y1), (cfg.rail_x1, cfg.rail_y1 + 8), (cfg.rail_x0, cfg.rail_y0 + 8)])}" fill="#8a6f52"/>')
    out.append(f'<path d="{poly([(cfg.rail_x0, cfg.rail_y0 + 20), (cfg.rail_x1, cfg.rail_y1 + 20), (cfg.rail_x1, cfg.rail_y1 + 28), (cfg.rail_x0, cfg.rail_y0 + 28)])}" fill="#8a6f52"/>')
    out.append(f'<g transform="translate(210,18)"><path d="{poly([(8,74),(140,74),(146,64),(140,58),(128,58),(128,12),(110,12),(110,40),(24,40),(24,66),(16,74)])}" fill="#c8452f" stroke="#7d2a1c" stroke-width="1"/></g>')
    out.append(f'<rect x="{n(cfg.foot_x)}" y="{n(cfg.base_y)}" width="{n(cfg.W - 2 * cfg.foot_x)}" height="6" fill="#6b5238"/>')
    out.append("</svg>")
    return "\n".join(out)


def page(cfg, index):
    cards = []
    for i in index:
        cards.append(
            f'<div class="card"><img src="out/preview/{i["name"]}.svg" alt="{i["name"]}">'
            f'<div class="nm">{i["name"]}</div>'
            f'<div class="mt"><span class="badge">{i["qty"]}x</span>{i["w"]} x {i["h"]} mm<br>'
            f'{i["material"]}</div></div>'
        )
    rows = []
    for i in index:
        rows.append(
            f'<tr><td>{i["name"]}</td><td>{i["qty"]}</td><td>{i["w"]} x {i["h"]} x {i["t"]} mm</td>'
            f'<td>{i["material"]}</td><td>{i["group"]}</td></tr>'
        )
    total = sum(i["qty"] for i in index)
    return f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Schwibbogen 3D - Bauteile</title><style>{CSS}</style></head>
<body>
<header>
<h1>Schwibbogen 3D &middot; Bauteil&uuml;bersicht</h1>
<p class="sub">Parametrischer Lichterbogen aus Sperrholz: drei Bogenlagen, vier gestaffelte Motivplatten,
Rollbahn mit Wagen und R&uuml;ckholwinde. Alle Ma&szlig;e in Millimetern, 1 SVG-Einheit = 1 mm.</p>
<div class="stats">
<div class="stat"><b>{cfg.W:.0f} x {cfg.H:.0f} x {cfg.D:.0f}</b><span>Grundma&szlig; B x H x T</span></div>
<div class="stat"><b>{len(index)}</b><span>Teiletypen</span></div>
<div class="stat"><b>{total}</b><span>Einzelteile</span></div>
<div class="stat"><b>{cfg.rail_drop:.0f} mm</b><span>Gef&auml;lle auf {cfg.rail_len:.0f} mm</span></div>
</div>
</header>
<main>
<section><h2>Schematische Frontansicht</h2><div class="stage">{front(cfg)}</div>
<p class="note">Bogenlagen hell, Motivplatten farbig gestaffelt, dar&uuml;ber die geneigte Rollbahn mit Schlitten.
Die Frontansicht ist eine Prinzipdarstellung, keine Ma&szlig;zeichnung.</p></section>
<section><h2>Teile</h2><div class="grid">{"".join(cards)}</div></section>
<section><h2>St&uuml;ckliste</h2><table><thead><tr><th>Teil</th><th>Menge</th><th>Ma&szlig;</th><th>Material</th><th>Gruppe</th></tr></thead>
<tbody>{"".join(rows)}</tbody></table></section>
<section><h2>Fertigung</h2><p class="note">Schnittfarben: rot = Schnitt, blau = Gravur.
Steckschlitze sind auf {cfg.t4:.0f} mm bzw. {cfg.t6:.0f} mm Material plus {cfg.fit:.2f} mm Zugabe ausgelegt.
Die Dateien unter <code>out/teile/</code> sind schnittfertig, <code>out/preview/</code> enth&auml;lt gef&uuml;llte Vorschauen.</p></section>
</main></body></html>"""
