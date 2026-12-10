---

description: "Aufgabenliste für Farben und Texturen im Katalog"
---

# Tasks: Farben und Texturen im Katalog

**Input**: Entwurfsunterlagen in `specs/002-catalog-colors-textures/`

**Voraussetzungen**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/commands.md](contracts/commands.md), [quickstart.md](quickstart.md)

**Tests**: Die Spec verlangt kein Test-First, die Konstitution verlangt Tests zu jedem Verhalten und getrennte Testdateien. Deshalb steht zu jeder Logik-Aufgabe ihre Testdatei (`*.test.ts` neben dem Modul) in derselben Aufgabe. Oberflächenbausteine werden mit dem Quickstart von Hand geprüft (kein Komponententest im Projekt).

**Organisation**: Gruppiert nach User Story der Spec (US1 Farben je Ausführung, US2 Farbe beim Platzieren wählen, US3 Texturen, US4 Standardfarben mit Textur).

## Format: `[ID] [P?] [Story] Beschreibung`

- **[P]**: kann parallel laufen (andere Dateien, keine offene Abhängigkeit)
- **[Story]**: zu welcher User Story die Aufgabe gehört
- Alle Pfade sind relativ zum Wurzelverzeichnis des Repositories (Arbeitsverzeichnis `.worktrees/catalog-colors-textures`)
- Regeln aus der Konstitution: Dateien höchstens etwa 500 Zeilen, Tests in getrennten Dateien, keine lokalen absoluten Pfade, keine Hinweise auf Agenten in Commits, Quelltext oder Dokumenten, Conventional Commits, `schwibbogen/` nicht berühren, vor jeder neuen benannten Funktion `graphify query` und Vorhandenes erweitern
- Jede Aufgabe, die einen Baustein in `app/components/studio/` anlegt oder ändert, ändert im selben Schritt die Zeile in `DESIGN.md` (`app/lib/design.test.ts` prüft es)
- Jede Aufgabe, die Text in der Oberfläche anlegt, trägt den Schlüssel in `app/i18n/locales/de.json` und `en.json` ein (`app/i18n/usage.test.ts`, `locales.test.ts`)

## Phase 1: Setup

**Zweck**: Arbeitsstand prüfen, bevor etwas geändert wird

- [ ] T001 Im Worktree `nix develop --command pnpm install` ausführen (die Abhängigkeiten liegen nur im Haupt-Checkout, `pnpm` gibt es nur in der Nix-Umgebung) und `nix develop --command pnpm check` durchlaufen lassen. Alle weiteren Befehle mit `pnpm` laufen ebenfalls in `nix develop`. Erwartet: grün. Rot bedeutet, dass der Branch `feat/project-thumbnails` zuerst zu klären ist, bevor weitergearbeitet wird.

---

## Phase 2: Fundament (blockiert alle User Stories)

**Zweck**: Tabellen, Typen, Migration, Farbliste und Fassung. **Keine Story kann vorher beginnen.**

