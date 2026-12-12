# Datenmodell: Farben und Texturen

Ergänzung zu Spec 001 ([data-model.md](../001-studio-foundation/data-model.md)). Namen der Tabellen entstehen wie dort über `getTableName`, hier mit dem Kurznamen. Der Vault gleicht Spalten einzeln ab, daher je veränderbarem Feld eine eigene Spalte oder Zeile.

## Änderungen an vorhandenen Tabellen

### colors

| Spalte | Typ | Regel |
|---|---|---|
| texture | Text, optional | Schlüssel aus der Liste der Muster (`wood-light`, `wood-dark`, `veneer`, `wood-cross`, `plywood`), leer oder `null` heißt keine Textur. Ein unbekannter Schlüssel wird gelesen und glatt gezeichnet, aber nie von einem Befehl geschrieben (FR-015). |

### catalog_variants

`color_id` bleibt. Neue Bedeutung: **Spiegel der ersten Farbe** der Liste, `null` wenn die Liste leer ist. Sie dient älteren Geräten und als Rückfall, wenn zu einer Ausführung keine Zeile in `catalog_variant_colors` besteht. Neue Version schreibt sie bei jeder Änderung der Liste mit.

### catalog_object_members

| Spalte | Typ | Regel |
|---|---|---|
| color_id | Text, optional | Farbe des Teils im Objekt, muss in der Farbliste der Ausführung `variant_id` stehen. `null` heißt erste Farbe der Ausführung (so bleiben bestehende Objekte unverändert). |

## Neue Tabelle

### catalog_variant_colors

Eine Farbe, in der eine Ausführung zu haben ist.

| Spalte | Typ | Regel |
|---|---|---|
| id | Text | `<variant_id>:<color_id>`, deterministisch: dieselbe Farbe, auf zwei Geräten hinzugefügt, ist dieselbe Zeile |
| variant_id | Text | Verweis auf `catalog_variants`, Pflicht |
| color_id | Text | Verweis auf `colors`, Pflicht |
| position | Ganzzahl | Reihenfolge, die erste ist die Standardfarbe. Lücken sind erlaubt. Gleiche Werte ordnet die `id`. |

Indizes: `variant_id`, `color_id`. Eine Farbe steht höchstens einmal je Ausführung (die Id schließt es aus).

Löschen:
- Eine Farbe, die in einer Zeile steht, lässt sich nicht löschen (FR-009), der Befehl nennt die Ausführungen.
- Das Entfernen einer Zeile ist abgewiesen, solange ein Katalogobjekt die Farbe für ein Teil festhält, der Befehl nennt die Objekte.
- Das Löschen einer Ausführung löscht ihre Zeilen mit.

## Abgeleitet (keine Spalte)

**Farben einer Ausführung** (`variantColors(doc, variant)` in `app/lib/catalog/variantColors.ts`):
1. Zeilen von `catalog_variant_colors` zu dieser Ausführung nach `position`, dann `id`, ohne Farben, die es nicht mehr gibt.
2. Sonst `catalog_variants.color_id`, wenn sie auf eine vorhandene Farbe zeigt.
3. Sonst die Farbe des Materials.
Die Standardfarbe ist das erste Element.

**Nutzer einer Farbe** (`colorUsers(doc, colorId)`): Katalogteile, deren Ausführungen die Farbe nach 1 oder 2 führen oder nach 3 über ihr Material. Sie erhöhen ihre `revision` bei einer Änderung der Farbe (siehe research R4).

## Änderungen an der Fassung

`Fassung.color` (JSON in `parts.fassung`) bekommt `texture?: string`. Fehlt sie, gilt keine Textur: Teile aus der Zeit vor dieser Spec bleiben gültig. `makeFassung` schreibt den Schlüssel der Farbe zum Zeitpunkt des Einsetzens oder Aktualisierens.

Welche der Farben einer Ausführung ein Teil trägt, steht in `Fassung.color.id`, es gibt dafür keine eigene Spalte in `parts`.

## Migration `0001`

1. `ALTER TABLE colors ADD texture text`.
2. `ALTER TABLE catalog_object_members ADD color_id text`.
3. `CREATE TABLE catalog_variant_colors` mit Indizes.
4. Überführung: für jede Ausführung mit `color_id` eine Zeile mit `id = variant_id || ':' || color_id`, `position = 0`. Läuft die Migration auf zwei Geräten, entstehen dieselben Zeilen.
5. Keine Änderung an Teilen, Projekten oder Vorschauen.

Die Datei entsteht mit `pnpm db:generate` und wird um Schritt 4 ergänzt. Ein Test baut eine Datenbank im Stand von `0000`, füllt Ausführungen und Objekte und prüft nach `0001` die Zeilen.

## Zustände und Übergänge

| Ereignis | Wirkung |
|---|---|
| Farbe zu Ausführung hinzufügen | neue Zeile mit `position = größte + 1`; ist es die erste, wird `catalog_variants.color_id` gesetzt |
| Farbe aus Ausführung entfernen | Zeile weg; war es die erste, wird `color_id` auf die nächste gesetzt oder `null`; abgewiesen, wenn ein Objektteil sie nutzt |
| Farbe ändern (Wert, Durchsichtigkeit, Textur) | `revision` der Nutzer steigt; Teile in Projekten bleiben, bis sie aktualisiert werden |
| Teil auf andere Farbe stellen | nur `fassung.color` ändert sich, ein Schritt im Verlauf |
| Ausführung wechseln ohne Farbangabe | Farbe bleibt, wenn die neue Ausführung sie führt, sonst die erste |
