# Research: Farben und Texturen im Katalog

Entscheidungen für Phase 0. Jede nennt Entscheidung, Begründung und verworfene Alternativen. Grundlage ist der Code im Stand dieses Branches (Pfade im Repository) und die Spec samt Klärungen vom 2026-12-10.

## R1: Wie wird eine Ausführung mehrfarbig?

**Entscheidung**: Neue Tabelle `catalog_variant_colors` mit einer Zeile je Paar aus Ausführung und Farbe. Die Zeilen-Id ist deterministisch (`<variantId>:<colorId>`), dazu `position` für die Reihenfolge. Die Liste einer Ausführung ist: Zeilen nach `position`, dann `id`. Gibt es keine Zeile, gilt die alte Spalte `catalog_variants.color_id`, gibt es auch die nicht, die Farbe des Materials (FR-001).

**Begründung**: Der Vault gleicht Spalten einzeln ab (Spec 001, R5). Eine Liste als JSON in einer Spalte würde, wenn zwei Geräte je eine Farbe hinzufügen, eine der beiden verlieren. Mit einer Zeile je Paar und fester Id verschmelzen beide Änderungen. Das ist dieselbe Lösung wie bei den Tags (`app/lib/catalog/tags.ts`, `tagRowId`).

**Verworfen**: JSON-Liste in `catalog_variants` (verliert Änderungen beim Abgleich). Mehrere Ausführungen je Farbe lassen (Nutzer wollte eine Ausführung mit mehreren Farben, Spec Story 1).

## R2: Was geschieht mit `catalog_variants.color_id`?

**Entscheidung**: Die Spalte bleibt und wird als Spiegel der ersten Farbe geschrieben (`colors[0]` oder `null`). Gelesen wird sie nur, wenn es keine Zeilen in `catalog_variant_colors` gibt. Die Migration überführt jede vorhandene Farbe in eine Zeile.

**Begründung**: Ein Gerät mit der älteren Version schreibt weiter `color_id` und kennt die neue Tabelle nicht. Der Spiegel sorgt dafür, dass es die erste Farbe sieht und sein eigener Farbwechsel nicht wirkungslos wird, solange keine Zeilen für die Ausführung existieren. Gleichzeitig kann die neue Version nie eine ältere Farbe verlieren (FR-007, Spec "Zwei Geräte ändern").

**Verworfen**: Spalte entfernen (bricht ältere Geräte beim nächsten Abgleich). Spalte als alleinige Quelle plus Tabelle für "weitere" Farben (zwei Quellen für dieselbe Liste).

**Grenze**: Ändert ein älteres Gerät die Farbe einer Ausführung, die schon Zeilen hat, bleiben die Zeilen maßgeblich und seine Änderung unwirksam. Das ist hinnehmbar: Es betrifft nur Geräte mit älterer Version, und beim Aktualisieren verschwindet das Problem.

## R3: Wo steht die Farbe eines Katalogobjekt-Teils?

**Entscheidung**: Spalte `catalog_object_members.color_id` (optional). `null` bedeutet: erste Farbe der Ausführung des Teils (so verhalten sich Objekte, die vor dieser Spec bestanden, ohne Änderung). Das Zusammenstellen schreibt die gewählte Farbe, das Einsetzen übergibt sie an `makeFassung`.

**Begründung**: Antwort A der Klärung (Objekt hält je Teil Ausführung und Farbe). Eine Spalte genügt, weil ein Teil des Objekts genau eine Farbe hat. Das Entfernen einer solchen Farbe aus ihrer Ausführung wird abgewiesen (FR-009), also bleibt der Verweis gültig.

## R4: Wann gilt ein Teil als "Katalog ist neuer"?

**Befund**: `catalogState` vergleicht `item.revision` mit `part.catalogRevision` ([fassung.ts](../../app/lib/catalog/fassung.ts)). Die Revision steigt nur bei Änderung von Kontur oder Anordnung (`catalog.update`, `object.update`, Vorlage). Eine Änderung an einer Farbe erhöht sie heute nicht.