- [ ] T002 In `app/database/schemas/index.ts` die Tabelle `colors` um `texture` (Text, optional, `null` oder leer heißt keine Textur; ein unbekannter Schlüssel wird gelesen, aber nie von einem Befehl geschrieben) und `catalogObjectMembers` um `colorId` (`color_id`, Text, optional; `null` heißt erste Farbe der Ausführung) erweitern und die neue Tabelle `catalogVariantColors` (`catalog_variant_colors`) anlegen: `id` Text `<variant_id>:<color_id>` deterministisch, `variant_id` Text Pflicht, `color_id` Text Pflicht, `position` Ganzzahl (Lücken erlaubt, gleiche Werte ordnet die `id`), Indizes auf `variant_id` und `color_id`. Zeitstempel wie die anderen Tabellen. Die Tabelle in `tables` eintragen. Keine SQL-Constraints für die Regeln (wie im Kopfkommentar der Datei).
- [ ] T003 In `app/lib/document/types.ts` `DOC_TABLES` und `emptyDoc` um `catalogVariantColors` erweitern und den Typ `CatalogVariantColor` ausgeben. In `app/lib/document/store.ts` `CATALOG_TABLES` um `catalogVariantColors` erweitern. In `app/lib/document/json-types.ts` `FassungColor` um `texture?: string` erweitern (fehlt sie, gilt keine Textur, Teile aus der Zeit vor dieser Spec bleiben gültig). `app/database/schemas/schema.test.ts` anpassen: neue Tabelle hat `id`, `created_at`, `updated_at` und den Präfix, weiterhin keine Spalte für Zugangsdaten. Die neuen Felder sind Pflichtschlüssel der Zeilentypen (`string | null`): alle von Hand gebauten Zeilen müssen sie bekommen, sonst bricht der Typecheck. `texture: null` in `app/lib/catalog/defaults.ts` (`DEFAULT_COLORS`), `tests/helpers/builders.ts`, `app/lib/commands/handlers/color.test.ts`, `app/lib/catalog/fassung.test.ts`, `app/lib/render/preview.test.ts`, `app/lib/render/scene.test.ts`, `app/lib/commands/handlers/variantSwitch.test.ts`, `app/tools/searchCatalog.test.ts`. `colorId: null` in den Objektteilen von `app/lib/commands/handlers/catalogObject.ts` (`MemberRow` bekommt das Feld mit der Aufgabe T018, hier nur die Zeilen in `catalogObject.test.ts`, `catalog.test.ts`, `app/lib/catalog/search.test.ts`, `app/lib/studio/placeFromCatalog.test.ts`). `color.create` schreibt `texture: null`; bestehende `toEqual` auf Farbzeilen werden angepasst. `pnpm typecheck` ist danach wieder grün.
- [ ] T004 Migration `app/database/migrations/0001_*.sql` mit `pnpm db:generate` erzeugen und um die Überführung ergänzen: für jede Ausführung mit `color_id` eine Zeile in `catalog_variant_colors` mit `id = variant_id || ':' || color_id`, `position = 0`. Läuft die Migration auf zwei Geräten, entstehen dieselben Zeilen. Keine Änderung an Teilen, Projekten oder Vorschauen. Test `app/database/schemas/migration.test.ts`: Datenbank mit nur `0000` aufbauen (Dateien aus `app/database/migrations` bis `0000`, nach dem Muster von `tests/helpers/testDb.ts`), Ausführungen mit und ohne Farbe und ein Objektteil einfügen, `0001` ausführen, prüfen: eine Zeile je Ausführung mit Farbe, keine für Ausführungen ohne, `colors.texture` und `catalog_object_members.color_id` sind `NULL`, Zeilen vorher unverändert (SC-002).
- [ ] T005 [P] `app/lib/catalog/variantColors.ts` anlegen (vorher `graphify query "variant color list"`): `variantColors(doc, variant)` liefert die Farben einer Ausführung: Zeilen von `catalog_variant_colors` zu dieser Ausführung nach `position`, dann `id`, ohne Farben, die es nicht mehr gibt; sonst `catalog_variants.color_id`, wenn sie auf eine vorhandene Farbe zeigt; sonst die Farbe des Materials. Dazu `setVariantColors(draft, variant, ids)` (ersetzt die Liste, höchstens einmal je Farbe, Reihenfolge zählt, schreibt `color_id` als Spiegel der ersten Farbe oder `null`), `addVariantColor` (hängt mit `position = größte + 1` an, steht sie schon da, geschieht nichts), `removeVariantColor` (entfernt die Zeile; war es die erste Farbe, wird `color_id` auf die nächste gesetzt oder `null`; abgewiesen mit `invalid_input` und den Namen der Objekte, solange ein Katalogobjekt die Farbe für ein Teil dieser Ausführung festhält) und `colorUsers(doc, colorId)` (Katalogteile, deren Ausführungen die Farbe führen, auch über das Material). Die Zeilen-Id ist `<variantId>:<colorId>`. Testdatei `app/lib/catalog/variantColors.test.ts` (Rückfälle in beiden Stufen, Reihenfolge mit Lücken und gleichen Werten, Spiegel, Abweisung durch Objektteil, `colorUsers` auch über das Material).
- [ ] T006 `makeFassung` in `app/lib/catalog/fassung.ts` um den optionalen Parameter `colorId` erweitern: ohne Angabe die erste Farbe aus `variantColors`, sonst die Farbe des Materials (verhält sich für alle Aufrufer wie bisher); mit Angabe muss die Farbe in der Liste der Ausführung stehen, sonst `invalid_input` mit `path: args.color` und `validValues` (ihre Farben). Test in `app/lib/catalog/fassung.test.ts`: ohne Angabe wie vorher (auch für `part.refresh`, Vorlage), mit Angabe, mit fremder Farbe, Ausführung ohne Farbe und ohne Zeilen.

