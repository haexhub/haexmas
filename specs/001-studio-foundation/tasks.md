---

description: "Aufgabenliste für haex-mas, Fundament"
---

# Tasks: haex-mas, Fundament

**Input**: Entwurfsunterlagen in `specs/001-studio-foundation/`

**Voraussetzungen**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Die Spec verlangt kein Test-First, die Konstitution verlangt aber Tests zu jedem Verhalten und getrennte Testdateien. Deshalb steht zu jeder Logik-Aufgabe die Testdatei (`*.test.ts` neben dem Modul) in derselben Aufgabe. Fixtures liegen in `tests/fixtures/`.

**Organisation**: Gruppiert nach User Story. Die Nummern der Stories entsprechen der Spec (US1 Katalog, US2 Agent, US3 Handarbeit, US4 Objekte, US5 Prüfungen, US6 Materialien und Dicken, US7 Projekte und Geräte).

## Format: `[ID] [P?] [Story] Beschreibung`

- **[P]**: kann parallel laufen (andere Dateien, keine offene Abhängigkeit)
- **[Story]**: zu welcher User Story die Aufgabe gehört
- Alle Pfade sind relativ zum Repository-Wurzelverzeichnis (Arbeitsverzeichnis `.worktrees/<branch>`)
- Regeln aus der Konstitution: Dateien höchstens etwa 500 Zeilen, Tests in getrennten Dateien, keine lokalen absoluten Pfade, keine Hinweise auf Agenten in Commits, Quelltext oder Dokumenten, Conventional Commits, `schwibbogen/` nicht berühren

## Phase 1: Setup

**Zweck**: Projektgerüst und Werkzeugkette

- [X] T001 `flake.nix` mit Entwicklungsumgebung (Node, pnpm, `haex`-Kommandozeile falls in nixpkgs, sonst Hinweis in `README.md`) nach dem Muster von `flake.nix` im Repository `haextension`; keine absoluten Pfade, `nix develop` muss `node --version` und `pnpm --version` liefern
- [X] T002 `package.json` mit Abhängigkeiten aus plan.md (`nuxt` ^4.2, `vue`, `@haex-space/vault-sdk` ^6, `@haex-space/ui` ^0.4, `drizzle-orm`, `pinia`, `@pinia/nuxt`, `@nuxtjs/i18n`, `@vueuse/core`, `immer` ^11, `clipper2-wasm` ^0.4, `svgpath` ^2, `@lucide/vue`, `reka-ui`, `vue-sonner`) und Dev-Abhängigkeiten (`drizzle-kit`, `vitest`, `sql.js` für Datenbanktests, `eslint`, `typescript`, `vue-tsc`); Skripte `dev`, `build` (`nuxt build --preset static`), `test`, `typecheck`, `lint`, `check:design`, `check` (alles zusammen), `ext:dev` (`haex dev`), `package` (`haex sign`)
- [X] T003 [P] `nuxt.config.ts` (`extends: ["@haex-space/ui"]`, `ssr: false`, i18n mit `de` und `en`), `tsconfig.json` im strikten Modus, `vitest.config.ts`, `drizzle.config.ts`, `eslint.config.js`, `haextension.config.json` (Port, `distDir: dist`), `.gitignore` um `node_modules`, `.nuxt`, `.output`, `dist` ergänzen
- [X] T004 `haextension/manifest.json` mit `permissions` ohne jeden Eintrag (`database`, `filesystem`, `shell`, `http` je `[]`, FR-002), `singleInstance`, `i18n` für Name und Beschreibung auf Deutsch und Englisch, `migrationsDir`, leeres `tools` (wird in US2 gefüllt); Schlüssel und Signatur über die `haex`-Kommandozeile erzeugen, den privaten Schlüssel nie committen
- [X] T005 [P] `design-check.config.json` mit den zwei Ausnahmen aus `DESIGN.md` Abschnitt 8 (Farbwerte aus den Daten in `app/components/studio/StudioCanvas.vue`, `ColorSwatch.vue`, Katalogkacheln; Höchstbreite in `app/layouts/editor.vue` und `app/layouts/catalog.vue`), je mit Pfad, Regeln und Grund (die Ausnahmen werden erst eingetragen, wenn die Dateien existieren, denn `check:design` meldet einen Pfad ohne Datei als Fehler: sie gehören zu T035, T036, T047 und T048; bis dahin steht `exceptions` leer in der Datei); dazu `DESIGN.md` Abschnitt 4 um die Zeilen `ShapeBuilder` und `MaterialManager` ergänzen (stehen schon im Plan, Abschnitt "UI Building Blocks")
- [X] T006 [P] `app/app.vue` mit `NuxtLayout` und `NuxtPage`, `app/i18n/locales/de.json` und `en.json` mit den ersten Schlüsseln, `app/i18n/locales.test.ts` (beide Dateien haben dieselben Schlüssel, SC-016)
- [X] T007 [P] Ordner `tests/fixtures/svg/` und `tests/fixtures/projects/` je mit einer leeren `.gitkeep` anlegen, damit spätere Aufgaben Fixtures ablegen können

---

## Phase 2: Fundament (blockiert alle User Stories)

**Zweck**: Dokumentmodell, Befehls-Kern, Verlauf, Speicher, Geometrie, Werkzeug-Gerüst. **Keine Story kann vorher beginnen.**

### Dokument und Speicher

- [X] T008 Typen der Zeilen in `app/lib/document/types.ts` nach `data-model.md`: `Color`, `Material`, `CatalogItem`, `CatalogVariant`, `VariantSource`, `CatalogItemTag`, `CatalogObjectMember`, `Project`, `Layer`, `TemplateInstance`, `PartObject`, `Part`, `HistoryEntry`, dazu `Kontur`, `Fassung`, `Herkunft`; das Dokumentabbild als `{ [tabelle]: { [id]: Zeile } }` aus einfachen Objekten
- [X] T009 [P] Tiefenberechnung in `app/lib/document/depth.ts` (`depthOf(layers)`: Tiefenposition je Ebene aus Dicken und Abständen, Gesamttiefe inklusive Teilen mit Tiefenversatz, FR-012) mit `app/lib/document/depth.test.ts` (Ebenen 6, 4, 3 mm ohne Abstand ergeben 0, 6, 10 und Gesamttiefe 13; mit 5 mm Abstand vor der zweiten 0, 11, 15 und 18)
- [X] T010 Tabellen in `app/database/schemas/index.ts` über `getTableName(publicKey, paketname, name)` wie in `haex-draw`: `colors`, `materials`, `catalog_items`, `catalog_item_tags`, `catalog_variants`, `variant_sources`, `catalog_object_members`, `projects`, `layers`, `template_instances`, `objects`, `parts`, `history` mit allen Spalten und Regeln aus `data-model.md` (zum Beispiel "thickness größer als 0", "(item_id, tag_key) eindeutig", "currency Pflicht, wenn price_minor gesetzt ist"); Migration mit `drizzle-kit generate` nach `app/database/migrations/`; Test `app/database/schemas/schema.test.ts`, dass keine Spalte und keine Tabelle `password`, `secret`, `token`, `credential` oder `apikey` im Namen trägt (SC-014)
- [X] T011 [P] Vault-Store `app/stores/haexvault.ts` nach dem Muster von `app/stores/haexvault.ts` in `haextension/apps/haex-draw` (Migrationen über `import.meta.glob`, `registerMigrationsAsync`, `initializeDatabase`, Design und Sprache vom Vault übernehmen), Namen auf `haex-mas` ändern
- [X] T012 Testdatenbank in `tests/helpers/testDb.ts` (drizzle auf `sql.js`, spielt die Migrationen aus `app/database/migrations/` ein) für alle Integrationstests
- [X] T013 Dokumentspeicher in `app/lib/document/store.ts`: lädt ein Projekt und den Katalog als Dokumentabbild, schreibt Patches von Immer (`[tabelle, id, spalte]`) als Spaltenänderungen in **einer** Transaktion, serialisiert alle Schreibzugriffe über eine Warteschlange (Oberfläche und Werkzeugaufruf laufen im selben Bundle); mit `app/lib/document/store.test.ts` gegen die Testdatenbank (Zeilen anlegen, ändern, löschen; zwei gleichzeitige Schreibaufrufe laufen nacheinander)

