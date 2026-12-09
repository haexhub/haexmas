# Datenmodell: haex-mas, Fundament

Tabellen der Erweiterung im Vault. Namen entstehen über `getTableName(publicKey, paketname, name)`, hier nur mit dem Kurznamen. Alle Maße in Millimetern, Winkel in Grad, Preise in der kleinsten Einheit der Währung (Ganzzahl). Jede Tabelle hat `id` (Text, stabile Kennung, siehe FR-018), `created_at`, `updated_at`. Der Vault gleicht Spalten einzeln ab (siehe `research.md` R5), deshalb gibt es für jedes Feld, das jemand einzeln ändern kann, eine eigene Spalte.

## Katalog (gilt für den ganzen Vault)

### colors

| Spalte | Typ | Regel |
|---|---|---|
| name | Text | nicht leer, je Vault eindeutig ohne Beachtung der Groß- und Kleinschreibung |
| value | Text | `#rrggbb`, vom Nutzer frei gewählt (FR-023), nie ein Token |
| transparency | Text | `opaque`, `translucent`, `clear` |

Die Deckkraft je Stufe ist eine Konstante in `app/lib/render/`, nicht in den Daten.

### materials

| Spalte | Typ | Regel |
|---|---|---|
| name | Text | nicht leer |
| kind | Text | frei benennbar (Holz, Sperrholz, Acryl, Metall, Pappe, Filz, Sonstiges, eigene) |
| color_id | Text | Verweis auf `colors`, Pflicht |
| default_thickness | Zahl | größer als 0 |
| sheet_width, sheet_height | Zahl, optional | beide oder keine, größer als 0 |
| min_web | Zahl, optional | größer als 0, überschreibt die Mindeststegbreite des Projekts |

Löschen ist abgewiesen, solange eine Ausführung das Material nutzt.

### catalog_items

Katalogteil (`item_kind = 'part'`) oder Katalogobjekt (`item_kind = 'object'`).

| Spalte | Typ | Regel |
|---|---|---|
| item_kind | Text | `part`, `object` |
| name | Text | nicht leer |
| part_kind | Text | `plate` (später `print`, `purchased`) |
| contour | JSON | nur Teile: Ringe der Kontur (siehe Kontur) |
| width, height | Zahl | Maße der Kontur beziehungsweise des Objekts, abgeleitet, werden mitgeschrieben |
| preview | Text | kleine SVG-Zeichnung für die Kachel, aus der Kontur abgeleitet |
| origin_kind | Text | `hand`, `import`, `template`, `agent` |
| origin_source, origin_author, origin_license | Text, optional | frei beschreibbar, werden nicht geprüft |
| origin_agent, origin_brief | Text, optional | bei `agent`: Name und Auftrag in einem Satz |
| template_key | Text, optional | bei `template`: Instanz und Rolle des Teils, eindeutig |
| revision | Ganzzahl | steigt bei jeder inhaltlichen Änderung, Start 1 |

### catalog_item_tags

| Spalte | Typ | Regel |
|---|---|---|
| item_id | Text | Verweis auf `catalog_items` |
| tag | Text | Schreibweise des Nutzers, ohne führende und abschließende Leerzeichen, nicht leer |
| tag_key | Text | kleingeschrieben, `(item_id, tag_key)` eindeutig |

Das Umbenennen eines Tags über den Katalog ändert `tag` und `tag_key` aller Zeilen mit dem alten Schlüssel in einem Schritt. Führt es zwei Tags zusammen, die ein Teil beide trägt, bleibt eines.

### catalog_variants

Ausführung eines Katalogteils.

| Spalte | Typ | Regel |
|---|---|---|
| item_id | Text | Verweis auf `catalog_items` (nur Teile) |
| position | Ganzzahl | Reihenfolge der Anzeige |
| material_id | Text, optional | bei Plattenteilen Pflicht |
| color_id | Text, optional | überschreibt die Farbe des Materials, sonst gilt diese |
| size_mode | Text | `free`, `fixed` |
| size_min_w, size_min_h, size_max_w, size_max_h | Zahl, optional | nur bei `free`, Grenzen der Skalierung |
| sizes | JSON | nur bei `fixed`: Liste von `[Breite, Höhe]`, mindestens ein Eintrag |

### variant_sources

Bezugsquelle einer Ausführung. Eine Ausführung hat null bis viele.

| Spalte | Typ | Regel |
|---|---|---|
| variant_id | Text | Verweis auf `catalog_variants` |
| name | Text, optional | Händler oder Hersteller |
| url | Text, optional | wird nur angezeigt, nie abgerufen |
| order_no | Text, optional | Bestellnummer |
| note | Text, optional | freier Hinweis |
| price_minor | Ganzzahl, optional | nicht negativ, Preis je Stück in der kleinsten Einheit |
| currency | Text, optional | Pflicht, wenn `price_minor` gesetzt ist (ISO-4217-Kürzel, nicht geprüft) |