**Checkpoint**: Daten, Typen, Migration, Farbliste und Fassung stehen. Alle bestehenden Tests sind grün (`pnpm vitest run`).

---

## Phase 3: User Story 1 - Festlegen, in welchen Farben ein Teil zu haben ist (Priority: P1) 🎯 MVP

**Ziel**: Eine Ausführung führt mehrere Farben, in der Oberfläche als Chips, per Befehl als Liste. Größen und Bezugsquellen gelten für alle.

**Unabhängiger Test**: Quickstart Szenario 1 und 5. Ein Teil mit einer Ausführung "Sperrholz Birke" in drei Farben wird von Hand und mit Befehlen angelegt, der Katalog zeigt drei Farben, eine Suche nach "Weiß" findet es, ein bestehender Vault bleibt unverändert.

- [ ] T007 [US1] `app/lib/catalog/variants.ts`: `VariantSpec` und `addVariant` um `colors?` (Liste von Farb-Kennungen) erweitern; `color` bleibt und heißt `colors: [color]`, beide zusammen sind ein Fehler mit `path: args.color`; `checkMaterialAndColor` prüft jede Farbe der Liste (`There is no color "…"` mit `validValues`) und doppelte Einträge werden still zusammengelegt; `addVariant` schreibt die Zeilen über `setVariantColors` (T005). Test in `app/lib/catalog/variants.test.ts` (neue Datei) oder dem Befehlstest.
- [ ] T008 [US1] `app/lib/commands/handlers/variant.ts`: `variant.create` und `variant.update` mit `colors` (ersetzt die Liste), `color` und `clearColor` gelten weiter (`clearColor` = leere Liste), neue Befehle `variant.add_color` (`id`, `color`) und `variant.remove_color` (`id`, `color`) nach `contracts/commands.md`, beide `effect: "change"`, `actors: "both"`, Beschreibungen in `de` und `en`. `variant.delete` löscht die Zeilen der Ausführung mit. Tests in `app/lib/commands/handlers/variant.test.ts`: zwei Farben an einer Ausführung mit einer Bezugsquelle, die Quelle ändern, es gibt eine Quelle für beide (FR-002), Liste anlegen, ersetzen, hinzufügen (doppelt: nichts), entfernen (erste Farbe: nächste rückt auf), Abweisung durch Objektteil, unbekannte Farbe nennt die gültigen, Löschen der Ausführung löscht die Zeilen.
- [ ] T009 [P] [US1] `app/lib/commands/handlers/catalog.ts` (`catalog.create_part`): `variant` nimmt `colors?` wie `variant.create`. `app/lib/commands/handlers/part.ts` (`catalog.promote`, Zeile um 271): die Ausführung des neuen Katalogteils führt die Farbe des Teils über `setVariantColors` statt nur `colorId`. Tests in `catalog.test.ts` und `part.test.ts`.
- [ ] T010 [P] [US1] `app/lib/commands/handlers/color.ts` (`color.delete`): weist auch ab, wenn die Farbe in `catalog_variant_colors` steht oder ein Objektteil sie festhält; die Fehlermeldung nennt Ausführungen und Objekte (`inUse`). Test in `color.test.ts`.
- [ ] T011 [US1] `app/lib/catalog/search.ts`: `effectiveColor` durch `variantColors` ersetzen, `ItemView.variants[].colors` mit `{ id, name, value }` je Farbe (die Textur folgt in T029), der Filter nach Farbe trifft, wenn irgendeine Farbe irgendeiner Ausführung passt (FR-003). `app/tools/searchCatalog.ts` und seine Beschreibung geben `colors` aus. Tests in `search.test.ts` und `app/tools/searchCatalog.test.ts`.
- [ ] T012 [US1] `ColorDot.vue` in `app/components/studio/` anlegen (Farbpunkt aus `color` und optional `texture`, die Textur kommt in T033; Größe über Klasse), die vier Kopien ersetzen in `CatalogPanel.vue`, `ColorManager.vue`, `ColorSwatch.vue`, `VariantPicker.vue`; Zeile in `DESIGN.md` (Ausführung des Punktes: Farbwert aus den Daten, siehe Ausnahme Abschnitt 8). Von Hand prüfen: Punkte sehen aus wie vorher.
- [ ] T013 [US1] `VariantColors.vue` in `app/components/studio/` anlegen: Chips (`ShadcnBadge` in `muted`, `ColorDot`, Name, Entfernen-Knopf) und "Farbe hinzufügen" über `ColorSwatch`; ruft `variant.add_color` und `variant.remove_color` auf; leer zeigt den Text "Farbe des Materials" (`variants.colorOfMaterial`); eine Zurückweisung (Objektteil) erscheint als Toast mit dem Grund (der Store zeigt ihn schon). In `VariantRow.vue` ersetzt es das einzelne Farbfeld (Zeile 5). Schlüssel `variants.colors`, `variants.addColor`. Zeile in `DESIGN.md`.
- [ ] T014 [P] [US1] `CatalogPanel.vue` (`colorsOf`) und `CatalogItemDetails.vue`: alle Farben der Ausführungen des Teils zeigen (bis fünf Punkte in der Kachel, wie bisher), aus `ItemView` (T011). 
- [ ] T015 [US1] `app/lib/commands/uiActions.ts`: Einträge für `variant.add_color`, `variant.remove_color` mit `app/components/studio/VariantColors.vue`, `variant.update` und `variant.create` mit den Dateien, die `colors` senden. `app/lib/commands/coverage.test.ts` und `docs.test.ts` laufen grün.

