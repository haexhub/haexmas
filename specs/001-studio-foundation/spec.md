# Feature Specification: haex-mas, Fundament

**Feature Branch**: `feat/extension-foundation`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "haex-mas, ein Konstruktions- und Fertigungssystem für zusammengesetzte Produkte als haextension, Fundament (Feature 001, Walking Skeleton). Zuerst entstehen Schwibbögen aus lasergeschnittenen Lagen, später Lampen, Sterne, Pyramiden und vieles mehr, auch von anderen Nutzern, aus verschiedenen Materialien und aus Platten, 3D-Druckteilen und Zukaufteilen, am Ende mit Stückliste und Fertigungspaketen für Laser und 3D-Drucker. Die Arbeitsweise ist hybrid: Der Agent erstellt Elemente, der Nutzer kombiniert, skaliert und platziert sie von Hand und fordert bei Bedarf weitere an. Jede Änderung am Entwurf ist ein benannter, typisierter Befehl, und der Nutzer kann alles jederzeit von Hand in einem visuellen Editor mit der Maus korrigieren. Umfang dieser ersten Spec: installierbare Erweiterung mit Editorfenster, Projektdokument für Teile verschiedener Arten (bearbeitbar sind zunächst Plattenteile), Materialien, Ebenen mit eigener Dicke, Objekte, Katalog als Ursprung aller Teile (Ausführungen aus Material, Farbe, Größe, Preis und Bezugsquelle, durchsuchbar mit Tags), Vorlagen mit dem Schwibbogen als erster, Befehle, visueller Editor für die Grundbedienung per Maus, Teile- und Ebenenliste, Vorschau als Bild für den Agenten, abrufbare Prüfungen."

## Clarifications

### Session 2026-12-09

- Q: Bleibt das Dokument auf Schwibbögen beschränkt? → A: Nein. Bögen kommen zuerst, später folgt andere Holzkunst. Das Dokument darf nichts voraussetzen, was nur für Bögen gilt. Ein Projekt ohne Bogen muss vollständig nutzbar sein.
- Q: Ist die Plattendicke überall gleich? → A: Nein. Die Dicke ist konfigurierbar, und nicht jede Schicht muss gleich dick sein. Sie gilt je Ebene und kann je Teil abweichen. Das Material liefert nur den Standardwert.
- Q: Welche Rolle hat die Maus? → A: Ein schöner, vollwertiger visueller Editor, in dem der Nutzer Figuren und Muster per Maus bearbeitet, neu einfügt und löscht. Er ist kein Beiwerk zum Agenten.
- Q: Welche Rolle hat die KI? → A: Sie hilft, Figuren zu erstellen, zu skalieren und zu platzieren. Der Nutzer kann alles, was sie tut, jederzeit von Hand korrigieren. Nichts, was die KI erzeugt, ist gesperrt oder für Handarbeit unzugänglich.
- Q: Füllt jede Ebene eine ganze Fläche? → A: Nein. Es gibt einzelne Figuren und Objekte (Laternen, Bäume, Häuser und so weiter), die für sich platziert werden und keine volle Ebene füllen. Eine Ebene darf beliebig wenig enthalten, und ein Objekt kann aus mehreren Teilen bestehen.
- Q: Ist das Werkzeug nur für Schwibbögen gedacht? → A: Nein. Es soll ein allgemeines CAD-System für Plattenkonstruktionen werden. Zuerst kommen Schwibbögen, später Lampen, Sterne, Pyramiden und alles, was dem Nutzer einfällt. Auch andere Menschen sollen damit völlig eigene Dinge konstruieren können. Der Schwibbogen ist eine Vorlage über dem Kern, kein Teil des Kerns.
- Q: Nur Holz? → A: Nein. Verschiedene Materialien (Holz, Sperrholz, Acryl, Metall, Pappe, Filz und weitere) sollen ausgewählt, in Form gebracht und in einem Werk kombiniert werden können.
- Q: Nur Platten? → A: Nein. Der Nutzer will auch Elemente für den 3D-Drucker erstellen, zum Beispiel 3D-Figuren, die er auf einem Schwibbogen oder einer Pyramide verwendet. Ein Produkt besteht also aus verschiedenen Arten von Teilen.
- Q: Wie läuft die Arbeit ab? → A: Hybrid. Der Nutzer sagt dem Agenten, welche Elemente er erstellen soll, kombiniert und skaliert sie dann selbst, fragt bei Bedarf nach weiteren (3D-Figuren oder anderen 2D-Objekten) und baut diese ein.
- Q: Was ist das Ergebnis? → A: Ein fertiges Produkt inklusive einer Stückliste (BOM), aus der die Platten in den Laser und die anderen Elemente in den 3D-Drucker gehen.
- Q: Dürfen Agenten eigene Bausteine schreiben? → A: Ja. Agenten sollen Vorlagen und Bausteine auch schreiben können.
- Q: Wie heißt das Produkt? → A: haex-mas.
- Q: Woher kommen die Teile eines Projekts? → A: Jedes Teil entsteht zuerst im Katalog des Vaults, per Auftrag an einen Agenten, durch Konstruktion von Hand oder durch Import. Erst dann wird es im Editor (vom Nutzer auch Composer oder IDE genannt) in ein Projekt eingesetzt. Der Katalog gilt für alle Projekte.
- Q: Was steht im Katalog zu einem Teil? → A: Die verfügbaren Ausführungen: Material, Farbe, verfügbare Größen oder ob es frei skalierbar ist und, wenn bekannt, Preis und Bezugsquelle. Jedes Teil gibt es in mehreren Farben.
- Q: Wie bekommen Farben ihre Werte? → A: Farben sind frei definierbar. Sie lassen sich nicht auf eine feste Liste oder auf Design-Tokens abbilden.
- Q: Wie findet man Teile im Katalog? → A: Jedes Katalogteil trägt Tags, nach denen man suchen und filtern kann.
- Q: Was ist mit Teilen, die eine Vorlage erzeugt (zum Beispiel der Bogen)? → A: Auch sie bekommen einen Katalogeintrag.

## Zusammenhang und Abgrenzung

**Was das Produkt ist**: haex-mas ist ein Konstruktions- und Fertigungssystem für zusammengesetzte Produkte. Ein Produkt besteht aus Platten (Holz, Acryl, Metall, Pappe, Filz und weitere, geschnitten mit Laser oder Fräse), aus 3D-Druckteilen und aus Zukaufteilen. Es entsteht hybrid: Agenten erstellen Elemente, der Nutzer kombiniert, skaliert und platziert sie von Hand und fordert bei Bedarf weitere an. Am Ende stehen das fertige Produkt und eine Stückliste, aus der die Platten zum Laser und die Druckteile zum 3D-Drucker gehen. Es ist kein Freiform-3D-Modellierer. Die Gesamtvision und die vorläufige Reihenfolge der Specs stehen in `docs/produktbild.md`. Der Schwibbogen ist die erste mitgelieferte Vorlage, nicht der Kern. Jedes Teil entsteht zuerst im **Katalog** des Vaults (per Agent, von Hand oder per Import), mit Ausführungen in Material, Farbe und Größe und, wenn bekannt, mit Preis und Bezugsquelle, und wird erst dann im Editor in ein Projekt eingesetzt. **Diese Spec** deckt davon nur Platten ab und legt das Dokument so an, dass Druckteile und Zukaufteile ohne Umbau dazukommen.

Dies ist die erste von mehreren Specs. Sie legt Katalog, Dokument, Befehle, Ansicht und die Grundbedienung per Maus fest, auf denen alle weiteren aufbauen. Eigene Specs danach, nicht Teil dieser:

- **Vektor-Editor**: Knoten und Kurven einer Kontur bearbeiten, Zeichenwerkzeuge (Stift, Freihand), Löcher hinzufügen und entfernen, Formen vereinigen und abziehen, Muster wiederholen, spiegeln und entlang eines Pfades legen, Ausrichten und Verteilen.
- Bild zu Silhouette (Foto oder Skizze wird zu Schnittkonturen),
- Fertigung und Stückliste (Export je Platte, getrennt nach Schnitt und Gravur sowie nach Material und Dicke; Stückliste mit Fertigungspaketen für Laser, 3D-Drucker und Einkauf; Parameter der Verfahren wie die Schnittfuge),
- 3D-Ansicht, Zusammenbau und das Bearbeiten von Teilen in beliebiger Lage im Raum (nötig für Sterne, Lampen und Pyramiden),
- Druckteile (Import von STL oder 3MF, parametrische Körper, Skalieren und Platzieren im Produkt, Export für den Druck) und Zukaufteile (Schrauben, LEDs, Kugeln und so weiter, für die Stückliste),
- Verbindungen zwischen Teilen (Steckverbindungen, Fingerzinken, Zapfen) und Standfuß,
- bewegliche Teile, Rollbahn und Aufzug,
- der **Ausbau des Katalogs**: Dubletten erkennen, Umgang mit Verworfenem, Kosten und Einkaufsliste aus Preisen und Bezugsquellen, Vorlagen und Bausteine im Katalog, Teilen mit anderen Nutzern. Der Kern des Katalogs gehört zu dieser Spec: Teile entstehen dort, Ausführungen mit Material, Farbe, Größe, Preis und Bezugsquelle, Tags, Suche,
- weitere Vorlagen (Stern, Lampe, Pyramide) und eigene Bausteine, die Nutzer und Agenten als Code schreiben (parametrisch und abgeschottet ausgeführt; die Laufzeit klärt die Spec dafür), dazu das Teilen von Projekten, Bausteinen und Vorlagen mit anderen Nutzern,
- Gravur und Oberflächendetails auf Teilen (Linien, Flächen, Muster),
- Verformen von Material (Biegen, Tiefziehen, Biegefugen),
- Generatoren aus externen Quellen (Bild- und 3D-Generatoren wie Higgsfield),
- die MCP-Verbindungen im Vault (haex-vault Spec 118).

Der Ordner `schwibbogen/` im Repository ist die Arbeit einer anderen Session. Er wird weder gelesen noch genutzt.

## Begriffe