### Befehls-Kern und Verlauf

- [X] T014 Prüfer für die Schema-Teilmenge in `app/lib/commands/schema.ts` (`type`, `description`, `properties`, `required`, `items`, `enum`; Fehler mit `path`, Ursache und `validValues`, FR-034) mit `app/lib/commands/schema.test.ts` (fehlendes Pflichtfeld, falscher Typ, Wert außerhalb der Aufzählung, verschachtelte Listen)
- [X] T015 Registratur in `app/lib/commands/registry.ts`: Befehlsbeschreibung (`name` im Format `gruppe.aktion`, `effect` read/change/destructive, `actors` both/user/agent, `input` in der Teilmenge, `run(draft, args, ctx)`), `register`, `get`, `describeAll`; mit `app/lib/commands/registry.test.ts` (doppelter Name wird abgewiesen, jede Beschreibung besteht den Prüfer aus T014)
- [X] T016 Stapel in `app/lib/commands/applyBatch.ts`: ein Stapel ist alles oder nichts und **ein** Verlaufsschritt; `produceWithPatches` von `immer` über das Dokumentabbild; Verweise `{ "ref": "#3.ids[0]" }` auf Ergebnisse früherer Befehle; Sperren (`locked`) aller betroffenen Teile und Objekte **vor** der ersten Änderung prüfen und mit Fehlercode `locked` und der Kennung abweisen; Befehle mit Wirkungsart `destructive` oder Akteur `user` für Agenten mit `needs_destructive` beziehungsweise `unknown_command` (mit Hinweis, wie in `contracts/tools.md`) abweisen; Fehlerform nach `contracts/tools.md` (Codes `invalid_input`, `unknown_command`, `not_found`, `locked`, `needs_destructive`, `conflict`, `invalid_contour`); mit `app/lib/commands/applyBatch.test.ts`
- [X] T017 Verlauf in `app/lib/history/history.ts`: Patches und Gegenpatches als `HistoryEntry` (Urheber `user`, `agent` oder `template`, Name, Auftrag, Beschreibung, Zeit, `seq` fortlaufend je Projekt, `undone`), Rückgängig und Wiederholen, ein neuer Schritt entfernt alle zurückgenommenen Einträge, Kürzung auf mindestens die letzten 200 Schritte; mit `app/lib/history/history.test.ts` (nach beliebig vielen Änderungen und ebenso vielen Rückgängig-Schritten ist das Dokumentabbild gleich dem früheren, SC-008, mit festem Zufallswert)
- [X] T018 Befehle `history.undo` und `history.redo` in `app/lib/commands/handlers/history.ts` (Wirkungsart change, Akteur both, `steps` Standard 1) und Verbindung von `applyBatch` mit dem Verlauf und dem Dokumentspeicher in `app/lib/commands/run.ts` (ein Aufruf: prüfen, ausführen, Verlaufseintrag schreiben, Patches speichern); `app/lib/commands/run.test.ts` gegen die Testdatenbank

### Geometrie

- [X] T019 [P] Kontur in `app/lib/geometry/contour.ts`: Ringe in Millimetern, Gerade-Ungerade-Füllregel, Prüfung "mindestens 3 Punkte, keine Selbstüberschneidung, Fläche größer als 0", Schließen offener Pfade mit Vermerk, Begrenzungsrahmen, Fläche, Punkt im Ring, Maße; mit `app/lib/geometry/contour.test.ts`
- [X] T020 [P] Kurvenglättung in `app/lib/geometry/flatten.ts` (Strecken aus Linie, Quadrat- und Kubikkurve mit Abweichung in mm, Standard 0,05, FR-037) mit `app/lib/geometry/flatten.test.ts` (Abweichung des Ergebnisses von der Kurve liegt unter dem Wert)
- [X] T021 SVG einlesen in `app/lib/svg/parseSvg.ts`: `svgpath` normalisiert (absolut, Bögen zu Kurven, Transformationen), `rect`, `circle`, `ellipse`, `polygon`, `polyline` werden wie in `useSvgImport.ts` von `haex-draw` zu Pfaden, `viewBox` und y-Achse werden nach "Ursprung links unten, y nach oben" umgerechnet, Teilpfade werden zu Ringen, mehrere Teilpfade ergeben Umrandung und Löcher, Größenwarnung vor dem Anlegen bei sehr großen Dateien, ungültige Dateien melden, was nicht lesbar ist; mit `app/lib/svg/parseSvg.test.ts` und Fixtures in `tests/fixtures/svg/` (Rechteck, Kreis, Pfad mit Loch, Pfad mit Kurven, kaputte Datei, riesige Datei)
- [X] T022 Schnittstelle zur Geometrie-Bibliothek in `app/lib/geometry/clipperAdapter.ts` (Doppelte Genauigkeit mit drei Nachkommastellen, `initGeometry()` vor erster Nutzung, `difference`, `intersection`, `offset`, Verschachtelungsbaum der Ringe) mit `app/lib/geometry/clipperAdapter.test.ts` als **Prüfstand** für alle Fehlerarten aus `spec.md` (Teil außerhalb eines Rechtecks, lose Insel, dünner Steg, Überlappung) mit Fixtures; `clipper2-js` fiel am Prüfstand durch und wurde durch `clipper2-wasm` ersetzt (vermerkt in `research.md` R6)

### Ansicht, Werkzeuge, Vergleich

