# Research: haex-mas, Fundament

Entscheidungen für Phase 0 der Planung. Jede nennt Entscheidung, Begründung und verworfene Alternativen. Quellen sind die Specs von haex-vault (018, 021), `vault-sdk/README.md`, `haex-crdt/README.md` und der Code von `haextension` (haex-draw, haex-mail, haex-ui), gelesen am 2026-12-09. Cross-Repo-Verweise nennen Repository und Pfad, keine lokalen Pfade.

## R1: Plattform und Werkzeugkette

**Entscheidung**: Eine Nuxt-4-Anwendung (statisches Bundle, `nuxt build --preset static`) als haextension, TypeScript im strikten Modus, `@haex-space/ui` (0.4.0) als Nuxt-Layer, `@haex-space/vault-sdk` (^6) für Datenbank, Werkzeuge und Modelle, drizzle-orm und drizzle-kit für Schema und Migrationen, Pinia, vue-i18n (`@nuxtjs/i18n`), vitest. Dazu ein `flake.nix` mit Entwicklungsumgebung (Node, pnpm), weil der Rechner beides nicht hat.

**Begründung**: Genau diese Kette nutzt `haextension/apps/haex-draw` und `haex-mail`. Das Bundle wird mit `haex sign` signiert und läuft im Iframe des Vaults (Spec 017). `@haex-space/ui` und `vault-sdk` sind auf npm veröffentlicht, wir brauchen also weder einen Workspace noch einen Pfad in ein anderes Repository.

**Verworfen**: Eigener Server oder Brücke (der Nutzer wollte den Vault als Unterbau). Eigene Oberflächenbibliothek (DESIGN.md und Konstitution verlangen die geteilten Bausteine). Workspace-Verweis `../../packages/haex-ui` wie in haex-draw (das geht nur im Monorepo).

## R2: Werkzeuge für Agenten: wenige, mächtige Werkzeuge

**Befund** (haex-vault Spec 018, `research.md` R6, R10): Das Angebot an das eingebaute Modell besteht aus einem Kernangebot von höchstens 11 Werkzeugen plus höchstens 3 passenden Werkzeugen je Schritt, ausgewählt per Wortüberlappung der Nachricht mit Titel, Beschreibung und Beispielsätzen. Eine Erweiterung darf höchstens 32 Werkzeuge deklarieren. Jeder Aufruf hat 60 s Zeit. Ein Ergebnis wird auf 64 KiB gekürzt, und **nur Text** kommt beim Modell an (andere Inhaltsarten werden `[unsupported content]`). Die Wirkungsart gilt je Werkzeug, und das Manifest erlaubt für das Eingabeschema nur `type`, `description`, `properties`, `required`, `items`, `enum`, ohne Bruchzahlen.

**Entscheidung**: Neun Werkzeuge, nicht eines je Befehl der Spec. Lesen: `list_projects`, `read_project`, `search_catalog`, `get_preview`, `run_checks`, `describe_commands`. Ändern: `apply_commands` (ein Stapel typisierter Befehle, alles oder nichts, ein Verlaufsschritt), `undo_redo`. Zerstören: `delete_items`. Die einzelnen Befehle (siehe `contracts/commands.md`) stecken als Liste in `apply_commands`. `describe_commands` liefert ihre Schemas, die Vorlagen samt Parametern und gültige Werte.

**Begründung**: Mit höchstens drei passenden Werkzeugen je Schritt trägt ein Angebot von 45 Befehlen als 45 Werkzeuge nicht. Mit neun kann ein Auftrag wie "bau mir fünf Tannen in grünem Acryl und stell sie auf die dritte Ebene" mit `search_catalog`, `apply_commands` und `get_preview` auskommen. Ein Stapel entspricht FR-035 (alles oder nichts, ein Schritt). Die Wirkungsart bleibt ehrlich: Löschbefehle sind in `apply_commands` nicht zulässig (sie scheitern mit Hinweis auf `delete_items`), damit der Vault für Löschen nach Freigabe fragt (FR-033, FR-067).