**Entscheidung** (vom Nutzer bestätigt): Eine Änderung an Farbwert, Durchsichtigkeit oder Textur einer Farbe erhöht die Revision jedes Katalogteils, das sie führt (`catalog_variant_colors`, alte `color_id` oder als Rückfall die Farbe seines Materials). Dasselbe gilt für `material.update`, wenn sich die Farbe des Materials ändert. Eine Änderung nur des Namens erhöht nichts. Eine Funktion `colorUsers(doc, colorId)` in `app/lib/catalog/variantColors.ts` liefert die Katalogteile.

**Begründung**: FR-016 verlangt, dass Teile nicht stillschweigend ändern und trotzdem erreichbar sind. Ohne den Hinweis müsste jemand jedes Teil von Hand mit `part.refresh` anfassen, ohne zu wissen, welche.

**Folge**: Das Verhalten für bestehende Farben ändert sich ebenfalls (Farbwert und Durchsichtigkeit lösen den Hinweis aus). Das steht in der Spec (Randfall) und im Quickstart.

**Verworfen**: Nur bei Textur markieren (zwei Regeln für zwei Eigenschaften derselben Farbe). Gar nicht markieren (Zusage von FR-016 nicht haltbar).

## R5: Wie wird eine Textur gezeichnet?

**Entscheidung**: Jedes Muster ist eine Beschreibung in Code (`app/lib/render/textures.ts`): Schlüssel, Namen (de/en), Kachelgröße in mm und eine Liste von Pfaden mit Strichbreite, Ton (`dark` oder `light`) und Deckkraft. Daraus entstehen drei Ausgaben: ein SVG-`<pattern>`-Text für Vorschau und Kachel, eine Datenadresse für CSS (Farbpunkt) und die Beschreibung selbst für die Ansicht, die sie in einer Vue-Vorlage als `<pattern>` zeichnet. Das Muster ist `patternUnits="userSpaceOnUse"` und liegt damit fest in der Ebene des Entwurfs: Es verschiebt, dreht und skaliert sich nicht mit dem Teil (FR-013).

**Begründung**: Eine Quelle für alle vier Zeichenorte (SC-003). Vektor bleibt klein und skaliert. Die Ansicht braucht kein `v-html` auf Daten (der Text bestünde nur aus eigenem Code und einem geprüften `#rrggbb`, aber die Vorlage ist sauberer und ohne Einschleusung).

**Verworfen**: Rasterbilder als Dateien (Größe, Skalierung, Dunkelmodus, kein Millimetermaß). SVG-Filter wie `feTurbulence` (rechenintensiv in der Ansicht mit 200 Teilen, nicht in jedem Betrachter gleich, schwer klein zu halten).

## R6: Wie bleiben Muster ohne Farbliteral?

**Entscheidung**: `app/lib/render/colorMix.ts` mischt aus dem Farbwert der Farbe (`#rrggbb`) einen helleren und einen dunkleren Ton (Anteil aus der Beschreibung des Musters). Das Muster nennt nur "dark" oder "light". Der Grundton ist der Farbwert selbst.

**Begründung**: `DESIGN.md` verbietet Farbliterale, nimmt Werte aus den Daten aber aus (Abschnitt 8). Abgeleitete Töne kommen aus den Daten. Ein Satz bei den Ausnahmen hält es fest, `check:design` bleibt ohne Eintrag in `design-check.config.json`, weil im Code keine Farbe steht.

## R7: Größe der Vorschau für Agenten (FR-020)

**Entscheidung**: `renderPreview` bekommt eine zusätzliche letzte Stufe vor dem Fehler: erst Konturen vereinfachen wie bisher (Toleranzen bis 10 mm), dann ohne Muster zeichnen (Grundton), erst danach `too_large`. Die Antwort nennt `textures: "dropped"` (und `simplifiedTo`). Muster gehören je Paar aus Muster und Farbe nur einmal in `<defs>`, die Teile verweisen mit `fill="url(#…)"`.