- [X] T023 [P] Szene in `app/lib/render/scene.ts` (aus Dokumentabbild: sichtbare Teile von hinten nach vorn nach Tiefenposition, Farbe und Deckkraft aus der Fassung, Deckkraft je Stufe `opaque`, `translucent`, `clear` als Konstante) mit `app/lib/render/scene.test.ts`
- [X] T024 [P] Vergleich der Ansicht als zeitlich begrenzte Aufgabe (etwa ein halber Tag): Wegwerf-Prototypen in `spikes/canvas/` (eigene SVG-Ansicht und `konva` mit `vue-konva`) für die fünf Bedienungen aus `research.md` R14 (Klick auf Teil mit Löchern, Skalieren und Drehen um den Ankerpunkt, Einrasten mit Hilfslinien, 200 Teile mit je 500 Punkten unter 100 ms beim Ziehen, Tastaturbedienung); Messwerte und **Entscheidung** als neuer Absatz in `research.md` R14, `plan.md` (Abhängigkeiten, Zeile `StudioCanvas`) anpassen, danach `spikes/` löschen; keine Aufgabe, die `StudioCanvas` baut, beginnt vorher
- [X] T025 Gerüst der Werkzeuge in `app/tools/context.ts` und `app/tools/index.ts` (`createTools(deps)` nach `app/tools/index.ts` in `haex-mail`, Antwortform und Fehlerform aus `contracts/tools.md`, Anmeldung über `client.tools.register`), dazu `app/tools/manifest.test.ts` (Manifest und Funktionen haben dieselben Namen, Format wie in der Spec 018 des Vaults: Name `[a-z][a-z0-9_]{0,31}`, höchstens 32, Schema nur aus der Teilmenge, 1 bis 10 Beispielsätze je Sprache, Wirkungsart stimmt mit der Tabelle in `contracts/tools.md`, und `permissions` enthält keinen Eintrag unter `database`, `filesystem`, `shell` und `http`, FR-002, SC-014) und `app/tools/noSecrets.test.ts` (kein Schema, keine Beschreibung und kein Beispiel enthält ein Feld oder Wort für Zugangsdaten, FR-066)
- [X] T026 Projekt- und Ebenenbefehle in `app/lib/commands/handlers/project.ts` und `layer.ts`: `project.create` (`name` nicht leer, Standard `min_web` 1,5), `project.open`, `project.rename`, `project.set_bounds`, `project.set_settings`, `project.delete` (destructive, der Verlauf geht mit verloren, Hinweis in der Antwort), `layer.create` (`thickness` größer als 0, Standard 4 mm, `gap` nicht negativ), `layer.update`, `layer.reorder`, `layer.delete` (destructive, Optionen `deleteParts` oder `moveToLayer`, sonst Fehler `conflict` mit den Teilen auf der Ebene, FR-032); mit Tests daneben

**Kontrollpunkt**: Befehle laufen als Stapel gegen eine Testdatenbank, Rückgängig stellt exakt her, SVG wird zu Konturen, der Prüfstand der Geometrie ist grün, die Entscheidung zur Ansicht steht.

---

## Phase 3: User Story 1 - Teile entstehen im Katalog und werden im Editor eingesetzt (Priorität: P1)

**Ziel**: Teile entstehen im Katalog (per Agent-Befehl, Konstruktion von Hand, Import), haben Ausführungen und Tags, sind durchsuchbar und lassen sich in ein Projekt einsetzen.

**Unabhängiger Test**: Ein Katalogteil mit drei Ausführungen wird allein mit Befehlen und allein von Hand angelegt, mit Tags versehen, über Tags gefunden und eingesetzt (Szenario 1 aus `quickstart.md`).

### Logik und Befehle

- [X] T027 [P] [US1] Farben und Materialien in `app/lib/commands/handlers/color.ts` und `material.ts` mit Tests daneben: `color.create` (`name` nicht leer und je Vault eindeutig ohne Beachtung der Groß- und Kleinschreibung, `value` als `#rrggbb`, `transparency` aus `opaque`, `translucent`, `clear`), `color.update`, `color.delete` (abgewiesen mit `conflict` und Liste der Ausführungen und Materialien, die sie nutzen), `material.create` (`color_id` Pflicht, `default_thickness` größer als 0, `sheet_width` und `sheet_height` beide oder keine, `min_web` größer als 0), `material.update`, `material.delete` (gleiche Regel)
- [X] T028 [P] [US1] Mitgelieferte Materialien und Farben in `app/lib/catalog/defaults.ts` (Sperrholz, Vollholz, Acryl klar und opal, Pappe, Filz, Metallblech; zugehörige Farben als Vorschläge, FR-010) und Befehl `catalog.seed_defaults` in `app/lib/commands/handlers/catalog.ts`, der sie nur anlegt, wenn der Katalog leer ist; Test daneben
- [X] T029 [US1] Katalogteile in `app/lib/commands/handlers/catalog.ts`: `catalog.create_part` mit genau einer Quelle aus `svgPath`, `polygon`, `rings`, `shape` (`rect`, `ellipse`, `polygon`) über `parseSvg.ts`, `flatten.ts` und `contour.ts`, Herkunft (`hand`, `import` mit `source`, `author`, `license` frei und ungeprüft, `agent` mit `agent` und `brief`, `template`), Maße und kleine SVG-Vorschau ableiten, `revision` Start 1; ohne `variant` entsteht ein Entwurf; `catalog.update_part` (neue Kontur erhöht `revision`); `catalog.delete_item` (Wirkungsart destructive, ändert Projekte nicht); Tests daneben mit den Fixtures aus T021
- [X] T030 [P] [US1] Ausführungen und Bezugsquellen in `app/lib/commands/handlers/variant.ts` und `source.ts` mit Tests daneben: `variant.create`, `variant.update`, `variant.delete`, `source.add`, `source.update`, `source.delete`; Regeln aus `data-model.md`: bei Plattenteilen `material_id` Pflicht, `size_mode` `free` oder `fixed`, bei `fixed` "mindestens ein Eintrag" in `sizes` als `[Breite, Höhe]`, bei `free` optionale Grenzen, `price_minor` nicht negativ, `currency` Pflicht, wenn `price_minor` gesetzt ist, `url` wird nie abgerufen; Preis einer Ausführung beim Lesen als niedrigster je Währung berechnen in `app/lib/catalog/price.ts` mit Test
- [X] T031 [P] [US1] Tags in `app/lib/catalog/tags.ts` (bereinigen: führende und abschließende Leerzeichen entfernen, leere Tags abweisen, `tag_key` kleingeschrieben, `(item_id, tag_key)` eindeutig, doppelte zählen einmal, Vorschläge aus vorhandenen Tags) und Befehle `tag.add`, `tag.remove`, `tag.rename_all` (führt zusammen, wenn das Ziel schon vorkommt) in `app/lib/commands/handlers/tag.ts`; Tests daneben
- [X] T032 [US1] Suche in `app/lib/catalog/search.ts` über Name, Tags (mehrere als UND), Art, Material, Farbe, Herkunft, Größe und niedrigsten Preis, Seitenweise (Standard 20, höchstens 100), Tiefen `list` und `full`, Indizes auf `tag_key` und `name` in der Migration; `app/lib/catalog/search.test.ts` gegen die Testdatenbank mit 500 Einträgen unter 1 Sekunde (SC-021) und "Tanne" findet "tanne" über Tags und Name
- [X] T033 [US1] Fassung und Revision in `app/lib/catalog/fassung.ts` (Kopie von Kontur, Material, Farbe und Größenangabe der gewählten Ausführung ohne Preis und Quelle; "Katalog ist neuer" als Vergleich der Revision) mit Test daneben
- [X] T034 [US1] Einsetzen in `app/lib/commands/handlers/part.ts`: `part.place` (nur Katalogteile mit mindestens einer Ausführung, sonst Fehler "lege zuerst eine Ausführung an"; bei nur einer Ausführung gilt sie), `part.refresh` (neue Fassung, Position, Skalierung und Dicke bleiben), `part.replace` (andere Kontur, Platzierung bleibt), absolute Platzierung in `app/lib/geometry/placement.ts` (relative Angaben folgen in US2), `catalog.promote` für Teile; Tests daneben, inklusive "Löschen des Katalogteils ändert das Projekt nicht"