**Verworfen**: Ein Werkzeug je Befehl (sprengt Angebot und Grenze von 32). Ein einziges Werkzeug für alles (die Wirkungsart würde für lesen, ändern und zerstören gleich, und der Vault könnte nicht abstufen).

**Folge**: Das Eingabeschema kann Alternativen je Befehl nicht ausdrücken. `apply_commands` deklariert `commands` als Liste von Objekten mit `command` (Aufzählung der Namen) und `args` (Objekt). Die Prüfung der `args` macht die Erweiterung selbst (R3) und nennt Ursache und gültige Werte (FR-034).

## R3: Befehle als Daten, eigene Prüfung im Teilmengen-Schema

**Entscheidung**: Jeder Befehl ist ein Eintrag in einer Registratur: Name, Wirkungsart, wer ihn nutzen darf (Nutzer, Agent oder beide), Eingabebeschreibung in derselben Schema-Teilmenge wie im Manifest (`type`, `description`, `properties`, `required`, `items`, `enum`) und eine reine Funktion `(Dokument, args) → Änderung`. Ein kleiner eigener Prüfer (etwa 60 Zeilen) validiert `args` gegen diese Beschreibung und liefert Fehler mit Pfad, Ursache und gültigen Werten. Dieselbe Beschreibung füttert `describe_commands`.

**Begründung**: Eine Quelle für Schema, Prüfung und Dokumentation (FR-031, FR-034). Die Konstitution verlangt Prüfung an Vertrauensgrenzen, und `apply_commands` ist eine. Keine neue Abhängigkeit (Ponytail-Regel), da weder zod noch valibot in `haextension` im Einsatz sind und der Prüfer klein bleibt.

**Verworfen**: zod oder valibot (zusätzliche Abhängigkeit, und sie erzeugen kein Schema in der Teilmenge des Manifests). Typen nur zur Compilezeit (keine Laufzeitprüfung an der Grenze).

## R4: Änderungen als Patches (Immer), Verlauf in der Datenbank

**Entscheidung**: Das Projekt und der Katalog liegen im Speicher als Dokumentabbild `{tabelle: {id: Zeile}}` (einfache Objekte, keine Map oder Set). Befehle ändern einen Entwurf dieses Abbilds (`draft.parts[id].x = 5`), und `immer` (`produceWithPatches`) liefert Patch und Gegenpatch. Ein Stapel ergibt **einen** Verlaufseintrag aus allen Patches, mit Urheber (Nutzer, Agent mit Name und Auftrag, Vorlage), Zeit und Beschreibung. Der Pfad `[tabelle, id, spalte]` eines Patches sagt direkt, welche Spalte in der Datenbank zu schreiben ist. Rückgängig wendet die Gegenpatches an, Wiederholen die Patches. Die Einträge liegen in der Tabelle `history` des Projekts (mindestens die letzten 200 Schritte, ältere werden gekürzt) und überstehen Neustarts und Geräte (FR-048, FR-049).

**Begründung**: Rückgängig muss exakt sein (SC-008) und für Hand wie Agent gleich laufen. Jeder Befehl wird zu einfachem Änderungscode, ohne dass er selbst vorher und nachher berechnen muss. Das spart den fehleranfälligsten Teil des Verlaufs, die Umkehr (siehe `docs/marktueberblick.md`). Die Konten bleiben die Spalten der Tabellen, sodass die Zusammenführung des Vaults je Spalte greift (R5). Der große Inhalt (Konturen als JSON in einer Spalte) wird nur ersetzt, nie Punkt für Punkt gepatcht, und teilt bei Änderungen anderer Felder dieselben Daten.

