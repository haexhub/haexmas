# Vertrag: Werkzeuge für Agenten

Die Werkzeuge stehen im Manifest `haextension/manifest.json` unter `tools` (Format und Grenzen: haex-vault Spec 018, `vault-sdk/README.md`, Abschnitt "Tools for the Host's Agent"). Jedes bekommt Titel und Beschreibung auf Deutsch und Englisch und 1 bis 10 Beispielsätze je Sprache, mit denen der Vault die Nachricht des Nutzers abgleicht. Die Funktionen werden in `app/tools/index.ts` über `client.tools.register` angemeldet. Ein Test (`app/tools/manifest.test.ts`) hält Manifest und Funktionen gleich und prüft Format, Wirkungsart und Teilmenge des Schemas wie in `haex-mail`.

Grenzen, die alle Werkzeuge einhalten: Antwort höchstens 64 KiB Text, Laufzeit unter 60 s, Eingabeschema nur mit `type`, `description`, `properties`, `required`, `items`, `enum` und ganzen Zahlen im Manifest. Eine Zahl mit Nachkommastellen im Aufruf ist erlaubt (Typ `number`), nur das Manifest selbst enthält keine.

## Antwortform

Jede Antwort ist ein JSON-Objekt als Text.

Erfolg: `{ "ok": true, ... }`, dazu je Werkzeug die unten genannten Felder.

Fehler: `{ "ok": false, "error": { "code", "message", "path"?, "validValues"? , "commandIndex"? } }`. `message` nennt die Ursache, `validValues` die erlaubten Werte, `path` die Stelle in der Eingabe. Ein Fehler hat **nichts** am Projekt oder Katalog verändert (FR-034).

Fehlercodes: `invalid_input`, `unknown_command`, `not_found`, `locked` (nennt das gesperrte Teil), `needs_destructive` (Befehl gehört zu `delete_items`), `no_project` (mehrere offen oder keines), `conflict` (Verweise vorhanden, nennt sie), `too_large` (Antwort wäre über dem Limit, Hinweis auf Ausschnitt oder Seite), `invalid_contour`.

## Lesen

### list_projects

Eingabe: keine. Antwort: `projects: [{ id, name, updatedAt, parts, layers, materials }]`. Lädt keine Dokumente (Story 7).

### read_project

Eingabe: `project` (Kennung, optional wenn genau eines offen ist), `depth` (`overview` oder `full`, Standard `overview`), `ids` (optional, Liste: bei `full` nur diese Elemente).

Antwort `overview`: Projekt (Name, Bauraum, Mindeststegbreite, Raster), Ebenen mit Dicke, Abstand, Tiefenposition und Zahl der Teile, Gesamttiefe, Vorlageninstanzen mit Parametern, Objekte und Teile **ohne Konturpunkte** (Kennung, Name, Tags, Ausführung, Maße, Platzierung, Sichtbarkeit, `locked`, `katalogNeuer`, `herkunft`). Antwort `full`: wie `overview` plus Konturen der genannten Elemente. Passt der Zustand nicht in eine Antwort und ist kein `limit` gegeben, kommt die erste Seite, die passt, mit `totalParts` und `nextOffset`; mit diesem `offset` geht es weiter (so ist auch ein Projekt mit 200 Teilen ohne Umweg über `too_large` lesbar, SC-009).

### search_catalog

Eingabe: `query` (Text), `tags` (Liste, alle müssen passen), `kind` (Art), `material`, `color`, `origin`, `size` (`minWidth`, `maxWidth`), `maxPrice` (niedrigster Preis einer Ausführung), `ids` (Kennungen, dann Vollzustand), `limit` (Standard 20, höchstens 100), `offset`, `depth` (`list` oder `full`).

Antwort `list`: `items: [{ id, name, kind, tags, dimensions, variants: [{ id, material, color, size, lowestPrice?, sources: n }], origin, revision }]` ohne Konturpunkte und Vorschau, dazu `total`. Antwort `full`: mit Kontur, Ausführungen vollständig (Preis, Bezugsquelle) und Mitgliedern bei Objekten. Die Vorschau der Kachel kommt nicht in die Antwort.

### get_preview

Eingabe: `project`, `layers` (Liste von Ebenen, Standard alle), `region` (`x`, `y`, `width`, `height` in mm, Standard Bauraum), `ids` (nur diese Teile).