- **Vault**: die verschlüsselte Datenhaltung des Nutzers, in der die Erweiterung läuft. Der **Agent des Vaults** ist der eingebaute Agent, der mit dem Abo des Nutzers arbeitet (Claude, Codex oder Abacus). **Externe Agenten** erreichen die Erweiterung über den Zugang, den der Vault dafür anbietet.
- **Projekt**: ein Entwurf, zum Beispiel "Dresden bei Nacht". Es enthält beliebig viele Ebenen, Teile, Objekte und Vorlageninstanzen und verwendet Materialien und Katalogteile aus dem Katalog.
- **Bauraum**: der Rahmen in Millimetern (Breite und Höhe), innerhalb dessen das Werk liegt. Der Nutzer stellt ihn frei ein, eine Vorlage darf ihn beim Anlegen vorschlagen.
- **Vorlage**: ein benanntes, parametrisiertes Rezept (zum Beispiel mit Breite und Höhe), das Teile erzeugt und anpasst, wenn sich die Parameter ändern. Die erzeugten Teile sind gewöhnliche Teile, bleiben aber mit der **Vorlageninstanz** des Projekts verknüpft, bis die Verknüpfung gelöst wird. Mitgeliefert wird in dieser Spec die Vorlage **Schwibbogen** mit Breite, Höhe, Bogenform und Stärke des Bogenbandes. Ihre Teile heißen Bogenlagen.
- **Material**: eine Sorte Plattenmaterial mit Name, **Materialart** (zum Beispiel Holz, Sperrholz, Acryl, Metall, Pappe, Filz oder Sonstiges), Farbe, **Durchsichtigkeit** (undurchsichtig, durchscheinend oder klar) und Standarddicke, optional mit Plattenformat und Mindeststegbreite. Beispiele: "Birkensperrholz natur", "Acryl opal", "Messingblech". Ein Werk darf beliebig viele Materialien kombinieren. Materialien liegen im Katalog und gelten für alle Projekte.
- **Ebene**: eine Lage in der Tiefe, von hinten nach vorn geordnet, mit einer eigenen **Dicke** und einem optionalen **Abstand** zur Ebene dahinter (zum Beispiel für ein Distanzstück). Die Tiefenposition ergibt sich aus den Dicken und Abständen aller Ebenen dahinter. Eine Ebene muss keine Fläche füllen: Sie kann ein einziges kleines Teil enthalten oder viele, an beliebigen Stellen. Ebenen sind die bequeme Ordnung für übereinanderliegende, frontparallele Teile, aber kein Zwang.
- **Teil**: die Verwendung eines Katalogteils in einem Projekt, ein Bauteil des Produkts mit einer **Art**. Weitere Arten (**Druckteil** für den 3D-Drucker, **Zukaufteil** für die Stückliste) kommen mit eigenen Specs und fügen sich in dasselbe Dokument ein. In dieser Spec gibt es nur Plattenteile, kurz Teile: ein Stück, das später aus einer Platte geschnitten wird: eine Kontur in Millimetern mit Löchern, dazu Material, Ebene, Position, Drehung, Skalierung und Sichtbarkeit. Ein Teil hat die Dicke seiner Ebene, solange es keine eigene angibt, und liegt in der Tiefe seiner Ebene, solange es keinen **Tiefenversatz** hat (ein Abstand in Millimetern nach vorn oder hinten, damit ein einzelnes Teil zwischen zwei Ebenen stehen kann). Ein Teil hat außerdem eine **Lage im Raum** (Position und Ausrichtung). In dieser Spec liegen alle Teile frontparallel und sind in dieser Lage bearbeitbar. Das Dokument speichert die Lage aber vollständig, damit Sterne, Lampen und Pyramiden mit Teilen in anderen Lagen später ohne Umbau möglich sind. Ein Teil entsteht immer aus einem Katalogteil: Es trägt eine Kopie von Kontur und gewählter Ausführung samt Verweis auf das Katalogteil (die **Fassung**), sodass spätere Änderungen im Katalog ein Projekt nicht verändern.
- **Objekt**: eine Gruppe mehrerer Teile, die als Einheit platziert wird, zum Beispiel eine Laterne aus Mast, Lampe und Glas. Die Teile eines Objekts dürfen aus verschiedenen Materialien und Dicken bestehen und auf verschiedenen Ebenen liegen. Ein Objekt hat Namen und Tags, aber keine eigene Tiefe.
- **Ankerpunkt**: der Punkt eines Teils oder Objekts, auf den sich Position, Drehung und Skalierung beziehen. Er liegt standardmäßig in der Mitte der Unterkante, damit eine Figur beim Skalieren auf dem Boden stehen bleibt.
- **Katalog**: die Sammlung des Vaults, aus der alle Teile eines Projekts stammen. Er gehört dem Nutzer und nicht einem Projekt und gilt für alle Projekte. Er enthält Katalogteile, Katalogobjekte, Materialien und Farben.
- **Katalogteil**: ein Teil, bevor es in einem Projekt steht: Name, **Tags**, Art, Kontur, Herkunft, Vorschaubild, Maße und beliebig viele Ausführungen. Katalogteile entstehen auf drei Wegen: durch Auftrag an einen Agenten, durch Konstruktion von Hand (in dieser Spec aus Grundformen) oder durch Import (SVG-Datei, Clipboard). Auch Teile, die eine Vorlage erzeugt, haben ein Katalogteil. Ein **Katalogobjekt** ist ein Objekt im Katalog: mehrere Katalogteile mit ihrer Anordnung zueinander, zum Beispiel eine Laterne.
- **Tag**: ein frei vergebenes Stichwort an einem Katalogteil oder Katalogobjekt (zum Beispiel "Baum", "Tanne", "Winter", "Dresden"), nach dem man sucht und filtert. Ein Teil darf beliebig viele Tags tragen. Tags sind Texte ohne feste Liste. Die Erweiterung schlägt vorhandene Tags beim Eintippen vor, damit nicht "Baum" und "Bäume" nebeneinander entstehen.
- **Ausführung**: eine Form, in der ein Katalogteil zu haben ist: **Material**, **Farbe**, **Größe** und, wenn bekannt, eine oder mehrere **Bezugsquellen** mit je eigenem **Preis**. Ein Tannenbaum kann zum Beispiel in Birkensperrholz natur frei skalierbar und in Acryl grün nur in drei festen Größen zu haben sein.
- **Größenangabe**: entweder eine Liste fester Größen (Breite und Höhe in Millimetern) oder "frei skalierbar", optional mit kleinster und größter Größe.
- **Farbe**: ein frei definierbarer Eintrag aus Name, Farbwert und Durchsichtigkeit (undurchsichtig, durchscheinend oder klar). Es gibt keine feste Farbliste. Material und Ausführung tragen eine Farbe. Eine Ausführung ohne eigene Farbe übernimmt die ihres Materials.
- **Bezugsquelle** und **Preis**: Eine Ausführung kann null bis viele Bezugsquellen haben, damit man Händler vergleichen kann. Eine Bezugsquelle sagt, wo man das Teil bekommt: Name des Händlers, Adresse (Link), Bestellnummer, ein freier Hinweis und, wenn bekannt, der **Preis** (Betrag mit Währung je Stück). Alles ist optional.
- **Befehl**: eine benannte, typisierte Änderung oder Abfrage am Projekt, mit festen Eingaben und einem strukturierten Ergebnis. Jeder Befehl hat eine **Wirkungsart**: lesen, ändern oder zerstören.
- **Prüfung**: ein abrufbarer Test des Entwurfs auf Fehler, die bei der Fertigung Probleme machen würden.
- **Sperre**: eine Markierung des Nutzers an einem Teil, die Änderungen durch Agenten verhindert. Sie bindet den Nutzer selbst nicht.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Teile entstehen im Katalog und werden im Editor eingesetzt (Priority: P1)

Jedes Teil entsteht zuerst im Katalog des Vaults: durch einen Auftrag an einen Agenten, durch Konstruktion von Hand oder durch Import. Im Katalog legt der Nutzer (oder der Agent) fest, in welchen Ausführungen das Teil zu haben ist: Material und Farbe, verfügbare Größen oder frei skalierbar, wenn bekannt Preis und Bezugsquelle. Er versieht es mit Tags, damit er es wiederfindet. Erst dann setzt er es im Editor in ein Projekt ein, wählt die Ausführung, skaliert und platziert es.

**Why this priority**: Der Katalog ist der Ursprung aller Teile. Ohne ihn gibt es nichts, was ein Projekt einsetzen könnte, und Material, Farbe und Größe wären an jedem Teil einzeln zu pflegen.

**Independent Test**: Ein Katalogteil mit drei Ausführungen (zwei Materialien, drei Farben, feste und freie Größen, mit und ohne Bezugsquellen) wird allein mit Befehlen und ebenso allein von Hand angelegt, mit Tags versehen, über Tags gefunden und in ein Projekt eingesetzt. Das Teil zeigt Farbe, Material und Größe der gewählten Ausführung.

**Acceptance Scenarios**:

1. **Given** ein Katalog, **When** der Agent auf Wunsch fünf Tannen erstellt, **Then** liegen fünf Katalogteile mit Name, Tags, Vorschaubild, Maßen und der Herkunft "Agent" (mit Auftrag) im Katalog, und kein Projekt ändert sich.
2. **Given** der Editor, **When** der Nutzer aus einer Grundform (Rechteck, Ellipse, Polygon aus angeklickten Punkten) ein Teil konstruiert, **Then** entsteht ein Katalogteil mit der Herkunft "von Hand".
3. **Given** eine SVG-Datei, **When** der Nutzer sie auf das Fenster zieht oder aus dem Clipboard einfügt, **Then** entsteht zuerst ein Katalogteil (mit Quelle, Urheber und Lizenz, soweit angegeben), und der Editor setzt es auf die gewählte Ebene ein.
4. **Given** ein Katalogteil, **When** der Nutzer eine Ausführung anlegt (Material "Birkensperrholz natur", Größe "frei skalierbar von 20 bis 300 mm", zwei Bezugsquellen: Händler A mit Link, Bestellnummer und 1,20 EUR, Händler B mit 1,05 EUR), **Then** ist sie gespeichert, und die Ausführung zeigt den niedrigsten Preis. Bezugsquellen und Preise dürfen fehlen.
5. **Given** keine passende Farbe, **When** der Nutzer eine neue Farbe definiert (Name, Farbwert, Durchsichtigkeit), **Then** lässt sie sich sofort in Materialien und Ausführungen verwenden.
6. **Given** ein Katalogteil mit zwei Ausführungen, **When** der Nutzer es ins Werk zieht und eine Ausführung wählt, **Then** erscheint es als Teil auf der gewählten Ebene in Farbe und Material der Ausführung und merkt sich sein Katalogteil.
7. **Given** eine Ausführung mit festen Größen, **When** das Teil eingesetzt wird, **Then** bietet der Editor nur diese Größen an, und eine andere Größe meldet die Prüfung.
8. **Given** ein Katalogteil, **When** der Nutzer oder der Agent Tags vergibt, ändert oder entfernt, **Then** gilt das sofort. Beim Eintippen schlägt die Erweiterung vorhandene Tags vor.
9. **Given** 200 Katalogteile, **When** der Nutzer oder der Agent nach Text, Tag, Art, Material, Farbe, Herkunft oder Größe sucht oder filtert (auch mit mehreren Tags zugleich), **Then** erhält er die Treffer mit Vorschaubild.
10. **Given** ein eingesetztes Teil, **When** sein Katalogteil geändert wird, **Then** bleibt das Projekt unverändert. Der Editor weist darauf hin, dass der Katalog neuer ist, und der Nutzer kann das Teil auf Wunsch aktualisieren.
11. **Given** eine Vorlageninstanz, **When** sie ihre Teile erzeugt oder ihre Parameter ändert, **Then** hat jedes erzeugte Teil ein Katalogteil mit der Herkunft "Vorlage", und eine Parameteränderung aktualisiert dieselben Katalogteile, statt neue anzulegen.
12. **Given** ein Objekt im Projekt, **When** der Nutzer es in den Katalog übernimmt, **Then** entsteht ein Katalogobjekt mit allen Teilen, und beim Einsetzen entsteht das Objekt wieder zusammengebaut.

---

### User Story 2 - Der Agent hilft beim Entwerfen (Priority: P1)

Der Nutzer installiert die Erweiterung, öffnet das Editorfenster und beschreibt dem Agenten, was er braucht, zum Beispiel einen Schwibbogen von 600 mm Breite mit drei Lagen aus hellem Sperrholz, dunklem Nussbaum und rotem Acryl. Der Agent legt Projekt, Vorlage, Materialien, Ebenen und Teile über Befehle an, legt Figuren im Katalog an, setzt sie ein, skaliert sie und platziert sie an der gewünschten Stelle. Der Nutzer sieht den Entwurf in der Ansicht wachsen.

