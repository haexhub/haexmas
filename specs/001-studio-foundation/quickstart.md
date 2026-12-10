# Quickstart: haex-mas, Fundament

Wie man prüft, dass die Erweiterung von Anfang bis Ende trägt. Befehlsschemas stehen in `contracts/`, Tabellen in `data-model.md`. Dieser Text enthält keine Umsetzung.

## Voraussetzungen

- Nix mit Flakes. Der Rechner hat weder Node noch pnpm, die Entwicklungsumgebung kommt aus `flake.nix` (Aufgabe T001).
- Ein laufender haex-vault mit Spec 018 (Werkzeuge von Erweiterungen) und die `haex`-Kommandozeile für `haex sign`. Im Vault muss der Entwicklermodus an sein.
- Für Szenario 6 zwei Geräte oder zwei Vaults desselben Nutzers mit eingerichtetem Abgleich.

## Einrichten

```text
nix develop                 # Umgebung mit Node und pnpm
pnpm install
pnpm check                  # Typen, Lint, DESIGN-Prüfung und alle Tests (siehe plan.md, Constitution Check)
pnpm ext:dev                # Nuxt auf dem Port aus haextension.config.json (4013); im Vault den Projektordner als Entwicklungsversion laden
```

Erwartet: `pnpm check` ist grün, die geladene Entwicklungsversion öffnet das Editorfenster im Vault, und der Vault zeigt beim Installieren die neun Werkzeuge mit ihrer Wirkungsart (FR-001).

## Szenarien

Jedes Szenario gehört zu einer User Story und benennt, was zu sehen sein muss. Die automatisierten Varianten liegen als Tests neben dem Code (Unit und Integration gegen eine Test-Datenbank), die Szenarien 5 bis 7 laufen von Hand im Vault.

### 1. Katalogteil entsteht und wird eingesetzt (Story 1)

1. Im Katalog ein Rechteck konstruieren, Tags "Baum" und "Tanne" vergeben, eine Ausführung anlegen (Birkensperrholz natur, frei skalierbar 20 bis 300 mm, zwei Bezugsquellen mit Link, 1,20 EUR und 1,05 EUR).
2. Eine zweite Ausführung in Acryl grün mit drei festen Größen anlegen, eine neue Farbe dafür definieren.
3. Im Editor ein Projekt anlegen, das Teil aus dem Katalogbereich ins Werk ziehen, die Acryl-Ausführung wählen.

Erwartet: Das Teil erscheint in der grünen Farbe der Ausführung, beim Skalieren bietet der Editor nur die drei festen Größen an, die Suche nach "tanne" und nach den Tags "baum" und "tanne" findet es (Groß- und Kleinschreibung egal). Ein Katalogteil ohne Ausführung lässt sich nicht einsetzen und nennt die Ursache.

### 2. Der Agent baut einen Entwurf (Story 2, SC-001)

Mit einem Agenten, der nur die neun Werkzeuge kennt: `describe_commands` lesen, dann in **einem** `apply_commands`-Stapel eine Vorlageninstanz Schwibbogen (600 × 400 mm), drei Materialien, drei Ebenen, mindestens zwölf Katalogteile mit Ausführungen und deren Teile anlegen. Danach `get_preview` und `run_checks`.

Erwartet: Alles erscheint in der Ansicht innerhalb einer Sekunde ohne Mausaktion (SC-002), ein einziges Rückgängig nimmt den ganzen Stapel zurück, ein Stapel mit einem ungültigen Befehl ändert nichts und nennt Ursache und gültige Werte.

### 3. Handarbeit und Sperre (Story 3, SC-004)

Alle Aktionen der Geschichte 3 nur mit Maus und Tastatur: Auswählen, Ziehen, Skalieren, Drehen, Einrasten, Pfeiltasten, Eigenschaftsfelder, SVG-Datei auf das Fenster ziehen (erst Katalogteil, dann eingesetzt), Löschen, Duplizieren. Ein vom Agenten angelegtes Teil bearbeiten. Ein Teil sperren, dann denselben Teil über `apply_commands` ändern.

Erwartet: Alles geht ohne Befehlseingabe. Der Stapel scheitert mit `locked`, und der Nutzer kann das gesperrte Teil weiter von Hand ändern.

### 4. Objekte (Story 4, SC-012, SC-013)

Vier Teile auf drei Ebenen zu einem Objekt "Laterne" zusammenfassen, auf 150 % skalieren, drehen, spiegeln, ins Katalogobjekt übernehmen und an anderer Stelle neu einsetzen.

Erwartet: Fußpunkt bleibt auf 0,01 mm an derselben Stelle, Auflösen lässt alle Teile, wie sie waren, und zwanzig einzeln gestellte Objekte lassen die Gesamttiefe unverändert.

### 5. Prüfungen (Story 5, SC-006)

Das Fixture-Projekt `tests/fixtures/projects/known-errors.json` laden (Teil außerhalb, lose Insel, zu dünner Steg, Teil ohne Ausführung, Plattenformat, Größe nicht angeboten, Überlappung).

Erwartet: `run_checks` meldet jeden eingebauten Fehler mit Teil und Stelle, das Fixture `clean` meldet nichts. Ein Klick auf einen Befund springt zum Teil.

Über MCP lässt sich das Fixture nicht laden (`project.create_example` kennt nur `schwibbogen` und `stern`). Dort baut man die Fehlerarten per Befehl nach: Teil außerhalb des Bauraums, Teil mit loser Insel (Ring in einem Loch), Teil mit zu dünnem Steg, Teil größer als das Plattenformat. `invalid_contour` lehnt schon der Befehl ab, `missing_variant_or_layer` lässt sich per Befehl nicht erzeugen. Das Fixture selbst prüfen die automatischen Tests (`app/lib/checks/run.test.ts`).

### 6. Abgleich über Geräte (Story 7, SC-010)

Auf Gerät A Katalog (mit Tags, Farben, Materialien) und zwei Projekte anlegen, auf Gerät B nach dem Abgleich öffnen. Gleichzeitig auf A ein Teil verschieben und auf B dasselbe Teil umfärben (andere Ausführung).

Erwartet: Alles ist auf B gleich, und beide Änderungen bleiben (Zusammenführung je Spalte).

### 7. Katalog ändern, Projekt bleibt (FR-025)

Ein eingesetztes Katalogteil im Katalog ändern (Kontur ersetzen), dann das Projekt öffnen.

Erwartet: Das Teil im Projekt ist unverändert und trägt den Hinweis "Katalog ist neuer". Nach "Aktualisieren" gilt die neue Kontur, Position und Skalierung von Hand bleiben. Ein Katalogteil löschen: das Projekt bleibt unverändert, der Verweis zeigt "im Katalog gelöscht".

## Messungen (Erfolgskriterien)

Die Zahlen aus der Spec werden mit Tests an Fixtures geprüft, nicht von Hand geschätzt:

- Ziehen, Skalieren, Drehen in einem Projekt mit 200 Teilen zu je 500 Punkten unter 100 ms je Bild, Ansicht nach Einzeländerung unter 1 s, Übersicht unter 2 s (SC-005, SC-009), Katalogsuche mit 500 Einträgen unter 1 s (SC-021).
- Rückgängig stellt nach beliebig vielen Änderungen den früheren Zustand zeilengleich her (SC-008).
- Deutsch und Englisch haben dieselben Textschlüssel (SC-016), kein Schema und keine Tabelle hat ein Feld für Zugangsdaten (SC-014).
- Die Abdeckung von Befehlen und Bedienaktionen hat nur die erlaubten Lücken (SC-003).