Antwort: `svg` (Text, Frontansicht in Millimetern, Ebenen als Gruppen von hinten nach vorn, Farbe und Deckkraft der Fassung, vereinfacht auf unter 48 KiB), `bounds`, `items: [{ id, bbox }]`, `simplifiedTo` (Toleranz in mm). Kein Rasterbild (siehe `research.md` R7).

### run_checks

Eingabe: `project`, `kinds` (optional: Auswahl der Prüfungen). Antwort: `findings: [{ kind, severity, itemId, at: {x, y}, message }]` und `checked`. Severity `error` (verhindert die Fertigung) oder `hint`. Arten: `outside_bounds`, `sheet_format`, `loose_island`, `thin_web`, `invalid_contour`, `missing_variant_or_layer`, `overlap_same_depth` (hint), `size_not_offered`. Ein fehlerfreies Projekt liefert `findings: []`.

### describe_commands

Eingabe: `names` (optional). Antwort: `commands: [{ name, effect, actors, description, input }]` (`input` im Schema der Teilmenge), `templates: [{ id, description, parameters }]`, `placement` (Schema der Platzierungsangaben), `limits`. Das ist die Anleitung für `apply_commands`.

## Ändern

### apply_commands

Wirkungsart `change`.

Eingabe: `project` (optional wie oben, ungenutzt bei reinen Katalogbefehlen), `agent` (Pflicht, Name), `brief` (Pflicht, Auftrag in einem Satz), `commands` (Pflicht, Liste von `{ command, args }`, höchstens 200 Einträge), `maxDeviation` (optional, Genauigkeit in mm beim Umrechnen von Kurven, Standard 0,05).

Verhalten: Alle Befehle werden gegen den Zustand geprüft, den der Stapel selbst erzeugt (ein Befehl darf auf das Ergebnis des vorigen verweisen, über `ref`: `{ "ref": "#3.ids[0]" }`). Scheitert einer, ändert sich nichts. Trifft ein Befehl ein vom Nutzer gesperrtes Teil oder Objekt, scheitert der ganze Stapel mit `locked`. Befehle der Wirkungsart "zerstören" und Sperrbefehle sind hier nicht zulässig (`needs_destructive` beziehungsweise `unknown_command` mit Hinweis). Der Stapel ist **ein** Verlaufsschritt mit Urheber `agent`.

Antwort: `results: [{ command, ok, ids, summary }]` (`ids`: Kennungen der angelegten oder geänderten Elemente), `historySeq`, `changed` (Zahl der Zeilen).

### undo_redo

Wirkungsart `change`. Eingabe: `project`, `action` (`undo` oder `redo`), `steps` (Standard 1, höchstens 20). Antwort: `applied` (Schritte mit Beschreibung und Urheber), `canUndo`, `canRedo`. Stellt auch Schritte des Nutzers zurück (Verlauf gilt für das ganze Projekt, FR-048).

## Zerstören

### delete_items

Wirkungsart `destructive`. Der Vault fragt vor jedem Aufruf (FR-033, FR-067).

Eingabe: `agent`, `brief`, `items` (Liste von `{ kind, id }` mit `kind` aus `project`, `layer`, `part`, `object`, `template_instance`, `catalog_item`, `variant`, `source`, `material`, `color`), `options`: `deleteParts` (bei Ebene und Material), `moveToLayer` (Kennung), `detachParts` (bei Vorlageninstanz: Teile behalten statt löschen).

Antwort: wie `apply_commands`. Löschen von Ebene, Material oder Farbe mit Abhängigen scheitert mit `conflict` und nennt sie, solange keine Option sie auflöst. Gesperrte Elemente scheitern mit `locked`. Löschen eines Projekts verlangt `kind: project`, und der Verlauf geht mit verloren (ein Eintrag im Antworttext weist darauf hin).

## Was es absichtlich nicht gibt

- Kein Werkzeug zum **Sperren** oder Entsperren: nur der Nutzer sperrt (FR-039). Agenten lesen `locked`.
- Kein Werkzeug mit Zugangsdaten, Netzwerk oder Dateizugriff (FR-002, FR-066). Ein Test prüft, dass kein Schema und keine Beschreibung ein solches Feld enthält.