**Why this priority**: Das ist die Hälfte des Kerns ("alles mit Hilfe von Agenten erstellen"). Ohne sie müsste der Nutzer jede Figur selbst bauen.

**Independent Test**: Ein Agent bekommt nur die Befehlsliste der Erweiterung und baut daraus einen Beispielentwurf (die Vorlage Schwibbogen, drei Materialien, drei Ebenen, mindestens zwölf Teile). Der Entwurf erscheint vollständig in der Ansicht, ohne Mausarbeit.

**Acceptance Scenarios**:

1. **Given** die Erweiterung ist nicht installiert, **When** der Nutzer sie installiert, **Then** zeigt der Vault vorher an, welche Befehle sie dem Agenten anbietet (mit Wirkungsart), und sie braucht keine Berechtigung außer Zugriff auf ihre eigenen Daten.
2. **Given** ein leeres Projekt, **When** der Agent die Vorlage Schwibbogen (600 × 400 mm) und drei Ebenen anlegt, **Then** zeigt die Ansicht die Bogenlagen, und die Ebenenliste nennt drei Ebenen in der richtigen Reihenfolge.
3. **Given** ein Projekt mit Ebene, **When** der Agent aus einem SVG-Pfad ein Katalogteil mit einer Ausführung anlegt und es einsetzt, **Then** erscheint das Teil in der Ansicht in der Farbe seiner Ausführung, an der angegebenen Position, auf der angegebenen Ebene.
4. **Given** der Agent hat eine Figur erstellt, **When** der Nutzer sagt "etwas größer und weiter links", **Then** skaliert und verschiebt der Agent genau dieses Teil und sonst nichts.
5. **Given** der Editor ist geöffnet, **When** der Agent in einem Schritt zehn Teile hinzufügt, **Then** erscheinen alle zehn, und der Nutzer kann sie mit einem einzigen Rückgängig entfernen.
6. **Given** ein Befehl bekommt ungültige Eingaben, **When** der Agent ihn aufruft, **Then** ändert sich das Projekt nicht, und die Antwort nennt Ursache und gültige Werte, sodass der Agent sich selbst korrigieren kann.
7. **Given** der Nutzer bittet den Agenten, eine Laterne und drei Tannen zu erstellen, **When** der Agent damit fertig ist, **Then** liegen sie mit Namen, Tags, Vorschaubild und Ausführungen im Katalog, ohne dass sich ein Projekt ändert. Der Nutzer zieht sie dorthin, wo er sie haben will.

---

### User Story 3 - Der Nutzer bearbeitet alles von Hand im visuellen Editor (Priority: P1)

Der Nutzer arbeitet mit der Maus in einem schönen, übersichtlichen Editor. Er wählt Teile an, verschiebt, skaliert und dreht sie, löscht sie, dupliziert sie, ersetzt eine Figur durch eine andere oder fügt neue Figuren ein (aus einer SVG-Datei oder dem Clipboard). Er kann jedes Teil, auch eines, das der Agent erzeugt hat, ohne Befehle oder Text korrigieren. Mit einer Sperre schützt er Teile, die der Agent nicht mehr anfassen soll.

**Why this priority**: Der Nutzer will die Kontrolle behalten ("ich möchte immer in der Lage sein, das auch händisch zu korrigieren"). Ein Entwurf, den man nur über Text ändern kann, taugt nicht. Diese Geschichte ist deshalb gleich wichtig wie die Geschichten davor.

**Independent Test**: Alle Aktionen dieser Geschichte lassen sich ohne Agent und ohne Befehlseingabe durchführen, nur mit Maus und Tastatur. Danach liest der Agent den neuen Stand.

**Acceptance Scenarios**:

1. **Given** ein Projekt mit Teilen, **When** der Nutzer ein Teil anklickt, **Then** wird es hervorgehoben, zeigt Griffe zum Skalieren und Drehen, und die Liste wählt dasselbe Teil an. Ein Rahmen und Umschalt-Klick wählen mehrere Teile.
2. **Given** ein gewähltes Teil, **When** der Nutzer es zieht, an einem Eckgriff skaliert (proportional, mit gedrückter Taste frei) oder am Drehgriff dreht, **Then** folgt das Teil der Maus ohne Verzögerung, und beim Loslassen ist die Änderung als ein Schritt gespeichert.
3. **Given** ein Teil wird bewegt, **When** es in die Nähe der Kante oder Mitte eines anderen Teils oder des Rasters kommt, **Then** rastet es dort ein, und eine Hilfslinie zeigt, woran. Mit gedrückter Taste rastet nichts ein.
4. **Given** ein gewähltes Teil, **When** der Nutzer die Pfeiltasten drückt, **Then** verschiebt es sich in kleinen Schritten, mit Umschalt in großen. Die Schrittweite steht im Projekt.
5. **Given** ein gewähltes Teil, **When** der Nutzer in einem Eigenschaftenfeld Position, Größe, Drehung, Ausführung, Ebene oder Dicke eingibt oder ändert, **Then** gilt der Wert sofort.
6. **Given** eine SVG-Datei, **When** der Nutzer sie auf das Editorfenster zieht oder aus dem Clipboard einfügt, **Then** entsteht daraus ein Katalogteil, und der Editor setzt es auf die gewählte Ebene ein, wo er es sofort platzieren kann.
7. **Given** ein gewähltes Teil, **When** der Nutzer Entf drückt, kopiert und einfügt oder es dupliziert, **Then** geschieht das Erwartete, und Rückgängig stellt es wieder her.
8. **Given** ein Teil, das der Agent erstellt hat, **When** der Nutzer es verschiebt, löscht oder ein anderes Teil an seine Stelle setzt, **Then** geht das ohne Einschränkung. Nichts am Teil ist gesperrt, solange der Nutzer nicht selbst eine Sperre gesetzt hat.
9. **Given** der Nutzer sperrt ein Teil, **When** ein Agent es ändern will, **Then** lehnt der Befehl ab und nennt die Sperre als Grund. Der Nutzer kann es weiter von Hand ändern und die Sperre aufheben.
10. **Given** die Ansicht, **When** der Nutzer mit dem Mausrad zoomt und mit gedrückter Taste verschiebt, **Then** bewegt sich der Ausschnitt flüssig, ohne das Dokument zu ändern.
11. **Given** Katalogteile im Katalogbereich des Editors, **When** der Nutzer eines ins Werk zieht und eine Ausführung wählt, **Then** wird es dort als Teil oder Objekt platziert, und er kann es sofort skalieren, drehen und verschieben. Löscht er es aus dem Werk, bleibt das Katalogteil im Katalog.

---

### User Story 4 - Einzelne Figuren und Objekte platzieren (Priority: P2)

Zu fast jedem Werk, etwa einem Schwibbogen, gehören einzelne Figuren und Objekte: Laternen, Bäume, Häuser, ein Schlitten. Sie stehen für sich an einer Stelle, füllen keine ganze Ebene und bestehen oft aus mehreren Teilen. Der Nutzer oder der Agent fasst die Teile zu einem Objekt zusammen, stellt es an eine Stelle, skaliert es und kann es jederzeit wieder ändern. Eine Figur bleibt beim Skalieren auf dem Boden stehen.

**Why this priority**: Fast jeder echte Entwurf besteht aus Flächen und einzelnen Objekten. Ohne Objekte müsste man für jede Laterne eine eigene Ebene anlegen, und die Gesamttiefe würde falsch.

**Independent Test**: Ein Objekt aus vier Teilen auf drei Ebenen lässt sich als Einheit verschieben, proportional skalieren, drehen und spiegeln. Sein Fußpunkt bleibt dabei an derselben Stelle. Danach lässt es sich auflösen und die Teile behalten ihre Platzierung.

**Acceptance Scenarios**:

1. **Given** vier Teile einer Laterne, **When** der Nutzer oder der Agent sie zu einem Objekt "Laterne" zusammenfasst, **Then** lassen sie sich als Einheit auswählen, verschieben, skalieren, drehen, spiegeln, duplizieren, sperren, ausblenden und löschen.
2. **Given** ein Objekt mit Ankerpunkt unten Mitte, das auf Höhe 40 mm steht, **When** es auf 150 % skaliert wird, **Then** steht es weiterhin mit dem Fußpunkt auf 40 mm.
3. **Given** ein Objekt, **When** der Nutzer es einmal anklickt, **Then** ist das ganze Objekt gewählt. Doppelklick geht in das Objekt hinein und wählt einzelne Teile, Esc oder ein Klick daneben geht wieder heraus.
4. **Given** eine Ebene mit einem einzigen kleinen Baum, **When** der Agent ein Haus auf dieselbe Ebene stellt, **Then** liegen beide in derselben Tiefe, und die Gesamttiefe ändert sich nicht.
5. **Given** ein Teil, das zwischen zwei Ebenen stehen soll, **When** es einen Tiefenversatz bekommt, **Then** steht es in dieser Tiefe, ohne dass eine neue Ebene entsteht.
6. **Given** ein Objekt, **When** der Agent es "rechts neben das Haus, 10 mm Abstand, Fußpunkt auf der Bodenlinie" platziert, **Then** steht es genau dort, ohne dass der Agent Koordinaten rechnen muss.
7. **Given** ein Objekt, **When** es aufgelöst wird, **Then** bleiben alle Teile genau dort und so groß, wie sie waren.
8. **Given** ein Objekt wird dupliziert, **When** der Nutzer das Duplikat ändert, **Then** bleibt das Original unverändert.

---

### User Story 5 - Der Agent prüft sein Ergebnis und korrigiert es (Priority: P2)

Der Agent ruft eine Vorschau ab (ein Vektorbild als SVG-Text, den ein Modell lesen kann), sieht, was er gebaut hat, und ruft Prüfungen auf. Findet er einen Fehler, etwa ein Teil, das über den Bauraum hinausragt, oder einen zu dünnen Steg, behebt er ihn mit weiteren Befehlen und prüft erneut. Der Nutzer sieht dieselben Befunde in der Oberfläche und kann sie selbst beheben.

**Why this priority**: Ohne Rückmeldung arbeitet der Agent blind. Die Schleife aus Bauen, Ansehen, Prüfen und Korrigieren macht seine Hilfe verlässlich. Der Entwurf ist aber auch ohne sie nutzbar.

**Independent Test**: Ein Testprojekt mit bekannten Fehlern (ein Teil außerhalb des Bauraums, eine lose Insel, ein zu dünner Steg, ein Teil ohne Material) wird geprüft. Alle bekannten Fehler werden mit Teil und Stelle gemeldet. Ein fehlerfreies Projekt liefert keine Meldung.

**Acceptance Scenarios**:

1. **Given** ein Projekt mit sichtbaren Teilen, **When** der Agent eine Vorschau abruft, **Then** erhält er die Frontansicht als SVG-Text in Millimetern mit Begrenzungsrahmen je Teil, wahlweise nur mit bestimmten Ebenen oder mit einem Ausschnitt in Millimetern.
2. **Given** ein Teil ragt über den Bauraum hinaus, **When** geprüft wird, **Then** nennt der Befund das Teil, die Art des Fehlers und die Stelle in Millimetern.
3. **Given** eine Kontur enthält ein Stück Material, das innerhalb eines Lochs liegt und mit nichts verbunden ist (eine lose Insel), **When** geprüft wird, **Then** meldet die Prüfung diese Insel, denn sie würde beim Schneiden herausfallen.
4. **Given** ein Steg ist schmaler als die Mindeststegbreite, die für sein Material gilt, **When** geprüft wird, **Then** nennt der Befund die schmalste Stelle und ihre Breite.
5. **Given** ein Teil passt nicht auf das Plattenformat seines Materials, **When** geprüft wird, **Then** meldet die Prüfung das Teil mit seinen Maßen und dem Plattenformat.
6. **Given** die Prüfung hat Fehler gemeldet, **When** sie behoben und neu geprüft wird, **Then** sind die behobenen Fehler nicht mehr aufgeführt.
7. **Given** Befunde liegen vor, **When** der Nutzer in der Befundliste einen anklickt, **Then** springt die Ansicht zum Teil und markiert die Stelle.

---

### User Story 6 - Verschiedene Materialien und Dicken kombinieren (Priority: P2)

Der Nutzer baut ein Werk aus Lagen unterschiedlicher Dicke und verschiedener Materialien, zum Beispiel eine Rückwand aus 6 mm Sperrholz, Mittellagen aus 4 mm Holz und Zierteile aus 3 mm Acryl in Opal. Er stellt Dicken je Material, je Ebene und bei Bedarf je Teil ein. Die Tiefe des Werks ergibt sich daraus.

**Why this priority**: Die Lagen echter Schwibbögen sind verschieden dick. Ohne das stimmen später Tiefe, Steckverbindungen und Plattenbedarf nicht. Wer Holz mit Acryl, Metall oder Filz mischt, braucht Materialien als freie, eigene Daten und nicht als feste Liste.

**Independent Test**: Ein Projekt mit Ebenen von 3, 4 und 6 mm zeigt in der Ebenenliste die Dicke und Tiefenposition jeder Ebene und die Gesamttiefe als Summe. Ändert man die Dicke einer Ebene, ändern sich die Tiefenpositionen aller davorliegenden Ebenen und die Gesamttiefe.

**Acceptance Scenarios**:

1. **Given** ein Material mit Standarddicke 4 mm, **When** eine Ebene mit diesem Material angelegt wird, **Then** bekommt sie 4 mm als Dicke, solange keine andere angegeben ist.
2. **Given** drei Ebenen mit 6, 4 und 3 mm ohne Abstände, **When** die Liste angezeigt wird, **Then** liegen sie bei 0, 6 und 10 mm, und die Gesamttiefe beträgt 13 mm.
3. **Given** ein Abstand von 5 mm vor der zweiten Ebene, **When** die Liste angezeigt wird, **Then** liegt die zweite bei 11 mm, die dritte bei 15 mm und die Gesamttiefe bei 18 mm.
4. **Given** ein Teil mit eigener Dicke, **When** die Prüfungen laufen, **Then** zeigen sie ihm seine eigene Dicke an, und die Ebene bleibt unberührt.
5. **Given** eine Dicke von null oder weniger, **When** sie gesetzt wird, **Then** lehnt der Befehl sie ab und nennt den gültigen Bereich.
6. **Given** ein durchscheinendes oder klares Material (zum Beispiel Acryl opal), **When** ein Teil daraus in der Ansicht liegt, **Then** zeigt die Ansicht es in der Farbe des Materials mit entsprechender Durchsichtigkeit, sodass Teile dahinter erkennbar bleiben.
7. **Given** ein Werk aus Materialien verschiedener Art, **When** der Agent die Materialien liest, **Then** erhält er je Material Art, Farbe, Durchsichtigkeit, Standarddicke, Plattenformat, Mindeststegbreite und die Zahl der Teile.
8. **Given** ein Material, das die mitgelieferte Auswahl nicht enthält (zum Beispiel "Filz grau, 2 mm"), **When** Nutzer oder Agent es im Katalog anlegen, **Then** lässt es sich wie jedes andere in Ausführungen verwenden. Die Materialart darf frei benannt werden.
9. **Given** ein Teil aus Sperrholz, dessen Katalogteil auch eine Ausführung in Acryl hat, **When** die Ausführung gewechselt wird, **Then** übernimmt das Teil Material, Farbe und Durchsichtigkeit der neuen Ausführung, und die Prüfung meldet, falls es nicht auf deren Plattenformat passt.

---

### User Story 7 - Projekte verwalten und auf allen Geräten haben (Priority: P3)

Der Nutzer hat mehrere Entwürfe. Er und der Agent können Projekte anlegen, auflisten, öffnen und löschen. Projekte stehen nach dem Abgleich auf allen Geräten des Nutzers bereit.

**Why this priority**: Ein einzelner Entwurf trägt die ersten Schritte. Mehrere Projekte und mehrere Geräte brauchen wir erst, sobald echte Entwürfe entstehen.

**Independent Test**: Auf Gerät A werden zwei Projekte angelegt. Nach dem Abgleich zeigt Gerät B beide mit gleichem Inhalt.

**Acceptance Scenarios**:

1. **Given** keine Projekte, **When** der Agent oder der Nutzer ein Projekt mit Namen anlegt, **Then** erscheint es in der Projektliste und ist geöffnet. Ein Projekt ohne Vorlage ist erlaubt, zum Beispiel ein von Grund auf eigener Entwurf.
2. **Given** drei Projekte, **When** der Agent die Projekte auflistet, **Then** erhält er Name, Änderungsdatum und Zähler für Teile, Ebenen und Materialien je Projekt, ohne die Dokumente zu laden.
3. **Given** ein Projekt auf Gerät A, **When** Gerät B nach dem Abgleich es öffnet, **Then** sind Vorlageninstanzen, Ebenen und Teile gleich, und der Katalog mit Katalogteilen, Tags, Materialien und Farben ist auf beiden Geräten derselbe.
4. **Given** ein Projekt wird gelöscht, **When** der Nutzer die Bestätigung gibt, **Then** verschwindet es aus der Liste. Der Befehl hat die Wirkungsart "zerstören", und der Vault verlangt dafür eine Freigabe.

---

### Edge Cases

- **Ungültige Kontur**: Ein Pfad, der sich selbst überschneidet, offen ist, weniger als drei Punkte hat oder keine Fläche umschließt, wird abgewiesen oder, wo eindeutig möglich, mit Hinweis repariert (offene Pfade schließen). Das Ergebnis sagt, was geschehen ist.
- **Projekt ohne Vorlage**: Alles geht wie sonst. Prüfungen und Ansicht beziehen sich auf den Bauraum, den der Nutzer festlegt. Ist keiner gesetzt, gilt der Rahmen um alle Teile.
- **Vorlagenparameter ändern**: Ändert jemand Parameter (beim Schwibbogen Breite, Höhe, Bogenform oder Bandstärke), ziehen die verknüpften Teile mit. Andere Teile bleiben an ihrer Position. Prüfungen zeigen anschließend, was nicht mehr passt.
- **Handarbeit an einem Vorlagenteil**: Ändert jemand ein verknüpftes Teil (Kontur, Position, Größe), fragt die Erweiterung nach und löst genau dieses Teil von der Vorlage. Spätere Parameteränderungen überschreiben seine Handarbeit nie. Die Verknüpfung lässt sich auch gezielt lösen, dann bleiben alle Teile genau, wie sie sind.
- **Ausführung wechseln**: Ein Teil übernimmt Material, Farbe und Durchsichtigkeit der neuen Ausführung. Hat es keine eigene Dicke, bleibt die Dicke seiner Ebene. Passt es nicht auf das Plattenformat des neuen Materials, meldet die Prüfung es. Führt das Katalogteil die gewünschte Ausführung nicht, bietet der Editor an, sie im Katalog anzulegen.
- **Unbekannte Materialart**: Jede Materialart darf frei benannt werden. Die mitgelieferten sind nur Vorschläge.
- **Katalogteil ohne Ausführung**: Es lässt sich ansehen, durchsuchen und bearbeiten, aber nicht einsetzen. Der Befehl nennt die Ursache ("lege zuerst eine Ausführung an"). Legt der Nutzer ein Teil von Hand oder per Import an, fragt der Editor gleich nach Material und Farbe und legt damit die erste Ausführung an.
- **Katalogteil löschen, das in Projekten eingesetzt ist**: Die Projekte behalten ihre Fassung und bleiben unverändert. Der Verweis zeigt "im Katalog gelöscht". Der Befehl hat die Wirkungsart "zerstören".
- **Katalog ist neuer als das Projekt**: Der Editor zeigt es am Teil an. Aktualisiert wird nur auf ausdrücklichen Wunsch (Befehl oder Knopf). Hat der Nutzer das Teil im Projekt von Hand geändert (Skalierung, Dicke), bleibt das beim Aktualisieren erhalten, soweit die neue Fassung es zulässt.
- **Größe, die die Ausführung nicht anbietet**: Das Teil bleibt gültig und speicherbar, die Prüfung meldet es als Befund. Bei festen Größen bietet der Editor beim Skalieren nur die verfügbaren an.
- **Bezugsquelle und Preis**: Sie gehören nicht zur Fassung. Sie werden immer aus dem Katalog gelesen, damit eine Preisänderung alle Projekte erreicht. Ein Preis braucht eine Währung, ein negativer Betrag wird abgewiesen. Der Preis einer Ausführung ist der niedrigste ihrer Bezugsquellen mit Preis, ohne Umrechnung zwischen Währungen: Mischt eine Ausführung Währungen, nennt der Katalog den niedrigsten je Währung. Die Erweiterung ruft eine Adresse nie selbst ab und prüft keinen Preis, sie zeigt beides nur an.
- **Tags**: Groß- und Kleinschreibung zählt bei Suche und Vorschlag nicht. Ein Tag mit führenden oder abschließenden Leerzeichen wird bereinigt, ein leerer Tag abgewiesen. Dasselbe Tag zweimal an einem Teil zählt einmal. Wird ein Tag umbenannt oder entfernt, ändert das nur das gewählte Teil, ein Tag über den ganzen Katalog umzubenennen ist ein eigener Befehl mit der Wirkungsart "ändern".
- **Derselbe Import zweimal**: Es entstehen zwei Katalogteile. Dubletten erkennt die Spec für den Ausbau des Katalogs.
- **Katalog füllt sich mit Vorlagenteilen**: Teile aus Vorlagen tragen die Herkunft "Vorlage" und den Namen ihrer Vorlageninstanz und lassen sich im Katalog danach filtern und ausblenden. Wird die Vorlageninstanz entfernt, bleiben ihre Katalogteile bestehen, weil nichts verloren gehen soll. Der Nutzer löscht sie bei Bedarf.
- **Ebene löschen, die Teile enthält**: Der Befehl wird abgewiesen und nennt die betroffenen Teile. Nur mit ausdrücklicher Angabe löscht er die Teile mit, oder die Teile wandern auf eine genannte Ebene.
- **Material oder Farbe löschen, die benutzt wird**: Der Befehl wird abgewiesen und nennt die betroffenen Ausführungen. Projekte behalten ihre Fassung und sind nicht betroffen.
- **Dicke ändern, die Teile betrifft**: Ändert jemand die Dicke einer Ebene, übernehmen alle Teile ohne eigene Dicke sie. Teile mit eigener Dicke bleiben.
- **Objekt löschen**: Es löscht seine Teile mit. Ein Objekt auflösen lässt sie bestehen.
- **Objekt mit gesperrtem Teil**: Ein Agent darf das Objekt nicht als Einheit ändern, solange eines seiner Teile gesperrt ist. Der Befehl nennt das gesperrte Teil.
- **Objekt skalieren, das Teile mit eigener Dicke enthält**: Die Dicken ändern sich nicht. Skalieren wirkt nur in der Fläche, nie auf die Dicke.
- **Teil mit Tiefenversatz ragt aus dem Stapel**: Die Gesamttiefe wächst mit. Die Ebenenliste zeigt die tatsächliche vordere und hintere Fläche.
- **Zwei Teile liegen in derselben Tiefe übereinander**: Das wäre am echten Werk ein Zusammenstoß. Die Prüfung meldet es als Hinweis. Teile, die sich nur berühren, melden nichts.
- **Sehr viele Teile**: Der Agent kann den Dokumentzustand gekürzt lesen (Übersicht ohne Konturpunkte) und einzelne Teile gezielt nachladen, damit lange Konturen den Austausch nicht sprengen.
- **Gleichzeitige Änderung auf zwei Geräten**: Die Änderungen werden je Feld zusammengeführt. Ändern beide dasselbe Feld, gilt die spätere. Wird ein Teil gelöscht und auf dem anderen Gerät geändert, gilt das Löschen.
- **Agent ändert, während der Nutzer zieht**: Die Handbewegung hat Vorrang. Eine Agentenänderung am Teil, das gerade gezogen wird, wird nach dem Loslassen angewendet, und der Nutzer sieht dann, dass sie eingetroffen ist.
- **Agent will gesperrtes Teil ändern**: Der Befehl lehnt ab und nennt die Sperre. Ein Stapel mit einem gesperrten Teil bewirkt gar nichts (Alles oder nichts).
- **Rückgängig nach dem Schließen**: Der Verlauf bleibt mit dem Projekt gespeichert, sodass Rückgängig auch nach einem Neustart funktioniert.
- **Befehl auf nicht geöffnetes Projekt**: Der Befehl nennt das Projekt ausdrücklich über seine Kennung. Ein stilles "aktuelles Projekt" gibt es nur, wenn genau eines geöffnet ist.
- **Ungültige oder riesige SVG-Datei beim Einfügen**: Die Erweiterung meldet, was nicht lesbar ist, und ändert nichts. Bei sehr großen Dateien meldet sie die Größe, bevor sie das Teil anlegt.
- **Import ohne Angaben zu Urheber und Lizenz**: Die Felder bleiben leer, und der Import geht trotzdem durch. Die Erweiterung rät keine Lizenz und prüft keine Rechte.
- **Zugangsdaten in Eingaben**: Die Erweiterung hat dafür kein Feld und speichert keine. Wo ein Agent später Zugangsdaten braucht (zum Beispiel für Bildgeneratoren), liegen diese im Passwortmanager des Vaults.