### Oberfläche

- [X] T035 [US1] Katalogseite: `app/layouts/catalog.vue`, `app/pages/catalog/index.vue`, `app/stores/catalog.ts` (Suche, Filter, Auswahl) und `app/components/studio/CatalogPanel.vue` (Variante `page` für die volle Seite, Variante `compact` für die Seitenleiste im Editor in T049; Kacheln mit Vorschau, Name, Tags und Maßen, Filter nach Tags, Material, Farbe und Herkunft, Skeleton beim Laden, ein Satz bei leerem Katalog) aus den Bausteinen in "UI Building Blocks" (`ShadcnCommand`, `ShadcnBadge`, `ShadcnSkeleton`); alle Texte in `de.json` und `en.json` *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T036 [P] [US1] `app/components/studio/TagInput.vue` (umhüllt `ShadcnTagsInput` mit Vorschlägen aus `tags.ts`) und `app/components/studio/ColorSwatch.vue` (Farbe wählen oder anlegen mit Name, Farbwert, Durchsichtigkeit in `ShadcnPopover`); `DESIGN.md` Abschnitt 4 prüfen, Zeilen stehen dort schon *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T037 [P] [US1] `app/components/studio/VariantEditor.vue` (Zeilen mit Material, Farbe, Größenangabe fest oder frei mit Grenzen, Bezugsquellen mit Preis in `ShadcnTable` und `ShadcnDialog`) mit allen Feldern aus T030 *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T038 [US1] Konstruktion von Hand und Import in der Katalogseite (hängt vom Vergleich T024 ab): Grundformen Rechteck, Ellipse und Polygon aus angeklickten Punkten in `app/components/studio/ShapeBuilder.vue`, SVG-Datei ziehen oder aus der Zwischenablage einfügen in `app/composables/useSvgDrop.ts` (zuerst Katalogteil, dann bei Bedarf einsetzen), Abfrage von Material und Farbe für die erste Ausführung bei Hand und Import *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*

**Kontrollpunkt**: Szenario 1 aus `quickstart.md` läuft von Hand und über Befehle gegen die Testdatenbank.

---

## Phase 4: User Story 2 - Der Agent hilft beim Entwerfen (Priorität: P1) 🎯 MVP, zusammen mit US1

**Ziel**: Ein Agent baut mit den neun Werkzeugen einen Entwurf (Vorlage Schwibbogen, Ebenen, Teile aus dem Katalog), der Nutzer sieht ihn live in der Ansicht.

**Unabhängiger Test**: Ein Agent, der nur die Werkzeuge kennt, baut den Beispielentwurf aus Szenario 2 in `quickstart.md`, ohne Mausarbeit; ein Rückgängig nimmt den Stapel zurück.

### Logik

- [X] T039 [US2] Platzierung in `app/lib/geometry/placement.ts` erweitern: relative Angaben (`relativeTo` mit Kante oder Mitte und Abstand, `bounds`, `template`-Anker mit Bodenlinie, FR-045), Ankerpunkt (Standard Mitte der Unterkante), Skalieren und Drehen um den Ankerpunkt; `app/lib/geometry/placement.test.ts` ("rechts neben das Haus, 10 mm Abstand, Fußpunkt auf der Bodenlinie")
- [X] T040 [US2] Teilbefehle in `app/lib/commands/handlers/part.ts` ergänzen: `part.update` (Felder `place`, `scale` größer als 0, `size`, `rotation`, `mirror`, `variant`, `layer`, `ownThickness` größer als 0, `depthOffset`, `anchor`, `visible`, `name`, `tags`), `part.duplicate` (unabhängig vom Original), `part.lock` und `part.delete` (Akteur `user` beziehungsweise destructive); Änderung an Position, Größe oder Kontur eines verknüpften Teils löst es von der Vorlage (mit Vermerk im Ergebnis); Tests daneben, inklusive `locked`
- [X] T041 [US2] Vorlagenschnittstelle in `app/lib/templates/template.ts` und Vorlage in `app/lib/templates/schwibbogen.ts` (Parameter Breite, Höhe, Bogenform `ellipse` oder `parabola`, Bandstärke mit Namen, Typ, Grenzen und Standardwert, FR-007; Bogenkontur als Fläche zwischen äußerer und innerer Kurve mit Genauigkeit 0,05 mm; je Teil eine Rolle wie `bogenlage:1`); `app/lib/templates/schwibbogen.test.ts` (Maße, Löcher, beide Bogenformen)
- [X] T042 [US2] Vorlagenbefehle in `app/lib/commands/handlers/template.ts`: `template.list` (Vorlagen mit Parametern), `template.instantiate`, `template.set_params` (Teile folgen, gelöste und handbearbeitete nicht; aktualisiert **dieselben** Katalogteile mit Herkunft `template`, Schlüssel aus Instanz und Rolle, `revision` steigt, FR-027), `template.detach`, `template.remove` (destructive, `detachParts` Option); `app/lib/commands/handlers/template.test.ts` (zehn Parameteränderungen lassen die Zahl der Katalogteile gleich, SC-022)
- [X] T043 [US2] Lesen in `app/lib/commands/handlers/read.ts`: `project.read` mit `overview` (ohne Konturpunkte: Ebenen mit Tiefenposition und Gesamttiefe, Instanzen, Objekte, Teile mit `locked` und `katalogNeuer`) und `full` (FR-036, `contracts/tools.md`), `commands.describe`; Tests daneben, Antwort bei 200 Teilen unter 2 Sekunden (SC-009)
- [X] T044 [US2] Vorschau in `app/lib/render/preview.ts`: SVG-Text der Frontansicht, nach Ebenen gruppiert von hinten nach vorn, Farbe und Deckkraft der Fassung, Ausschnitt in mm, Auswahl von Ebenen und Teilen, Vereinfachung der Konturpunkte (Douglas-Peucker mit wachsender Toleranz) bis unter 48 KiB, Rückgabe von `bounds`, Begrenzungsrahmen je Teil und `simplifiedTo`; `app/lib/render/preview.test.ts` (Größe, Ausschnitt, Ebenenauswahl)

### Werkzeuge