**Verworfen**: Eigene Zeilenänderungen je Befehl (mehr Code, mehr Fehler bei der Umkehr). `mutative` (schneller, dieselbe Schnittstelle, kann bei Bedarf eingetauscht werden, aber weniger verbreitet). Verlauf nur im Speicher (wie `haex-draw/app/stores/canvas.ts`, überlebt keinen Neustart, kennt keinen Urheber). Ganze Dokumentabzüge je Schritt (zu groß bei 200 Teilen mit je 500 Punkten).

## R5: Speicher: Tabellen mit Spalten statt eines Dokument-Blobs

**Befund** (`haex-crdt/README.md`): Der Vault gleicht über spaltenweise Last-Writer-Wins-Zusammenführung mit Hybrid Logical Clocks ab. `haex-draw` speichert ganze Zeichnungen als ein JSON-Feld.

**Entscheidung**: Fachliche Tabellen mit echten Spalten (siehe `data-model.md`). Nur die Kontur und die Fassung eines Teils liegen als JSON in je einer Spalte. Tabellennamen entstehen wie in haex-draw über `getTableName(publicKey, paketname, name)`. Eine Migration je Änderung, registriert über `registerMigrationsAsync`.

**Begründung**: Der Edge Case "gleichzeitige Änderung auf zwei Geräten" der Spec verlangt Zusammenführung je Feld. Das gibt der Vault für Spalten, nicht für den Inhalt eines JSON-Blobs. Ein Teil, das auf Gerät A verschoben und auf Gerät B umgefärbt wird, bleibt beides.

**Verworfen**: Ein JSON-Dokument je Projekt (bei Gleichzeitigkeit gewinnt das ganze Dokument, Handarbeit ginge verloren).

## R6: Geometrie

**Entscheidung**: Eine Kontur ist eine Menge von Ringen in Millimetern (äußere Ringe und Löcher, Gerade-Ungerade-Füllregel). Intern rechnet `clipper2-wasm` (0.4.0, WebAssembly-Build von Clipper2, Boolesche Operationen und Versatz) mit der Doppelgenauigkeits-Schnittstelle (`...D`), drei Nachkommastellen. Der Aufrufer muss vor der ersten Nutzung `initGeometry()` abwarten, die WASM-Datei bündelt Vite. `svgpath` (2.7.1, MIT, ohne Abhängigkeiten) normalisiert SVG-Pfade (absolut, Bögen zu Kurven, Transformationen). Eine eigene kurze Funktion glättet Kurven zu Streckenzügen mit der vom Aufrufer gegebenen Genauigkeit (FR-025). Die Geometrie sitzt hinter einer eigenen schmalen Schnittstelle in `app/lib/geometry/`, damit die Bibliothek austauschbar bleibt.

**Prüfungen** (FR-062): Außerhalb des Bauraums und Plattenformat über Begrenzungsrahmen und Differenz mit dem Rechteck. Lose Insel: ein äußerer Ring liegt im Loch eines anderen Rings desselben Teils (Verschachtelung aus dem Polygonbaum). Zu dünner Steg: Versatz nach innen um die halbe Mindestbreite, danach nach außen; was von der Kontur übrig bleibt und im Ergebnis fehlt, ist zu dünn. Die Breite wird durch schrittweises Erodieren geschätzt (Genauigkeit 0,1 mm) und mit Stelle gemeldet. Überlappung in gleicher Tiefe: Schnitt mit Fläche über einer Schwelle.

**Ergebnis des Prüfstands (T022)**: `clipper2-js` 1.2.4 fiel durch (falsche Miter-Versätze, fehlerhafte Vereinigung, brüchige Identität Schnitt plus Rest gleich Fläche bei Zufallspolygonen). Ersatz ist `clipper2-wasm` 0.4.0 hinter derselben Schnittstelle (`app/lib/geometry/clipperAdapter.ts`); der Prüfstand besteht (dünner Steg, Versatz, deckungsgleiche Kanten, Zufallspolygone). Hinweis: `PathD.view()` liefert x, y, z (Schrittweite 3).

