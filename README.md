# haex-mas

Konstruktions- und Fertigungssystem für zusammengesetzte Produkte, als Erweiterung (haextension) im haex-vault. Das erste Produkt ist der erzgebirgische Schwibbogen aus lasergeschnittenem Sperrholz. Entwürfe entstehen im Gespräch mit einem Agenten und lassen sich von Hand mit der Maus weiterbearbeiten. Produktbild und Reihenfolge der Specs: [docs/produktbild.md](docs/produktbild.md).

Stand: Das Fundament (Spec `001-studio-foundation`) ist umgesetzt: Katalog mit Ausführungen, Editor mit 2D-Frontansicht, Objekte, Prüfungen, Vorlagen, Beispielprojekte, neun Werkzeuge für Agenten. Die Oberfläche ist in einem Browser noch nicht geprüft; das geschieht im Vault nach [quickstart.md](specs/001-studio-foundation/quickstart.md).

## Grundsätze

- **Jede Änderung ist ein benannter, typisierter Befehl** (`app/lib/commands/`). Die Oberfläche und die Werkzeuge der Agenten rufen dieselben Befehle auf, es gibt keinen Weg, der nur in der Oberfläche existiert. Die Befehle stehen in [contracts/commands.md](specs/001-studio-foundation/contracts/commands.md), ein Test hält das Dokument und die Registratur gleich.
- **Hand und Agent sind gleichberechtigt.** Nur der Nutzer sperrt Teile gegen Agenten.
- **Der Katalog zuerst.** Teile entstehen im Katalog, mit Ausführungen (Material, mehrere mögliche Farben, Größen, Bezugsquellen), und werden danach in Projekten eingesetzt. Farben können eine mitgelieferte Textur (z. B. Holzmaserung) tragen; sie erscheint in Ansicht, Katalogkacheln, Projektvorschauen und `get_preview`.
- **Keine Zugangsdaten in der Erweiterung.** Passwörter und Schlüssel gehören in den Passwortmanager des Vaults.

## Einrichten

Der Rechner braucht Nix mit Flakes. Node und pnpm kommen aus `flake.nix`.

```sh
nix develop            # Umgebung mit Node und pnpm
pnpm install
pnpm check             # Lint, Typen, Design-Prüfung und alle Tests
pnpm ext:dev           # Entwicklungsserver auf http://localhost:4013 (Nuxt)
```

Die Erweiterung läuft nur im haex-vault, nicht allein im Browser: Das Studio spricht über die SDK mit dem Vault und zeigt ohne ihn nichts. So siehst du sie:

1. `pnpm ext:dev` starten (Port aus `haextension.config.json`, 4013). Der Server muss auf `localhost` laufen.
2. Im Vault den Entwicklermodus einschalten und diesen Projektordner als Entwicklungsversion laden. Der Vault liest `haextension.config.json` und `haextension/manifest.json` aus dem Ordner und lädt die Seite vom Entwicklungsserver. Voraussetzung ist ein Vault mit Werkzeugen von Erweiterungen (Spec 018).

| Befehl | Was er tut |
| --- | --- |
| `pnpm check` | Lint, `nuxt typecheck`, `check:design`, `vitest run`. Muss vor jedem Commit grün sein. |
| `pnpm test` | Nur die Tests (auch die Messungen in `tests/perf/`). |
| `pnpm ext:manifest` | Schreibt die Werkzeuge in `haextension/manifest.json`. Ein Test schlägt fehl, wenn die Datei von `app/tools/definitions.ts` abweicht. |
| `pnpm db:generate` | Neue Migration aus den Schemas in `app/database/schemas/`. |
| `pnpm build:release` | Baut die statische Erweiterung und signiert sie (`haex sign`). Der Schlüssel liegt im Passwortmanager des Vaults, nie im Repository. |

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `app/lib/commands/` | Registratur, Stapelausführung (alles oder nichts, Verweise `#N.ids[M]`), Handler je Gruppe in `handlers/`, Abdeckung der Bedienaktionen (`uiActions.ts`) |
| `app/lib/document/` | Dokumentzustand, Zeilenänderungen für den Verlauf, Tiefe und Dicke, Einrasten |
| `app/lib/catalog/`, `app/lib/templates/`, `app/lib/examples/` | Katalog (Tags, Ausführungen, Vorschau), Vorlagen (Schwibbogen), Beispielprojekte |
| `app/lib/checks/` | Prüfungen: außerhalb des Bauraums, Plattenformat, lose Inseln, dünne Stege, ungültige Kontur, fehlende Ausführung, Überlappung |
| `app/lib/geometry/`, `app/lib/render/`, `app/lib/svg/` | Konturen, Platzierung, Clipper2-Anbindung, Szene und Vorschau, SVG-Einlesen |
| `app/lib/history/` | Verlauf je Projekt, Rückgängig und Wiederholen, Sprung zu einem Schritt |
| `app/tools/` | Die neun Werkzeuge der Agenten (Definitionen, Antworten, Grenzen von 64 KiB) |
| `app/components/studio/`, `app/pages/`, `app/layouts/` | Oberfläche. Bausteine und ihre Regeln: [DESIGN.md](DESIGN.md) |
| `app/i18n/locales/` | Texte auf Deutsch und Englisch, ein Test prüft gleiche Schlüssel und fehlende oder fest eingebaute Texte |
| `tests/` | Hilfen und Fixtures für Tests, Messungen in `tests/perf/` |
| `specs/001-studio-foundation/` | Spec, Plan, Datenmodell, Verträge, Aufgabenliste |

## Entwickeln

Die Arbeit folgt Spec Kit (`specs/`). Tests liegen neben dem Code in eigenen Dateien. Commits folgen Conventional Commits.

Neue Bedienung braucht erst den Befehl, dann die Oberfläche: Der Befehl kommt in `app/lib/commands/handlers/` und in `contracts/commands.md`, die Oberfläche trägt ihre Aktion in `app/lib/commands/uiActions.ts` ein, sonst schlägt der Abdeckungstest fehl. Ein neuer Baustein der Oberfläche bekommt eine Zeile in `DESIGN.md`.

### Prüfung bei jedem Pull Request

`.github/workflows/ci.yml` läuft bei jedem Pull Request und bei jedem Push auf `main`:

- **Check:** `pnpm lint`, `pnpm typecheck`, `pnpm check:design`, `pnpm test:coverage` und `pnpm build`. Die Testabdeckung der Logik (`app/lib`, `app/tools`, `app/stores`) darf die Untergrenze in `vitest.config.ts` nicht unterschreiten; Vue-Komponenten zählen nicht mit, sie prüfen die Szenarien in `quickstart.md`.
- **Commits:** Jeder Commit des Pull Requests muss Conventional Commits folgen (`feat(katalog): …`, `fix: …`, `docs: …`), weil daraus Version und Änderungsliste des Releases entstehen. Lokal prüfst du eine Nachricht mit `echo "feat: …" | pnpm commitlint`. Die Regeln stehen in `commitlint.config.mjs`.

Lokal entspricht `pnpm check` dem ersten Teil.