- [X] T045 [US2] Die neun Werkzeuge in `app/tools/listProjects.ts`, `readProject.ts`, `searchCatalog.ts`, `getPreview.ts`, `runChecks.ts`, `describeCommands.ts`, `applyCommands.ts`, `undoRedo.ts`, `deleteItems.ts` und Eintrag in `app/tools/index.ts` nach `contracts/tools.md` (`apply_commands` mit Pflichtfeldern `agent` und `brief`, höchstens 200 Befehle, Antwort `results`, `historySeq`; `delete_items` als einziges Werkzeug der Wirkungsart destructive mit `options`; `run_checks` ruft vorerst `app/lib/checks/run.ts` aus US5 und liefert bis dahin `findings: []` mit Vermerk); Antworten höchstens 64 KiB mit Fehlercode `too_large`; Tests daneben, auch "Stapel mit ungültigem Befehl ändert nichts und nennt Ursache und gültige Werte" und "Stapel mit gesperrtem Teil scheitert mit `locked`"
- [X] T046 [US2] `haextension/manifest.json`: Block `tools` mit den neun Werkzeugen aus `contracts/tools.md` füllen (Name, Titel und Beschreibung auf Deutsch und Englisch, `inputSchema` in der Teilmenge mit `commands` als Liste von Objekten aus `command` und `args`, Wirkungsart, 1 bis 10 Beispielsätze je Sprache, geschrieben so, wie Menschen fragen: "Baue mir fünf Tannen in grünem Acryl", "Stelle die Laterne rechts neben das Haus"); `app/tools/manifest.test.ts` aus T025 muss grün sein

### Ansicht (hängt vom Vergleich T024 ab)

- [X] T047 [US2] Editor-Layout `app/layouts/editor.vue` (drei Bereiche mit `ShadcnResizable`, einklappbar, Breite wird gemerkt, unter `md` Schubfächer mit `ShadcnSheet`) und Seite `app/pages/editor/[id].vue` *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T048 [US2] Anzeige in `app/components/studio/StudioCanvas.vue` und `app/composables/useViewport.ts` (Zoom zum Mauszeiger, Verschieben mit Leertaste plus Ziehen, Pinch; Rechnung aus `useCanvasZoom.ts` von `haex-draw`): zeigt die Szene aus T023, Bauraum als Bezug, gesperrte Teile erkennbar, aktualisiert sich nach jeder Änderung selbständig, auch bei Änderungen eines Agenten (SC-002); Farbwerte kommen aus den Daten (Ausnahme in `design-check.config.json`) *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T049 [P] [US2] `app/components/studio/PartList.vue` (Ebenen, Teile, Objekte als Liste mit Dicke und Tiefenposition der Ebenen, Sichtbarkeit; Bearbeiten folgt in US3) und `CatalogPanel.vue` in der Variante `compact` als linker Bereich des Editors (Suche, Ziehen ins Werk fragt bei mehreren Ausführungen nach der Ausführung, FR-047) *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*
- [X] T050 [US2] Hinweis nach einer Änderungsserie eines Agenten in `app/composables/useAgentNotice.ts` (`ShadcnSonner`: "{Name} hat {n} Teile geändert" mit Rückgängig-Knopf, der die ganze Serie zurücknimmt, ein Hinweis je Serie) und kurzes Aufleuchten der geänderten Teile in `StudioCanvas.vue` *(Logik getestet; Oberfläche nicht im Browser geprüft, nur Typen, Lint und Design-Prüfung)*

**Kontrollpunkt**: MVP. Szenario 2 aus `quickstart.md` läuft mit einem echten Agenten im Vault.

---

## Phase 5: User Story 3 - Der Nutzer bearbeitet alles von Hand im visuellen Editor (Priorität: P1)

**Ziel**: Alles, was ein Agent kann, kann der Nutzer mit Maus und Tastatur, ohne Befehle einzutippen.

**Unabhängiger Test**: Alle Szenarien aus Geschichte 3 nur mit Maus und Tastatur (Szenario 3 in `quickstart.md`).

- [X] T051 [US3] Auswahl in `app/composables/useSelection.ts` und `StudioCanvas.vue`: Klick, Umschalt-Klick, Rahmen; Auswahl in Ansicht und `PartList.vue` ist dieselbe (Objekte als Ganzes, Doppelklick hinein und Esc heraus folgen in T062); Test für die reine Auswahllogik daneben *(Rechnung getestet; Zeigerbedienung nicht im Browser geprüft)*
- [X] T052 [US3] Ziehen, Skalieren (proportional, mit Taste frei), Drehen um den Ankerpunkt in `app/composables/useDragTransform.ts` mit Griffen in `StudioCanvas.vue`; ändert beim Ziehen nur die Darstellung, beim Loslassen **ein** Befehl `part.update` und damit ein Verlaufsschritt (FR-053; `object.update` für Objekte folgt in T062 über dieselbe Funktion). Hat die Ausführung feste Größen, rastet das Skalieren nur auf diese ein, bei freier Größe zeigen Griffe und Eigenschaftsfeld die Grenzen; eine Größe außerhalb verhindert das Speichern nicht und wird als Befund `size_not_offered` gemeldet (FR-026); Test der Rechnung (Fußpunkt bleibt beim Skalieren, 0,01 mm, feste Größen rasten) daneben *(Rechnung getestet; Zeigerbedienung nicht im Browser geprüft)*
- [X] T053 [US3] Einrasten an Raster, Kanten und Mitten mit sichtbaren Hilfslinien in `app/lib/document/snap.ts` und `StudioCanvas.vue`, mit gedrückter Taste aus; Raster und Einrasten einstellbar (`projects.grid`); `app/lib/document/snap.test.ts` *(Rechnung getestet; Zeigerbedienung nicht im Browser geprüft)*
- [X] T054 [P] [US3] `app/composables/useEditorKeyboard.ts` (V Auswahl, Leertaste Verschieben, Strg+D duplizieren, Strg+Z und Strg+Umschalt+Z, Entf löscht ohne Nachfrage, Pfeile feinjustieren mit `step_small` und mit Umschalt `step_large`, Esc verwirft; `isTypingTarget` aus `useCanvasKeyboard.ts` von `haex-draw` übernehmen); Test der Zuordnung Taste zu Befehl daneben *(Rechnung getestet; Zeigerbedienung nicht im Browser geprüft)*
- [X] T055 [P] [US3] `app/components/studio/PropertyPanel.vue` (Position, Größe, Drehung, Ankerpunkt, Ausführung mit Material und Farbe, Ebene, Dicke, Tiefenversatz, Tags mit `ShadcnNumberField`, `ShadcnSelect`; Eingabe wirkt als ein Befehl, Esc verwirft, falsche Eingabe wird am Feld gezeigt) und `StudioToolbar.vue` (`ShadcnToggleGroup`, Kürzel im Tooltip) *(nicht im Browser geprüft)*
- [X] T056 [US3] Löschen, Duplizieren, Kopieren und Einfügen, Sperren und Entsperren, Ausblenden in `PartList.vue` und `StudioCanvas.vue` mit Schloss-Symbol; Löschen ohne Nachfrage, Rückgängig fängt auf; Umordnen per Ziehen in der Liste und zwischen Ebenen über `part.update` (Ebene) und `layer.reorder` (FR-056); dazu im Kontextmenü und im Eigenschaftsbereich "Teil in den Katalog übernehmen" (`catalog.promote`, FR-028) und "Durch anderes Katalogteil ersetzen" mit Katalogsuche (`part.replace`, Platzierung bleibt, FR-058) *(nicht im Browser geprüft)*
- [X] T057 [P] [US3] `app/components/studio/HistoryPanel.vue` (Schritte mit Urheber, Zeit und Beschreibung, Klick springt zu einem Schritt, Rückgängig und Wiederholen) und `ShadcnTabs` in `editor.vue` für Eigenschaften, Prüfungen und Verlauf *(nicht im Browser geprüft; die Prüfungen im Reiter folgen mit US5)*
- [X] T058 [US3] Abdeckung (SC-003) in `app/lib/commands/coverage.test.ts`: jede Bedienaktion der Oberfläche nennt in `app/lib/commands/uiActions.ts` den Befehl, den sie aufruft; der Test meldet jede Lücke zwischen Registratur und Aktionen, erlaubt sind nur die Befehle mit Akteur `user` (Sperren) und die Liste dieser Ausnahmen steht im Test und in `contracts/commands.md`; bis T062 stehen die Objektbefehle (`object.*`, `catalog.create_object`, `catalog.update_object`) als vorläufige Lücke in einer eigenen Liste im Test, T062 muss sie leeren *(Lücken, für die es noch keine Oberfläche gibt: `OPEN_GAPS` im Test, geschlossen von T072, T075, T084 bis T086)*
- [X] T059 [US3] Vorrang der Handbewegung (Edge Case "Agent ändert, während der Nutzer zieht"): Änderungen eines Agenten am gerade gezogenen Teil werden in `app/lib/document/store.ts` bis zum Loslassen zurückgehalten und danach angewendet, mit Test daneben

