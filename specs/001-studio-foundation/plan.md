# Implementation Plan: haex-mas, Fundament

**Branch**: `feat/extension-foundation` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-studio-foundation/spec.md`

## Summary

haex-mas wird als Nuxt-4-Erweiterung für haex-vault gebaut (signiertes statisches Bundle im Iframe). Kern ist ein Katalog, aus dem alle Teile stammen (Katalogteile mit Ausführungen aus Material, Farbe, Größe und Bezugsquellen mit Preis sowie Tags), ein Projektdokument (Ebenen, Teile als Fassung des Katalogteils, Objekte, Vorlageninstanzen), eine Registratur typisierter Befehle mit Verlauf als Zeilenänderungen und ein SVG-Editor für die Handarbeit. Dieselben Befehle erreichen Agenten über neun Werkzeuge des Vaults (`apply_commands` als Stapel, Lesewerkzeuge, `delete_items` als einziges zerstörendes). Die Daten liegen in Tabellen mit echten Spalten, damit der Vault Änderungen je Feld über Geräte zusammenführt. Geometrie (Versatz, Schnitt, Prüfungen) läuft über `clipper2-wasm` hinter einer eigenen Schnittstelle. Die Begründungen stehen in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript (strict), Vue 3.5, Nuxt 4.2, Node aus dem Nix-Devshell (Version vom Flake festgelegt)

**Primary Dependencies**: `@haex-space/vault-sdk` ^6, `@haex-space/ui` 0.4.x (Nuxt-Layer mit shadcn-vue und reka-ui), `drizzle-orm`/`drizzle-kit`, Pinia, `@nuxtjs/i18n`, `@vueuse/core`, `immer` 11, `clipper2-wasm` 0.4.x, `svgpath` 2.x. Keine weitere neue Abhängigkeit (Ponytail-Regel). Die Ansicht ist ein eigener SVG-Editor ohne `konva` (R14).

**Storage**: Tabellen im verschlüsselten, geräteübergreifend abgeglichenen SQLite des Vaults über das SDK (spaltenweise Zusammenführung), siehe [data-model.md](data-model.md)

**Testing**: vitest. Unit-Tests für reine Logik (Tiefe, Platzierung, Geometrie, Prüfungen, Befehle, Verlauf, Vorlage), Integrationstests der Befehle und Werkzeuge gegen eine Test-Datenbank, Manifest- und Nur-Daten-Tests wie in `haex-mail`. Testdateien liegen getrennt vom Produktivcode (`*.test.ts` neben dem Modul, Fixtures in `tests/fixtures/`). Messungen für SC-005, SC-009 und SC-021 laufen als Tests mit Fixtures.

**Target Platform**: Iframe im haex-vault (Desktop und Telefon, kompakter Modus unter `md`), kein Netzwerk, keine Dateiberechtigung

**Project Type**: Einzelne Webanwendung als haextension (Frontend im Iframe, Werkzeuge laufen im selben Bundle)

**Performance Goals**: Ziehen und Skalieren unter 100 ms je Bild bei 200 Teilen (SC-005), Ansicht nach Einzeländerung unter 1 s und Übersicht unter 2 s (SC-009), Agentenänderung sichtbar unter 1 s (SC-002), Katalogsuche mit 500 Einträgen unter 1 s

**Constraints**: Antwort eines Werkzeugs höchstens 64 KiB Text und unter 60 s, höchstens 32 Werkzeuge (geplant 9), Eingabeschema nur in der Teilmenge des Manifests, nur Text beim Modell (daher Vorschau als SVG-Text), kein Feld für Zugangsdaten, Dateien höchstens 500 Zeilen

**Scale/Scope**: Ein Nutzer, mehrere Geräte. Projekte bis 200 Teile mit je bis 500 Konturpunkten, Katalog bis etwa 1000 Einträge

## Reuse

**Reused as it is** (als Paket-Abhängigkeit, ohne Änderung)

- **Vault-Anbindung, Datenbank und Werkzeuge für Agenten:** `@haex-space/vault-sdk`. Es liefert `registerMigrationsAsync`, `initializeDatabase`, `onSetup`/`setupComplete`, `client.tools.register` und `client.models`. Die Beschreibung steht in `vault-sdk/README.md` (Abschnitt "Tools for the Host's Agent").
- **Regeln für die Werkzeuge im Manifest** (Spec 018 von haex-vault): höchstens 32 Werkzeuge je Erweiterung, Name `[a-z][a-z0-9_]{0,31}`, Eingabeschema nur mit `type`, `description`, `properties`, `required`, `items`, `enum`, im Manifest nur ganze Zahlen, 1 bis 10 Beispielsätze je Sprache.
- **Oberflächenbausteine:** `@haex-space/ui` (haex-ui). Siehe "UI Building Blocks".
- **Technischer Unterbau** wie in `haextension/apps/haex-draw/package.json`: Nuxt 4, drizzle-orm und drizzle-kit, Pinia, `@vueuse/core`, `@nuxtjs/i18n`, vitest, `haex dev`/`haex sign`.

**Extended**

Nichts. Kein Artefakt in `haexmas` deckt etwas ab, und in `haextension` ist alles app-lokal, nicht in einem gemeinsamen Paket. `UiEntityTile` war der nächste Kandidat für die Katalogkachel (siehe "UI Building Blocks").

**New** (jeweils mit Kandidat und Grund, warum er nicht erweitert werden kann)

| Neu | Kandidat | Warum nicht erweiterbar | Datei (geplant) |
|---|---|---|---|
| Vault-Store: Migrationen, Datenbank, Design und Sprache vom Vault übernehmen | `haex-draw/app/stores/haexvault.ts:1-76` (Repository `haextension`) | App-lokal in `haextension`. Es als gemeinsames Stück herauszuziehen würde alle Apps dort verändern. | `app/stores/haexvault.ts` |
| Werkzeuge für Agenten nach dem Muster von haex-mail | `haex-mail/app/tools/index.ts` (`createTools(deps)`), `manifest.test.ts` (Manifest und Handler bleiben gleich), `noSecrets.test.ts` (keine Zugangsdaten) | Muster, kein Paket. Die Tests prüfen genau, was unsere Spec fordert (FR-033, FR-066). | `app/tools/index.ts`, `app/tools/manifest.test.ts`, `app/tools/noSecrets.test.ts` |
| Ansicht mit Zoom zum Mauszeiger, Verschieben und Pinch | `haex-draw/app/composables/useCanvasZoom.ts`, `useCanvasKeyboard.ts` (`isTypingTarget`) | Hängen an `useCanvasStore` von haex-draw (Strichzeichnen, Pixelraum). Wir brauchen Millimeterraum. Die Rechnung und `isTypingTarget` werden übernommen. | `app/composables/useViewport.ts`, `useEditorKeyboard.ts` |
| SVG lesen und in Konturen umrechnen | `haex-draw/app/composables/useSvgImport.ts:19-95` (`parseSvg`), `utils/canvas/svgStencil.ts` | Es sammelt nur Pfadtexte, kennt keine Transformationen, keine Kurvenglättung auf eine Genauigkeit in mm und keine Löcher (FR-037). Die Umwandlung von rect, circle, ellipse und polygon in Pfade wird übernommen. | `app/lib/svg/parseSvg.ts`, `app/lib/geometry/contour.ts` |
| Verlauf mit Rückgängig | `haex-draw/app/stores/canvas.ts:15-91`, Bibliothek `immer` (Patches und Gegenpatches) | Der Verlauf dort liegt nur im Speicher, hat keinen Urheber, keine Stapel und überlebt keinen Neustart (FR-048, FR-049). `immer` wird genutzt (R4), die Speicherung, Kürzung und der Urheber sind unsere. | `app/lib/history/` |
| Dokumentmodell, Befehle, Prüfungen, Vorlage Schwibbogen, Katalog, Suche, Tiefenberechnung | nichts Vergleichbares | Neu, das ist der Kern dieser Spec. | `app/lib/document/`, `app/lib/commands/`, `app/lib/checks/`, `app/lib/templates/`, `app/lib/catalog/` |

**Platzierung:** Die Ordner `app/lib/…` halten jeweils eine Aufgabe, so wächst keine Datei über die Grenze.

Zwei Dinge für die Planung, die beim Lesen gefunden wurden:

- **Grenze von 32 Werkzeugen und Angebot von höchstens 3 passenden je Schritt.** Der Plan bildet die Befehle deshalb auf neun Werkzeuge ab (siehe [research.md](research.md) R2 und [contracts/tools.md](contracts/tools.md)).
- **Gemeinsamer Vault-Store.** Der Vault-Store gehört eigentlich in ein gemeinsames Paket (haex-ui oder ein neues). Das wird hier nicht geändert, weil es `haextension` und alle seine Apps betrifft. Wir kopieren das Muster. Das Herausziehen ist eine eigene Änderung.

## UI Building Blocks

**Reused as it is** (aus `@haex-space/ui`, Pfade im Paket)

| Baustein | Wofür | Pfad |
|---|---|---|
| `ShadcnResizable` (PanelGroup, Panel, Handle) | Drei Bereiche des Editors mit einklappbaren, in der Breite merkbaren Seiten | `components/shadcn/resizable` |
| `ShadcnSheet` oder `ShadcnDrawer` | Seitenbereiche unter `md` als Schubfach | `components/shadcn/sheet`, `components/shadcn/drawer` |
| `ShadcnTabs` | Rechte Seite: Eigenschaften, Prüfungen, Verlauf | `components/shadcn/tabs` |
| `ShadcnToggleGroup`, `ShadcnTooltip` | Werkzeugleiste, Tastenkürzel im Tooltip | `components/shadcn/toggle-group`, `components/shadcn/tooltip` |
| `ShadcnTagsInput` | Tags am Katalogteil (Vorschläge, Chips) | `components/shadcn/tags-input` |
| `ShadcnCommand` | Suche im Katalog mit Treffern | `components/shadcn/command` |
| `ShadcnNumberField`, `UiInput`, `ShadcnSelect`, `UiSelectAction`, `ShadcnSwitch`, `ShadcnCheckbox`, `ShadcnSlider` | Eigenschaftsfelder (Position, Größe, Drehung), Auswahl von Material, Ausführung und Ebene, Sichtbarkeit und Sperre | `components/shadcn/*`, `components/ui/input`, `components/ui/select-action` |
| `ShadcnTable` | Liste der Ausführungen eines Katalogteils | `components/shadcn/table` |
| `ShadcnCollapsible`, `ShadcnScrollArea`, `ShadcnContextMenu`, `ShadcnDropdownMenu` | Teileliste mit aufklappbaren Objekten, Kontextmenü | `components/shadcn/*` |
| `ShadcnDialog`, `ShadcnAlertDialog`, `ShadcnPopover` | Ausführung bearbeiten, Bestätigung nur für Projekt und Katalog löschen, Farbfeld als Popover | `components/shadcn/*` |
| `ShadcnSonner` | Hinweis nach einer Änderungsserie eines Agenten mit Rückgängig-Knopf | `components/shadcn/sonner` |
| `ShadcnSkeleton`, `UiProgress`, `ShadcnBadge`, `ShadcnAlert` | Laden, Import-Fortschritt, Herkunft und Sperre als Badge, "Katalog ist neuer" als ruhiger Hinweis | `components/shadcn/*`, `components/ui/progress` |
| `ShadcnButton` | Alle Aktionen, eine Hauptaktion je Ansicht | `components/shadcn/button` |

**Extended**

Nichts. `UiEntityTile` war der nächste Kandidat für die Katalogkachel. Es ist aber eine Kachel mit Schalter für ein Gerät mit bestätigtem Zustand, ohne Vorschaubild und Tags. Es zu erweitern würde seinen Zweck verwässern und seine anderen Nutzer betreffen.

**New** (in `app/components/studio/` der Erweiterung, nie in einer Seite, jeweils mit einer Zeile in `DESIGN.md` §4, die dort schon steht)

| Neu | Warum nichts Vorhandenes passt | Pfad |
|---|---|---|
| `StudioCanvas` (Ansicht in Millimetern mit Auswahl, Griffen, Einrasten, Hilfslinien) | haex-draws `InfiniteCanvas.vue` ist ein Strichzeichner im Pixelraum an einem eigenen Store. `konva` fiel nach dem Vergleich weg: eigener SVG-Editor, Szene aus `app/lib/render/scene.ts` (R14) | `app/components/studio/StudioCanvas.vue` |
| `StudioToolbar` | Aufbau aus `ShadcnToggleGroup`, aber mit unseren Werkzeugen und Kürzeln | `StudioToolbar.vue` |
| `PartList` (Ebenen, Teile, Objekte als Baum, Ziehen zum Umordnen) | Es gibt keine Baumliste mit Sichtbarkeit, Sperre und Ziehen | `PartList.vue` |
| `CatalogPanel` und Katalogkachel (Vorschaubild, Name, Tags, Maße, Filter) | Siehe `UiEntityTile` oben | `CatalogPanel.vue` |
| `VariantEditor` | Zeilen mit Material, Farbe, Größenangabe, Preis, Bezugsquelle gibt es nirgends | `VariantEditor.vue` |
| `ColorSwatch` (Farbe aus den Daten wählen oder anlegen: Name, Farbwert, Durchsichtigkeit) | haex-draws `ColorPicker.vue` hängt an einem Zeichen-Paletten-Store | `ColorSwatch.vue` |
| `ShapeBuilder` (Grundformen Rechteck, Ellipse, Polygon aus angeklickten Punkten, FR-020) | Keine Zeichenfläche in der Schicht, und sie bleibt bewusst klein (der volle Vektor-Editor ist eine spätere Spec) | `ShapeBuilder.vue` |
| `MaterialManager` (Materialart, Farbe, Plattenformat, Mindeststegbreite, Standarddicke) | Es gibt keine Verwaltung für Daten mit eigenen Feldern, nur Tabellen und Dialoge zum Zusammenbauen | `MaterialManager.vue` |
| `TagInput` | Umhüllt `ShadcnTagsInput` um Vorschläge aus dem Katalog und das Bereinigen (Groß- und Kleinschreibung, Leerzeichen) | `TagInput.vue` |
| `PropertyPanel`, `CheckList`, `HistoryPanel` | Fachlich, keine Entsprechung in der Schicht | `PropertyPanel.vue`, `CheckList.vue`, `HistoryPanel.vue` |
| Layouts `editor` und `catalog` | Keine Arbeitsflächen-Layouts in haex-ui | `app/layouts/editor.vue`, `app/layouts/catalog.vue` |

**Feedback gegen DESIGN.md geprüft:** Erfolg zeigt sich im Zustand selbst, ein Hinweis kommt nur je Änderungsserie eines Agenten. Fehler eines Befehls erscheinen als Hinweis mit dem Grund, falsche Eingabe am Feld, Laden als Skeleton, Leere als ein Satz. Löschen ist sofort und rückgängig, nur Projekt und Katalog fragen nach.

**Korrekturen an `DESIGN.md`** (bereits eingearbeitet): Hinweis-Befunde nutzen `tertiary`, nicht `warning` (haex-ui trennt Hinweis und Warnung). Editor und Katalogansicht füllen als Arbeitsflächen das ganze Fenster (Ausnahme mit Grund, vom Operator bestätigt).

## Constitution Check

Gilt: `.spaex/constitution.md` (erzeugt von spaex). Die Datei `.specify/memory/constitution.md` von Spec Kit ist noch die leere Vorlage und bindet nichts. Die spaex-Konstitution ist unabhängig davon, deren Inhalt wird nicht hineinkopiert.

| Regel | Stand |
|---|---|
| Arbeit nur in `.worktrees/<branch>` | erfüllt (`feat-extension-foundation`) |
| Conventional Commits, keine Hinweise auf Agenten in Commits, Quelltext oder Dokumenten | erfüllt, wird bei jedem Commit geprüft |
| Über Pull Request nach `main`, kein Squash | wird eingehalten, kein Remote bisher |
| Keine Geheimnisse, keine lokalen absoluten Pfade in Dateien | erfüllt (Verweise nennen Repository und Pfad im Repository); `noSecrets`-Test für Schemas und Tabellen geplant |
| Dateien höchstens etwa 500 Zeilen, Tests in getrennten Dateien | Struktur unten teilt nach Aufgabe; Tests als `*.test.ts` neben dem Modul |
| TypeScript strict, Prüfung an Vertrauensgrenzen, keine unbehandelten Promises | Eingaben von Werkzeugen, SVG und Datenbank werden geprüft (R3, R6); ein Befehlsprüfer statt Typzusicherungen |
| Eine Design-Quelle, geteilte Bausteine | `DESIGN.md` vorhanden, Abschnitt "UI Building Blocks" oben |
| graphify-first beim Schreiben | greift, sobald Code existiert; der Graph wird nach jedem Commit erneuert |
| Ponytail: nichts bauen, was es gibt, keine neue Abhängigkeit ohne Not | drei neue Abhängigkeiten (`immer`, `clipper2-wasm`, `svgpath`) mit Begründung in R4 und R6; Validierung bewusst ohne Bibliothek (R3); Marktsicht in `docs/marktueberblick.md` |
| Änderungen an Harness-Konfiguration sind prüfpflichtig | nicht berührt |

Ergebnis: keine Verletzung, keine Einträge in Complexity Tracking. Nach Phase 1 erneut geprüft: unverändert.

## Project Structure

### Documentation (this feature)

```text
specs/001-studio-foundation/
├── plan.md              # Dieser Plan
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── tools.md         # die neun Werkzeuge
│   └── commands.md      # Befehlsregistratur
├── checklists/requirements.md
└── tasks.md             # Phase 2, folgt mit /speckit-tasks
```

### Source Code (repository root)

```text
flake.nix                      # Devshell mit Node und pnpm (neu)
package.json, nuxt.config.ts, drizzle.config.ts, vitest.config.ts
design-check.config.json       # Ausnahmen aus DESIGN.md Abschnitt 8
haextension.config.json
haextension/manifest.json      # Berechtigungen (keine), Werkzeuge, i18n
app/
├── app.vue
├── layouts/                   # editor.vue, catalog.vue
├── pages/                     # index (Projekte), editor/[id], catalog/
├── components/studio/         # StudioCanvas, StudioToolbar, PartList, CatalogPanel,
│                              # VariantEditor, ColorSwatch, TagInput, ShapeBuilder, MaterialManager, PropertyPanel,
│                              # CheckList, HistoryPanel
├── composables/               # useViewport, useSelection, useEditorKeyboard, useDragTransform, useSvgDrop, useAgentNotice
├── stores/                    # haexvault, catalog (der Dokumentspeicher liegt in lib/document/store.ts)
├── tools/                     # index.ts, je Werkzeug eine Datei, manifest.test.ts, noSecrets.test.ts
├── lib/
│   ├── document/              # Typen, Tiefe (depthOf), Platzierung, Transformationen
│   ├── commands/              # Registratur, Prüfer, Handler je Gruppe, applyBatch
│   ├── history/               # Verlaufseinträge aus Immer-Patches, Rückgängig, Wiederholen, Kürzen
│   ├── catalog/               # Suche, Tags, Ausführungen, Fassung, Revision
│   ├── geometry/              # Kontur, Glättung, Clipper-Adapter, Begrenzung
│   ├── svg/                   # parseSvg (Einlesen, Normalisieren)
│   ├── checks/                # eine Datei je Prüfung, run.ts
│   ├── templates/             # schwibbogen.ts, Schnittstelle der Vorlagen
│   └── render/                # Szene zu SVG, Vorschau für Agenten (mit Vereinfachung), Deckkraft je Stufe
├── database/                  # schemas/, migrations/
└── i18n/locales/              # de.json, en.json
tests/
└── fixtures/                  # svg/, projects/ (clean, known-errors, 200-teile)
```

**Structure Decision**: Ein einziges Nuxt-Projekt im Repository-Wurzelverzeichnis, weil das Ergebnis genau eine Erweiterung ist (Muster `haextension/apps/haex-draw`). Die Fachlogik (`app/lib/`) ist reines TypeScript ohne Vue, ohne DOM und ohne Vault. Sie wird mit vitest unabhängig von Oberfläche und Datenbank getestet. Stores, Werkzeuge und Komponenten sind die Ränder, an denen I/O und Framework liegen. Der Ordner `schwibbogen/` im Repository gehört einer anderen Sitzung und wird nicht berührt.

## Complexity Tracking

Keine Verletzungen, nichts zu begründen.
