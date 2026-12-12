# DESIGN.md: how haex-mas looks and behaves

<!--
  Written by /speckit-design-init. Rules for this document:
  - It names tokens, components and layouts. It repeats no value: a colour,
    a length or a duration lives in the code and is referred to by its name,
    so this document cannot drift from the code.
  - Every component and layout carries the path where it lives.
  - Delete a section that does not apply and say so in one line, so a reader
    knows it was decided and not forgotten.
-->

**Extends**: `@haex-space/ui` (haex-ui), its `DESIGN.md` in the package root. Hier steht nur, was haex-mas ergänzt oder anders macht. Regeln von haex-ui werden nicht wiederholt.

Stand: Alle Bausteine dieser Tabellen sind umgesetzt, aber noch nicht im Browser geprüft (das macht die Person im Vault, Quickstart-Szenario 1 bis 6). Pfade und Zeilen je Komponente hält `app/lib/design.test.ts` in Ordnung.

## 1. Character

haex-mas ist ein Werkzeug zum Konstruieren, ruhig und sachlich wie der Rest von haex-ui. Die Ansicht des Entwurfs ist der Mittelpunkt, alles andere tritt zurück. Die Farben des Entwurfs (Materialfarben) gehören dem Nutzer und stehen für Material, nie für Bedienung. Die Oberfläche selbst bleibt neutral, damit die Materialfarben nicht mit ihr verwechselt werden.

## 2. Colour and tokens

**Values live in**: `assets/css/theme.css` von haex-ui. haex-mas definiert keine eigenen Werte, solange nichts fehlt.

| Token / role | Use |
| ------------ | --- |
| `primary` | Auswahl in der Ansicht, Fokus, die eine Hauptaktion je Ansicht. Nie für Materialfarben. |
| `muted`, `hover` | Flächen der Seitenbereiche, Hover in Listen. |
| `destructive` | Löschen, wenn es bestätigt werden muss (Projekt, Katalog). |
| `tertiary` oder `muted-foreground` | Befunde, die nur auf etwas zeigen (z. B. Überlappung in gleicher Tiefe, Katalog ist neuer als das Teil). Ein Hinweis ist keine Warnung, so trennt es haex-ui. |
| `warning` | Nur, wenn die Person eingreifen muss, etwa bei verlorener Verbindung zum Vault oder verlorenem Zustand. |
| `error` | Befunde, die die Fertigung verhindern (außerhalb des Bauraums, ungültige Kontur, Größe nicht verfügbar). |
| `chart-1` bis `chart-5` | Markierung, wer etwas geändert hat (Hand, Agent, Vorlage), falls mehrere Urheber gleichzeitig sichtbar sind. |

Keine Farbliterale und keine Palettenklassen in Komponenten und Seiten. Davon ausgenommen sind **frei definierbare Farben**: Materialien und Ausführungen von Teilen tragen Farben, die der Nutzer (oder ein Agent) anlegt. Sie sind Daten, keine Gestaltung, und werden zur Laufzeit gezeichnet. Die Ausnahme steht in Abschnitt 8.

## 3. Typography

Wie haex-ui. Maßangaben in Millimetern stehen in Eigenschaftsfeldern und der Statusleiste mit gleichbreiten Ziffern, damit sich Werte beim Ziehen nicht verschieben.

## 4. Components

**Shared components live in**: das Paket `@haex-space/ui` (Shadcn*/Ui*). haex-mas ergänzt nur Bausteine, die es dort nicht gibt, unter `app/components/studio/`.

