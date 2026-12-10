# Vertrag: Befehle (Änderungen zu Spec 001)

Ergänzt [contracts/commands.md](../../001-studio-foundation/contracts/commands.md). Nur Neues und Geändertes. Eingaben im Schema der Teilmenge. Fehler nennen Ursache und gültige Werte (`validValues`). Jeder Befehl hat einen Weg in der Oberfläche (SC-005, `coverage.test.ts` mit `uiActions.ts`).

## Farben

| Befehl | Wirkung | Akteure | Änderung |
|---|---|---|---|
| color.create | change | both | neu: `texture?` (Aufzählung der Schlüssel aus `textures.ts`) |
| color.update | change | both | neu: `texture?`, `clearTexture?` (nicht zusammen). Erhöht die `revision` der Nutzer der Farbe, wenn `value`, `transparency` oder `texture` sich ändern, nicht bei `name` |
| color.delete | destructive | both | weist ab, solange die Farbe in `catalog_variant_colors`, in `color_id` einer Ausführung, einem Objektteil oder als Farbe eines Materials steht; nennt sie |

Fehler: unbekannte Textur → `invalid_input`, `path: args.texture`, `validValues`: alle Schlüssel.

## Ausführungen

| Befehl | Wirkung | Akteure | Änderung |
|---|---|---|---|
| variant.create | change | both | neu: `colors?` (Liste von Farb-Kennungen, Reihenfolge zählt, höchstens einmal je Farbe). `color` (eine Farbe) gilt weiter und heißt `colors: [color]`; beide zusammen sind ein Fehler |
| variant.update | change | both | neu: `colors?` ersetzt die Liste. `color` und `clearColor` gelten weiter (`clearColor` = leere Liste). Entfernte Farben, die ein Objektteil festhält, weisen den Befehl ab und nennen die Objekte |
| variant.add_color | change | both | neu. `id` (Ausführung), `color`. Hängt die Farbe hinten an; steht sie schon da, geschieht nichts, kein Fehler |
| variant.remove_color | change | both | neu. `id`, `color`. Abgewiesen, wenn ein Objektteil sie festhält. Entfernt sie die erste Farbe, rückt die nächste auf |

`add_color` und `remove_color` sind die Wege der Chips in der Oberfläche. Wegen des Zusammenführens zweier Geräte ändern sie eine Zeile statt der ganzen Liste.

## Platzieren und Wechseln

| Befehl | Wirkung | Akteure | Änderung |
|---|---|---|---|
| part.place | change | both | neu: `color?`. Ohne Angabe die erste Farbe der Ausführung. Eine Farbe, die sie nicht führt → `invalid_input`, `path: args.color`, `validValues`: ihre Farben |
| part.update | change | both | neu: `color?`. Mit `variant`: Farbe aus der neuen Ausführung. Ohne `color` bei neuem `variant`: bleibt, wenn die neue Ausführung sie führt, sonst die erste. Allein: stellt die Farbe um, ein Schritt |
| part.replace | change | both | neu: `color?`, Regeln wie `part.update` |
| part.refresh | change | both | unverändert in der Wirkung. Behält die Farbe des Teils, wenn die Ausführung sie führt, sonst die erste |

## Katalog

| Befehl | Wirkung | Akteure | Änderung |
|---|---|---|---|
| catalog.create_part | change | both | `variant` nimmt `colors?` wie `variant.create` |
| catalog.promote | change | both | die Ausführung des neuen Katalogteils führt die Farbe des Teils |
| catalog.create_object | change | both | je Teil in `members`: neu `color?` (muss in der Farbliste der Ausführung stehen, sonst `invalid_input` mit den gültigen). Ohne Angabe die erste |
| catalog.update_object | change | both | wie `create_object` für geänderte `members` |
| object.place | change | both | jedes Teil bekommt die Farbe seines Objektteils; keine Rückfrage |
| material.update | change | both | ändert sich `color`, steigt die `revision` der Katalogteile, deren Ausführungen ohne eigene Farbe das Material nutzen |

## Lesewerkzeuge

| Werkzeug | Änderung |
|---|---|
| search_catalog | `color` trifft, wenn irgendeine Farbe irgendeiner Ausführung passt. Die Ausführungen nennen `colors: [{ id, name, value, texture }]` statt einer Farbe |
| read_project | `color` der Teile nennt zusätzlich `texture` |
| get_preview | Zeichnet Muster als `<pattern>` in `<defs>`. Reicht die Größe nicht, vereinfacht sie wie bisher, verzichtet danach auf Muster und sagt es: `textures: "dropped"`. Sonst `textures: "kept"` |
| describe_commands | nennt die gültigen Texturen (Aufzählung im Schema von `color.create/update`) mit Namen in beiden Sprachen |
| run_checks | neuer Hinweis `color_not_offered` (Stufe Hinweis): "Die Farbe des Teils wird von seiner Ausführung nicht mehr angeboten" |

## Rückwärtsverträglichkeit

- Alle neuen Felder sind optional. Ein Aufruf nach dem Vertrag von Spec 001 verhält sich wie vorher, außer dass eine Farbänderung künftig die `revision` erhöht (research R4).
- `get_preview` ohne `textures` in der Antwort entspricht dem alten Verhalten für Projekte ohne Texturen.