**Checkpoint**: Story 1 ist für sich nutzbar: Farben je Ausführung anlegen, ändern, filtern, per Befehl und von Hand.

---

## Phase 4: User Story 2 - Beim Platzieren die Farbe wählen (Priority: P1)

**Ziel**: Platzieren, Wechseln und Objekte tragen die gewählte Farbe, ein Teil lässt sich auf eine andere Farbe seiner Ausführung umstellen.

**Unabhängiger Test**: Quickstart Szenario 2 und 4.

- [ ] T016 [US2] `app/lib/commands/handlers/part.ts`: `part.place` und `part.replace` um `color?` erweitern (Schema und Beschreibung, ohne Angabe die erste Farbe, eine fremde Farbe: `invalid_input`, `path: args.color`, `validValues`: ihre Farben); `part.refresh` behält die Farbe des Teils, wenn die Ausführung sie noch führt, sonst die erste (`fassung.color.id`). Tests in `part.test.ts`, `partEdit.test.ts`.
- [ ] T017 [US2] `app/lib/commands/handlers/partEdit.ts` (`part.update`): `color?`; mit `variant` zusammen die Farbe aus der neuen Ausführung; ohne `color` bei neuem `variant` bleibt die Farbe, wenn die neue Ausführung sie führt, sonst die erste; allein stellt `color` die Farbe um, ein Schritt im Verlauf, Position, Größe und Ebene bleiben (FR-006). Test in `variantSwitch.test.ts` und `partEdit.test.ts` (Rückgängig stellt die vorige Farbe wieder her, SC-004).
- [ ] T018 [US2] `app/lib/commands/handlers/catalogObject.ts`: `MemberSpec` und `memberSchema` um `color?` (muss in der Farbliste der Ausführung des Teils stehen, sonst `invalid_input` mit den gültigen; ohne Angabe die erste), `MemberRow` und `writeObject` schreiben `colorId`, `object.place` gibt `makeFassung(draft, partItem, variant, member.colorId ?? undefined)` weiter, `catalog.update_object` prüft geänderte `members` wie `create_object`. Die Datei hat 402 Zeilen: wächst sie über 470, die Mitgliederlogik (`MemberSpec`, `memberSchema`, `writeObject`, Prüfung) in `app/lib/commands/handlers/catalogMembers.ts` ziehen. Tests in `catalogObject.test.ts` (Objekt aus zwei Teilen in zwei Farben, Einsetzen ohne Rückfrage, Objekt aus der Zeit vor der Spec mit `null` setzt die erste Farbe).
- [ ] T019 [P] [US2] `app/lib/checks/colorOffered.ts` nach dem Muster von `sizeOffered.ts` anlegen und in `app/lib/checks/run.ts` eintragen: Hinweis (Stufe Hinweis, nicht Fehler) `color_not_offered`, wenn `part.fassung.color.id` nicht in `variantColors` der Ausführung des Teils steht; ohne Katalogteil oder Ausführung bleibt sie still. Meldungstext in `de` und `en` als Schlüssel `checks.colorNotOffered`. Test `app/lib/checks/colorOffered.test.ts` (FR-008) und `app/tools/runChecks.test.ts` für das Werkzeug.
- [ ] T020 [US2] `app/lib/studio/placeFromCatalog.ts`: `PlaceRequest.colorId?`, `PlacePlan` `choose` liefert Paare aus Ausführung und Farbe, `planPlace` gibt `color` im Befehl mit; hat das Teil nur eine solche Kombination, wird ohne Rückfrage platziert (FR-004). `app/composables/usePlaceFromCatalog.ts`: `choose(variantId, colorId)`. Test in `placeFromCatalog.test.ts`.
- [ ] T021 [US2] `VariantPicker.vue`: ein Eintrag je Ausführung × Farbe (`ColorDot`, Beschriftung Material · Farbe), Abbrechen setzt nichts. `PropertyPanel.vue`: Auswahl der Farbe neben der Ausführung (`UiSelect`, nur die Farben der Ausführung des Teils), ruft `part.update` mit `color`; der bestehende Hinweis "Katalog ist neuer" bleibt. Die Beschriftung einer Ausführung in `VariantPicker.vue` (Zeile 29), `PropertyPanel.vue` (`variantOptions`, Zeile 132) und `ObjectComposer.vue` (`variantsOf`, Zeile 66) liest heute `variant.colorId` und nennt nur eine Farbe: Sie nennt künftig nur das Material (bei mehreren Farben mit ihrer Anzahl), die Farbe steht im eigenen Feld oder Eintrag. `ObjectComposer.vue`: je Teil Auswahl der Farbe aus der Ausführung (setzt sich auf die erste, wenn die Ausführung wechselt), sendet `members[].color`. Schlüssel `catalog.chooseColor`, `property.color`, `object.color`. `DESIGN.md`: die Zeilen der drei Komponenten ergänzen.
- [ ] T022 [US2] `app/lib/commands/uiActions.ts`: `part.update` mit `color` (`PropertyPanel.vue`), `part.place` (`placeFromCatalog.ts`), `catalog.create_object` und `catalog.update_object` (`ObjectComposer.vue`). `coverage.test.ts` grün.

