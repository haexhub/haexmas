# Abnahme Spec 001 (T082): Zwischenstand

Stand: 2026-12-10. Geprüft im laufenden haex-vault (Entwicklungsversion von haex-mas, Port 4013) durch Claude über MCP (HTTP-Weg, Registrierung im Profil "Abnahme haex-mas"). Alles, was Maus, Tastatur, ein zweites Gerät oder Menschen braucht, ist nicht geprüft und unten aufgelistet. T082 bleibt damit **offen**.

Testdaten tragen "Abnahme" im Namen oder den Tag `abnahme`. Beispielprojekt und Katalog-Beispiele wurden nicht verändert.

## Automatisch

| Prüfung | Ergebnis |
| --- | --- |
| `pnpm check` (Typen, Lint, DESIGN-Prüfung, Tests) | grün: 241 Dateien ohne Fund, 84 Testdateien, 694 Tests |

## Szenarien

| Szenario | Ergebnis | Anmerkung |
| --- | --- | --- |
| 1 Katalogteil entsteht und wird eingesetzt | bestanden (A2 geklärt) | Tags, zwei Ausführungen (frei 20 bis 300 mm mit zwei Quellen, niedrigster Preis 1,05 EUR; Acryl grün mit drei festen Größen, neue Farbe), Suche "tanne" und Tags "baum", "tanne" in Kleinschreibung finden das Teil. Das Teil erscheint in der Farbe der Ausführung. Ein Teil ohne Ausführung wird mit Ursache abgelehnt. Nicht geprüft: Skalieren im Editor (nur die drei festen Größen angeboten) |
| 2 Der Agent baut einen Entwurf (SC-001) | bestanden (A1 geklärt) | Ein Stapel, 28 Befehle: Vorlage Schwibbogen 600 × 400, drei Ebenen, drei Materialien, zwölf Katalogteile mit Teilen, danach `get_preview` und `run_checks`. Ein Stapel mit einem ungültigen Befehl ändert nichts und nennt Stelle und gültigen Bereich. Rückgängig und Wiederholen nehmen einen Stapel als einen Schritt zurück. Nicht geprüft: SC-002 (Anzeige unter einer Sekunde ohne Mausaktion) |
| 3 Handarbeit und Sperre | nicht geprüft | braucht Maus und Tastatur. Die Sperre gegen Agenten (`locked`) ist über MCP nicht ausgelöst worden |
| 4 Objekte (SC-012, SC-013) | bestanden (B3 geklärt) | Vier Teile auf drei Ebenen zu "Laterne": 150 %, 30° Drehung, Spiegelung. Fußpunkt bleibt auf 0,01 mm (209,99 / 50, nachgerechnet an den Ecken des Hauses). Ins Katalogobjekt übernommen und neu eingesetzt. Auflösen lässt alle vier Teile mit identischen Konturpunkten zurück. 22 Objekte à 4 Teile lassen die Gesamttiefe bei 10 mm (SC-013). Nicht geprüft: die Handgriffe im Editor |
| 5 Prüfungen (SC-006) | bestanden (A4 geklärt) | Das Fixture ließ sich nicht laden, die Fehlerarten wurden nachgebaut. `run_checks` meldet jeden mit Teil und Stelle: außerhalb (15 mm über dem Bauraum), Plattenformat, lose Insel, zu dünner Steg (zwei Stellen), Überlappung, Größe nicht angeboten. Das Projekt "Abnahme SC-001" meldet nach den Korrekturen nichts (ersetzt das Fixture `clean`). Nicht geprüft: Klick auf einen Befund springt zum Teil |
| 6 Abgleich über Geräte (SC-010) | nicht geprüft | braucht zwei Geräte |
| 7 Katalog ändern, Projekt bleibt (FR-025) | zur Hälfte bestanden | Kontur im Katalog ersetzt: das Teil im Projekt bleibt unverändert und trägt `katalogNeuer`. Nach `part.refresh` gilt die neue Kontur (Revision 2), Position und Größe bleiben. Offen: Katalogteil löschen, Verweis "im Katalog gelöscht" (`delete_items` fragt im Vault bei jedem Aufruf) |

## Erfolgskriterien, die über MCP geprüft wurden

