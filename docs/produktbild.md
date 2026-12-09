# haex-mas: Produktbild und Reihenfolge der Specs

**Status**: Entwurf vom 2026-12-09. Die Reihenfolge ist vorläufig und wird angepasst, wenn echte Entwürfe zeigen, was fehlt.

## Was haex-mas ist

haex-mas ist ein Konstruktions- und Fertigungssystem für zusammengesetzte Produkte, als Erweiterung (haextension) im haex-vault. Ein Produkt besteht aus:

- **Platten** aus Holz, Acryl, Metall, Pappe, Filz und weiteren Materialien, geschnitten mit Laser oder Fräse,
- **3D-Druckteilen**, zum Beispiel Figuren, die auf einem Schwibbogen oder einer Pyramide stehen,
- **Zukaufteilen** wie Schrauben, LEDs, Kugeln oder Rollen.

Das erste Produkt ist der Schwibbogen. Später folgen Lampen, Sterne, Pyramiden und alles, was Nutzer sich einfallen lassen, auch andere Nutzer. Es ist ein CAD/CAM für Plattenkonstruktionen mit Teilen aus dem 3D-Drucker, kein Freiform-3D-Modellierer.

## Arbeitsweise: hybrid und AI-nativ

1. Der Nutzer sagt dem Agenten, welche Elemente er braucht, zum Beispiel fünf Tannen, ein Fachwerkhaus, einen Schlitten, eine gedruckte Laterne.
2. Der Agent erstellt sie (als Kontur, per Import, per Code oder über einen Generator) und legt sie im **Katalog** des Vaults ab. Dasselbe geht von Hand (konstruieren, importieren). Im Katalog stehen je Teil die **Ausführungen** (Material, Farbe, verfügbare Größen oder frei skalierbar, wenn bekannt Preis und Bezugsquelle) und **Tags** zum Wiederfinden.
3. Der Nutzer setzt Katalogteile im Editor ein, wählt die Ausführung, kombiniert, skaliert und platziert sie von Hand und fragt bei Bedarf nach weiteren Elementen. Der Agent kann auch einsetzen und platzieren, der Nutzer korrigiert jederzeit.
4. Am Ende steht das fertige Produkt, in 2D und in 3D, mit einer **Stückliste (BOM)**. Daraus entstehen Fertigungspakete: Platten zum Laser, Druckteile zum 3D-Drucker, Zukaufteile als Einkaufsliste.

Leitregeln:

- Jede Änderung ist ein benannter, typisierter Befehl. Die Oberfläche ist nur eine Ansicht auf das Dokument.
- Hand und Agent sind gleichberechtigt. Nichts, was ein Agent erzeugt, ist gesperrt. Nur der Nutzer kann Teile gegen Agenten sperren.
- Teile entstehen im Katalog: Jedes Teil wird zuerst im Katalog angelegt (Agent, Konstruktion, Import) und danach im Editor eingesetzt. Nichts geht verloren, und alles lässt sich in anderen Projekten wiederverwenden.
- Der Kern kennt keine Schwibbögen und nicht nur Holz. Der Schwibbogen ist eine Vorlage darüber.
- Zugangsdaten liegen immer im Passwortmanager des Vaults und sind getaggt, nie in der Erweiterung.

## Kernmodell

- **Projekt**: enthält Ebenen, Objekte, Teile und Vorlageninstanzen und verwendet Materialien und Katalogteile aus dem Katalog.
- **Teil** mit einer **Art**:
  - *Plattenteil*: Kontur mit Dicke und Material. Fertigung: Laser, Fräse.
  - *Druckteil*: 3D-Körper. Fertigung: 3D-Druck.
  - *Zukaufteil*: Katalogteil mit Maßen. Nur Stückliste.