**Verworfen**: `polygon-clipping` (keine Versatzfunktion, die dünne Stege braucht). `paper.js` (groß, hängt am DOM, schwer in Tests). Eigene Polygon-Algorithmen (Robustheit bei Berührung und Überlappung ist genau das, was man nicht selbst schreiben will).

## R7: Ansicht: SVG im DOM, Vorschau als SVG-Text

**Entscheidung**: Die Ansicht des Editors ist ein SVG-Element. Jedes Teil ist ein `<path>` mit `fill-rule="evenodd"`, Farbe und Deckkraft aus den Daten, Position über `transform`. Zoom und Verschieben ändern nur `viewBox`. Auswahl und Anklicken nutzen die Ereignisse der Elemente, Griffe und Hilfslinien sind eigene Elemente darüber. Ziehen ändert nur das Attribut `transform`, nie den Pfad.

Die Vorschau für Agenten (`get_preview`) ist **SVG-Text** der Frontansicht, nach Ebenen gruppiert und mit Zahl der Konturpunkte auf das Limit von 64 KiB vereinfacht (Douglas-Peucker mit wachsender Toleranz, Ausschnitt in Millimetern wählbar). Dazu eine kurze Tabelle der Teile mit Begrenzungsrahmen.

**Begründung**: 200 Teile als DOM-Elemente sind für SVG unkritisch, und Transformationen sind billig (SC-005, unter 100 ms). Auswahl, Hit-Test und Tastaturbedienung kommen aus dem Browser. SVG ist ein Bildformat, aber nach R2 kommt beim eingebauten Modell nur Text an, deshalb ist SVG-Text die einzige Form, die dort wirkt. Externe Agenten über MCP bekämen später zusätzlich ein Rasterbild, wenn die Spec 021 Bilder erlaubt (offen, nicht Teil dieser Spec).

**Entschieden (R14)**: Die Ansicht ist ein eigener SVG-Editor, `konva` wird nicht verwendet.

**Verworfen**: PNG als Vorschau (kommt nicht beim Modell an). Ganze Editor-Bibliotheken (`tldraw`: React und Lizenzschlüssel, `svgedit`: eigenständiger Editor mit LGPL-Anteilen).

## R8: Tiefe, Ebenen, Lage im Raum

**Entscheidung**: Die Tiefenposition einer Ebene ist eine reine Funktion `depthOf(layers)` aus Dicken und Abständen (FR-012), berechnet bei jedem Lesen, nie gespeichert. Jedes Teil speichert eine volle Lage im Raum (Position als drei Zahlen, Ausrichtung als Quaternion), die in dieser Spec immer frontparallel ist (FR-014). Die Bearbeitung kennt nur x und y der Fläche, Drehung um die Tiefenachse und Skalierung.

**Begründung**: Ein gespeicherter Wert könnte nach einer Dickenänderung veralten. Das Feld für die volle Lage kostet nichts und erspart die Migration, wenn 3D kommt.

## R9: Katalog und Fassung

**Entscheidung**: Der Katalog liegt in eigenen Tabellen des Vaults (`catalog_items`, `catalog_variants`, `catalog_item_tags`, `materials`, `colors`, `catalog_object_members`). Jeder Katalogeintrag hat eine Revisionsnummer, die bei jeder Änderung steigt. Ein Teil im Projekt speichert die **Fassung** (Kontur, Material, Farbe und Größenangabe der gewählten Ausführung) als JSON samt `catalog_item_id`, `variant_id` und der Revision, mit der es gelesen wurde. "Katalog ist neuer" ist der Vergleich der Revisionen. Preis und Bezugsquelle gehören nicht zur Fassung und werden über `variant_id` gelesen. Tags: je Katalogteil eine Zeile je Tag mit der Schreibweise des Nutzers und einem kleingeschriebenen Schlüssel, eindeutig je Katalogteil.