## Requirements *(mandatory)*

### Functional Requirements

**Installation und Fenster**

- **FR-001**: Die Erweiterung MUSS im Vault installierbar sein und ein Editorfenster öffnen. Bei der Installation MUSS der Vault die angebotenen Befehle mit ihrer Wirkungsart anzeigen.
- **FR-002**: Die Erweiterung MUSS ohne Berechtigung auskommen, die über den Zugriff auf ihre eigenen Daten hinausgeht (kein Netzwerk, keine Dateien außerhalb, keine Shell). Dateien, die der Nutzer selbst auf das Fenster zieht oder einfügt, zählen dabei nicht als Zugriff auf Dateien.
- **FR-003**: Alle Texte der Oberfläche und die Beschreibungen der Befehle MÜSSEN auf Deutsch und Englisch vorliegen, damit auch andere Nutzer die Erweiterung ohne Vorwissen nutzen können.
- **FR-004**: Die Erweiterung MUSS mindestens zwei Beispielprojekte mitliefern: einen Schwibbogen mit Vorlage und einen völlig anderen Entwurf ohne Vorlage (zum Beispiel einen flachen Stern aus zwei Lagen und zwei Materialien), damit neue Nutzer sehen, wie ein Entwurf aufgebaut ist. Die dafür nötigen Katalogteile, Materialien und Farben MÜSSEN im mitgelieferten Katalog liegen.

**Dokument**

- **FR-005**: Ein Projekt MUSS aus beliebig vielen Ebenen, Teilen, Objekten und Vorlageninstanzen bestehen und Materialien und Katalogteile aus dem Katalog verwenden. Ein Projekt ohne Vorlageninstanz MUSS vollständig nutzbar sein. Alle Maße MÜSSEN Millimeter sein.
- **FR-006**: Der Kern des Dokuments (Projekt, Material, Ebene, Teil, Objekt, Befehl, Prüfung) DARF keine Begriffe oder Annahmen enthalten, die nur für Schwibbögen oder nur für Holz gelten. Der Schwibbogen ist eine Vorlage über diesem Kern. Weitere Vorlagen (Stern, Lampe, Pyramide) und eigene Vorlagen MÜSSEN später ergänzt werden können, ohne den Kern oder bestehende Projekte zu ändern.
- **FR-007**: Die mitgelieferte Vorlage Schwibbogen MUSS die Parameter Breite, Höhe, Bogenform und Stärke des Bogenbandes haben und je gewählter Ebene ein Teil mit der Bogenkontur erzeugen. Es MÜSSEN mindestens zwei Bogenformen wählbar sein: Ellipsenbogen (Halbkreis als Sonderfall) und Parabelbogen. Jede Vorlage MUSS ihre Parameter mit Namen, Typ, Grenzen und Standardwert beschreiben, damit Nutzer und Agenten sie ohne Vorwissen nutzen können.
- **FR-008**: Ein Projekt MUSS einen Bauraum haben, den der Nutzer frei einstellen kann. Eine Vorlage DARF ihn beim Anlegen vorschlagen.
- **FR-009**: Ein Material MUSS Name, Materialart, Farbe, Durchsichtigkeit und Standarddicke haben und KANN ein Plattenformat und eine Mindeststegbreite haben. Die Materialart MUSS frei benennbar sein, die Standarddicke frei einstellbar. Ein Werk MUSS beliebig viele Materialien verschiedener Art kombinieren können. Materialien MÜSSEN im Katalog liegen und für alle Projekte gelten.
- **FR-010**: Die Erweiterung MUSS eine kleine Auswahl gängiger Materialien mitliefern (zum Beispiel Sperrholz, Vollholz, Acryl klar und opal, Pappe, Filz, Metallblech), die der Nutzer ändern, kopieren und erweitern kann.
- **FR-011**: Eine Ebene MUSS Namen, Reihenfolge von hinten nach vorn und eine Dicke haben und KANN einen Abstand zur Ebene dahinter haben. Eine Ebene MUSS beliebig wenige oder viele Teile an beliebigen Stellen enthalten dürfen und muss keine Fläche füllen. Dicke und Abstand MÜSSEN frei einstellbar sein, Dicken verschiedener Ebenen MÜSSEN verschieden sein können. Die Dicke MUSS größer als null sein.
- **FR-012**: Die Tiefenposition einer Ebene MUSS aus den Dicken und Abständen aller Ebenen dahinter berechnet werden, die Gesamttiefe des Projekts von der hintersten bis zur vordersten Fläche aller Teile, einschließlich solcher mit Tiefenversatz. Beide MÜSSEN in der Ebenenliste stehen und dem Agenten über den Dokumentzustand zur Verfügung stehen.
- **FR-013**: Ein Teil MUSS eine Kontur aus einer äußeren Umrandung und beliebig vielen Löchern haben, dazu Material, bei frontparallelen Teilen eine Ebene, Position, Drehung, Skalierung und Sichtbarkeit. Es KANN eine eigene Dicke, einen Tiefenversatz (in Millimetern, auch negativ), einen Namen und Tags tragen. Ohne eigene Dicke gilt die Dicke der Ebene, ohne Tiefenversatz liegt es in der Tiefe der Ebene. Ein Teil MUSS auf sein Katalogteil und die gewählte Ausführung verweisen und eine Kopie von deren Kontur und Eigenschaften tragen (die Fassung).
- **FR-014**: Das Dokument MUSS für jedes Teil eine vollständige Lage im Raum (Position und Ausrichtung) speichern können. In dieser Spec sind nur frontparallele Teile bearbeitbar. Teile in anderer Lage DÜRFEN das Dokument nicht verändern müssen, wenn sie später bearbeitbar werden.
- **FR-015**: Das Dokument MUSS Teile verschiedener Arten aufnehmen können (zunächst Plattenteile, später Druckteile und Zukaufteile). Jedes Teil MUSS Material, Lage im Raum und die Angaben tragen, die eine Stückliste braucht (Bezeichnung, Maße, Anzahl, Herkunft). In dieser Spec sind nur Plattenteile bearbeitbar. Eine neue Art DARF bestehende Projekte nicht verändern.
- **FR-016**: Jedes Katalogteil, jedes Teil und jedes Objekt MUSS Angaben zu seiner Herkunft tragen und behalten, auch wenn es kopiert oder verschoben wird: von Hand erstellt, importiert (mit Dateiname oder Adresse der Quelle und frei beschreibbaren Feldern für Urheber und Lizenz), von einer Vorlageninstanz erzeugt oder von einem Agenten erstellt (mit dessen Namen und dem Auftrag in einem Satz). Dazu MUSS jedes Teil und Objekt ein Vorschaubild und seine Maße liefern können. Die Erweiterung DARF Urheber und Lizenz nicht raten oder prüfen und DARF einen Import ohne diese Angaben nicht verhindern.
- **FR-017**: Die Teile einer Vorlageninstanz MÜSSEN sich bei Änderung der Parameter automatisch anpassen. Teile ohne Verknüpfung MÜSSEN an ihrer Position bleiben. Ändert jemand (Nutzer oder Agent) ein verknüpftes Teil, MUSS es sich nach einem Hinweis von der Vorlage lösen. Handarbeit DARF durch Parameteränderungen nie überschrieben werden. Die Verknüpfung MUSS sich auch gezielt lösen lassen.
- **FR-018**: Jedes Element des Dokuments (Projekt, Material, Farbe, Katalogteil, Ausführung, Ebene, Teil, Objekt, Vorlageninstanz) MUSS eine stabile Kennung haben, die sich bei Umbenennung nicht ändert und über die Befehle es ansprechen.

**Katalog**