| Component | Use it for | Variants | States and behaviour | Path |
| --------- | ---------- | -------- | -------------------- | ---- |
| Ansicht (Canvas) | Entwurf zeigen und von Hand bearbeiten | 2D-Frontansicht; 3D folgt mit einer späteren Spec | Auswahl, Ziehpunkte, Einrasten, Zoom mit Mausrad, Verschieben mit Leertaste plus Ziehen; Teile mit Textur der Farbe zeigen das Muster über dem Grundton, fest in der Ebene des Entwurfs, es bleibt beim Verschieben, Drehen und Skalieren ruhig | `app/components/studio/StudioCanvas.vue` |
| Werkzeugleiste | Werkzeuge wählen | Auswahl, Verschieben, Skalieren, Drehen | Aktives Werkzeug in `primary`-Fläche, Tastenkürzel im Tooltip | `app/components/studio/StudioToolbar.vue` |
| Teileliste | Ebenen, Teile, Objekte als Baum | Eintrag mit Sichtbarkeit und Sperre | Auswahl in Liste und Ansicht sind dieselbe Auswahl; Sperre zeigt ein Schlosssymbol und ist nur vom Nutzer änderbar | `app/components/studio/PartList.vue` |
| Katalogbereich | Teile und Objekte aus dem Katalog suchen und ins Werk ziehen | Kachel mit Vorschaubild (ein Katalogteil in Farbe und Textur der ersten Farbe seiner ersten Ausführung, ein Objekt als Silhouette), Name, Maßen, einer Zeile Farbpunkte und einer Zeile Tags (bei mehr als 5 Farben oder 2 Tags zeigt ein Badge "+N" den Rest); Filter nach Tags, Material, Farbe, Herkunft; `compact` als linker Bereich im Editor, `page` als volle Katalogseite | Ziehen ins Werk fragt bei mehreren Ausführungen nach der Ausführung; Löschen aus dem Werk lässt den Katalog unberührt | `app/components/studio/CatalogPanel.vue` |
| Tag-Feld | Tags an Katalogteilen vergeben und filtern | Gesetzte Tags als Chips mit Entfernen, dahinter der Knopf "Tag hinzufügen", der ein Auswahlfeld (Popover mit der Command-Liste von haex-ui: Suchfeld und scrollende Liste) öffnet; im Filter ohne Neuanlegen | Das Auswahlfeld listet die vorhandenen, noch nicht gesetzten Tags nach Häufigkeit mit Anzahl, scrollt in sich und wird durch die Suche enger; ein getippter, noch unbekannter Name wird als "anlegen" angeboten; Groß- und Kleinschreibung egal. Es bleibt auch mit hundert Tags übersichtlich | `app/components/studio/TagInput.vue` |
| Farbpunkt | Kleiner runder Punkt in einer Farbe aus den Daten (Material, Ausführung, Katalogkachel, Farbliste), mit dem Muster der Textur der Farbe über dem Grundton | Größe `sm`, `md`, `lg` | Zeigt nur Farbwert und Muster (ein Ausschnitt), trägt keinen Text und ist für Hilfstechnik verborgen: der Name der Farbe steht daneben | `app/components/studio/ColorDot.vue` |
| Farbchips der Ausführung | Zeigt die Farben, in denen eine Ausführung hergestellt oder bezogen werden kann, und ändert sie | Chip je Farbe mit Farbpunkt, Name und Entfernen; "Farbe hinzufügen" sitzt fest rechts in der Zeile der Überschrift (springt nicht mit den Chips) und öffnet das Farbfeld | Leer steht "Farbe des Materials". Entfernen und Hinzufügen gelten sofort (eine Zeile je Farbe, damit sich zwei Geräte zusammenführen lassen); weist der Befehl ab, weil ein Katalogobjekt die Farbe festhält, erscheint der Grund als Meldung | `app/components/studio/VariantColors.vue` |
| Projektkachel | Ein Projekt oder ein Beispiel in der Projektliste: großes Bild, Name, eine Zeile Text | Projekt (mit Löschen im Slot `actions`), Beispiel | Das Bild ist die Vorderansicht des Entwurfs in den Materialfarben und wird erst gezeichnet, wenn die Kachel sichtbar ist; bis dahin Skeleton, ohne Teile ein Platzhalter. Klick öffnet, bei einem Beispiel legt er es an | `app/components/studio/ProjectCard.vue`, `app/components/studio/ProjectThumbnail.vue` |
| Ausführungen | Ausführungen eines Katalogteils bearbeiten | Ein Dropdown wählt die Ausführung (Nummer, Material, Farben, Art der Größe), darunter steht nur deren Karte mit Material, Farben, Größen und Bezugsquellen; bei mehr als einer Ausführung stehen Filter darüber und eine Zeile "n von m" | Eine neue Ausführung wird sofort gezeigt, auch wenn Filter gesetzt sind; ist die gewählte Ausführung gefiltert oder gelöscht, gilt die erste, die passt; passt keine, steht ein Hinweis mit "Filter zurücksetzen"; Farbfeld zeigt Farbwert aus den Daten; Preis und Bezugsquelle dürfen leer sein | `app/components/studio/VariantEditor.vue` |
| Ausführungsfilter | Die Ausführungen eines Teils eingrenzen, wenn es viele gibt | Vier Auswahlfelder: Material, Farbe, Größen (Frei, Feste Größen), Shop; "Alle" hebt eine Grenze auf | Bieten nur Werte an, die mindestens eine Ausführung des Teils hat, die Grenzen gelten zusammen; nur eine Ansicht, nichts wird gespeichert | `app/components/studio/VariantFilters.vue` |
| Farbfeld | Frei definierbare Farbe wählen oder anlegen | Knopf mit Farbpunkt und Name; öffnet Auswahl und Neu anlegen (Name, Farbwert, Durchsichtigkeit, Textur) in haex-ui `UiDrawerModal` (Schubfach auf kleinen Bildschirmen, sonst Dialog), nie als Popover | Auswahl scrollt in sich; Ausnahme für Farbwerte aus den Daten (Abschnitt 8) | `app/components/studio/ColorSwatch.vue` |
| Texturfeld | Eine der mitgelieferten Texturen für eine Farbe wählen | Raster aus einer Kachel je Textur und "Keine"; jede Kachel zeigt das Muster auf der Farbe, mit der es gebraucht wird; haex-ui `UiRadioGroupTile`, kein Popover, damit es in Schubfach und Karte ohne Überlagerung steht | Ein Schlüssel, den diese Version nicht kennt, erscheint als "Unbekannt: …", bleibt gewählt und erhalten, bis der Nutzer eine andere Kachel wählt; Pfeiltasten wechseln die Kachel | `app/components/studio/TexturePicker.vue` |
| Grundformen | Neues Katalogteil von Hand aus Rechteck, Ellipse oder Polygon aus angeklickten Punkten konstruieren | Rechteck, Ellipse, Polygon | Punkte setzen per Klick, "Letzten entfernen" nimmt einen zurück, die Fläche schließt sich selbst; ersetzt nicht den späteren Vektor-Editor | `app/components/studio/ShapeBuilder.vue` |
| Materialverwaltung | Materialien mit Art, Farbe, Plattenformat, Mindeststegbreite und Standarddicke pflegen | Liste, Bearbeiten im Dialog | Löschen eines genutzten Materials wird abgewiesen und nennt die Ausführungen | `app/components/studio/MaterialManager.vue` |
| Eigenschaften | Zahlen und Auswahlen für das gewählte Teil | Position, Größe, Drehung, Ausführung, Farbe (nur die Farben der Ausführung des Teils), Ebene, Tiefenversatz | Eingabe wirkt als ein Befehl; Esc verwirft | `app/components/studio/PropertyPanel.vue` |
| Teilezeile, Objektzeile | Ein Teil oder ein Objekt (mit seinen Teilen aufklappbar) in der Liste | Teil, Objekt; Rechtsklick öffnet das Kontextmenü mit denselben Aktionen wie die Schaltflächen | Auswahl wie in der Ansicht; Doppelklick auf ein Objekt tritt in es ein; Sperre als Schlosssymbol | `app/components/studio/PartRow.vue`, `app/components/studio/ObjectRow.vue` |
| Objekteigenschaften | Ein ganzes Objekt: Name, Position, Drehung, Spiegelung, Sichtbarkeit | wie Eigenschaften | Eingabe wirkt als ein Befehl; Teile des Objekts bleiben in ihrer Anordnung | `app/components/studio/ObjectPanel.vue` |
| Zahlfeld | Eine Zahl eingeben (mm, Grad) mit Untergrenze und Obergrenze | Mit Untergrenze (auch ausschließlich), mit Obergrenze | Wirkt bei Enter oder Verlassen als ein Befehl, Esc verwirft, falsche Eingabe wird am Feld gemeldet | `app/components/studio/NumberInput.vue` |
| Ebenen bearbeiten | Name, Dicke, Abstand, Sichtbarkeit und Löschen einer Ebene | Popover an der Ebenenzeile | Beim Löschen einer Ebene mit Teilen fragt es, wohin sie kommen | `app/components/studio/LayerEditor.vue` |
| Neue Ausführung | Aus dem Eigenschaftsbereich eine Ausführung (Material, Farbe) für das Katalogteil eines Teils anlegen und das Teil darauf umstellen | Dialog | Zwei Schritte, Katalog und Projekt, je mit eigenem Verlaufsschritt | `app/components/studio/NewVariantDialog.vue` |
| Teil ersetzen | Die Form eines Teils durch ein anderes Katalogteil ersetzen, Platzierung bleibt | Dialog mit Katalogauswahl | Weist auf ein nicht mehr passendes Plattenformat hin | `app/components/studio/ReplacePartDialog.vue` |
| Materialzeile, Farbverwaltung | Ein Material, die Farben des Katalogs pflegen | Zeile im Dialog Materialverwaltung; je Farbe eine Karte mit Name, Farbwert, Durchsichtigkeit und darunter dem Texturfeld | Löschen eines genutzten Materials oder einer genutzten Farbe wird abgewiesen | `app/components/studio/MaterialRow.vue`, `app/components/studio/ColorManager.vue` |
| Tags verwalten | Ein Tag in allen Katalogteilen umbenennen | Dialog mit Liste der Tags und Anzahl | Ein vorhandener Name führt beide zusammen | `app/components/studio/TagManager.vue` |
| Objekt zusammenstellen | Ein Katalogobjekt aus mehreren Katalogteilen anlegen | Dialog mit Zeile je Teil: Katalogteil, Ausführung, Farbe (bei mehreren Farben der Ausführung), rechts, hoch, Ebenenversatz | Braucht Namen und mindestens zwei Teile; Fehler des Befehls erscheinen als Hinweis, der Dialog bleibt offen | `app/components/studio/ObjectComposer.vue` |
| Projekteinstellungen | Name und Bauraum des Projekts ändern | Popover im Kopf des Editors | Hat ein Projekt noch keinen Bauraum, legt eine Schaltfläche einen an | `app/components/studio/ProjectSettings.vue` |
| Vorlage einsetzen | Eine Vorlage mit ihren Parametern, Ebenen und einem Material in ein Projekt einsetzen | Dialog; das Formular entsteht aus der Beschreibung der Vorlage | Zahlen mit Bereich, Listen als Auswahl; Fehler als Hinweis, der Dialog bleibt offen | `app/components/studio/TemplateDialog.vue`, `app/components/studio/TemplateParamsForm.vue` |
| Vorlage im Eigenschaftsbereich | Parameter einer eingesetzten Vorlage ändern (verknüpfte Teile folgen), Teile lösen, Vorlage entfernen | Bereich im Eigenschaftsbereich eines verknüpften Teils | Entfernen fragt nach, weil die Teile mitgehen; Rückgängig bringt sie zurück | `app/components/studio/TemplatePanel.vue` |
| Seitenbereiche des Editors | Die Bereiche links (Teile, Katalog) und rechts (Eigenschaften, Prüfungen, Verlauf) | Tabs | Merken die gewählte Tafel | `app/components/studio/EditorSide.vue`, `app/components/studio/EditorRight.vue` |
| Katalogdetails | Ein Katalogteil oder -objekt ansehen und pflegen: Name, Tags, Ausführungen, bei Objekten die Teile, Löschen | Teil, Objekt | Namensänderung beim Verlassen des Feldes; Löschen lässt die Projekte unberührt | `app/components/studio/CatalogItemDetails.vue` |
| Ausführungszeile | Eine Ausführung mit Material, Farben, Größenangabe und Bezugsquellen bearbeiten | Eigene Karte je Ausführung mit Titel "Ausführung N", kräftigem Rahmen und Abschnitten (Material und Farben, Größen, Bezugsquellen) durch Trennlinien; jede Bezugsquelle sitzt in einem eigenen getönten Feld | Eine Bezugsquelle mit Preis ist optional | `app/components/studio/VariantRow.vue` |
| Ausführung und Farbe wählen | Beim Ziehen eines Katalogteils mit mehreren Ausführungen oder Farben sagen, welche | Dialog mit einer Schaltfläche je Ausführung und Farbe (Farbpunkt, Material · Farbe); hat das Teil nur eine, kommt keine Frage | Abbrechen setzt nichts | `app/components/studio/VariantPicker.vue` |
| Prüfliste | Ergebnis der Prüfungen | Hinweis (`tertiary`), Fehler (`error`) | Klick wählt das betroffene Teil und zeigt es in der Ansicht | `app/components/studio/CheckList.vue` |
| Verlauf | Schritte mit Urheber | Eintrag mit Name (Hand, Agent, Vorlage) | Klick auf einen Schritt springt dahin; jeder Schritt ist rückgängig und wiederholbar | `app/components/studio/HistoryPanel.vue` |