**Kontrollpunkt**: Szenario 3 aus `quickstart.md` läuft ohne Agent.

---

## Phase 6: User Story 4 - Einzelne Figuren und Objekte platzieren (Priorität: P2)

**Ziel**: Mehrere Teile zu einem Objekt zusammenfassen, als Einheit platzieren, ins Katalogobjekt übernehmen und wieder einsetzen.

**Unabhängiger Test**: Szenario 4 in `quickstart.md` (SC-012, SC-013).

- [X] T060 [US4] Objektbefehle in `app/lib/commands/handlers/object.ts`: `object.group` (Teile auf verschiedenen Ebenen und Materialien erlaubt, keine Objekte in Objekten), `object.ungroup` (Teile behalten Lage und Größe), `object.update` (verschieben, drehen, **gleichmäßig** skalieren größer als 0, spiegeln, Ankerpunkt, ein- und ausblenden, benennen, Tags), `object.duplicate` (unabhängig), `object.delete` (löscht seine Teile mit), `object.lock`; ein Objekt verändert Tiefe, Dicke und Ebene seiner Teile nie, Skalieren wirkt nie auf die Dicke; ein gesperrtes Teil sperrt das Objekt für Agenten; Tests daneben (Fußpunkt bleibt auf 0,01 mm, SC-012; zwanzig Objekte lassen die Gesamttiefe gleich, SC-013)
- [X] T061 [US4] Katalogobjekte in `app/lib/commands/handlers/catalogObject.ts`: `catalog.create_object`, `catalog.update_object`, `catalog.promote` für Objekte (Mitglieder mit Anordnung relativ zum Ankerpunkt, `layer_offset`, `depth_offset`, `own_thickness`) und `object.place` (stellt das Objekt wieder zusammen); Tests daneben
- [X] T062 [US4] Oberfläche: Zusammenfassen (Strg+G in `useEditorKeyboard.ts`) und Auflösen in Ansicht und `PartList.vue` (aufklappbare Objekte mit `ShadcnCollapsible`); Objekte in Auswahl, Ziehen, Skalieren und Drehen (Klick wählt das Objekt als Ganzes, Doppelklick geht hinein, Esc oder Klick daneben heraus, FR-052; `object.update` über `useDragTransform.ts`); Übernehmen ins Katalogobjekt, Objekt aus dem Katalogbereich ins Werk ziehen; die vorläufige Lückenliste in `coverage.test.ts` (T058) leeren; Texte in `de.json` und `en.json` *(Rechnung und Befehle getestet; Zeigerbedienung und Oberfläche nicht im Browser geprüft; `catalog.create_object` hat noch keine eigene Oberfläche, das Übernehmen ins Katalogobjekt läuft über `catalog.promote`: T087)*

---

## Phase 7: User Story 5 - Der Agent prüft sein Ergebnis und korrigiert es (Priorität: P2)

**Ziel**: Prüfungen finden alle eingebauten Fehler mit Teil und Stelle, Agent und Nutzer sehen dieselben Befunde.

**Unabhängiger Test**: Szenario 5 in `quickstart.md` (SC-006).

- [X] T063 [US5] Fixtures `tests/fixtures/projects/known-errors.json` (Teil außerhalb des Bauraums, lose Insel, zu dünner Steg, Teil ohne Ausführung, Teil größer als das Plattenformat, Größe die die Ausführung nicht anbietet, zwei Teile in gleicher Tiefe übereinander) und `clean.json` als Dokumentabbilder, dazu Ladehilfe in `tests/helpers/loadProject.ts`
- [X] T064 [P] [US5] Prüfungen `outside_bounds` und `sheet_format` in `app/lib/checks/bounds.ts` und `sheetFormat.ts` (Begrenzungsrahmen und Differenz mit dem Rechteck über `clipperAdapter.ts`; Plattenformat nur, wenn eines gesetzt ist, Drehung um 90 Grad erlaubt); Tests daneben
- [X] T065 [P] [US5] Prüfung `loose_island` in `app/lib/checks/looseIsland.ts` (ein äußerer Ring liegt im Loch eines anderen Rings desselben Teils, aus dem Verschachtelungsbaum) und `invalid_contour` in `invalidContour.ts`; Tests daneben
- [X] T066 [P] [US5] Prüfung `thin_web` in `app/lib/checks/thinWeb.ts` (Versatz nach innen um die halbe Mindeststegbreite, dann nach außen; was fehlt, ist zu dünn; Breite durch schrittweises Erodieren auf 0,1 mm genau; Mindeststegbreite: die des Materials, sonst die des Projekts, Standard 1,5 mm); Test daneben
- [X] T067 [P] [US5] Prüfungen `overlap_same_depth` (Hinweis, Schnitt mit Fläche über einer Schwelle, bloßes Berühren meldet nichts), `missing_variant_or_layer` und `size_not_offered` in `app/lib/checks/overlap.ts`, `missing.ts`, `sizeOffered.ts`; Tests daneben
- [X] T068 [US5] `app/lib/checks/run.ts` (alle Prüfungen, Befund mit Art, Schweregrad `error` oder `hint`, Kennung, Stelle in mm, Erklärung, Auswahl über `kinds`), Anbindung an `app/tools/runChecks.ts` (Vermerk aus T045 entfernen) und `app/lib/checks/run.test.ts` (alle eingebauten Fehler werden gefunden, `clean.json` liefert keinen Befund, behobene Fehler verschwinden bei neuer Prüfung)
- [X] T069 [US5] `app/components/studio/CheckList.vue` (Befunde mit `error` und `tertiary`, Klick wählt das Teil und springt in der Ansicht zur Stelle, Markierung der Stelle); Texte in `de.json` und `en.json` *(Texte und Rechnung getestet; Liste, Klick und Markierung nicht im Browser geprüft)*

---

## Phase 8: User Story 6 - Verschiedene Materialien und Dicken kombinieren (Priorität: P2)