- **FR-019**: Der Katalog MUSS dem Vault gehören, für alle Projekte gelten und der Ursprung jedes Teils sein. Ein Teil im Projekt DARF nur aus einem Katalogteil entstehen. Ein Katalogteil MUSS auf drei Wegen entstehen können: durch Befehl eines Agenten, durch Konstruktion von Hand und durch Import. Beim Ziehen einer Datei auf den Editor MUSS zuerst das Katalogteil entstehen und danach das Teil eingesetzt werden.
- **FR-020**: Ein Katalogteil MUSS Name, Tags, Art, Kontur, Herkunft, Vorschaubild, Maße und beliebig viele Ausführungen haben. Ein Katalogobjekt MUSS mehrere Katalogteile mit ihrer Anordnung zueinander zusammenfassen. Die Konstruktion von Hand MUSS in dieser Spec mindestens die Grundformen Rechteck, Ellipse und Polygon aus angeklickten Punkten bieten. Der volle Vektor-Editor ist Sache einer Folge-Spec.
- **FR-021**: Jedes Katalogteil und jedes Katalogobjekt MUSS beliebig viele **Tags** tragen können. Nutzer und Agent MÜSSEN Tags vergeben, ändern und entfernen können. Beim Eintippen MUSS die Erweiterung vorhandene Tags des Katalogs vorschlagen. Tags MÜSSEN bei Suche und Filter ohne Beachtung von Groß- und Kleinschreibung gelten, und es MUSS möglich sein, mit mehreren Tags zugleich zu filtern. Ein Tag über den ganzen Katalog umzubenennen oder zusammenzuführen MUSS als eigener Befehl vorhanden sein.
- **FR-022**: Eine Ausführung MUSS ein Material (bei Plattenteilen Pflicht), eine Farbe und eine Größenangabe haben und KANN null bis viele Bezugsquellen haben. Die Größenangabe MUSS entweder eine Liste fester Größen (Breite und Höhe in Millimetern) oder "frei skalierbar" sein, bei Letzterem optional mit kleinster und größter Größe. Ein Katalogteil MUSS beliebig viele Ausführungen haben dürfen, zum Beispiel dieselbe Form in mehreren Farben.
- **FR-023**: Farben MÜSSEN frei definierbar sein (Name, Farbwert, Durchsichtigkeit). Es DARF keine feste Farbliste geben, die mitgelieferten Farben sind Vorschläge. Material und Ausführung MÜSSEN eine Farbe tragen, eine Ausführung ohne eigene Farbe übernimmt die ihres Materials.
- **FR-024**: Eine Bezugsquelle MUSS Name, Adresse, Bestellnummer, einen freien Hinweis und einen Preis (Betrag, nicht negativ, mit Währung je Stück) aufnehmen können, alles optional. Eine Ausführung MUSS mehrere Bezugsquellen haben können. Die Erweiterung DARF weder Preise abrufen noch Adressen aufrufen oder prüfen, sie zeigt beides nur an. Bezugsquellen und Preise MÜSSEN immer aus dem Katalog gelesen werden und gehören nicht zur Fassung eines Teils.
- **FR-025**: Beim Einsetzen MUSS eine Ausführung gewählt werden. Hat das Katalogteil nur eine, gilt sie. Ein Katalogteil ohne Ausführung DARF nicht eingesetzt werden können, und der Befehl MUSS die Ursache nennen. Das eingesetzte Teil MUSS eine Fassung tragen. Änderungen am Katalogteil DÜRFEN bestehende Projekte nicht verändern. Der Editor MUSS anzeigen, dass der Katalog neuer ist, und das Teil auf ausdrücklichen Wunsch aktualisieren können, ohne Handarbeit am Teil (Position, Skalierung, Dicke) zu verlieren.
- **FR-026**: Bei festen Größen MUSS der Editor beim Skalieren nur die verfügbaren Größen anbieten. Bei freier Skalierung MUSS er die Grenzen der Ausführung anzeigen. Eine Größe, die die Ausführung nicht anbietet, DARF das Speichern nicht verhindern und MUSS als Befund gemeldet werden.
- **FR-027**: Teile, die eine Vorlageninstanz erzeugt, MÜSSEN je ein Katalogteil mit der Herkunft "Vorlage" haben. Ändern sich die Parameter, MUSS dasselbe Katalogteil aktualisiert werden, nicht ein neues entstehen. Wird die Vorlageninstanz entfernt, MÜSSEN die Katalogteile bestehen bleiben. Katalogteile aus Vorlagen MÜSSEN sich im Katalog nach Herkunft filtern lassen.
- **FR-028**: Nutzer und Agent MÜSSEN ein Teil oder Objekt aus dem Projekt in den Katalog übernehmen können (als Katalogteil oder Katalogobjekt). Ein Katalogobjekt trägt die Anordnung der Teile zueinander. Skalierung, Drehung und Spiegelung der Instanz, aus der es entsteht, bleiben bei der Instanz und gehen nicht ins Katalogobjekt.
- **FR-029**: Nutzer und Agent MÜSSEN den Katalog nach Text, Tags, Art, Material, Farbe, Herkunft, Größe und Preis (niedrigster Preis der Ausführung) durchsuchen und filtern können. Treffer MÜSSEN Vorschaubild, Namen, Tags und Maße zeigen. Der Agent MUSS den Katalog in zwei Tiefen lesen können (Trefferliste ohne Konturpunkte, Vollzustand einzelner Einträge).
- **FR-030**: Das Löschen eines Katalogteils, eines Materials oder einer Farbe DARF Projekte nicht verändern. Löschen eines Materials oder einer Farbe, die Ausführungen nutzen, MUSS abgewiesen werden und die betroffenen Ausführungen nennen. Löschbefehle MÜSSEN die Wirkungsart "zerstören" haben.

**Befehle**

- **FR-031**: Jede Änderung am Projekt MUSS über einen benannten Befehl mit festen, geprüften Eingaben laufen. Die Oberfläche MUSS dieselben Befehle nutzen wie der Agent und darf keinen eigenen Weg am Befehl vorbei haben.
- **FR-032**: Folgende Befehle MÜSSEN vorhanden sein:
  - **Projekt**: anlegen, öffnen, auflisten, umbenennen, Bauraum setzen, löschen.
  - **Vorlage**: Vorlagen auflisten (mit Parametern), Instanz anlegen, Parameter ändern, Verknüpfung lösen, Instanz entfernen. Mitgeliefert wird die Vorlage Schwibbogen.
  - **Material**: anlegen, ändern, löschen.
  - **Ebene**: anlegen, ändern (Name, Dicke, Abstand), umordnen, löschen.
  - **Teil**: aus einem Katalogteil einsetzen (mit Ausführung), ändern (verschieben, skalieren, drehen, spiegeln, Ausführung, Ebene, Dicke, Tiefenversatz und Ankerpunkt wechseln, ein- und ausblenden, sperren und entsperren, benennen), aus dem Katalog aktualisieren, durch ein anderes Katalogteil ersetzen (Platzierung bleibt), duplizieren, löschen.
  - **Objekt**: Teile zusammenfassen, auflösen, ändern (verschieben, proportional skalieren, drehen, spiegeln, Ankerpunkt, ein- und ausblenden, sperren und entsperren, benennen), duplizieren, löschen. Jede Platzierung, auch von Teilen, nimmt absolute und relative Angaben (siehe Objekte und Platzierung).
  - **Katalog**: Katalogteil anlegen (aus SVG-Pfad oder Polygon, aus Grundform, aus einem Teil oder Objekt des Projekts), ändern (Name, Kontur, Herkunftsangaben), löschen; Tags vergeben, entfernen und über den Katalog umbenennen; Katalogobjekt anlegen, ändern, löschen; Ausführung anlegen, ändern, löschen; Farbe anlegen, ändern, löschen; suchen und lesen.
  - **Verlauf**: rückgängig, wiederholen.
  - **Lesen**: Dokumentzustand, Vorschau, Prüfungen.
- **FR-033**: Jeder Befehl MUSS eine Wirkungsart tragen (lesen, ändern, zerstören). Löschbefehle MÜSSEN "zerstören" sein, reine Abfragen "lesen".
- **FR-034**: Jeder Befehl MUSS ein strukturiertes Ergebnis liefern: Erfolg oder Fehler, die Kennungen der geänderten Objekte und eine kurze Zusammenfassung. Ein Fehler MUSS Ursache und gültige Werte nennen und DARF das Projekt nicht verändern.
- **FR-035**: Der Agent MUSS mehrere Befehle als Stapel senden können. Ein Stapel MUSS alles oder nichts bewirken und zählt als ein Schritt im Verlauf. Der Verlauf hängt am Projekt: Ein Rückgängig nimmt den ganzen Stapel zurück, auch seine Katalogteile, Farben und Materialien. Ein Stapel, der das Projekt selbst anlegt, steht nicht im Verlauf dieses Projekts, das Projekt wird mit dem Löschbefehl entfernt.
- **FR-036**: Der Agent MUSS den Dokumentzustand in zwei Tiefen lesen können: als Übersicht ohne Konturpunkte und als Vollzustand einzelner Objekte.
- **FR-037**: Beim Anlegen eines Katalogteils aus einem SVG-Pfad MUSS die Erweiterung Pfade mit Kurven in Konturen umrechnen und die Genauigkeit der Umrechnung als Wert in Millimetern annehmen. Ein Pfad MUSS auch mehrere Teilpfade enthalten dürfen (Umrandung mit Löchern).

**Hand und Agent**

- **FR-038**: Jedes Teil, auch eines, das ein Agent erzeugt hat, MUSS ein gewöhnliches Teil sein, das der Nutzer in der Ansicht von Hand verschieben, skalieren, drehen, ersetzen, duplizieren und löschen kann. Es DARF keinen Zustand geben, der Handarbeit am Teil verhindert, außer der Sperre, die der Nutzer selbst setzt.
- **FR-039**: Der Nutzer MUSS ein Teil oder Objekt sperren und entsperren können. Befehle von Agenten, die ein gesperrtes Teil oder Objekt (oder ein Objekt mit gesperrtem Teil) ändern würden, MÜSSEN abgewiesen werden und die Sperre als Grund nennen. Handaktionen des Nutzers an gesperrten Teilen und Objekten MÜSSEN möglich bleiben.
- **FR-040**: Handaktionen und Agentenbefehle MÜSSEN gleichberechtigt sein: Jede Änderung, die ein Agent am Entwurf vornehmen kann, MUSS der Nutzer auch von Hand vornehmen können, und jede Handänderung MUSS ein Agent lesen können. Ausnahmen (zum Beispiel der Stapel) MÜSSEN in der Dokumentation der Befehle stehen.

**Objekte und Platzierung**

- **FR-041**: Nutzer und Agent MÜSSEN mehrere Teile zu einem Objekt zusammenfassen und ein Objekt wieder auflösen können. Ein Objekt MUSS sich als Einheit verschieben, drehen, proportional skalieren, spiegeln, duplizieren, sperren, ein- und ausblenden, benennen und löschen lassen. Ein Objekt DARF in dieser Spec keine anderen Objekte enthalten.
- **FR-042**: Die Teile eines Objekts MÜSSEN aus verschiedenen Materialien und Dicken bestehen und auf verschiedenen Ebenen liegen dürfen. Ein Objekt DARF ihre Tiefe, Dicke und Ebene nicht verändern. Die Platzierung des Objekts wirkt nur in der Fläche.
- **FR-043**: Beim Auflösen eines Objekts MÜSSEN alle Teile ihre Lage und Größe in der Fläche behalten. Ein Duplikat MUSS unabhängig vom Original sein.
- **FR-044**: Jedes Teil und jedes Objekt MUSS einen Ankerpunkt haben, auf den sich Position, Drehung und Skalierung beziehen. Standard ist die Mitte der Unterkante. Der Ankerpunkt MUSS einstellbar sein.
- **FR-045**: Befehle zum Platzieren MÜSSEN die Lage nicht nur absolut, sondern auch relativ angeben können: bezogen auf ein anderes Teil oder Objekt (Kante oder Mitte, mit Abstand) oder auf den Bauraum oder den Bogen (zum Beispiel Mitte des Bogens, Fußpunkt auf Höhe 40 mm).
- **FR-046**: Ein einzelnes Teil oder Objekt MUSS allein auf einer Ebene oder gemeinsam mit anderen auf derselben Ebene liegen dürfen, ohne dass dafür die Gesamttiefe wächst. Ein Tiefenversatz MUSS es zwischen zwei Ebenen stellen können, ohne dafür eine eigene Ebene zu brauchen.
- **FR-047**: Der Editor MUSS einen Katalogbereich zeigen (Suche, Tags, Vorschaubild, Ausführungen), aus dem der Nutzer Teile und Objekte per Maus ins Werk zieht. Der Katalogbereich DARF weder Bauraum noch Gesamttiefe noch die Prüfungen der Lage beeinflussen. Ein Teil aus dem Werk zu löschen DARF das Katalogteil nicht entfernen.