Rohelemente, die außerhalb der geteilten Komponenten nicht vorkommen dürfen: `<button>`, `<input>`, `<select>`, `<textarea>`, weil die Shadcn*/Ui*-Komponenten existieren.

**Ein fehlender Baustein wird zuerst in den geteilten Komponenten und in dieser Tabelle ergänzt, dann benutzt.** Er wird nicht lokal in einer Seite gebaut.

## 5. Layouts

| Layout | Use it for | Regions | Path |
| ------ | ---------- | ------- | ---- |
| Katalog | Katalogteile suchen (Übersicht) und anlegen, Ausführungen und Tags pflegen (Detailseite) | Zwei Seiten statt Teilung: die Übersicht (Werkzeugzeile, Suche und Filter, Kacheln) füllt die Breite und scrollt als Ganzes; ein Klick auf eine Kachel öffnet das Teil auf einer eigenen Detailseite (`/catalog/<id>`, Zurück führt zur Übersicht) | `app/layouts/catalog.vue` |
| Standard | Projektliste und Einstellungen: eine Spalte, die im Fenster scrollt (Seite und Fenster des Vaults scrollen sonst nicht) | Ein Scrollbereich über das ganze Fenster, der Inhalt der Seite setzt seine Höchstbreite selbst | `app/layouts/default.vue` |
| Editor | Das Editorfenster eines Projekts | Links: Ebenen, Teile, Katalog. Mitte: Werkzeugleiste und Ansicht. Rechts: Eigenschaften, Prüfungen, Verlauf. | `app/layouts/editor.vue` |

