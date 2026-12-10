# Vertrag: Befehle

Die Befehle sind das einzige Mittel, das Projekt oder Katalog zu ändern (FR-031). Die Oberfläche ruft dieselben Funktionen aus der Registratur in `app/lib/commands/` auf, `apply_commands` und `delete_items` rufen sie über die Werkzeuge. Jeder Befehl hat:

- **Name** im Format `gruppe.aktion` (nur in dieser Spec, keine Eingabe des Manifests),
- **Wirkungsart**: `read`, `change` oder `destructive`,
- **Akteure**: `both` (Nutzer und Agent), `user` (nur die Oberfläche) oder `agent` (nur über Werkzeuge),
- **Eingabe** im Schema der Teilmenge (`type`, `description`, `properties`, `required`, `items`, `enum`),
- **Ergebnis**: `{ ids, summary }` und die Zeilenänderungen für den Verlauf.

Zerstörende Befehle laufen nur über `delete_items` (Agent) oder mit Bestätigung in der Oberfläche, wo sie das Design verlangt (Projekt, Katalog). Alle anderen laufen über `apply_commands` oder direkt aus der Oberfläche. Gruppen unten. Die Spalte "Akteure" ist die dokumentierte Abweichung von FR-040.

Teilbefehle zur **Platzierung** teilen sich eine Angabe `place`: entweder `{ x, y }` absolut, oder `{ relativeTo: kennung, edge | center, offset }` bezogen auf ein anderes Teil oder Objekt, oder `{ bounds: 'center' | 'left' | 'right' | 'top' | 'bottom', offset }` bezogen auf den Bauraum, oder `{ template: instanzKennung, anchor: 'arch-center' | ..., baseline: mm }` bezogen auf eine Vorlage (FR-045). `describe_commands` liefert das Schema.

## Projekt und Vorlage

| Befehl | Wirkung | Akteure | Eingabe (Kern) |
|---|---|---|---|
| project.create | change | both | `name`, `bounds?` |
| project.list | read | both | keine; die Abfrage `listProjects` in `app/lib/document/projectList.ts` liest die Datenbank, ohne ein Dokument zu laden. Sie ist kein Eintrag der Registratur, weil ein Befehl nur auf geladenen Dokumenten läuft; Werkzeug `list_projects` und Projektliste nutzen sie beide |
| project.open | read | both | `project` |
| project.rename | change | both | `project`, `name` |
| project.set_bounds | change | both | `project`, `width`, `height` |
| project.set_settings | change | both | `project`, `minWeb?`, `stepSmall?`, `stepLarge?`, `grid?` |
| project.create_example | change | both | `example` (`schwibbogen` oder `stern`), `name?`; legt das Projekt mit Ebenen, Teilen und den nötigen Katalogteilen an, Katalogteile eines früheren Beispiels werden wiederverwendet (FR-004) |
| project.delete | destructive | both (Bestätigung) | `project` |
| template.list | read | both | keine |
| template.instantiate | change | both | `project`, `template`, `params`, `layers?` |
| template.set_params | change | both | `instance`, `params` |
| template.detach | change | both | `instance` oder `parts` |
| template.remove | destructive | both | `instance`, `detachParts?` |

`template.instantiate` und `template.set_params` legen die Teile an beziehungsweise passen sie an und aktualisieren **dieselben** Katalogteile (Herkunft `template`, Schlüssel aus Instanz und Rolle). Verknüpfte Teile folgen, gelöste und handbearbeitete nicht (FR-017).

## Katalog

| Befehl | Wirkung | Akteure | Eingabe (Kern) |
|---|---|---|---|
| catalog.seed_defaults | change | both | keine; legt die mitgelieferten Materialien und Farben an, wenn der Katalog noch leer ist |
| catalog.create_part | change | both | `name`, `tags?`, genau eine Quelle: `svgPath` (mit `viewBox?`), `polygon`, `rings`, `shape` (`rect`, `ellipse`, `polygon` mit `sides`: ein Vieleck mit gleichmäßig nach Winkel verteilten Ecken auf der Ellipse aus `width` und `height`, sein Umriss kann also kleiner sein), `origin` (`source?`, `author?`, `license?`), `maxDeviation?`, `variant?` (erste Ausführung) |
| catalog.update_part | change | both | `id`, `name?`, `contour?` (ersetzt die Kontur, erhöht die Revision), `origin?` |
| catalog.promote | change | both | `part` oder `object` aus dem Projekt, `name?`, `tags?` |
| catalog.create_object | change | both | `name`, `tags?`, `members` (`item`, `variant`, Platzierung relativ), `anchor?` |
| catalog.update_object | change | both | `id`, `name?`, `members?`, `anchor?` |
| catalog.delete_item | destructive | both | `id` (Projekte behalten ihre Fassung) |
| tag.add | change | both | `items`, `tags` |
| tag.remove | change | both | `items`, `tags` |
| tag.rename_all | change | both | `from`, `to` (führt zusammen, wenn `to` schon vorkommt) |
| variant.create | change | both | `item`, `material?`, `color?`, `colors?` (Spec 002), `size` (`mode`, `min?`, `max?`, `sizes?`), `sources?` (Liste, je `name?`, `url?`, `orderNo?`, `note?`, `price?` mit `amount` und `currency`) |
| variant.update | change | both | `id`, wie `variant.create`, einzelne Felder (Bezugsquellen ändern geht über `source.*`) |
| variant.add_color | change | both | `id`, `color`: hängt eine Farbe an die Farbliste der Ausführung an (Spec 002) |
| variant.remove_color | change | both | `id`, `color`: nimmt eine Farbe von der Liste, abgewiesen solange ein Katalogobjekt sie festhält (Spec 002) |
| variant.delete | destructive | both | `id` |
| source.add | change | both | `variant`, Felder einer Bezugsquelle |
| source.update | change | both | `id`, Felder |
| source.delete | destructive | both | `id` |
| color.create | change | both | `name`, `value` (`#rrggbb`), `transparency` |
| color.update | change | both | `id`, Felder |
| color.delete | destructive | both | `id` (abgewiesen, wenn benutzt) |
| material.create | change | both | `name`, `kind`, `color`, `defaultThickness`, `sheet?`, `minWeb?` |
| material.update | change | both | `id`, Felder |
| material.delete | destructive | both | `id` (abgewiesen, wenn benutzt) |