**Verlauf**

- **FR-048**: Jede Änderung MUSS rückgängig und wiederholbar sein, die des Agenten wie die des Nutzers. Der Verlauf MUSS mit dem Projekt gespeichert werden und Neustarts überstehen.
- **FR-049**: Jeder Verlaufseintrag MUSS Urheber (Nutzer oder Name des Agenten), Zeit und eine kurze Beschreibung enthalten. Der Nutzer MUSS den Verlauf einsehen können.

**Visueller Editor**

- **FR-050**: Die Ansicht MUSS alle sichtbaren Teile in der Reihenfolge der Ebenen übereinander zeigen, in Farbe und Durchsichtigkeit ihres Materials (durchscheinende und klare Materialien so, dass Teile dahinter erkennbar bleiben), mit dem Bauraum als Bezug. Gesperrte Teile MÜSSEN erkennbar sein.
- **FR-051**: Die Ansicht MUSS sich nach jeder Änderung selbständig aktualisieren, auch wenn sie ein Agent ausgelöst hat. Der Nutzer MUSS dafür nichts neu laden.
- **FR-052**: Der Nutzer MUSS Teile und Objekte per Klick, Rahmen und Umschalt-Klick auswählen können. Ein Klick MUSS ein Objekt als Ganzes wählen, ein Doppelklick MUSS in das Objekt hineingehen, um einzelne Teile zu wählen, Esc oder ein Klick daneben MUSS wieder herausgehen. Auswahl in Ansicht und Liste MUSS übereinstimmen.
- **FR-053**: Der Nutzer MUSS ein gewähltes Teil oder Objekt mit der Maus verschieben, an Griffen proportional skalieren (ein Teil auch frei) und um den Ankerpunkt drehen können. Das Skalieren MUSS um den Ankerpunkt wirken. Währenddessen MUSS die Ansicht ohne spürbare Verzögerung folgen. Beim Loslassen MUSS die Änderung als ein Verlaufsschritt gelten.
- **FR-054**: Die Ansicht MUSS Einrasten an Raster, Kanten und Mitten anderer Teile und des Bauraums mit sichtbaren Hilfslinien anbieten und es mit einer gedrückten Taste ausschalten lassen. Raster und Einrasten MÜSSEN einstellbar sein.
- **FR-055**: Der Nutzer MUSS mit Pfeiltasten feinjustieren, mit dem Mausrad zoomen und die Ansicht verschieben können, ohne das Dokument zu ändern.
- **FR-056**: Der Nutzer MUSS Teile und Objekte löschen, duplizieren, kopieren und einfügen, zusammenfassen und auflösen sowie die Reihenfolge innerhalb und zwischen Ebenen ändern können (per Maus in der Ebenenliste und per Tastatur).
- **FR-057**: Der Nutzer MUSS ein Teil oder Objekt durch Eingabe von Position, Größe, Drehung, Ankerpunkt und, bei Teilen, Ausführung (Material und Farbe), Ebene, Dicke und Tiefenversatz in einem Eigenschaftsbereich ändern können.
- **FR-058**: Der Nutzer MUSS ein neues Katalogteil anlegen und sofort einsetzen können, indem er eine SVG-Datei auf das Fenster zieht oder SVG aus dem Clipboard einfügt, und ein vorhandenes Teil durch ein anderes Katalogteil ersetzen können, wobei die Platzierung erhalten bleibt.
- **FR-059**: Die Erweiterung MUSS eine Teile- und Ebenenliste zeigen, in der Objekte mit ihren Teilen aufklappbar sind. Aus ihr MUSS der Nutzer Teile, Objekte und Ebenen auswählen, ein- und ausblenden, sperren, löschen und per Ziehen umordnen können. Die Liste MUSS Dicke und Tiefenposition der Ebenen zeigen.
- **FR-060**: Die Oberfläche MUSS sich in Aussehen und Verhalten an das Design des Vaults und seiner Erweiterungen halten, sauber gegliedert, mit klarem Fokus auf die Ansicht, und für den Alltag mit vielen Teilen übersichtlich bleiben.

**Vorschau und Prüfungen**

- **FR-061**: Der Agent MUSS eine Vorschau als Vektorbild (SVG-Text) abrufen können, wahlweise für das ganze Projekt, für ausgewählte Ebenen oder für einen Ausschnitt in Millimetern. Die Vorschau MUSS die Größe der Antwort begrenzen (siehe Annahmen) und dazu den Begrenzungsrahmen jedes Teils nennen. Ein Rasterbild gehört nicht zu dieser Spec.
- **FR-062**: Die Erweiterung MUSS folgende Prüfungen anbieten:
  - Teil liegt ganz oder teilweise außerhalb des Bauraums.
  - Teil passt nicht auf das Plattenformat seines Materials.
  - Größe, die die Ausführung des Teils nicht anbietet (nicht in der Liste fester Größen oder außerhalb der Grenzen).
  - lose Insel in einer Kontur.
  - Steg schmaler als die Mindeststegbreite.
  - ungültige Kontur (Selbstüberschneidung, keine Fläche).
  - Teil ohne Ausführung oder, bei frontparallelen Teilen, ohne Ebene.
  - zwei Teile liegen in derselben Tiefe übereinander (als Hinweis, nicht als Fehler).
- **FR-063**: Die Mindeststegbreite MUSS je Projekt einstellbar sein (Standardwert 1,5 mm) und je Material überschrieben werden können, weil Holz, Acryl, Metall und Pappe verschieden viel vertragen. Für ein Teil gilt die Angabe seines Materials, sonst die des Projekts.
- **FR-064**: Jeder Befund MUSS Art, betroffenes Objekt, Stelle in Millimetern und eine kurze Erklärung enthalten. Ein Befund ist eine Meldung, kein Verbot: Der Entwurf bleibt speicherbar. Der Nutzer MUSS Befunde in der Oberfläche sehen und anklicken können, um zur Stelle zu springen.

**Speicherung und Sicherheit**

- **FR-065**: Alle Projekt- und Katalogdaten MÜSSEN in den verschlüsselten, über die Geräte des Nutzers synchronisierten Daten des Vaults liegen. Die Erweiterung DARF keine Daten außerhalb davon halten.
- **FR-066**: Die Erweiterung DARF keine Passwörter, Schlüssel oder Zugangsdaten speichern oder anfordern. Solche Daten gehören in den Passwortmanager des Vaults und sind dort getaggt.
- **FR-067**: Die Befehle MÜSSEN gleichermaßen für den eingebauten Agenten des Vaults und für registrierte externe Agenten erreichbar sein. Die Freigabe richtet sich nach der Wirkungsart (zerstörende Befehle mit Freigabe je Aufruf).

### Key Entities