- Drei Bereiche. Links und rechts sind einklappbar und merken sich ihre Breite, die Ansicht bekommt den Rest.
- Unterhalb des Breakpoints `md` wird aus den Seitenbereichen je ein Schubfach (Drawer), die Ansicht bleibt vollflächig. Das ist die kompakte Darstellung von haex-ui.
- Abstände und Radien nur über die Stufen von haex-ui.

Eine Seite benutzt dieses Layout und definiert keine eigene äußere Struktur. Projektliste und Einstellungen nutzen das Standardlayout von haex-ui mit dessen Höchstbreite. Editor und Katalogansicht füllen dagegen das ganze Fenster (Ausnahme, Abschnitt 8).

## 6. Interaction and feedback

- **Success**: Die Änderung ist der Beleg: Das Teil bewegt sich, die Liste ändert sich. Keine Meldung je Befehl.
- **Änderungen durch einen Agenten**: Geänderte Teile leuchten kurz in der Ansicht auf, der Verlauf nennt den Agenten. Nach einer Änderungsserie erscheint ein Hinweis ("Claude hat 12 Teile geändert") mit einem Rückgängig-Knopf, der die ganze Serie zurücknimmt. Ein Hinweis je Serie, nicht je Befehl.
- **Error of an action**: Hinweis (Toast) mit dem Grund aus dem Befehl; der Nutzer kann den Schritt wiederholen. Ein Befehl, der abgelehnt wurde, hat nichts verändert.
- **Wrong input**: Am Feld, sofort beim Verlassen. Der Wert springt nicht zurück, bevor der Nutzer ihn korrigiert hat.
- **Loading and empty**: Skeleton in Listen, Fortschrittsanzeige bei Import und Vorschau. Ein leerer Katalog und ein leeres Projekt erklären in einem Satz, wie man das erste Teil bekommt (Agent fragen, SVG einfügen oder eine Grundform zeichnen).
- **Destructive action**: Löschen von Teilen, Objekten und Ebenen geschieht sofort, Rückgängig fängt auf. Nur das Löschen eines ganzen Projekts oder des Katalogs verlangt eine Bestätigung, weil dabei der Verlauf verloren geht.
- **Gesperrte Teile**: Ein Schlosssymbol in Liste und Ansicht. Wenn ein Agent ein gesperrtes Teil ändern will, wird das abgelehnt und im Verlauf vermerkt.
- **Keyboard and focus**: Fokusring von haex-ui. Tastenbelegung wie Figma: V Auswahl, Leertaste plus Ziehen verschiebt die Ansicht, Mausrad zoomt, Strg+D dupliziert, Strg+G gruppiert, Strg+Z und Strg+Umschalt+Z rückgängig und wiederholen, Entf löscht, Pfeile feinjustieren (mit Umschalt größere Schritte), Esc verwirft die laufende Eingabe.