**Checkpoint**: Story 1 und 2 zusammen liefern den ersten Teil des Wunsches vollständig (mehrere Farben festlegen und wählen).

---

## Phase 5: User Story 3 - Farben mit Textur (Priority: P2)

**Ziel**: Eine Farbe trägt optional eine Textur aus fünf mitgelieferten Mustern, sichtbar in Ansicht, Katalogkachel, Projektvorschau und `get_preview`; Änderungen an Farben markieren Teile als "Katalog ist neuer".

**Unabhängiger Test**: Quickstart Szenario 3 und 7.

- [ ] T023 [P] [US3] `app/lib/render/colorMix.ts` anlegen: `mix(hex, toward, amount)` und `tones(hex, tone)` für `dark` und `light` aus einem `#rrggbb`; keine Farbliterale im Code (die Ziele sind `0` und `255` je Kanal). Testdatei `colorMix.test.ts` (Grenzen, Eingabe in Groß- und Kleinschreibung, Ergebnis bleibt `#rrggbb`).
- [ ] T024 [P] [US3] `app/lib/render/textures.ts` anlegen: die fünf Muster `wood-light`, `wood-dark`, `veneer`, `wood-cross`, `plywood` als Beschreibung (Schlüssel, Namen `de`/`en`, Kachelgröße in mm zwischen 20 und 60, Pfade mit Strichbreite, Ton `dark` oder `light` und Deckkraft) und die Ausgaben: `textureKeys`, `textureOf(key)` (unbekannter Schlüssel: `undefined`), `patternSvg(key, baseColor, id)` (SVG-`<pattern>` als Text mit `patternUnits="userSpaceOnUse"`, Grundton als Rechteck, Töne aus `colorMix.ts`) und `textureDataUrl(key, baseColor, tilePx)` für CSS. Das Muster hat feste Größe und Richtung in mm, jedes Muster feste Stärke, nichts davon ist einstellbar. Testdatei `textures.test.ts`: fünf Schlüssel, jedes Muster liefert gültiges SVG ohne `<script>`, unbekannter Schlüssel `undefined`, derselbe Eingang gibt dasselbe Ergebnis, die Datei enthält kein Farbliteral (Test liest die Quelle).
- [ ] T025 [US3] `app/lib/commands/handlers/color.ts`: `color.create` mit `texture?` (Aufzählung `textureKeys`, `invalid_input`, `path: args.texture`, `validValues`), `color.update` mit `texture?` und `clearTexture?` (nicht zusammen); eine Änderung von `value`, `transparency` oder `texture` erhöht die `revision` jedes Katalogteils aus `colorUsers` (T005), eine Änderung nur von `name` nicht (FR-016). Beschreibungen nennen die gültigen Texturen (FR-019). Tests in `color.test.ts`.
- [ ] T026 [P] [US3] `app/lib/commands/handlers/material.ts` (`material.update`, Zeile um 85): ändert sich `color`, steigt die `revision` der Katalogteile, deren Ausführungen ohne eigene Farbe das Material nutzen (alte und neue Farbe). Test in `material.test.ts`.
- [ ] T027 [US3] `app/lib/catalog/fassung.ts`: `makeFassung` schreibt `texture` der Farbe in `fassung.color` (nur wenn gesetzt). Test in `fassung.test.ts`: mit und ohne Textur, ein Teil ohne `texture` in der Fassung bleibt gültig (FR-016, FR-015).
- [ ] T028 [US3] `app/lib/render/scene.ts`: `SceneItem` um `texture?` erweitern (aus `fassung.color.texture`, nur wenn `textureOf` den Schlüssel kennt). `app/lib/render/preview.ts`: `draw` sammelt die Paare aus Muster und Farbe, schreibt je Paar ein `<pattern>` in `<defs>` und füllt Teile mit `fill="url(#…)"`, die Deckkraft der Farbe bleibt am Teil; neue letzte Stufe vor `too_large`: ohne Muster zeichnen, die Antwort nennt `textures: "kept"` oder `"dropped"` (FR-020, `contracts/commands.md`). Tests in `app/lib/render/scene.test.ts` und `preview.test.ts`: Muster nur einmal je Paar, Teil ohne Textur unverändert, Verzicht bei kleinem `maxBytes`, gleiche Beschreibung wie `textures.ts` (SC-003), dieselbe Kachelgröße des Musters bei einem kleinen und einem großen Teil (das Muster zeigt auf einem kleinen Teil einen Ausschnitt, kein verkleinertes Muster).
- [ ] T029 [P] [US3] `app/lib/catalog/search.ts` und `app/tools/searchCatalog.ts`: `colors[].texture` in der Antwort; `app/lib/document/projectView.ts` (`PartView.color`): `texture` ergänzen; `app/tools/readProject.ts` und die Beschreibung der Werkzeuge nennen es; `app/lib/catalog/materialList.ts`: die Materialliste für Agenten nennt die Textur dort, wo sie die Farbe nennt (FR-014; eine Stückliste gibt es noch nicht, sie übernimmt es mit ihrer Spec). Tests in `search.test.ts`, `readTools.test.ts` und einer neuen `app/lib/catalog/materialList.test.ts`. Danach `pnpm ext:manifest`, damit `haextension/manifest.json` zu den Schemas passt (`app/tools/manifest.test.ts`).
- [ ] T030 [P] [US3] `app/lib/render/tilePicture.ts` anlegen: `tilePicture(previewSvg, color, texture)` ersetzt in der gespeicherten Vorschau (`fill="currentColor"`) den Fuß durch den Grundton oder `url(#muster)` samt `<defs>`, gibt die Datenadresse zurück; Vorschau ohne `fill="currentColor"` oder leer: unverändert beziehungsweise leer. Testdatei `tilePicture.test.ts` (mit und ohne Textur, leere Vorschau, Ergebnis enthält keine Rohmarkierung im Adresstext).
- [ ] T031 [US3] `app/components/studio/StudioCanvas.vue`: `<defs>` mit den Mustern der Szene (Schleife über die Paare, `<pattern>` aus der Beschreibung in `textures.ts` als Vorlage, kein `v-html`), `:fill` der Teile auf `url(#…)` wenn `item.texture` gesetzt ist, `:fill-opacity` unverändert. Von Hand prüfen: das Muster bleibt beim Verschieben, Drehen und Skalieren ruhig (FR-013). Kommentar zur Farbausnahme bleibt.
- [ ] T032 [US3] `CatalogPanel.vue` und `CatalogItemDetails.vue` (Bild des gewählten Teils, Zeile 59): die Kachel eines Katalogteils zeigt `tilePicture` mit Farbe und Textur der ersten Farbe seiner ersten Ausführung (Rückfall: Silhouette in Textfarbe wie bisher, auch für Katalogobjekte). `previewMask` bleibt für den Rückfall. Von Hand prüfen: Kachel und Detailansicht zeigen dieselbe Maserung, Objekte unverändert.
- [ ] T033 [US3] `ColorDot.vue` zeigt die Textur über `textureDataUrl` als Hintergrundbild über dem Grundton. `TexturePicker.vue` in `app/components/studio/` anlegen: Raster der fünf Muster als Vorschau auf der aktuellen Farbe plus "Keine"; ein unbekannter Schlüssel erscheint als "Unbekannt: …" und bleibt erhalten, bis der Nutzer ihn ändert (FR-015); `ShadcnPopover` und `ShadcnButton` wie in `ColorSwatch.vue`. Schlüssel `textures.<key>`, `textures.none`, `textures.unknown`, `colors.texture`. Zeilen in `DESIGN.md`.
- [ ] T034 [US3] `ColorSwatch.vue`: im Formular "Neue Farbe" das Feld Textur (`TexturePicker`), der Farbpunkt zeigt sie. `ColorManager.vue`: je Farbzeile `TexturePicker`, ruft `color.update` mit `texture` oder `clearTexture`. `app/lib/commands/uiActions.ts`: `color.update` und `color.create` mit den Dateien. `DESIGN.md`: den Satz zur Ausnahme für abgeleitete Töne in Abschnitt 8 (Werte aus den Daten, hier aus dem Farbwert der Farbe gemischt, kein Farbliteral) und die Zeilen für `ColorSwatch` und `ColorManager`. `app/lib/design.test.ts` grün.
- [ ] T035 [US3] Test, dass dieselbe Beschreibung an allen vier Zeichenorten steht (SC-003): `app/lib/render/textureSites.test.ts` baut ein Projekt mit einem texturierten Teil und prüft, dass `renderPreview`, `renderThumbnail` (`app/lib/render/thumbnail.ts`), `tilePicture` und `patternSvg` dasselbe Muster (gleiche Pfade, gleiche Kachelgröße) enthalten und dass ein Teil mit Textur und Durchsichtigkeit `clear` die Deckkraft behält (FR-013).