Der Preis einer Ausführung wird beim Lesen aus den Quellen berechnet (niedrigster Preis, je Währung), nicht gespeichert.

### catalog_object_members

Teile eines Katalogobjekts mit ihrer Anordnung zueinander.

| Spalte | Typ | Regel |
|---|---|---|
| object_id | Text | Verweis auf `catalog_items` mit `item_kind = 'object'` |
| item_id | Text | Verweis auf `catalog_items` mit `item_kind = 'part'` |
| variant_id | Text | gewählte Ausführung |
| dx, dy | Zahl | Lage relativ zum Ankerpunkt des Objekts |
| rotation, scale_x, scale_y, mirror | Zahl, Zahl, Zahl, 0/1 | wie bei Teilen |
| layer_offset | Ganzzahl | Ebenenabstand relativ zur Ebene, auf der das Objekt eingesetzt wird |
| depth_offset | Zahl | Tiefenversatz |
| own_thickness | Zahl, optional | eigene Dicke |

## Projekt

### projects

| Spalte | Typ | Regel |
|---|---|---|
| name | Text | nicht leer |
| bounds_w, bounds_h | Zahl, optional | Bauraum; fehlt er, gilt der Rahmen um alle Teile |
| min_web | Zahl | Standard 1,5 |
| step_small, step_large | Zahl | Schrittweite der Pfeiltasten, ohne und mit Umschalt |
| grid | Zahl | Rasterweite |

### layers

| Spalte | Typ | Regel |
|---|---|---|
| project_id | Text | Verweis auf `projects` |
| name | Text | nicht leer |
| position | Ganzzahl | von hinten nach vorn |
| thickness | Zahl | größer als 0 |
| gap | Zahl | nicht negativ, Abstand zur Ebene dahinter |
| visible | 0/1 | |

Tiefenposition und Gesamttiefe werden nicht gespeichert, siehe `depthOf` in `research.md` R8.

### template_instances

| Spalte | Typ | Regel |
|---|---|---|
| project_id | Text | |
| template_id | Text | Name der Vorlage, zum Beispiel `schwibbogen` |
| params | JSON | Parameterwerte, gegen die Beschreibung der Vorlage geprüft |

### objects

| Spalte | Typ | Regel |
|---|---|---|
| project_id | Text | |
| catalog_item_id | Text, optional | Katalogobjekt, aus dem es eingesetzt wurde |
| name | Text | nicht leer |
| tags | JSON | Liste von Texten |
| anchor_x, anchor_y | Zahl | Ankerpunkt relativ zum Rahmen des Objekts, Standard Mitte der Unterkante |
| x, y, rotation | Zahl | Platzierung in der Fläche |
| scale | Zahl | gleichmäßig, größer als 0 |
| mirror | 0/1 | |
| visible, locked | 0/1 | |
| origin | JSON | wie bei Katalogteilen (Art, Quelle, Urheber, Lizenz, Agent, Auftrag) |

Ein Objekt hat keine Ebene und keine Tiefe, nur seine Teile (FR-042). Objekte enthalten keine Objekte.

### parts

Ein Teil im Projekt: die Verwendung eines Katalogteils.

| Spalte | Typ | Regel |
|---|---|---|
| project_id | Text | |
| object_id | Text, optional | Verweis auf `objects`, wenn zusammengefasst |
| layer_id | Text | Pflicht, solange das Teil frontparallel ist |
| catalog_item_id | Text | Kennung des Katalogteils, wird nach dessen Löschen nicht gelöscht |
| variant_id | Text | gewählte Ausführung |
| catalog_revision | Ganzzahl | Revision beim Einsetzen oder Aktualisieren |
| fassung | JSON | Kopie von Kontur, Material, Farbe, Größenangabe (siehe Fassung) |
| name | Text | |
| tags | JSON | Liste von Texten |
| own_thickness | Zahl, optional | überschreibt die Dicke der Ebene |
| depth_offset | Zahl | Standard 0, auch negativ |
| anchor_x, anchor_y | Zahl | Standard Mitte der Unterkante |
| x, y | Zahl | Position des Ankerpunkts in der Fläche des Projekts |
| rotation | Zahl | um die Tiefenachse |
| scale_x, scale_y | Zahl | größer als 0, Vorzeichen nicht erlaubt, Spiegelung in `mirror` |
| mirror | 0/1 | |
| pose | JSON | Lage im Raum: Position `[x, y, z]` und Ausrichtung als Quaternion, in dieser Spec immer frontparallel (FR-014) |
| visible, locked | 0/1 | `locked` setzt nur der Nutzer |
| template_instance_id | Text, optional | Verknüpfung mit einer Vorlageninstanz |
| template_role | Text, optional | Rolle des Teils in der Vorlage |
| origin | JSON | wie bei Objekten |

