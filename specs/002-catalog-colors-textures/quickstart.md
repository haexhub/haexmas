# Quickstart: Farben und Texturen prüfen

Die Szenarien zeigen, dass die Funktion von Anfang bis Ende trägt. Befehle und Tabellen stehen in [contracts/commands.md](contracts/commands.md) und [data-model.md](data-model.md).

## Voraussetzungen

```sh
nix develop
pnpm install
pnpm check          # Lint, Typen, Design-Prüfung, alle Tests
```

Für die Szenarien im Vault: `pnpm ext:dev` und die Erweiterung im Vault öffnen. Ein neuer Vault zeigt die Standardfarben mit Textur, ein bestehender zeigt sie erst, nachdem du an einer Farbe eine Textur gesetzt hast.

## Automatisch (Tests)

```sh
pnpm vitest run app/lib/catalog/variantColors.test.ts app/lib/render/textures.test.ts \
  app/lib/checks/colorOffered.test.ts app/database/schemas/migration.test.ts
pnpm vitest run app/lib/commands          # Befehle, Abdeckung, Beschreibung
```

Erwartet: Alle grün. Die Abdeckungsprüfung meldet keine Lücke (SC-005), ein Test über alle vier Zeichenorte findet dieselbe Beschreibung des Musters (SC-003), ein Test mit einer Datenbank im Stand von Migration `0000` findet danach dieselben Teile und Farben (SC-002).

## Szenario 1: Eine Ausführung in drei Farben (Story 1, SC-001)

1. Katalog öffnen, ein Teil wählen, in den Details eine Ausführung "Sperrholz Birke" anlegen.
2. In der Zeile der Ausführung "Farbe hinzufügen" drei Mal: Natur, Weiß, Schwarz.
3. Erwartet: drei Chips. Eine Bezugsquelle eintragen gilt für alle drei. Im Katalogfilter "Weiß" findet das Teil.
4. Als Agent: `variant.create` mit `colors: [...]`, dann `search_catalog` mit `color`. Erwartet: dasselbe Ergebnis.

## Szenario 2: Beim Platzieren die Farbe wählen (Story 2)

1. Das Teil aus Szenario 1 ins Werk ziehen. Erwartet: Auswahl mit einem Eintrag je Ausführung × Farbe.
2. Weiß wählen, Teil erscheint weiß. Im Eigenschaftsbereich auf Schwarz stellen. Erwartet: Position und Größe bleiben, ein Schritt im Verlauf, Rückgängig bringt Weiß zurück.
3. `part.place` mit einer Farbe, die die Ausführung nicht hat. Erwartet: Fehler mit den gültigen Farben, nichts geändert.

## Szenario 3: Textur an einer Farbe (Story 3, SC-003, SC-004)

1. Farbverwaltung: der Farbe "Natur" die Textur "Holzmaserung hell" geben.
2. Erwartet: Das Teil in der Ansicht, die Katalogkachel, die Projektkachel auf der Startseite und `get_preview` zeigen dieselbe Maserung. Das Muster bleibt beim Verschieben, Drehen und Skalieren des Teils ruhig.
3. Die Textur entfernen. Erwartet: alle vier glatt.
4. Ein Teil dieser Farbe in einem Projekt zeigt den Hinweis "Katalog ist neuer". Aktualisieren übernimmt die Textur. Nur den Namen der Farbe zu ändern löst den Hinweis nicht aus.

## Szenario 4: Katalogobjekt mit bunten Teilen (Klärung, FR-022)

1. Objekt aus zwei Teilen zusammenstellen, dem ersten Teil Rot, dem zweiten Weiß geben.
2. Ins Werk ziehen. Erwartet: keine Rückfrage, beide Teile in ihren Farben.
3. Die Farbe Rot aus der Ausführung entfernen. Erwartet: abgewiesen, das Objekt wird genannt.

## Szenario 5: Bestehende Daten bleiben (Story 1 Szenario 5, FR-007)

1. Mit einem Vault arbeiten, der vor dieser Spec angelegt wurde: Projekte, Katalog und Objekte öffnen.
2. Erwartet: alles sieht aus wie vorher. Jede Ausführung zeigt ihre eine Farbe als Chip, Farben ohne Textur sind glatt.

## Szenario 6: Neue Standardfarben (Story 4, SC-007)

1. In einem neuen Vault die beiden Beispielprojekte öffnen.
2. Erwartet: Sperrholz zeigt Maserung, das klare Acryl bleibt glatt.

## Szenario 7: Große Vorschau (SC-006)

1. Ein Projekt mit 200 Teilen in mehreren texturierten Farben, `get_preview` abrufen.
2. Erwartet: Antwort unter 48 KiB mit `textures: "kept"`, oder mit `textures: "dropped"` und Hinweis. Kein Fehler `too_large`, solange die Konturen sich vereinfachen lassen.