## 7. Do and don't

- Do: Jede Bedienung der Oberfläche läuft über denselben Befehl, den auch Agenten nutzen. Es gibt keinen Weg, der nur in der Oberfläche existiert.
- Do: Zeige in der Ansicht und in der Liste dieselbe Auswahl.
- Do: Gib Maße immer mit Einheit (mm) an.
- Don't: Sperre nie etwas für den Nutzer. Nur der Nutzer sperrt Teile gegen Agenten.
- Don't: Nutze `primary` oder die Zustandsfarben nie als Materialfarbe.
- Don't: Zeige keine Zugangsdaten und frage nicht danach. Sie liegen im Passwortmanager des Vaults.

## 8. Exceptions

| Place | What it may do differently | Why |
| ----- | -------------------------- | --- |
| Alle Stellen, die eine Farbe aus den Daten zeigen: Ansicht (`app/components/studio/StudioCanvas.vue`), Farbfeld (`ColorSwatch.vue`), Farbpunkt (`ColorDot.vue`), Kacheln im Katalog, Bilder der Projektkacheln (`ProjectThumbnail.vue`) | Farbwerte, die zur Laufzeit aus den Daten kommen (frei definierbare Farben von Materialien und Ausführungen, mit Durchsichtigkeit), als Inline-Stil oder Canvas-Wert ohne Token. Dazu die Töne der Texturen: Maserung und Lagen werden zur Laufzeit aus dem Farbwert der Farbe heller und dunkler gemischt (`app/lib/render/colorMix.ts`), im Code steht kein Farbliteral | Farben sind Daten des Nutzers: Jedes Teil gibt es in mehreren, frei definierbaren Farben, und sie lassen sich nicht auf Tokens abbilden. haex-draw ist das Vorbild, wie solche Ausnahmen in `design-check.config.json` stehen (Pfad, Regeln, Grund). Die Ausnahme gilt nur für Werte aus den Daten, nie für Farben, die jemand in den Code schreibt. |
| `app/layouts/editor.vue`, `app/layouts/catalog.vue` | Höchstbreite des Inhalts von haex-ui (Abschnitt 5 dort) | Arbeitsflächen: Ansicht und Seitenbereiche brauchen das ganze Fenster, wie bei einem Zeichenwerkzeug. Projektliste und Einstellungen behalten die Höchstbreite. |
| `app/lib/catalog/defaults.ts` und Testdateien (`app/**/*.test.ts`) | Farbwerte als Daten im Code | Mitgelieferte Farben sind Zeilen im Katalog, die der Nutzer ändern oder löschen kann, und Tests brauchen Beispielwerte. Beides gestaltet keine Oberfläche. |

## 9. Checks

`pnpm check:design` aus haex-ui, mit einer eigenen `design-check.config.json`. Sie deckt Farbliterale, Palettenklassen und Rohelemente ab und trägt die Ausnahmen aus Abschnitt 8 mit Pfad und Grund ein (`app/lib/catalog/defaults.ts`, Testdateien). Die Farben der Ansicht kommen aus den Daten und brauchen keinen Eintrag, weil im Code kein Farbliteral steht. `pnpm check` führt sie mit Typen, Lint und allen Tests aus.

## Offen

- Entschieden (Planung): Der Katalog ist im Editor ein linker Seitenbereich (`CatalogPanel` in der Variante `compact`), dazu gibt es die volle Katalogseite (`page`) für das Anlegen und Pflegen von Teilen, Ausführungen und Materialien.
- [OPEN: Wie wirkt sich die 3D-Ansicht auf Layout und Werkzeugleiste aus? Wird mit der Spec für die 3D-Ansicht entschieden.]