**Checkpoint**: Story 3 ist sichtbar: Maserung an vier Orten, Farbänderungen markieren Teile.

---

## Phase 6: User Story 4 - Mitgelieferte Farben mit passender Textur (Priority: P3)

**Ziel**: Ein neuer Vault zeigt Holz wie Holz.

**Unabhängiger Test**: Quickstart Szenario 6.

- [ ] T036 [US4] `app/lib/catalog/defaults.ts`: `DEFAULT_COLORS` um `texture`: nur die Farbe `default-color-natur` bekommt `wood-light` (sie ist die einzige Holzfarbe, Sperrholz Birke und Vollholz teilen sie), alle anderen Farben bleiben `null`; `wood-dark`, `veneer`, `wood-cross` und `plywood` sind für eigene Farben des Nutzers da; keine neuen Farbliterale (die Farbwerte stehen schon dort, die Ausnahme in `design-check.config.json` gilt). `app/lib/commands/handlers/catalog.ts` (`catalog.seed_defaults`) schreibt `texture` mit; `app/lib/commands/handlers/example.ts` bleibt unverändert (seedet nur bei leerem Katalog). Test in `defaults.test.ts`: Holzfarben haben eine bekannte Textur, Acryl keine; ein Katalog mit vorhandenen Farben wird nicht verändert (FR-017).
- [ ] T037 [US4] `app/lib/examples/examples.test.ts`: im frischen Dokument tragen die Sperrholzteile der Beispiele (Farbe Natur über das Material) `fassung.color.texture`, das klare Acryl nicht (SC-007); `app/lib/render/thumbnail.test.ts`: `exampleThumbnail("schwibbogen")` enthält ein `<pattern>`.