Die gespeicherte Lage `x, y` ist die des Ankerpunkts. `pose` wird beim Schreiben aus `x`, `y`, `layer_id`, `depth_offset` und `rotation` abgeleitet und gilt als Quelle der Wahrheit, sobald 3D-Bearbeitung kommt. Bis dahin lesen alle nur `x, y, rotation`.

### history

| Spalte | Typ | Regel |
|---|---|---|
| project_id | Text | |
| seq | Ganzzahl | fortlaufend je Projekt |
| author_kind | Text | `user`, `agent`, `template` |
| author_name | Text | Name des Agenten, wie er ihn angegeben hat |
| brief | Text, optional | Auftrag in einem Satz |
| description | Text | kurze Beschreibung des Schritts |
| patch | JSON | Patches und Gegenpatches im Format von Immer (`{op, path, value}`) auf dem Dokumentabbild `{tabelle: {id: Zeile}}`. Der Pfad `[tabelle, id, spalte]` ergibt direkt die Spalte, die zu schreiben ist (siehe `research.md` R4) |
| undone | 0/1 | gesetzt, wenn zurückgenommen, bis ein neuer Schritt die Wiederholungen verwirft |

Je Projekt bleiben mindestens die letzten 200 Schritte.

## Eingebettete Strukturen

### Kontur

```text
Kontur = { rings: Ring[] }
Ring   = { points: [x, y][]  (mindestens 3 Punkte, geschlossen ohne Wiederholung des Anfangs) }
```

Millimeter, Ursprung links unten, y nach oben. Füllregel gerade-ungerade. Ein Ring in einem Ring ist ein Loch, ein Ring im Loch ein weiterer äußerer Ring (lose Insel, wenn nicht mit etwas verbunden). Ringe mit Selbstüberschneidung oder ohne Fläche sind ungültig und werden beim Anlegen abgewiesen oder, wo eindeutig, repariert (offene Pfade werden geschlossen).

### Fassung

```text
Fassung = {
  contour: Kontur,
  material: { id, name, kind, thickness, sheet?, minWeb? },
  color: { id, name, value, transparency },
  size: { mode: 'free' | 'fixed', min?, max?, sizes? }
}
```

Eine unveränderliche Kopie zum Zeitpunkt des Einsetzens oder Aktualisierens. Ansicht, Prüfungen und Maße lesen nur die Fassung. Preis und Bezugsquelle fehlen absichtlich.

### Herkunft

```text
Herkunft = { kind: 'hand' | 'import' | 'template' | 'agent',
             source?, author?, license?,   // bei Import
             agent?, brief?,               // bei Agent
             template?: { instanceId, role } }
```

Wird beim Kopieren, Verschieben und Einsetzen übernommen und nie überschrieben.

## Beziehungen

```text
colors 1─n materials          materials 1─n catalog_variants
colors 1─n catalog_variants   catalog_items 1─n catalog_variants 1─n variant_sources
catalog_items 1─n catalog_item_tags
catalog_items (object) 1─n catalog_object_members n─1 catalog_items (part)

projects 1─n layers, template_instances, objects, parts, history
layers 1─n parts            objects 1─n parts
parts n─1 catalog_items (lose, ohne Fremdschlüssel)   parts n─1 catalog_variants (lose)
parts n─1 template_instances
```

Verweise von `parts` und `objects` auf den Katalog sind absichtlich lose, weil das Löschen im Katalog Projekte nicht verändern darf (FR-030).

## Zustände und Übergänge

- **Teil und Katalog**: `eingesetzt` (Revision gleich) → `Katalog neuer` (Revision im Katalog größer) → `aktualisiert` (Revision gleich, Handarbeit erhalten) oder `Katalog gelöscht` (Verweis ohne Eintrag, Fassung bleibt gültig).
- **Teil und Vorlage**: `verknüpft` → `gelöst` bei Handänderung an Kontur, Position oder Größe (nach Hinweis) oder auf ausdrücklichen Befehl. Gelöste Teile überschreiben Parameteränderungen nie.
- **Katalogteil**: `Entwurf` (keine Ausführung, nicht einsetzbar) → `einsetzbar` (mindestens eine Ausführung).
- **Verlauf**: `aktiv` → `zurückgenommen` → `aktiv` (Wiederholen); ein neuer Schritt entfernt alle zurückgenommenen Einträge.

## Gültigkeitsregeln (aus der Spec)

- Dicke größer als 0 (FR-011), Skalierung größer als 0, Preis einer Bezugsquelle nicht negativ und mit Währung, mindestens eine Größe bei `fixed`.
- Ein Teil ohne Ausführung ist nicht einsetzbar (FR-025).
- Löschen von Ebene, Material oder Farbe mit Abhängigen ist abgewiesen und nennt sie. Teile wandern nur mit ausdrücklicher Angabe auf eine andere Ebene.
- Kein Feld für Zugangsdaten in irgendeiner Tabelle (FR-066, SC-014).