**Ziel**: Dicken je Material, Ebene und Teil, Tiefe aus der Summe, durchscheinende Materialien in der Ansicht.

**Unabhängiger Test**: Fixture mit Ebenen von 3, 4 und 6 mm aus drei Materialarten (SC-011).

- [X] T070 [US6] Dicken in `app/lib/document/thickness.ts` (Dicke eines Teils: eigene, sonst die der Ebene; Änderung der Ebenendicke wirkt auf Teile ohne eigene Dicke; Dicke kleiner oder gleich 0 wird mit gültigem Bereich abgewiesen) mit Test daneben; Fixture `tests/fixtures/projects/three-materials.json` und Test, dass Tiefenpositionen und Gesamttiefe auf den Millimeter stimmen (SC-011)
- [X] T071 [US6] Ausführung wechseln in `app/lib/commands/handlers/part.ts` (Material, Farbe und Durchsichtigkeit der neuen Ausführung übernehmen, Hinweis wenn das Plattenformat nicht passt, Angebot "Ausführung im Katalog anlegen", wenn das Katalogteil sie nicht führt) mit Tests daneben *(Befehle getestet; Dialog `NewVariantDialog.vue` nicht im Browser geprüft)*
- [X] T072 [P] [US6] Darstellung durchscheinender und klarer Materialien in `StudioCanvas.vue` (Teile dahinter bleiben erkennbar, Deckkraft aus T023) und Materialverwaltung in `app/components/studio/MaterialManager.vue` (Materialart frei benennbar, Plattenformat, Mindeststegbreite, Standarddicke) in der Katalogseite *(Oberfläche nicht im Browser geprüft; die Darstellung durchscheinender Materialien stand mit T023 schon in `StudioCanvas.vue`)*
- [X] T073 [US6] Lesen der Materialien durch Agenten: `search_catalog` liefert Materialien mit Art, Farbe, Durchsichtigkeit, Standarddicke, Plattenformat, Mindeststegbreite und Zahl der Ausführungen und der Teile, die sie nutzen; Test in `app/tools/searchCatalog.test.ts`

---

## Phase 9: User Story 7 - Projekte verwalten und auf allen Geräten haben (Priorität: P3)

**Ziel**: Mehrere Projekte, Liste, Öffnen, Löschen, gleicher Stand auf allen Geräten.

**Unabhängiger Test**: Szenario 6 in `quickstart.md` (SC-010).

- [X] T074 [US7] `project.list` in `app/lib/commands/handlers/project.ts` (`project.delete` steht schon in T026), Werkzeug `list_projects` ohne Dokumente zu laden (Name, Änderungsdatum, Zähler für Teile, Ebenen, Materialien; die Abfrage `app/lib/document/projectList.ts` und das Werkzeug entstanden schon in T045, hier fehlt der Befehl und die Anbindung an die Oberfläche); Tests daneben *(`project.list` ist keine Registratur-Zeile, sondern die Abfrage `listProjects`, die Befehl und Werkzeug teilen: ein Befehl sähe nur geladene Dokumente; Vertrag angepasst, Test in `projectList.test.ts`)*
- [X] T075 [US7] Projektliste `app/pages/index.vue` (Anlegen, Öffnen, Löschen mit `ShadcnAlertDialog` nur hier und beim Katalog, Skeleton, Leertext) im Standardlayout von haex-ui *(Oberfläche nicht im Browser geprüft)*
- [X] T076 [P] [US7] Beispielprojekte nach FR-004 in `app/lib/examples/` (ein Schwibbogen mit Vorlage und ein flacher Stern aus zwei Lagen und zwei Materialien ohne Vorlage) samt der Katalogteile, Materialien und Farben, die sie brauchen; Befehl `project.create_example`, Test, dass beide vollständig laden und `run_checks` keinen Fehler meldet *(Oberfläche: zwei Kacheln auf der Projektliste, nicht im Browser geprüft; die Prüfung der Beispiele deckte Fehlalarme von `thin_web` an Kurven und Sternspitzen auf, behoben mit dem Haar-Filter in `thinWeb.ts`; `runInline` in `applyBatch.ts` lässt einen Befehl aus anderen Befehlen bestehen)*
- [X] T077 [US7] Abgleich über Geräte: automatisierte Prüfung der spaltenweisen Zusammenführung in `app/lib/document/merge.test.ts` (Der Test prüft nur, dass jede Änderung als Änderung einzelner Spalten gespeichert wird, nicht die Zusammenführung selbst; die steckt im Vault und ist nur im Szenario 6 von `quickstart.md` mit zwei echten Geräten prüfbar, SC-010) *(das Zusammenführen selbst ist nur im Vault mit zwei Geräten prüfbar: Szenario 6 von `quickstart.md`, steht noch aus)*

---

## Phase 10: Abschluss und übergreifendes