- **Projekt**: Name, Änderungsdatum, Bauraum, Mindeststegbreite, Schrittweite und Raster, Verweise auf Vorlageninstanzen, Materialien, Ebenen, Teile, Objekte und Verlauf.
- **Vorlage**: Name, Beschreibung, Parameter (Name, Typ, Grenzen, Standardwert) und die Regel, die daraus Teile erzeugt. In dieser Spec nur die mitgelieferte Vorlage Schwibbogen.
- **Vorlageninstanz**: die Parameterwerte einer Vorlage in einem Projekt und die Verknüpfung zu den Teilen, die sie erzeugt hat.
- **Material**: Name, Materialart, Farbe, Durchsichtigkeit, Standarddicke, optionales Plattenformat, optionale Mindeststegbreite. Wird von Teilen benutzt.
- **Ebene**: Name, Reihenfolge, Dicke, Abstand nach hinten, Sichtbarkeit, berechnete Tiefenposition. Enthält Teile.
- **Teil**: Name, Tags, Kontur (Umrandung und Löcher), Verweis auf Katalogteil und Ausführung samt Fassung (Kopie), Material, Ebene, optionale eigene Dicke, Tiefenversatz, Ankerpunkt, Position, Drehung, Skalierung, Sichtbarkeit, Sperre, Art, Lage im Raum, Herkunft (von Hand, importiert, von einer Vorlageninstanz erzeugt mit Verknüpfung oder von einem Agenten erstellt, mit dessen Namen und dem Auftrag; bei Import mit Quelle, Urheber und Lizenz), Vorschaubild, Maße.
- **Objekt**: Name, Tags, die Teile, die es zusammenfasst, Herkunft, Vorschaubild, Maße, Ankerpunkt, Platzierung in der Fläche (Position, Drehung, Spiegelung, gleichmäßige Skalierung), Sichtbarkeit, Sperre.
- **Katalog**: gehört dem Vault. Enthält Katalogteile, Katalogobjekte, Materialien und Farben.
- **Katalogteil**: Name, Tags, Art, Kontur, Herkunft (von Hand, importiert, Vorlage oder Agent mit Name und Auftrag; bei Import mit Quelle, Urheber und Lizenz), Vorschaubild, Maße, Ausführungen.
- **Katalogobjekt**: Name, Tags, die Katalogteile mit ihrer Anordnung, Herkunft, Vorschaubild, Maße.
- **Ausführung**: Material, Farbe, Größenangabe, null bis viele Bezugsquellen.
- **Farbe**: Name, Farbwert, Durchsichtigkeit.
- **Tag**: Text, wird an Katalogteilen und Katalogobjekten vergeben.
- **Bezugsquelle**: Name, Adresse, Bestellnummer, Hinweis, optionaler Preis (Betrag, Währung).
- **Befehl**: Name, Eingaben, Wirkungsart, Ergebnis.
- **Befund**: Art, betroffenes Objekt, Stelle, Erklärung.
- **Verlaufseintrag**: Urheber, Zeit, Beschreibung, die zurücknehmbare Änderung.
- **Vorschau**: ein Vektorbild (SVG-Text) der Frontansicht für einen Auswahlbereich.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Ein Beispielentwurf mit der Vorlage Schwibbogen, drei Materialien, drei Ebenen und mindestens zwölf Teilen entsteht allein durch Befehle, ohne eine einzige Mausaktion in der Ansicht, einschließlich der dafür nötigen Katalogteile.
- **SC-002**: Nach einem Befehl, den der Agent ausgelöst hat, zeigt die Ansicht die Änderung innerhalb von 1 Sekunde, ohne dass der Nutzer etwas tut.
- **SC-003**: Der Abgleich zwischen Befehlsliste und Bedienaktionen zeigt in beide Richtungen 100 % Deckung: Jede Bedienaktion der Oberfläche hat einen gleichwertigen Befehl, und jeder ändernde Befehl lässt sich von Hand ausführen. Die benannten Ausnahmen sind die einzigen Lücken.
- **SC-004**: Jeder Teil der Geschichte 3 lässt sich ohne Agent und ohne Befehlseingabe durchführen. Ein Tester führt alle Szenarien allein mit Maus und Tastatur aus.
- **SC-005**: Beim Ziehen, Skalieren und Drehen eines Teils in einem Projekt mit 200 Teilen folgt die Darstellung der Maus in unter 100 ms.
- **SC-006**: Auf einem Testprojekt mit bekannten Fehlern findet die Prüfung alle eingebauten Fehler jeder Art, und ein fehlerfreies Projekt liefert keinen einzigen Befund.
- **SC-007**: Ein Agent, der Vorschau und Prüfungen nutzt, behebt in Testläufen mit je einem eingebauten Fehler jeder Art in mindestens 9 von 10 Läufen alle Fehler ohne Eingriff des Nutzers.
- **SC-008**: Nach beliebig vielen Änderungen und ebenso vielen Rückgängig-Schritten ist das Projekt exakt im früheren Zustand, bei Änderungen von Hand wie von Agenten.
- **SC-009**: Ein Projekt mit 200 Teilen zu je bis zu 500 Konturpunkten bleibt bedienbar: Die Ansicht aktualisiert sich nach einer Einzeländerung in unter 1 Sekunde, und die Übersicht des Dokumentzustands kommt in unter 2 Sekunden.
- **SC-010**: Ein auf Gerät A angelegtes Projekt und der Katalog sind nach dem Abgleich auf Gerät B vollständig und inhaltsgleich.
- **SC-011**: Ein Projekt ohne Vorlage, mit Ebenen von 3, 4 und 6 mm aus drei verschiedenen Materialarten (zum Beispiel Sperrholz, Acryl und Filz), ist vollständig nutzbar: Alle Befehle und Prüfungen laufen, und die Tiefenpositionen und die Gesamttiefe stimmen auf den Millimeter.
- **SC-012**: Ein Objekt aus vier Teilen auf drei Ebenen wird als Einheit verschoben, auf 150 % skaliert, gedreht und gespiegelt. Sein Fußpunkt bleibt dabei auf 0,01 mm genau an derselben Stelle, und nach dem Auflösen stimmen alle Teile mit ihrem Zustand vor dem Auflösen überein.
- **SC-013**: Das Stellen von zwanzig einzelnen Objekten auf bestehende Ebenen verändert die Gesamttiefe nicht, und es entsteht keine zusätzliche Ebene.
- **SC-014**: Bei der Installation verlangt die Erweiterung keine Berechtigung über den Zugriff auf ihre eigenen Daten hinaus, und in den Projektdaten findet sich kein Feld für Zugangsdaten.
- **SC-015**: Ein völlig anderer Entwurf ohne Schwibbogen, ein flacher Stern aus zwei Materialien und zwei Lagen, lässt sich allein mit Befehlen und ebenso allein von Hand vollständig entwerfen, ohne dass die Erweiterung dafür geändert werden muss.
- **SC-016**: 100 % der sichtbaren Texte der Oberfläche und der Beschreibungen der Befehle liegen auf Deutsch und Englisch vor.
- **SC-017**: Von fünf Testpersonen ohne Vorwissen über Schwibbögen legen mindestens vier anhand eines mitgelieferten Beispiels in unter 15 Minuten einen eigenen kleinen Entwurf an (drei Teile, zwei Materialien).
- **SC-018**: Ein Agent, der fünf Elemente erstellen soll, legt sie im Katalog ab, ohne dass sich ein Projekt ändert. Der Nutzer setzt sie per Maus ins Werk, und danach stimmen Ansicht, Liste und Prüfungen wieder mit dem Werk überein.
- **SC-019**: Für 100 % der Katalogteile, Teile und Objekte liefert die Erweiterung Vorschaubild, Maße und Herkunft, bei importierten mit Quelle und bei von Agenten erstellten mit Namen und Auftrag.
- **SC-020**: Ein Katalogteil mit drei Ausführungen (zwei Materialien, drei Farben, feste und freie Größen, mit zwei, einer und keiner Bezugsquelle) lässt sich allein mit Befehlen und ebenso allein von Hand anlegen. Nach dem Einsetzen zeigt das Teil Farbe, Material und Größe der gewählten Ausführung, und Änderungen im Katalog verändern das Projekt nicht.
- **SC-021**: Ein Katalog mit 500 Katalogteilen liefert eine Suche nach Text oder Tags (auch mit mehreren Tags zugleich) mit Vorschaubild in unter 1 Sekunde, und ein Agent findet über Tags ein bestimmtes Teil in mindestens 9 von 10 Aufträgen (zum Beispiel "nimm die Tanne in grünem Acryl") ohne Rückfrage.
- **SC-022**: Ändert jemand die Parameter einer Vorlageninstanz zehnmal, bleibt die Zahl ihrer Katalogteile gleich.

## Assumptions

- Die Erweiterung ist für jeden gedacht, der aus Platten Dinge baut, nicht nur für den ersten Nutzer, einen Hobby-Konstrukteur mit eigenem Laser. Jeder Nutzer arbeitet im eigenen Vault. Mehrere gleichzeitige Nutzer pro Projekt sind nicht vorgesehen, mehrere Geräte desselben Nutzers sind es. Die Weitergabe von Projekten und Vorlagen an andere ist Sache einer Folge-Spec (über die Freigaben und den Marktplatz des Vaults).
- Das Koordinatensystem hat den Ursprung in der linken unteren Ecke des Bauraums, x nach rechts, y nach oben, alle Werte in Millimetern. SVG-Eingaben (y nach unten) werden beim Import umgerechnet.
- Mehrere Instanzen derselben Vorlage in einem Projekt sind erlaubt. Beim Schwibbogen ist eine die Regel.
- Vorlagen sind in dieser Spec fest eingebaut. Eigene Bausteine schreiben später auch Agenten als Code. Er läuft dann abgeschottet, mit Grenzen für Zeit, Rechenleistung und Speicher, und wird vor der Nutzung geprüft. Laufzeit und Prüfung klärt die Spec dafür. Der Kern ist so geschnitten, dass das ohne Umbau dazukommen kann.
- Zukaufteile gehören in die Stückliste. Welche Angaben sie tragen und wie sie angelegt werden, klärt die Spec für Druck- und Zukaufteile. Preis und Bezugsquelle der Ausführungen bereiten das vor.
- Der Katalog gehört dem Vault und nicht einem Projekt. Materialien, Farben, Katalogteile und Katalogobjekte gelten für alle Projekte. Der Ausbau (Dubletten, Verworfenes, Kosten und Einkaufsliste aus Preisen, Teilen mit anderen) folgt in einer eigenen Spec.
- Ein Teil im Projekt trägt eine Kopie (Fassung) seines Katalogteils samt Verweis, damit Projekte reproduzierbar bleiben und sich nicht ändern, wenn jemand den Katalog ändert. Aktualisiert wird nur auf Wunsch.
- Die Konstruktion von Hand beschränkt sich in dieser Spec auf Grundformen (Rechteck, Ellipse, Polygon aus Punkten). Für alles Weitere gibt es Import und Agenten, und der volle Vektor-Editor folgt in einer eigenen Spec.
- Preise gehören zur Bezugsquelle und sind Beträge je Stück mit frei wählbarer Währung, ohne Umrechnung und ohne Abruf aus dem Netz. Mengenstaffeln (Preis je nach Stückzahl) und das Rechnen mit Preisen (Kosten eines Produkts) gehören zur Stückliste einer Folge-Spec.
- Tags sind Texte ohne feste Liste und ohne Hierarchie. Der Katalog führt keine eigene Kategorienstruktur. Wer Ordnung will, vergibt Tags.
- Teile aus Vorlagen bekommen ihren Katalogeintrag, auch wenn das viele Einträge ergibt. Die Herkunft "Vorlage" macht sie filterbar, und Parameteränderungen aktualisieren sie, statt neue anzulegen.
- Der Editor (vom Nutzer auch Composer oder IDE genannt) bleibt in dieser Spec "Editor". Ein anderer Name ändert nichts an den Anforderungen.
- Die Reihenfolge aller geplanten Specs steht in `docs/produktbild.md` und ist vorläufig.
- Fertigungsverfahren (Laser, Fräse) und ihre Parameter, etwa die Schnittfuge, gehören zur Folge-Spec für die Fertigung. In dieser Spec trägt das Material nur die Angaben, die Ansicht und Prüfungen schon brauchen.
- Das Produkt heißt haex-mas. Die Erweiterung trägt denselben Namen.
- Als Standard für die Mindeststegbreite gilt 1,5 mm, einstellbar je Projekt und je Material. Das Plattenformat eines Materials ist leer, die Prüfung auf Plattenformat läuft nur, wenn eines gesetzt ist.
- Plattenformate gelten je Material, unabhängig von der Dicke. Der Laser-Export gruppiert später nach Material und Dicke.
- Ein Objekt wirkt nur in der Fläche (Position, Drehung, Spiegelung, gleichmäßige Skalierung). Freies Strecken in einer Richtung bleibt einzelnen Teilen vorbehalten, damit das Auflösen eines gedrehten Objekts nie Verzerrungen erzeugt. Objekte in Objekten sind in dieser Spec nicht vorgesehen.
- Ein Duplikat hat keine Verbindung zum Original. Verknüpfte Kopien (eine Änderung wirkt auf alle Exemplare) gehören zur Bausteinbibliothek einer späteren Spec.
- Der Verlauf nimmt zeitlich geordnet zurück. Er bleibt pro Projekt gespeichert (mindestens die letzten 200 Schritte) und gilt für das ganze Projekt, nicht nur für ein Gerät.
- Der Agent des Vaults und externe Agenten sehen dieselben Befehle. Welche externen Agenten sie nutzen dürfen, bestimmt der Nutzer im Vault, nicht die Erweiterung.
- Das Modell des Vaults sieht von einem Werkzeug nur Text (höchstens 64 KiB je Antwort, Bilder werden nicht weitergegeben). Darum ist die Vorschau für Agenten ein Vektorbild als SVG-Text, vereinfacht auf unter 48 KiB, mit dem Begrenzungsrahmen je Teil. Ein Rasterbild für externe Agenten folgt mit der Spec zum MCP-Zugang des Vaults.
- Bilder und Silhouetten (aus Fotos, Skizzen oder Generatoren) gelangen in dieser Spec nur als fertiger SVG-Pfad oder Polygon in das Projekt, per Befehl oder per Ziehen und Einfügen. Ihre Erzeugung ist Sache der Folge-Specs.
- Der Vektor-Editor (eine spätere Spec) baut auf demselben Dokument und denselben Befehlen auf und ergänzt das Bearbeiten einzelner Knoten, Zeichenwerkzeuge und Muster. Diese Spec liefert den Rahmen dafür: Auswahl, Griffe, Einrasten, Eigenschaften, Liste, Verlauf.
- Die Oberfläche folgt dem Design des Vaults und seiner Erweiterungen. Das Design-Dokument `DESIGN.md` entsteht vor der Planung mit `/speckit-design-init`.
- Für den eingebauten Agenten gelten die Freigabe-Modi des Vaults (Spec 018 und 032 von haex-vault). Die Erweiterung führt keine eigene Freigabelogik. Die Sperre eines Teils ist keine Freigabe, sondern ein Schutz des Nutzers vor Änderungen durch Agenten.