**Checkpoint**: Alle vier Stories sind ohne die anderen prüfbar, zusammen vollständig.

---

## Phase 7: Abschluss und Querschnitt

- [ ] T038 [P] `tests/perf/largeProject.test.ts`: `renderPreview` mit 200 texturierten Teilen in wenigen Farben bleibt unter 48 KiB oder meldet `textures: "dropped"`, ohne `too_large` (SC-006). Die Startseite mit 100 Projekten: Kacheln zeichnen weiter erst bei Sichtbarkeit (keine Änderung nötig, Test dokumentiert es durch `useThumbnail`).
- [ ] T039 [P] Migration über die Beispiel- und Testprojekte: `app/database/schemas/migration.test.ts` ergänzen um ein Projekt aus `tests/fixtures/projects/*.json` im Stand `0000`, nach `0001` identische Teile und Fassungen (SC-002).
- [ ] T040 `app/i18n/locales/de.json` und `en.json` auf Vollständigkeit prüfen (`locales.test.ts`, `usage.test.ts`), `README.md` kurz um Farben je Ausführung und Texturen ergänzen, falls sie Katalog und Farben beschreibt.
- [ ] T041 `pnpm check` im Worktree (Lint, Typen, Design-Prüfung, alle Tests). Dann den Quickstart (`quickstart.md`) Szenario 1 bis 7 im Vault durchgehen und das Ergebnis im Pull Request festhalten. Offen bleibt, was nur im Vault zu sehen ist.
- [ ] T042 Pull Requests nach der Konstitution: zuerst `feat/project-thumbnails` (nach `main`, ohne Squash), danach `feat/catalog-colors-textures` (baut darauf auf). Conventional Commits je Aufgabe oder Aufgabengruppe, kein Commit auf `main`.