`catalog.create_part` ohne `variant` legt einen **Entwurf** an. Aus der Oberfläche fragt der Editor beim Anlegen nach Material und Farbe und legt damit die erste Ausführung an. Kurven aus `svgPath` werden mit `maxDeviation` (Standard 0,05 mm) in Ringe umgerechnet. Ein Ergebnis nennt Reparaturen ("offener Pfad geschlossen") im `summary`.

## Teile und Objekte im Projekt

| Befehl | Wirkung | Akteure | Eingabe (Kern) |
|---|---|---|---|
| part.place | change | both | `project`, `item` (Katalogteil), `variant?`, `layer`, `place`, `scale?`, `rotation?`, `size?`, `name?` |
| part.update | change | both | `id`, einzelne Felder: `place`, `scale`, `size`, `rotation`, `mirror`, `variant`, `layer`, `ownThickness`, `depthOffset`, `anchor`, `visible`, `name`, `tags` |
| part.refresh | change | both | `id` (aus dem Katalog aktualisieren, Handarbeit bleibt) |
| part.replace | change | both | `id`, `item`, `variant?` (Platzierung bleibt) |
| part.duplicate | change | both | `id`, `place?` |
| part.lock | change | **user** | `ids`, `locked` |
| part.delete | destructive | both | `id` |
| object.place | change | both | `project`, `item` (Katalogobjekt), `layer`, `place`, `scale?` |
| object.group | change | both | `parts`, `name`, `tags?` |
| object.ungroup | change | both | `id` |
| object.update | change | both | `id`, `place`, `scale`, `rotation`, `mirror`, `anchor`, `visible`, `name`, `tags` |
| object.duplicate | change | both | `id`, `place?` |
| object.lock | change | **user** | `ids`, `locked` |
| object.delete | destructive | both | `id` (löscht seine Teile mit) |
| layer.create | change | both | `project`, `name`, `thickness?` (Standard: Dicke des Materials der ersten Teile oder 4), `gap?`, `position?` |
| layer.update | change | both | `id`, `name?`, `thickness?`, `gap?`, `visible?` |
| layer.reorder | change | both | `project`, `order` (Liste von Kennungen) |
| layer.delete | destructive | both | `id`, `deleteParts?` oder `moveToLayer?` |

`part.update` mit `place`, `scale`, `size`, `rotation` an einem verknüpften Teil löst es von der Vorlage (nach Hinweis in der Oberfläche, bei Agenten sofort mit Vermerk im Ergebnis). Ein Befehl, der ein gesperrtes Teil, ein Objekt mit gesperrtem Teil oder ein Teil in einem gesperrten Objekt träfe, scheitert mit `locked`.

`size` ist eine Breite und Höhe in mm und muss zur Größenangabe der Ausführung passen. Sonst gilt der Befehl trotzdem, und `run_checks` meldet `size_not_offered` (FR-026).

## Verlauf

| Befehl | Wirkung | Akteure | Eingabe |
|---|---|---|---|
| history.undo | change | both | `project`, `steps?` |
| history.redo | change | both | `project`, `steps?` |

## Lesen (kein Verlaufsschritt)

`project.list`, `project.read`, `catalog.search`, `preview.render`, `checks.run`, `commands.describe` sind die Funktionen hinter `list_projects`, `read_project`, `search_catalog`, `get_preview`, `run_checks` und `describe_commands`. Die Oberfläche nutzt sie ebenfalls.

## Ergebnisform und Fehler

Wie in `tools.md`. Ein Befehl liefert entweder Erfolg mit den Zeilenänderungen oder einen Fehler mit Ursache, Pfad und gültigen Werten, und ändert dann nichts. Die Funktion `applyBatch(doc, commands, author)` führt eine Liste aus, löst `ref`-Verweise auf, prüft Sperren **vor** der ersten Änderung und gibt ein einziges Ergebnis mit einem Verlaufseintrag zurück.

## Abdeckung (SC-003)

Ein Test vergleicht die Registratur mit der Liste der Bedienaktionen der Oberfläche (jede Aktion nennt den Befehl, den sie aufruft) und meldet jede Lücke. Die erlaubten Lücken sind die Zeilen mit Akteur `user` (Sperren), und diese Liste steht im Test. Die Liste der vorläufigen Lücken (`OPEN_GAPS`) ist seit T087 leer; der Test `docs.test.ts` hält außerdem diese Datei und die Registratur in Name, Wirkung und Akteur gleich.
