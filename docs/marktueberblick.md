# Marktüberblick: was es schon gibt

**Stand**: 2026-12-09. Geprüft mit Websuche und der npm-Registry. Versionen und Lizenzen stammen aus der Registry, Aussagen zu Fehlern aus den Issues der Projekte. Nichts davon wurde ausprobiert. Wo ein Fund eine Entscheidung ändert, steht es in `specs/001-studio-foundation/research.md`.

## Gesamtbild

Ein System, das **Katalog, Entwurf aus mehreren Materialien und Farben, Stückliste und Agentenbedienung** zusammenbringt, haben wir nicht gefunden. Es gibt Teile davon:

| Gebiet | Was es gibt | Was fehlt für uns |
|---|---|---|
| Laser-Generatoren | [Boxes.py](https://boxes.hackerspace-bamberg.de/boxes.py) (GPL v3+, Python, viele parametrische Kästen mit Fingerzinken, Ausgleich der Schnittfuge über "burn"), MakerCase (kostenlos im Browser, nicht quelloffen) | Kein freier Entwurf, kein Katalog, keine Materialien als Daten, kein Agent |
| Bild zu Ebenen | [Atomm](https://www.atomm.com/creativetools/layered-laser-cut-generator), [KerfPress](https://kerfpress.com/), [StackSVG](https://stacksvg.com/): Foto wird in Papier- oder Sperrholzschichten zerlegt | Geschlossene Web-Dienste, kein Editor für das Ergebnis, nichts Quelloffenes gefunden |
| Code-CAD | [Maker.js](https://maker.js.org/) (Microsoft, Apache-2.0), OpenSCAD, CadQuery, build123d | Zeichnungen als Programm, keine Handbearbeitung mit der Maus |
| Agent und CAD | MCP-Server für FreeCAD, OpenSCAD, Blender (Übersicht: [awesome-cad-agent](https://github.com/mlightcad/awesome-cad-agent)) | Meist beliebiger Code als Werkzeug, 3D-Netze statt Plattenteile, keine Stückliste |
| Agent und Zeichenfläche | [tldraw Agent Starter Kit](https://tldraw.dev/starter-kits/agent) | React, und das SDK braucht seit Version 4 einen Lizenzschlüssel für den Produktivbetrieb |
| Teilekatalog | [InvenTree](https://docs.inventree.org/en/stable/api/schema/part/) (Teile, Lieferantenteile, Preisstaffeln, Tags, Parameter) | Reine Lagerverwaltung, kein Entwurf |
| Nesting | [SVGnest](https://svgnest.com/) (seit 2019 nicht mehr gepflegt), [deepnest-next](https://github.com/elliopitas/deepnest) (GPL, Desktop) | Später für die Fertigung, nicht jetzt |

## Was wir daraus übernehmen

1. **Typisierte Aktionen statt Code** (tldraw-Kit): Der Agent bekommt benannte Aktionen mit fester Struktur, die geprüft und bereinigt werden, dazu eine vereinfachte Sicht auf die Fläche und ein Bild. Das entspricht unseren Befehlen, der Übersicht ohne Konturpunkte und der Vorschau.
2. **Keine Werkzeuge mit beliebigem Code für Agenten.** Bei den CAD-MCP-Servern führt genau das zu Sicherheitsproblemen: ein Issue von freecad-mcp beschreibt einen Agenten, der über `execute_code` ohne Rückfrage Blender auf dem Rechner startet, und für blender-mcp ist eine Codeeinschleusung über `execute_blender_code` bekannt (CVE-2026-10688, laut den Fundstellen). Unsere Befehle sind typisiert, eigene Bausteine kommen erst mit Spec 008 und abgeschottet.
3. **Bild nach jeder Änderung** (freecad-mcp liefert nach jedem Schritt eine Ansicht): bei uns `get_preview`, als SVG-Text (Begründung in `research.md` R7).
4. **Teil, Lieferantenteil, Preisstaffel** (InvenTree): Ein Teil hat mehrere Bezugsquellen mit eigenem Preis, und Mengenpreise sind eine eigene Ebene darüber. Daraus folgt die Tabelle `variant_sources` in `data-model.md` (`research.md` R14).
5. **Kompensation der Schnittfuge als ein Parameter** (Boxes.py "burn", Maker.js `kerf`): gehört in die Spec für die Fertigung, nicht in 001. Die Verbindungen (Fingerzinken, Zapfen) für die späteren Specs orientieren sich an den Generatoren von Boxes.py. Der Code ist GPL und wird **nicht** übernommen, nur die Ideen.

## Bibliotheken im Vergleich

Registry-Stand vom 2026-12-09.

| Aufgabe | Kandidat | Stand | Urteil |
|---|---|---|---|
| Boolesche Operationen, Versatz | `clipper2-js` 1.2.4 (BSL-1.0), `clipper2-wasm` 0.4.0 (BSL-1.0, Mai 2026), `clipper-lib` 6.4.2 (2019) | `clipper2-js` zuletzt 2024 gepflegt, Readme nennt offene Polygonfehler | **Geplant.** `clipper2-wasm` ist die aktiver gepflegte Alternative hinter derselben Schnittstelle (R6) |
| Dasselbe, aber Bögen und Kerf | `makerjs` 0.19.2 (Apache-2.0, Jan 2026) | Aktiv, aber `outline` und `combine` haben offene Fehler (Rundungsfehler, Ausnahmen bei Ellipsen- und Kreisbögen, Probleme beim SVG-Import), Béziers werden zu vielen Bögen genähert | **Nicht als Rechenkern.** Für den späteren Laser-Export (Spec 004) neu bewerten |
| SVG-Pfade normalisieren | `svgpath` 2.7.1 (MIT) | Aktiv | **Geplant** |
| Geometrie-Hilfen (Punkt im Polygon, Strecken, Flächen) | `@flatten-js/core` 1.7.1 (MIT, Dez 2026) | Aktiv | Nur bei Bedarf, sonst eigene kurze Funktionen |
| Änderungen mit Gegenpatch | `immer` 11.2 (MIT), `mutative` 2.0 (MIT, schneller, gleiche Schnittstelle) | Beide aktiv, keine Abhängigkeiten | **Neu vorgeschlagen** (R14): spart den eigenen Diff- und Umkehrcode |
| Griffe, Drehen, Einrasten auf der Fläche | `konva` 10.14 mit `vue-konva` 4.0 (MIT, aktiv): Transformer mit Griffen, Drehraster, Einrasten der Griffe | Canvas, nicht DOM. Drehpunkt anpassbar nur über Umwege (`offset`) | **Neu vorgeschlagen:** zeitlich begrenzter Vergleich mit dem eigenen SVG-Editor (R14) |
| Dasselbe | `fabric` 7.4 (MIT), `moveable` 0.53 und `vue3-moveable` 0.28 (zuletzt Dez 2023), `@svgdotjs/svg.select.js` und `svg.resize.js` (aktiv) | Fabric ohne Vue-Anbindung, Moveable seit zwei Jahren nicht mehr gepflegt, svg.js-Plugins setzen svg.js als Zeichenschicht voraus | Nicht übernehmen. Moveable nur als Vorbild für Drehen und Einrasten |
| Ganzer Editor als Bibliothek | `tldraw` 5.7 | React, Lizenzschlüssel im Produktivbetrieb | Ausgeschlossen |
| Ganzer Editor | `svgedit` 7.5 | Mischlizenz mit LGPL, ein eigenständiger Editor, keine Bibliothek für unsere Daten | Ausgeschlossen |
| Foto zu Silhouette (Spec 003) | `vtracer` (WASM, MIT, mehrere Browser-Projekte darauf), `imagetracerjs` 1.2.6 (Unlicense, 2020, eckigere Kurven), Potrace (GPL-2.0+) | VTracer läuft im Browser in einem Worker | In Spec 003 mit VTracer beginnen, imagetracerjs als Rückfall, Potrace wegen GPL meiden |
| 3D-Körper für Druckteile (Spec 006, 007) | `replicad` 1.2 (MIT, OpenCascade), `manifold-3d` 4.0 (Apache-2.0, Netze und Boolesche Operationen) | Beide aktiv | In den Specs für 3D bewerten |
| Text auf Teilen | `opentype.js` 2.0 | Aktiv | Erst bei Gravur (später) |
| Nesting | `deepnest-next`, SVGnest | GPL, Desktop beziehungsweise seit 2019 ruhend | In der Fertigungs-Spec bewerten, vermutlich als eigene Umsetzung oder separater Prozess |

## Was bewusst offen bleibt

- Ob es ein Projekt gibt, das Erzgebirge-Bögen oder mehrlagige Kunstwerke als parametrische Vorlagen anbietet, haben wir **nicht gefunden**. Die Suche war nicht erschöpfend (Websuche, keine Foren, kein Etsy).
- Die kommerziellen Dienste (Atomm, KerfPress, StackSVG) könnten Anhaltspunkte für sinnvolle Standardwerte liefern (Zahl der Ebenen, Dicke). Das wird bei der Vorlage Schwibbogen geprüft, nicht jetzt.