---

## Abhängigkeiten und Reihenfolge

- Phase 1 vor Phase 2. Phase 2 blockiert alle Stories (T002 bis T006, in dieser Reihenfolge; T005 kann nach T003 parallel zu T004 laufen).
- **US1** (T007 bis T015) hängt nur an Phase 2. T012 (`ColorDot`) vor T013.
- **US2** (T016 bis T022) hängt an Phase 2 und für die Oberfläche (T021) an US1 (`VariantColors`, `ColorDot`). Die Befehle T016 bis T019 sind unabhängig von US1.
- **US3** (T023 bis T035): Logik (T023 bis T030) hängt nur an Phase 2. Oberfläche T033 und T034 hängen an T012 (`ColorDot`) und T024. T025 und T026 hängen an T005 (`colorUsers`).
- **US4** (T036, T037) hängt an T024 (Schlüssel) und T027.
- Abschluss nach allen Stories.

### Parallele Gelegenheiten

- Phase 2: T005 neben T004.
- US1: T009, T010, T014 laufen parallel zu T007/T008 (andere Dateien).
- US2: T019 neben T016 bis T018.
- US3: T023, T024, T026, T029, T030 sind parallel, danach T028 und T031 bis T034.
- US1 und US3 (Logik) können von verschiedenen Personen gleichzeitig bearbeitet werden.

### Beispiel: US3 parallel

```text
Task: T023 colorMix.ts
Task: T024 textures.ts
Task: T026 material.update erhöht die Revision
Task: T030 tilePicture.ts
```

## Strategie der Umsetzung

- **MVP**: Phase 1, Phase 2 und US1. Danach kann man mehrere Farben festlegen und filtern, bevor das Platzieren sie nutzt.
- **Erster Wunsch vollständig**: US1 und US2 (beide P1). Hier lässt sich schon ausliefern.
- **Zweiter Wunsch**: US3, dann US4.
- Jede Story endet mit einem Checkpoint, an dem `pnpm check` grün sein muss, bevor die nächste beginnt.
- Commits klein halten, je Aufgabe oder Gruppe, Conventional Commits (`feat(catalog): …`, `feat(render): …`, `test(…)`).