| Kriterium | Ergebnis |
| --- | --- |
| SC-001 Beispielentwurf nur durch Befehle: drei Materialien, drei Ebenen, mindestens zwölf Teile | erfüllt (12 Katalogteile, 15 Teile mit den drei Bogenlagen) |
| SC-007 je ein eingebauter Fehler jeder Art, zehn Läufe | ein Lauf, jeder nachgebaute Fehler gefunden. `missing_variant_or_layer` ließ sich per Befehl nicht erzeugen. `invalid_contour` wird schon beim Anlegen abgelehnt ("Ring 0 crosses itself at (20.00, 20.00)"). Zehn Läufe nicht gemacht (die Prüfung ist deterministisch) |
| SC-013 zwanzig einzeln gestellte Objekte lassen die Gesamttiefe unverändert | erfüllt (10 mm vor und nach) |
| SC-021 zehn Aufträge, bei denen der Agent ein Teil über Tags findet | 10 von 10 |

## Abweichungen und Beobachtungen

Alle Punkte sind geklärt. Keiner war ein Fehler im Verhalten, zwei waren falsche Beschreibungen im Werkzeug, drei fehlten in der Spec.

- **A1 Stapel, der das Projekt anlegt, hat keinen Verlauf.** Ein Rückgängig auf dem Projekt antwortet "Nothing to undo". Nachgeprüft: Ein Stapel mit Farbe, Katalogteil und Platzierung wird mit einem Rückgängig vollständig zurückgenommen, auch die vault-weiten Teile. Nur das Anlegen des Projekts selbst steht nicht im Verlauf, denn der Verlauf hängt am Projekt. Entscheidung: so lassen, in FR-035 festgehalten.
- **A2 Nicht angebotene Größe wird beim Einsetzen angenommen.** Das ist Vertrag (`contracts/commands.md`, FR-026): Der Befehl gilt trotzdem, `run_checks` meldet `size_not_offered`. Falsch war die Beschreibung von `size` ("one of the offered sizes"). Sie sagt jetzt, dass eine andere Größe angenommen und gemeldet wird. Ein Test hält das Annehmen fest.
- **A3 Regelmäßige Polygone.** Ein Polygon ist in die Ellipse aus Breite und Höhe einbeschrieben, ein Dreieck mit 30 × 55 mm wird also 26 × 41,25 mm. Das ist so gewollt (Kommentar in `shapes.ts`), sonst wäre ein Sechseck mit 20 × 20 mm nicht regelmäßig. Beschreibung und Vertrag sagen es jetzt, ein Test hält die Zahlen fest.
- **A4 Das Fixture `known-errors.json` lässt sich über MCP nicht laden.** `project.create_example` kennt nur `schwibbogen` und `stern`. Szenario 5 wurde mit nachgebauten Fehlern geprüft. Das Fixture selbst und `missing_variant_or_layer` prüfen die automatischen Tests (`app/lib/checks/run.test.ts`, `misc.test.ts`). Das Quickstart nennt den MCP-Weg jetzt.
- **B1** `read_project` mit `ids` und `depth: overview` ignoriert `ids`; `ids` gilt nur mit `depth: full`. Die Beschreibung sagt das ("With full: only these parts"), ist aber leicht zu übersehen.
- **B2** Ein Stapel, der gegen eine Regel verstößt, wird komplett zurückgenommen (bestätigt an einem ungültigen Stapel und an `object.place` auf der falschen Basisebene). Die Meldung bei der Ebene nennt nur "needs layers from 0 to 2 around …", nicht, welche Ebene stattdessen gültig wäre.
- **B3** Ein ins Katalogobjekt übernommenes Objekt trägt die Grundanordnung der Teile, nicht die Skalierung, Drehung und Spiegelung der Instanz. Das ist jetzt in FR-028 festgehalten.

## Offen (nur von Hand oder mit Menschen)

- Szenario 3 vollständig (Auswählen, Ziehen, Skalieren, Drehen, Einrasten, Pfeiltasten, Eigenschaftsfelder, SVG auf das Fenster ziehen, Löschen, Duplizieren, Sperre).
- Szenario 6 und SC-010 (zwei Geräte).
- SC-002 (Anzeige unter einer Sekunde), SC-017 (fünf Testpersonen, 15 Minuten).
- Handgriffe in Szenario 1, 4 und 5: Skalieren im Editor mit festen Größen, Klick auf einen Befund.
- Löschen eines Katalogteils (Szenario 7, zweite Hälfte).

## Testdaten im Vault (zum Aufräumen)

Projekte: "Abnahme SC-001", "Abnahme Szenario 4", "Abnahme Szenario 5". Farben: "Abnahme Tannengrün", "Abnahme Acrylgrün". Material: "Abnahme Platte 100x100". Katalog: alle Teile mit dem Tag `abnahme`, außerdem "Abnahme Rechteck S1" (Tags Baum, Tanne) und das Katalogobjekt "Abnahme Laterne". Das Löschen geht nur über `delete_items`, und der Vault fragt dabei bei jedem Aufruf.