**Begründung**: Ein Muster in `<defs>` kostet etwa 0,5 bis 1,5 KiB je Paar, nicht je Teil. Bei zwanzig Farben bleibt das unter 30 KiB, bei zweihundert Teilen mit wenigen Farben deutlich darunter (SC-006).

## R8: Katalogkachel mit Farbe und Textur

**Entscheidung**: `app/lib/render/tilePicture.ts` nimmt die gespeicherte `preview` des Katalogteils (SVG in mm, Pfad mit `fill="currentColor"`) und ersetzt den Fuß durch den Grundton oder `url(#muster)` samt `<defs>`. Die Kachel zeigt das Ergebnis als `<img>` mit Datenadresse, wie `ProjectThumbnail`. Farbe und Textur kommen aus der ersten Farbe der ersten Ausführung. Katalogobjekte behalten die Silhouette in Textfarbe (die Spec nennt Katalogteile).

**Begründung**: Die Vorschau ist schon in Millimetern, das Muster liegt dadurch im richtigen Maßstab. Die gespeicherte `preview` bleibt unverändert, es gibt keine Migration der Vorschauen.

**Verworfen**: Maske plus Hintergrundbild (Größe des Musters hängt an der Pixelgröße der Kachel). Neue Vorschau für jede Farbe speichern (viele Zeilen, alle Vorschauen neu zu schreiben).

## R9: Unbekannte Textur (FR-015)

**Entscheidung**: `colors.texture` ist ein freier Text. Ein Schlüssel, den die Liste nicht kennt, wird als glatte Farbe gezeichnet und im Auswahlfeld mit seinem Namen angezeigt ("Unbekannt: …"). Er bleibt erhalten, bis der Nutzer ihn ändert. Befehle akzeptieren nur bekannte Schlüssel (FR-019), lesen aber jeden.

**Begründung**: Ein Gerät mit neuerer Version kann ein weiteres Muster setzen. Das ältere darf weder abstürzen noch den Wert löschen.

## R10: Wie viele Muster und welche?

**Entscheidung**: Fünf: `wood-light` (Holzmaserung hell), `wood-dark` (Holzmaserung dunkel), `veneer` (Furnier), `wood-cross` (Maserung quer), `plywood` (Sperrholz mit Lagen). Kachel zwischen 20 und 60 mm Kantenlänge.

**Begründung**: Die Spec verlangt mindestens vier (FR-011) und etwa vier bis acht. Die fünfte deckt Sperrholz ab, das in den Standardmaterialien vorkommt.

## R11: Farbpunkt als gemeinsamer Baustein

**Entscheidung**: `ColorDot.vue` ersetzt vier Kopien (`CatalogPanel`, `ColorManager`, `ColorSwatch`, `VariantPicker`). Es zeichnet `background-color` aus dem Farbwert und, wenn eine Textur gesetzt ist, ein Muster über die Datenadresse aus `textures.ts`.

**Begründung**: `DESIGN.md` verlangt einen Baustein statt Kopien, und mit Textur würde jede Kopie das Muster einzeln lernen müssen.

## R12: Prüfung "Farbe wird nicht mehr angeboten" (FR-008)

**Entscheidung**: Neue Prüfung `colorOffered` neben `sizeOffered`, Stufe Hinweis. Sie vergleicht die Farbe in der Fassung des Teils mit der Farbliste der Ausführung im Katalog. Ohne Katalogteil oder Ausführung bleibt sie still (das meldet schon der Hinweis "Katalogteil gelöscht").

**Begründung**: Ein Teil ist eine Kopie und bleibt gültig. Es soll nur gesagt werden, dass der Katalog diese Farbe nicht mehr führt.