- [X] T084 [P] Tags umbenennen in der Katalogseite (`tag.rename_all`, SC-003): kleines Feld auf `app/pages/catalog/index.vue` (vorhandenes Tag wählen, neuer Name), Eintrag in `app/lib/commands/uiActions.ts`, Zeile aus `OPEN_GAPS` in `coverage.test.ts` streichen *(als Dialog `TagManager.vue`; nicht im Browser geprüft)*
- [X] T085 [P] Projekteinstellungen im Editor (`project.rename`, `project.set_bounds`, SC-003): Name und Bauraum (Breite, Höhe) in einem Feld im Kopf von `app/layouts/editor.vue`, Eintrag in `uiActions.ts`, Zeilen aus `OPEN_GAPS` streichen *(Popover `ProjectSettings.vue` im Kopf des Editors; hat das Projekt keinen Bauraum, legt eine Schaltfläche 300 × 200 mm an; nicht im Browser geprüft)*
- [X] T086 Vorlage einsetzen und ändern in der Oberfläche (`template.instantiate`, `template.set_params`, `template.detach`, `template.remove`, SC-003): Dialog `app/components/studio/TemplateDialog.vue` mit Formular aus den Parametern der Vorlage (Name, Typ, Grenzen aus `template.list`), Ändern der Parameter einer eingesetzten Vorlage im Eigenschaftsbereich, Lösen und Entfernen; Einträge in `uiActions.ts`, Zeilen aus `OPEN_GAPS` streichen *(Dialog `TemplateDialog.vue` über „Vorlage“ im Teilebereich, Formular `TemplateParamsForm.vue` aus den Parametern der Vorlage, Bereich `TemplatePanel.vue` im Eigenschaftsbereich mit Lösen und Entfernen; `NumberInput` kennt jetzt eine Obergrenze; nicht im Browser geprüft)*
- [X] T087 [P] Katalogobjekt aus Teilen zusammenstellen (`catalog.create_object`, SC-003): in `app/pages/catalog/index.vue` Teile des Katalogs wählen, Abstände (`dx`, `dy`) und Ebenenversatz einstellen; Eintrag in `uiActions.ts`, Zeile aus `OPEN_GAPS` streichen *(Dialog `ObjectComposer.vue` über „Objekt zusammenstellen“; `OPEN_GAPS` ist leer; nicht im Browser geprüft)*
- [X] T078 [P] Zweisprachigkeit vollständig: jede sichtbare Zeichenkette und jede Beschreibung eines Befehls oder Werkzeugs auf Deutsch und Englisch, `app/i18n/locales.test.ts` aus T006 deckt alle Schlüssel (SC-016) *(neu: `app/i18n/usage.test.ts` findet fehlende Schlüssel und fest eingebaute Texte in Vorlagen, `app/i18n/descriptions.test.ts` prüft Befehle und Werkzeuge; die Schema-Beschreibungen der Argumente sind Englisch, weil sie für Agenten sind)*
- [X] T079 [P] Leistungsmessungen als Tests in `tests/perf/`: Projekt mit 200 Teilen zu je bis zu 500 Konturpunkten (Fixture `tests/fixtures/projects/200-parts.json`), Ansicht nach Einzeländerung unter 1 s und Übersicht unter 2 s (SC-009), Ziehen unter 100 ms je Bild im Vergleichsaufbau der Ansicht (SC-005), Agentenänderung sichtbar unter 1 s (SC-002) *(statt einer 1,5 MB großen Datei `200-parts.json` baut `tests/helpers/bigProject.ts` das Projekt deterministisch mit denselben Befehlen wie ein Agent; `tests/perf/largeProject.test.ts` misst ohne Browser die Arbeit der Ansicht (Szene, Pfade, Werkzeugantwort, ein Bild des Ziehens), nicht das Zeichnen des Browsers. Dabei gefunden und behoben: die Übersicht von 200 Teilen war größer als 64 KiB und endete in `too_large`, jetzt kommt die erste Seite mit `nextOffset`; beim Ziehen wurden die Pfade aller Teile in jedem Bild neu geschrieben (56 ms im Mittel), jetzt nur der gehaltene)*
- [X] T080 [P] `contracts/commands.md` mit der Registratur abgleichen (ein Test `app/lib/commands/docs.test.ts` liest die Registratur und die Tabellen und meldet Abweichungen) und die dokumentierten Ausnahmen von FR-040 prüfen *(gefunden: `project.create_example` und `catalog.seed_defaults` fehlten im Dokument, nachgetragen; `project.list` ist als Ausnahme im Test benannt)*
- [X] T081 `pnpm check` (Typen, Lint, `check:design`, alle Tests) muss grün sein; `DESIGN.md` mit den tatsächlichen Pfaden der Komponenten aktualisieren (aus "geplant" wird bestätigt oder korrigiert) und `design-check.config.json` abgleichen *(`pnpm check` grün: Lint, Typen, `check:design`, 686 Tests; `DESIGN.md` ohne „geplant“, neue Bausteine eingetragen, `app/lib/design.test.ts` hält Pfade und Zeilen je Komponente in Ordnung; `design-check.config.json` bleibt bei seinen zwei Ausnahmen)*
- [ ] T082 Alle Szenarien aus `quickstart.md` im Vault von Hand durchgehen (Szenario 2 mit einem echten Agenten, Szenario 6 mit zwei Geräten), dazu die Probeläufe, die kein Test ersetzt: SC-001 (Beispielentwurf nur durch Befehle: drei Materialien, drei Ebenen, mindestens zwölf Teile), SC-007 (je ein eingebauter Fehler jeder Art aus `known-errors.json`, zehn Läufe), SC-017 (fünf Testpersonen, ein Beispielprojekt, 15 Minuten) und SC-021 (zehn Aufträge, bei denen der Agent ein Teil über Tags finden muss); Ergebnis mit Abweichungen und Quoten in `specs/001-studio-foundation/checklists/validation.md` festhalten
- [X] T083 Graphen und Dokumentation erneuern: `graphify` laufen lassen (Hook beim Commit), `README.md` mit Einrichtung (`nix develop`, `pnpm check`, `pnpm ext:dev`), `docs/produktbild.md` bei Bedarf anpassen *(`README.md` neu. Der Graph (`graphify-out/`, nicht im Git) ist **nicht** erneuert: `graphify` läse den Ordner `schwibbogen/` der anderen Sitzung, den ich nicht anfasse; der Hook im Hauptrepository erneuert ihn auf den verfolgten Zweigen. `docs/produktbild.md` ist unverändert richtig)*

---

## Abhängigkeiten und Reihenfolge

- **Setup (Phase 1)** zuerst. **Fundament (Phase 2)** danach und vor allen Stories. Innerhalb des Fundaments laufen T009, T011, T019, T020, T023, T024 parallel zu den anderen, T012 und T013 hängen an T010, T016 an T014 und T015, T017 an T016, T018 an T013, T016 und T017, T021 an T019 und T020, T022 an T019.
- **US1** hängt am Fundament (nicht an T024 bis auf T038). **US2** hängt an US1 (Katalogteile, Einsetzen) und an T024 für die Ansicht. **US3** hängt an US2 (Ansicht, Liste, Teilbefehle). **US4** hängt an US3 (Auswahl, Ziehen) und an US1. **US5** hängt nur am Fundament und an US2 für den Werkzeug-Anschluss, die Prüflogik (T064 bis T068) kann früh beginnen. **US6** hängt an US1 und US2. **US7** hängt am Fundament, die Beispiele (T076) an US1, US2 und US4.
- **Abschluss (Phase 10)** zuletzt.

```text
Setup → Fundament ─┬→ US1 → US2 → US3 → US4
                   │         └──────→ US6
                   ├→ US5 (Logik früh, Werkzeug nach US2)
                   └→ US7 (Beispiele nach US1, US2, US4)
                                       → Abschluss
```

## Parallele Möglichkeiten

- **Fundament**: T009, T011, T019, T020, T023, T024 gleichzeitig. Danach T014, T015 gleichzeitig mit T021, T022.
- **US1**: T027, T028, T030, T031 gleichzeitig (verschiedene Handler-Dateien), T036 und T037 gleichzeitig.
- **US5**: T064, T065, T066, T067 gleichzeitig (je eine Prüfungsdatei), unabhängig von der Oberfläche.
- **US3**: T054, T055, T057 gleichzeitig.
- **Beispiel für einen parallelen Start nach dem Fundament**: Person A US1 (Logik T027 bis T034), Person B US5-Logik (T063 bis T068), Person C die Ansicht nach T024.

## Umsetzungsstrategie

- **MVP**: Setup, Fundament, US1 und US2. Danach kann ein Agent Katalogteile anlegen, die Vorlage Schwibbogen und Ebenen bauen, Teile einsetzen, und der Nutzer sieht den Entwurf live. Hier ist der erste Test mit einem echten Agenten im Vault sinnvoll (T082, Szenario 2).
- **Dann** US3 (Handarbeit, Pflicht für ein brauchbares Werkzeug), danach US4 und US5, dann US6 und US7.
- Jede Phase endet an einem Kontrollpunkt, an dem die Szenarien aus `quickstart.md` laufen. Vor jedem Commit laufen die Hooks der Konstitution (Conventional Commits, keine Hinweise auf Agenten).
- Offene Entscheidungen, die in Aufgaben stecken: Ansicht (T024), Geometrie-Bibliothek (T022). Beide haben einen Rückfall und verändern die Aufgabenliste nur an den genannten Stellen.