- Alle Arten tragen Material, Lage im Raum, Ankerpunkt, Herkunft (von Hand, Import, Vorlage, Agent) und die Angaben für die Stückliste.
- **Objekt**: Gruppe von Teilen, die als Einheit platziert wird (eine Laterne aus Mast, Lampe, Glas).
- **Vorlage / Baustein**: parametrisches Rezept, das Teile erzeugt. Der Schwibbogen ist die erste. Eigene Bausteine schreiben später auch Agenten.
- **Katalog**: gehört dem Vault, nicht einem Projekt, und ist der Ursprung aller Teile. Er enthält Katalogteile und Katalogobjekte mit Tags, Vorschaubild, Maßen und Herkunft (Quelle, Urheber, Lizenz oder Agent und Auftrag), dazu Materialien und frei definierbare Farben. Je Katalogteil gibt es **Ausführungen**: Material, Farbe, verfügbare Größen oder frei skalierbar, optional Preis und Bezugsquelle. Nutzer und Agenten suchen über Text und Tags und setzen Teile in Projekten ein. Ein eingesetztes Teil trägt eine Kopie (Fassung) und einen Verweis auf den Eintrag. Auch Teile aus Vorlagen bekommen einen Eintrag. Später kommen Vorlagen, Bausteine und das Teilen mit anderen Nutzern dazu.

## Ziel der Ausgabe

- **Stückliste**: je Position Bezeichnung, Art, Material, Maße (bei Platten Dicke und Konturmaße, bei Druckteilen Bauraum und geschätztes Volumen), Anzahl und Fertigungsweg. Summen je Material und Dicke.
- **Laserpaket**: SVG je Platte, getrennt nach Schnitt und Gravur, gruppiert nach Material und Dicke.
- **Druckpaket**: STL oder 3MF je Druckteil.
- **Einkaufsliste**: Zukaufteile mit Menge.
- **Später**: Anordnung der Teile auf den Platten (Nesting), Montageanleitung mit Explosionsansicht.

## Reihenfolge der Specs (vorläufig)

| Nr. | Spec | Inhalt |
|-----|------|--------|
| 001 | Fundament | Katalogkern (Teile entstehen im Katalog, Ausführungen, Tags, Suche), Dokument mit Arten und Lage im Raum, Ebenen, Objekte, Befehle für Agenten, 2D-Ansicht mit Grundbedienung per Maus, Prüfungen, Vorlage Schwibbogen |
| 002 | Katalog: Ausbau | Dubletten und Verworfenes, Kosten und Einkaufsliste aus Preisen und Bezugsquellen, Teilen mit anderen Nutzern (der Katalogkern steht in 001) |
| 003 | Bild zu Silhouette | Foto oder Skizze wird zu Schnittkonturen |
| 004 | Fertigung der Platten und Stückliste | Laser-Export, Schnittfuge, Gravur, Stückliste, Laserpaket |
| 005 | Vektor-Editor | Knoten und Kurven, Zeichenwerkzeuge, Löcher, Vereinigen und Abziehen, Muster |
| 006 | 3D-Ansicht und Zusammenbau | Teile in beliebiger Lage, Drehen im Raum, Explosionsansicht, Verbindungen und Standfuß |
| 007 | Druckteile und Zukaufteile | STL- und 3MF-Import, parametrische Körper, Skalieren und Platzieren, Druckpaket, Einkaufsliste |
| 008 | Eigene Bausteine | Agenten und Nutzer schreiben parametrische Bausteine als Code, abgeschottet ausgeführt |
| 009 | Teilen | Katalogeinträge, Bausteine und Projekte mit anderen Nutzern teilen |
| 010 | Externe Generatoren | Bild- und 3D-Generatoren wie Higgsfield (hängt an haex-vault Spec 118) |
| 011 | Bewegung | Rollbahn, Schlitten, Aufzug |

## Abhängigkeiten im Vault

- Werkzeuge einer Erweiterung für Agenten und MCP-Zugang für externe Agenten: Specs 018 und 021 von haex-vault. Grundlage der Befehle.
- WebAssembly-Backend mit Grenzen für Zeit, Rechenleistung und Speicher: Spec 110. Kandidat für die Laufzeit von Agentencode. Die Entscheidung fällt in Spec 008.
- Modellzugriff für Erweiterungen: Spec 055.
- MCP-Verbindungen zu externen Diensten (Higgsfield und andere): Spec 118, noch zu schreiben.
- Passwortmanager für alle Zugangsdaten: Spec 034.
- Marktplatz und Freigaben für das Teilen: Specs 069 und 028.

Die Specs von haex-vault stehen größtenteils noch auf "Draft". Ob ein Punkt im laufenden Build trägt, wird vor der jeweiligen Planung geprüft.