**Suche**: SQL über Name, Tags (mehrere Tags als UND), Art, Material, Farbe, Herkunft, Größe und Preis, begrenzt und nach Treffergüte sortiert. Bei den erwarteten Größen (einige hundert bis tausend Einträge, SC-021: 500 in unter 1 s) genügen Indizes auf Tag-Schlüssel und Name und ein Vergleich mit `LIKE`. Volltextsuche (FTS) und Einbettungen sind nicht nötig und werden erst geprüft, wenn der Katalog groß wird.

**Vorlagenteile**: Jedes Teil einer Vorlageninstanz hat ein Katalogteil mit Herkunft `template` und einem stabilen Schlüssel (Instanz, Rolle des Teils). Ändern sich die Parameter, wird dieses Katalogteil aktualisiert (neue Revision), nicht ein neues angelegt (Spec, FR-027).

**Verworfen**: Teile als Kopien ohne Verweis (verliert "Katalog ist neuer" und die Wiederverwendung). Lebender Verweis ohne Kopie (ein Katalogänderung würde fertige Projekte verändern und ihre Fertigung brechen).

## R10: Vorlagen

**Entscheidung**: Eine Vorlage ist ein Objekt mit Name, Beschreibung, Parameterbeschreibung (Teilmenge des Schemas wie in R3) und einer reinen Funktion `(Parameter, Projekt) → Teile`. Mitgeliefert wird nur der Schwibbogen mit Ellipsen- und Parabelbogen (FR-007). Die Bogenkontur ist die Fläche zwischen äußerer und innerer Kurve (Bandstärke), aus Streckenzügen mit fester Genauigkeit (0,05 mm). Die Funktion liefert je Teil eine Rolle ("bogenlage:1"), über die das Katalogteil und die Verknüpfung gefunden werden.

**Offen für Spec 008**: Eigene Vorlagen als Code (abgeschottet). Der Kern nimmt Vorlagen nur über diese Schnittstelle, sodass das später ohne Umbau geht.

## R11: Schreibweisen, Sprache, Sicherheit

**Entscheidung**: Texte der Oberfläche und Befehlsbeschreibungen liegen in `i18n/locales/{de,en}.json`. Ein Test prüft, dass beide Dateien dieselben Schlüssel haben (SC-016) und dass kein Eingabeschema und keine Tabelle ein Feld für Zugangsdaten hat (SC-014, wie `haex-mail/app/tools/noSecrets.test.ts`). Die Erweiterung fordert im Manifest keine Berechtigungen über ihre eigenen Daten hinaus an (FR-002). Der Import einer SVG-Datei läuft über das Ziehen oder Einfügen im Fenster und liest den Dateiinhalt im Browser, nicht über das Dateisystem des Vaults.

## R12: Urheber eines Agentenbefehls

**Befund**: `client.tools.register` übergibt der Funktion nur Eingabe und `signal` (`vault-sdk/README.md`), keinen Namen des aufrufenden Agenten.

**Entscheidung**: `apply_commands` verlangt zwei Pflichtfelder: `agent` (Name, den das Modell angibt) und `brief` (Auftrag in einem Satz). Sie landen als Herkunft und im Verlauf (FR-016, FR-049). Die Erweiterung kann den Namen nicht prüfen und gibt ihn so wieder, wie sie ihn bekommen hat. Das wird in der Beschreibung des Werkzeugs gesagt.

## R13: Abhängigkeiten im Vault

Spec 018 von haex-vault trägt das Werkzeugangebot (47 von 49 Aufgaben erledigt, `haex-mail` nutzt es). Spec 021 (MCP-Server für externe Agenten) bleibt unverändert nötig. Für diese Spec ist nichts im Vault zu ändern. Gebraucht wird nur ein laufender Vault mit Spec 018.

## R14: Marktsicht und ihre Folgen

Quelle: `docs/marktueberblick.md` (Websuche und npm-Registry, 2026-12-09). Ein System mit Katalog, Entwurf aus mehreren Materialien und Farben, Stückliste und Agentenbedienung wurde nicht gefunden. Folgen für diese Spec:

1. **Immer für den Verlauf** (R4). Neue Abhängigkeit, ersetzt eigenen Umkehrcode.
2. **Mehrere Bezugsquellen je Ausführung mit eigenem Preis**, nach dem Vorbild von Teil, Lieferantenteil und Preisstaffel in InvenTree. Tabelle `variant_sources` statt Preisspalten an der Ausführung (`data-model.md`). Mengenstaffeln bleiben der Folge-Spec.
3. **Kurzer Vergleich der Ansicht**: eigener SVG-Editor gegen `konva`. Geprüft werden: Klick auf ein Teil mit Löchern (Gerade-Ungerade-Füllung), Skalieren und Drehen um den Ankerpunkt (nicht die Mitte), Einrasten an Kanten und Mitten mit Hilfslinien, 200 Teile mit je 500 Punkten unter 100 ms je Bild beim Ziehen, Bedienung per Tastatur. Das Ergebnis steht als Entscheidung in dieser Datei, bevor `StudioCanvas` gebaut wird.

**Entscheidung zur Ansicht (T024, 2026-12-09)**: Die Ansicht wird ein **eigener SVG-Editor** ohne `konva`. Gemessen wurde mit Wegwerf-Prototypen in Chromium 158 (ohne GPU, also eher pessimistisch), 200 Teile mit je 500 Punkten, davon ein Fünftel als Loch:

| Messung | eigenes SVG | `konva` 10.14 |
|---|---|---|
| erstes Zeichnen | 71 ms | 192 ms |
| ein Teil ziehen (Zeit je Bild, 16,7 ms ist die Bildrate) | 16,7 ms | 44 ms in einer Ebene, 16,6 ms nur mit eigener Ziehebene |
| 20 Teile gemeinsam ziehen | 16,7 ms | 46 ms |
| Klick ins Loch trifft das Teil dahinter (Gerade-Ungerade) | ja, nativ | ja, mit `fillRule: "evenodd"` |

Beides liegt unter den 100 ms aus SC-005. Den Ausschlag geben: (1) SVG verschiebt ein Teil über `transform` am Gruppenelement ohne Neuzeichnen der übrigen, bei `konva` braucht es eine zweite Ebene für das gezogene Teil; (2) Treffer, Fokus, Tastatur und Beschriftung für Hilfsmittel (FR-051) sind im DOM schon da, auf einer Zeichenfläche müssten sie nachgebaut werden; (3) dieselbe Szene (T023) und derselbe Pfadtext (`contourToPath`) speisen die Ansicht und `get_preview`, ohne zweite Zeichenlogik; (4) keine neue Abhängigkeit (Ponytail-Regel). Skalieren und Drehen um den Ankerpunkt sowie Einrasten mit Hilfslinien sind in beiden Varianten eigene Rechnung (`konva` bietet Griffe, aber keinen Drehpunkt außerhalb der Mitte und kein Einrasten an Kanten); die Rechnung liegt ohnehin in `placement.ts` und `snap.ts`. Nicht gemessen: Zoom und Verschieben der ganzen Fläche (ein `transform` am Wurzelelement, bei 100 000 Punkten im Browser unkritisch; fällt es im Editor auf, steht ein Zwischenspeicher je Ebene bereit).
4. **`clipper2-wasm`** (BSL-1.0, aktiver gepflegt) ist jetzt die gewählte Bibliothek, weil `clipper2-js` am Prüfstand scheiterte (R6). `makerjs` wird nicht als Rechenkern genutzt (offene Fehler bei `outline`, `combine` und SVG-Import).
5. **Keine Werkzeuge mit beliebigem Code** für Agenten (Sicherheitsvorfälle bei CAD-MCP-Servern), bestätigt R2.
6. **Für spätere Specs** (nicht jetzt): VTracer in WASM für Foto zu Silhouette, Ideen der Fingerzinken aus Boxes.py (GPL, nur Ideen), `replicad` und `manifold-3d` für 3D, Nesting als eigene Umsetzung oder getrennter Prozess.
