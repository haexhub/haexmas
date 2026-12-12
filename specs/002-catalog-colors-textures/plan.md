# Implementation Plan: Farben und Texturen im Katalog

**Branch**: `feat/catalog-colors-textures` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-catalog-colors-textures/spec.md`

## Summary

Eine Ausführung führt künftig eine Liste von Farben statt einer einzigen (neue Tabelle mit festen Zeilen-Ids nach dem Muster der Tags, die alte Spalte bleibt als Spiegel der ersten Farbe für ältere Versionen). Beim Einsetzen und Wechseln wählt der Nutzer oder Agent die Farbe aus dieser Liste, ein Katalogobjekt hält sie je Teil fest. Eine Farbe bekommt eine optionale Textur aus fünf mitgelieferten Vektormustern. Muster entstehen aus einer Beschreibung in Code und werden als SVG-`pattern` gezeichnet, fest in der Ebene des Entwurfs, die Töne aus dem Farbwert abgeleitet. Dieselbe Beschreibung speist Ansicht, Katalogkachel, Projektvorschau und `get_preview`. Eine Änderung an einer Farbe erhöht die Revision der Katalogteile, die sie führen, damit Teile in Projekten als "Katalog ist neuer" erscheinen. Begründungen in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript (strict), Vue 3.5, Nuxt 4.2, Node aus dem Nix-Devshell (wie Spec 001)

**Primary Dependencies**: keine neue. `drizzle-orm`/`drizzle-kit` für die Migration, `immer` für Verlauf, `@vueuse/core`. Muster sind eigener Code, keine Bibliothek (Ponytail-Regel).

**Storage**: SQLite des Vaults über das SDK. Eine Migration `0001`: Spalte `colors.texture`, Spalte `catalog_object_members.color_id`, Tabelle `catalog_variant_colors` samt Überführung der vorhandenen `catalog_variants.color_id`. Siehe [data-model.md](data-model.md).

**Testing**: vitest wie in Spec 001. Unit-Tests für Muster, Farbliste, Revisionserhöhung und Prüfung; Befehlstests gegen Test-Datenbank; Migrationstest mit einer Datenbank im Stand von `0000`; Abdeckungstest der Befehle (`coverage.test.ts`) und der Beschreibungen (`docs.test.ts`); Test, der die vier Zeichenorte (Ansicht, Kachel, Projektvorschau, `get_preview`) auf dieselbe Muster-Beschreibung festlegt (SC-003).

**Target Platform**: Iframe im haex-vault, Desktop und Telefon (kompakter Modus unter `md`)

**Project Type**: Einzelne Webanwendung als haextension (wie Spec 001)

**Performance Goals**: `get_preview` mit 200 texturierten Teilen unter 48 KiB oder mit Hinweis auf den Verzicht (SC-006). Startseite mit 100 Projekten gleich schnell bedienbar wie vorher (Kacheln zeichnen erst bei Sichtbarkeit, Spec der Projektkacheln).

**Constraints**: Eingabeschema nur in der Teilmenge des Manifests (`type`, `description`, `properties`, `required`, `items`, `enum`), nur Text beim Modell, keine Farbliterale im Code (DESIGN.md), Dateien höchstens 500 Zeilen, keine neue Abhängigkeit, Versionsmischung zwischen Geräten muss ohne Fehler laufen (FR-015)

**Scale/Scope**: Katalog bis etwa 1000 Einträge, Projekte bis 200 Teile. Fünf Muster, bis zu etwa 20 Farben im Vault, bis zu etwa 8 Farben je Ausführung.

## Reuse

**Reused as it is**
- Tabellenmuster mit festen Zeilen-Ids für die neue Tabelle „Farben je Ausführung“: `tagRowId` und `addTags` in [tags.ts:34](app/lib/catalog/tags.ts#L34), Befehle in [tag.ts](app/lib/commands/handlers/tag.ts). Dasselbe Muster löst das Zusammenführen zweier Geräte, ohne dass eine Farbe verloren geht.
- `removeRow` ([rows.ts](app/lib/document/rows.ts)), `findColor` und `inUse` ([args.ts:69](app/lib/commands/handlers/args.ts#L69), [color.ts:79](app/lib/commands/handlers/color.ts#L79)) für „Farbe benutzt“.
- `buildScene` ([scene.ts:42](app/lib/render/scene.ts#L42)), `renderPreview` ([preview.ts](app/lib/render/preview.ts)), `renderThumbnail` (neu auf diesem Branch): Die Projektvorschau auf der Startseite und `get_preview` bekommen die Textur allein durch die Erweiterung der Zeichnung.
- `catalogState` und `part.refresh` ([fassung.ts:44](app/lib/catalog/fassung.ts#L44), [part.ts:150](app/lib/commands/handlers/part.ts#L150)) für die Aktualisierung von Teilen.
- Die Prüfung `checkSizeNotOffered` ([sizeOffered.ts](app/lib/checks/sizeOffered.ts)) als Vorlage für die Prüfung „Farbe wird nicht mehr angeboten“.

**Extended**
- `makeFassung` ([fassung.ts:24](app/lib/catalog/fassung.ts#L24)) bekommt ein optionales `colorId` und trägt die Textur in die Kopie. Ohne Angabe gilt die erste Farbe der Ausführung, sonst die des Materials. Betroffene Aufrufer: `part.place`, `part.refresh`, `part.replace` ([part.ts](app/lib/commands/handlers/part.ts)), `part.update` ([partEdit.ts:112](app/lib/commands/handlers/partEdit.ts#L112)), `object.place` ([catalogObject.ts:380](app/lib/commands/handlers/catalogObject.ts#L380)) und die Vorlage ([template.ts:74,174](app/lib/commands/handlers/template.ts#L74)). Die Vorlage und `part.refresh` ändern sich nicht im Verhalten, `part.refresh` behält die Farbe des Teils, wenn die Ausführung sie noch hat.
- `variant.create/update` und `addVariant` ([variant.ts](app/lib/commands/handlers/variant.ts), [variants.ts:160](app/lib/catalog/variants.ts#L160)): zusätzlich `colors` als Liste. Das alte `color` bleibt als eine Farbe gültig.
- `color.create/update/delete` ([color.ts](app/lib/commands/handlers/color.ts)): zusätzlich `texture`, und das Löschen prüft auch die neue Tabelle und die Objektteile.
- `MemberSpec` und `memberSchema` ([catalogObject.ts:14](app/lib/commands/handlers/catalogObject.ts#L14)) bekommen `color` (FR-022). Außerdem `catalog.promote` ([part.ts:271](app/lib/commands/handlers/part.ts#L271)) und `catalog.create_part`.
- `effectiveColor` und `ItemView` ([search.ts:107](app/lib/catalog/search.ts#L107)): alle Farben der Ausführungen, und der Filter trifft, wenn irgendeine passt.
- `SceneItem` ([scene.ts](app/lib/render/scene.ts)) und die Zeichnung in [StudioCanvas.vue:33](app/components/studio/StudioCanvas.vue#L33): Textur als Muster über dem Grundton.
- Oberfläche: `ColorSwatch.vue` (Textur im Formular „Neue Farbe“ und im Farbpunkt), `ColorManager.vue` (Textur je Farbe), `VariantPicker.vue` und `planPlace` ([placeFromCatalog.ts:44](app/lib/studio/placeFromCatalog.ts#L44)) mit Ausführung × Farbe, `PropertyPanel.vue` (Farbwahl am Teil), `ObjectComposer.vue` (Farbe je Teil), `CatalogPanel.vue` (Kachel mit Farbe und Textur statt Silhouette).
- `defaults.ts` (Holzfarben bekommen eine Textur, nur beim Seeden), `materialList.ts` (Materialliste für Agenten nennt die Textur), Datenbank (Migration 0001, `store.ts`, `types.ts`, Manifest).

**New**
- `app/lib/render/textures.ts`: die feste Liste der Muster mit Name, Muster und Größe. Es gibt noch nichts Vergleichbares (Suche nach „texture“ und „pattern“ ergab nur den SVG-Import).
- Tabelle `catalog_variant_colors` und Spalten `colors.texture` und `catalog_object_members.color_id`. Das alte `catalog_variants.color_id` wird in die neue Tabelle überführt.
- `app/lib/checks/colorOffered.ts` (Hinweis, Vorlage `sizeOffered.ts`) und `app/components/studio/VariantColors.vue` (Chips in der Ausführungszeile, nutzt `ColorSwatch` zum Hinzufügen; `TagInput` kommt nicht in Frage, weil es freie Texte statt Katalogfarben erwartet).

**Ergänzungen aus der Planung** (zu den Listen oben, sie ändern sie nicht)
- Zusätzlich neu: `app/lib/catalog/variantColors.ts` (Farbliste einer Ausführung lesen und schreiben, `colorUsers` für die Revision), `app/lib/render/colorMix.ts` (Töne aus einem Farbwert) und `app/lib/render/tilePicture.ts` (Katalogkachel als Bild). Kandidaten, die sich nicht erweitern ließen: `effectiveColor` in `search.ts` kennt nur eine Farbe und ist nicht exportiert (wird auf `variantColors` umgestellt), `makePreview` liefert nur eine Silhouette in `currentColor`.
- Zusätzlich erweitert: `material.update` ([material.ts:85](app/lib/commands/handlers/material.ts#L85)) erhöht die Revision, wenn sich die Farbe eines Materials ändert (Ausführungen ohne eigene Farbe übernehmen sie), und `app/lib/commands/uiActions.ts` führt die neuen Befehle.

## UI Building Blocks

**Reused as it is**
- `ShadcnBadge` (Chips in `muted`, wie in [CatalogPanel.vue](app/components/studio/CatalogPanel.vue)), `UiSelect`, `UiButtonDelete`, `ShadcnPopover`, `ShadcnDialog`, `ShadcnSkeleton`.
- [ProjectCard.vue](app/components/studio/ProjectCard.vue) und [ProjectThumbnail.vue](app/components/studio/ProjectThumbnail.vue): Sie zeigen die Textur durch die erweiterte Zeichnung, ohne eigene Änderung.
- [CheckList.vue](app/components/studio/CheckList.vue) (Hinweis in `tertiary` für „Farbe wird nicht mehr angeboten“) und [HistoryPanel.vue](app/components/studio/HistoryPanel.vue) (Farbwechsel ist ein Schritt).
- Rückmeldungen nach `DESIGN.md` Abschnitt 6: Die Änderung ist der Beleg, ein abgelehnter Befehl (unbekannte Farbe oder Textur) kommt als Toast mit dem Grund, ein leeres Farbfeld erklärt „Farbe des Materials“ (vorhanden: `variants.colorOfMaterial`).

**Extended**
- [ColorSwatch.vue](app/components/studio/ColorSwatch.vue): Textur im Formular „Neue Farbe“ und im Farbpunkt.
- [ColorManager.vue](app/components/studio/ColorManager.vue): Textur je Farbzeile.
- [VariantRow.vue](app/components/studio/VariantRow.vue): Das einzelne Farbfeld wird die Chipzeile (siehe neu).
- [VariantPicker.vue](app/components/studio/VariantPicker.vue): ein Eintrag je Ausführung × Farbe.
- [PropertyPanel.vue](app/components/studio/PropertyPanel.vue): Farbwahl neben der Ausführung. Der bestehende Hinweis „Katalog ist neuer“ trägt die Aktualisierung.
- [ObjectComposer.vue](app/components/studio/ObjectComposer.vue): Farbwahl je Teil.
- [CatalogPanel.vue](app/components/studio/CatalogPanel.vue): Kachel in Farbe und Textur der ersten Ausführung statt Silhouette in Textfarbe.
- [StudioCanvas.vue](app/components/studio/StudioCanvas.vue): Textur als Muster über dem Grundton.
- Jede Erweiterung bekommt ihre Zeile in `DESIGN.md` im selben Schritt.

**New**
- `VariantColors.vue` (Chips mit Entfernen, „Farbe hinzufügen“ über `ColorSwatch`): Nichts Vorhandenes zeigt eine Liste gewählter Katalogfarben. `TagInput` erwartet freie Texte.
- `TexturePicker.vue` (Raster der Muster als Vorschau, plus „Keine“): Es gibt noch keine Auswahl mit Bild.
- `ColorDot.vue` (Farbpunkt mit Textur): Der Punkt steht heute viermal inline ([CatalogPanel](app/components/studio/CatalogPanel.vue), [ColorManager](app/components/studio/ColorManager.vue), [ColorSwatch](app/components/studio/ColorSwatch.vue), [VariantPicker](app/components/studio/VariantPicker.vue)). Mit Textur würde jede Kopie wachsen, deshalb entsteht ein gemeinsamer Baustein, den die vier ersetzt.
- Alle drei liegen in `app/components/studio/` und bekommen eine Zeile in `DESIGN.md`.

**Nicht entschieden in `DESIGN.md`:** Muster brauchen Hell- und Dunkeltöne. Farbliterale im Code sind verboten, die Ausnahme gilt nur für Werte aus den Daten. Die Töne werden deshalb zur Laufzeit aus dem Farbwert der Farbe abgeleitet (heller und dunkler gemischt), es steht also keine Farbe im Code. `DESIGN.md` bekommt dafür einen Satz bei den Ausnahmen (Abschnitt 8). Das ist eine Auslegung der bestehenden Regel, kein Bruch.

## Constitution Check

*GATE: vor Phase 0 geprüft, nach Phase 1 erneut.*

| Regel | Stand |
|---|---|
| Speckit-Ablauf (specify, clarify, plan, tasks, implement) | Eingehalten bis hier. |
| Änderungen in einem Worktree des Repositories | Eingehalten (Worktree `catalog-colors-textures`). |
| Conventional Commits, kein Squash, Pull Request nach `main` | Gilt für die Umsetzung. Zwei PRs: Projektkacheln (`feat/project-thumbnails`) zuerst, dann dieser Branch, der darauf aufbaut. |
| Ponytail, keine neue Abhängigkeit | Eingehalten. Muster, Farbmischung und Kachelbild sind kleine eigene Module. |
| Graphify zuerst, bestehendes erweitern | Siehe "Reuse". Vor jeder neuen Funktion in der Umsetzung `graphify query`. |
| Dateien höchstens 500 Zeilen, Funktionen mit einer Aufgabe | [catalogObject.ts](app/lib/commands/handlers/catalogObject.ts) hat 402 Zeilen: Die Farbe je Teil kommt dort hinein, solange es unter 470 bleibt, sonst wird die Mitgliedergruppe in eine eigene Datei gezogen. `variantColors.ts` und `textures.ts` sind eigene Dateien, damit `variants.ts` und `scene.ts` nicht wachsen. |
| Tests getrennt vom Produktivcode | Eingehalten (`*.test.ts`). |
| DESIGN.md: gemeinsame Bausteine, keine Rohelemente, kein Farbliteral | Siehe "UI Building Blocks". Neue Bausteine stehen in `DESIGN.md` im selben Schritt. Ausnahme-Satz für abgeleitete Töne. |
| Keine lokalen Pfade, keine Geheimnisse, keine Agenten-Eigenverweise in Dateien | Dokumente nennen nur Pfade im Repository. |
| Jede Handlung der Oberfläche auch als Befehl | Eingehalten (siehe [contracts/commands.md](contracts/commands.md)), `coverage.test.ts` sichert es. |

Nach Phase 1: keine Verletzung. Offene Abweichungen: keine.

## Project Structure

### Documentation (this feature)

```text
specs/002-catalog-colors-textures/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── commands.md
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks, nicht Teil dieses Befehls
```

### Source Code (repository root)

```text
app/
├── database/
│   ├── schemas/index.ts                    # + colors.texture, + catalogVariantColors, + catalogObjectMembers.colorId
│   └── migrations/0001_*.sql (+ meta)      # Spalten, Tabelle, Überführung der alten Farbe
├── lib/
│   ├── catalog/
│   │   ├── variantColors.ts                # NEU: Liste lesen/schreiben, colorUsers, Rückfall auf Material
│   │   ├── fassung.ts                      # makeFassung(colorId?), Textur in der Kopie
│   │   ├── variants.ts, search.ts, defaults.ts, materialList.ts
│   ├── render/
│   │   ├── textures.ts                     # NEU: Liste der Muster, Beschreibung, SVG-Text
│   │   ├── colorMix.ts                     # NEU: Töne aus #rrggbb
│   │   ├── tilePicture.ts                  # NEU: Katalogkachel als Bild
│   │   ├── scene.ts, preview.ts            # Muster in SceneItem und <defs>
│   ├── checks/colorOffered.ts              # NEU (+ Eintrag in run.ts)
│   ├── commands/handlers/                  # color, variant, part, partEdit, catalog, catalogObject, material, template
│   ├── commands/uiActions.ts
│   └── studio/placeFromCatalog.ts
├── components/studio/                      # ColorDot, TexturePicker, VariantColors (neu); Rest erweitert
├── composables/usePlaceFromCatalog.ts
├── tools/                                  # searchCatalog, describeCommands (Texturen), readProject (Textur der Farbe)
└── i18n/locales/{de,en}.json               # textures.*, variants.colors, catalog.chooseColor, checks.colorNotOffered
DESIGN.md                                   # Zeilen für ColorDot, TexturePicker, VariantColors, Ausnahme für abgeleitete Töne
```

**Structure Decision**: Wie Spec 001, eine Webanwendung. Neue Logik in `app/lib/`, jeweils eine Aufgabe je Datei, Oberfläche nur in `app/components/studio/`.

## Reihenfolge der Arbeit

1. Datenbank und Typen (Schema, Migration mit Überführung, `DOC_TABLES`, `emptyDoc`, `store.ts`), Migrationstest.
2. `variantColors.ts`, `textures.ts`, `colorMix.ts` mit Tests (reine Logik).
3. Befehle und Fassung ("Extended" aus Reuse, samt Aufrufern), Revisionserhöhung, Prüfung, Suche, Werkzeuge, `uiActions`.
4. Zeichnung: `scene.ts`, `preview.ts` (mit Verzicht auf Muster bei Überschreitung), `tilePicture.ts`.
5. Oberfläche in der Reihenfolge der Bausteine: `ColorDot`, `TexturePicker`, `VariantColors`, dann die erweiterten Komponenten und `DESIGN.md`.
6. Standardfarben mit Textur, Materialliste, Beispielprojekte prüfen (SC-007), Quickstart durchgehen.

## Complexity Tracking

Keine Abweichung von der Konstitution, die zu begründen wäre.
