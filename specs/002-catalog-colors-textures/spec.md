# Feature Specification: Farben und Texturen im Katalog

**Feature Branch**: `feat/catalog-colors-textures`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Farben und Texturen im Katalog. (1) Beim Anlegen/Bearbeiten eines Katalogteils lässt sich je Ausführung festlegen, in welchen Farben es hergestellt bzw. bezogen werden kann: eine Ausführung hat ein Material und mehrere mögliche Farben. Größen und Bezugsquellen gelten für alle Farben der Ausführung. Beim Platzieren eines Teils wird die Farbe gewählt. Bestehende Ausführungen mit einer Farbe bleiben unverändert gültig. (2) Farben können eine Textur tragen, z. B. Holzmaserung, aus einer festen Auswahl mitgelieferter Muster; die Farbe bleibt Grundton. Die Textur erscheint in der Ansicht, in Katalogkacheln, in den Projektvorschauen und in der Vorschau für Agenten. Kein Bildupload. Alles, was die Oberfläche kann, geht auch über Agent-Befehle."

## Clarifications

### Session 2026-12-10

- Q: Welche Farbe bekommt ein Teil eines Katalogobjekts, wenn dessen Ausführung mehrere Farben hat? → A: Das Objekt speichert je Teil Ausführung **und** Farbe, festgelegt beim Zusammenstellen. Das Einsetzen fragt nicht nach, und die Teile bekommen genau diese Farben.
- Q: Soll ein einzelnes Teil in dieser Spec auch mehrere Farben tragen können (bemalte Figur), oder bleibt jedes Teil einfarbig? → A: Jedes Teil bleibt einfarbig (mit optionaler Textur). "Bunt" entsteht durch mehrere Teile in einem Katalogobjekt, jedes mit eigener Farbe. Die Bemalung eines einzelnen Teils kommt in einer eigenen, späteren Spec.
- Q: Soll der Nutzer an einer Farbe Größe oder Stärke der Textur einstellen können? → A: Nein. Jedes mitgelieferte Muster hat eine feste Größe (in Millimetern) und Stärke. An der Farbe wählt man nur das Muster.
- Q: Soll eine geänderte Farbe (Textur, Farbwert, Durchsichtigkeit) Teile in Projekten als "Katalog ist neuer" markieren? → A: Ja. Heute löst nur eine Änderung der Kontur oder der Anordnung diesen Hinweis aus, eine Farbänderung nicht. Künftig gilt der Hinweis auch, wenn sich eine Farbe ändert, die ein Katalogteil in einer Ausführung führt oder die sein Material liefert. Das gilt für alle Eigenschaften der Farbe und ändert damit auch das Verhalten für bestehende Farben.

## Worum es geht

Heute hat jede Ausführung eines Katalogteils genau eine Farbe. Wer ein Teil in Natur, Weiß und Schwarz beziehen kann, legt dafür drei Ausführungen an und pflegt dreimal dieselben Größen und Bezugsquellen. Außerdem sind Farben glatte Flächen: Ein Teil aus Birkensperrholz sieht in der Ansicht aus wie ein ausgefülltes Rechteck in Beige, nicht wie Holz.

Bunte Dinge, etwa eine Laterne mit rotem Dach und weißem Körper, entstehen als Katalogobjekt aus mehreren Teilen, jedes in seiner Farbe (siehe FR-022). Ein einzelnes, bemaltes Teil mit mehreren Farbflächen gehört **nicht** zu dieser Spec.

Diese Spec ändert beides, bleibt aber im Rahmen von Spec 001: **Farben** und **Ausführungen** gibt es schon, hier wird ihr Zusammenspiel breiter und die Darstellung der Farbe reicher.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Festlegen, in welchen Farben ein Teil zu haben ist (Priority: P1)

Beim Anlegen oder Bearbeiten eines Katalogteils legt der Nutzer (oder ein Agent) eine Ausführung an: ein Material, die Größen und die Bezugsquellen. Dazu wählt er **eine oder mehrere Farben**, in denen diese Ausführung hergestellt oder bezogen werden kann. Größen und Bezugsquellen gelten für alle Farben der Ausführung. Gibt es für eine Farbe andere Größen oder Preise, legt er dafür eine eigene Ausführung an.

**Why this priority**: Das ist der Kern des Wunsches. Ohne ihn bleibt der Katalog mühsam zu pflegen, und die Auswahl der Farben beim Platzieren (Story 2) hat nichts, woraus sie wählt.

**Independent Test**: Ein Katalogteil mit einer Ausführung "Sperrholz Birke" in den Farben Natur, Weiß und Schwarz wird allein von Hand und ebenso allein mit Befehlen angelegt. Danach zeigt der Katalog die drei Farben an dem Teil, und eine Suche nach "Weiß" findet es.

**Acceptance Scenarios**:

1. **Given** ein Katalogteil mit einer Ausführung, **When** der Nutzer in der Ausführungszeile zwei weitere Farben hinzufügt, **Then** hat die Ausführung drei Farben, die als Chips in der Zeile stehen, und jede lässt sich einzeln wieder entfernen.
2. **Given** eine Ausführung mit drei Farben und zwei Bezugsquellen, **When** der Nutzer eine Bezugsquelle ändert, **Then** gilt die Änderung für alle drei Farben, ohne dass er sie dreimal eingibt.
3. **Given** eine Ausführung mit mehreren Farben, **When** der Katalog nach einer Farbe gefiltert wird, **Then** erscheint das Teil, sobald **irgendeine** Farbe der Ausführung passt.
4. **Given** ein Agent, **When** er eine Ausführung mit einer Liste von Farben anlegt oder ändert, **Then** gelten dieselben Regeln wie in der Oberfläche, und ein Fehler nennt die gültigen Farben.
5. **Given** eine Ausführung, die schon vor dieser Änderung bestand (eine Farbe oder die Farbe des Materials), **When** der Nutzer sie nach dem Update öffnet, **Then** ist sie unverändert, mit genau dieser Farbe, und alle Projekte, die sie benutzen, sehen aus wie vorher.
6. **Given** eine Ausführung ohne eigene Farbe, **When** sie gespeichert wird, **Then** übernimmt sie wie bisher die Farbe ihres Materials.

---

### User Story 2 - Beim Platzieren die Farbe wählen (Priority: P1)

Der Nutzer zieht ein Teil aus dem Katalog ins Werk. Hat die gewählte Ausführung mehrere Farben, wählt er auch die Farbe. Danach kann er die Farbe des Teils jederzeit auf eine andere Farbe derselben Ausführung stellen, ohne das Teil zu ersetzen.

**Why this priority**: Ohne diese Wahl nützen mehrere Farben im Katalog nichts. Sie ist der zweite Teil desselben Wunsches.

**Independent Test**: Ein Teil mit einer Ausführung in drei Farben wird ins Werk gezogen, in Weiß platziert und danach auf Schwarz umgestellt. Position, Größe, Ebene und Verlauf bleiben, nur die Farbe ändert sich, und Rückgängig stellt Weiß wieder her.

**Acceptance Scenarios**:

1. **Given** ein Katalogteil mit mehreren Ausführungen und Farben, **When** der Nutzer es ins Werk zieht, **Then** fragt der Editor nach Ausführung **und** Farbe, wobei jede Kombination aus Ausführung und Farbe eine Wahl ist. Abbrechen setzt nichts.
2. **Given** ein Katalogteil mit genau einer Ausführung und genau einer Farbe, **When** der Nutzer es ins Werk zieht, **Then** wird es ohne Rückfrage platziert wie bisher.
3. **Given** ein platziertes Teil, dessen Ausführung drei Farben hat, **When** der Nutzer im Eigenschaftsbereich eine andere Farbe wählt, **Then** zeigt das Teil sofort diese Farbe, alles andere bleibt, und es ist ein einziger Schritt im Verlauf.
4. **Given** ein Agent, der ein Teil platziert, **When** er keine Farbe nennt, **Then** bekommt das Teil die erste Farbe der Ausführung. **When** er eine Farbe nennt, die die Ausführung nicht hat, **Then** wird der Befehl abgewiesen, ändert nichts und nennt die gültigen Farben.
5. **Given** ein platziertes Teil, **When** der Nutzer die Ausführung wechselt, **Then** kann er dabei die Farbe der neuen Ausführung wählen. Hat er keine gewählt, bleibt die Farbe erhalten, wenn die neue Ausführung sie hat, sonst wird die erste Farbe der neuen Ausführung genommen.
6. **Given** ein platziertes Teil, **When** der Katalog später aus einer Ausführung die Farbe des Teils entfernt, **Then** behält das Teil seine Farbe (es ist eine Kopie, wie in Spec 001), und die Prüfung weist darauf hin, dass die Farbe nicht mehr angeboten wird.
7. **Given** ein Katalogobjekt, dessen Teile je eine Ausführung und Farbe festhalten, **When** der Nutzer es ins Werk zieht, **Then** wird es ohne Rückfrage eingesetzt, und jedes Teil trägt die Farbe, die das Objekt für es festhält. Die Farbe eines eingesetzten Teils lässt sich danach wie bei jedem Teil umstellen.
8. **Given** das Zusammenstellen eines Katalogobjekts, **When** der Nutzer (oder ein Agent) ein Teil hinzufügt, dessen Ausführung mehrere Farben hat, **Then** legt er Ausführung und Farbe fest. Eine Farbe, die die Ausführung nicht hat, wird abgewiesen und die gültigen werden genannt.

---

### User Story 3 - Farben mit Textur, zum Beispiel Holzmaserung (Priority: P2)

Der Nutzer wählt an einer Farbe eine **Textur** aus einer festen Auswahl mitgelieferter Muster, zum Beispiel "Holzmaserung hell", "Holzmaserung dunkel", "Furnier" oder "Maserung quer". Die Farbe bleibt der Grundton, die Textur liegt als Muster darüber. Teile in dieser Farbe sehen überall nach dem Material aus: nicht mehr wie eine glatte Fläche.

**Why this priority**: Das macht die Entwürfe schöner und wiedererkennbar, ändert aber nichts an dem, was gefertigt wird. Es baut auf den Farben auf, bleibt aber unabhängig von Story 1 und 2 testbar (eine Farbe, ein Teil).

**Independent Test**: Die Farbe "Natur" bekommt die Textur "Holzmaserung hell". Ein Teil in dieser Farbe zeigt in der Ansicht, in der Katalogkachel, in der Projektvorschau auf der Startseite und in der Vorschau, die ein Agent abruft, dieselbe Maserung. Wird die Textur entfernt, sind alle vier wieder glatt.

**Acceptance Scenarios**:

1. **Given** eine Farbe, **When** der Nutzer eine Textur aus der Liste wählt, **Then** zeigt jedes Teil in dieser Farbe sofort die Textur, ohne dass die Teile angefasst werden müssen. Die Wahl "keine" entfernt sie.
2. **Given** ein Teil in einer Farbe mit Textur, **When** er es verschiebt, skaliert oder dreht, **Then** bleibt die Textur ruhig: Sie ändert Größe, Richtung und Lage des Musters nicht mit (siehe Annahmen).
3. **Given** eine Farbe mit Textur und der Durchsichtigkeit "klar" oder "durchscheinend", **When** ein Teil sie trägt, **Then** gilt die Durchsichtigkeit auch für das Muster. Ein klares Teil bleibt klar mit blassem Muster.
4. **Given** ein Katalogteil, **When** der Katalog es als Kachel zeigt, **Then** zeigt die Kachel das Teil in der ersten Farbe seiner ersten Ausführung samt deren Textur, nicht nur als einfarbige Silhouette.
5. **Given** ein Projekt, **When** die Startseite seine Vorschau zeigt, **Then** hat sie dieselben Farben und Texturen wie die Ansicht.
6. **Given** ein Agent, **When** er eine Farbe anlegt oder ändert, **Then** kann er die Textur über ihren Namen setzen und entfernen, und ein falscher Name wird abgewiesen und nennt die gültigen Texturen. Die Vorschau, die der Agent von einem Projekt abruft, enthält die Texturen, und bleibt dabei innerhalb ihrer Größengrenze.
7. **Given** Farben, die schon vor dieser Änderung bestanden, **When** das Update kommt, **Then** haben sie keine Textur und sehen unverändert aus.

---

### User Story 4 - Mitgelieferte Farben mit passender Textur (Priority: P3)

Der mitgelieferte Katalog (Materialien und Farben für einen neuen Vault) bringt für Holzfarben die passende Textur mit, damit ein neues Projekt gleich nach Holz aussieht und die Beispielprojekte auf der Startseite überzeugen.

**Why this priority**: Schmückend, aber es zeigt den Nutzen sofort. Ein Vault mit bestehendem Katalog ändert sich dadurch nicht.

**Independent Test**: In einem neuen Vault zeigen die Beispielprojekte "Schwibbogen mit Vorlage" und "Flacher Stern" Holzmaserung auf den Sperrholzteilen, und das klare Acryl bleibt glatt.

**Acceptance Scenarios**:

1. **Given** ein neuer Vault, **When** die mitgelieferten Farben angelegt werden, **Then** tragen die Holzfarben eine Maserung und Acryl, Metall und Pappe keine.
2. **Given** ein Vault, dessen Katalog schon Farben hat, **When** die Erweiterung ihn startet, **Then** bleiben diese Farben unverändert. Der Nutzer gibt ihnen Texturen selbst.

---

### Edge Cases

- **Dieselbe Farbe doppelt in einer Ausführung**: Eine Farbe steht höchstens einmal in einer Ausführung. Ein zweites Hinzufügen ändert nichts und meldet es nicht als Fehler.
- **Letzte Farbe entfernen**: Eine Ausführung darf auch keine Farbe haben (dann gilt die Farbe des Materials, wie bisher). Das Entfernen der letzten Farbe ist erlaubt und wird in der Zeile erklärt.
- **Farbe aus einer Ausführung entfernen, die ein Katalogobjekt nutzt**: Der Befehl wird abgewiesen und nennt die Objekte, wie beim Löschen eines benutzten Materials. Der Nutzer stellt das Teil im Objekt erst auf eine andere Farbe um.
- **Farbe löschen, die eine Ausführung nutzt**: Wie bisher wird das abgewiesen und nennt die Ausführungen, jetzt auch die, die sie in ihrer Liste führen.
- **Farbe oder Textur ändern, die Teile in Projekten tragen**: Die Teile in Projekten sind Kopien (Fassung). Die Änderung erreicht sie über "Katalog ist neuer" (FR-016) und die Aktualisierung des Teils. Es ändert sich nichts unbemerkt in einem Projekt, das jemand schon freigegeben hat. Weil der Hinweis künftig auch bei Farbwert und Durchsichtigkeit erscheint, zeigen Projekte mit einer geänderten Farbe nach dem Update einen Hinweis, wo vorher keiner kam.
- **Farbe von Projektteilen, die ihre Fassung nicht mehr im Katalog finden**: Sie behalten Farbe und Textur, die in der Fassung stehen. Eine Textur, die diese Version der Erweiterung nicht kennt (etwa von einem Gerät mit neuerer Version), wird als glatte Farbe gezeigt, ohne Fehler, und der Name bleibt erhalten.
- **Sehr feine Muster auf sehr kleinen Teilen**: Das Muster hat eine feste Größe in Millimetern. Auf einem Teil, das kleiner ist als eine Musterkachel, zeigt es einen Ausschnitt, kein verkleinertes Muster.
- **Große Projekte**: Texturen dürfen die Vorschau für Agenten nicht über ihre Größengrenze treiben. Reicht die Grenze nicht, vereinfacht sie wie bisher zuerst die Konturen, und danach verzichtet sie auf die Textur, bevor sie mit einem Fehler abbricht (der Fehler sagt es).
- **Zwei Geräte ändern die Farben derselben Ausführung**: Sie werden zusammengeführt, nicht überschrieben: Eine Farbe, die auf einem Gerät hinzukam, geht nicht verloren, weil das andere eine andere hinzufügte.

## Requirements *(mandatory)*

### Functional Requirements

**Farben je Ausführung**

- **FR-001**: Eine Ausführung MUSS null bis viele Farben tragen können, in denen sie hergestellt oder bezogen werden kann. Ohne Farbe gilt die Farbe ihres Materials, wie in Spec 001. Eine Farbe steht höchstens einmal in einer Ausführung, und ihre Reihenfolge ist die, in der der Nutzer sie anlegt.
- **FR-002**: Größenangabe und Bezugsquellen MÜSSEN für alle Farben einer Ausführung gelten. Wer andere Größen oder Preise braucht, legt eine weitere Ausführung an.
- **FR-003**: Der Katalog MUSS Katalogteile nach einer Farbe finden, sobald irgendeine Farbe irgendeiner ihrer Ausführungen passt. Kachel und Details zeigen alle Farben der Ausführungen des Teils.
- **FR-004**: Beim Einsetzen eines Teils MUSS die Auswahl jede Kombination aus Ausführung und Farbe anbieten. Hat das Teil nur eine solche Kombination, wird ohne Rückfrage platziert.
- **FR-005**: Der Befehl zum Platzieren MUSS eine Farbe nennen können. Ohne Angabe nimmt er die erste Farbe der Ausführung. Eine Farbe, die die Ausführung nicht hat, MUSS abgewiesen werden und die gültigen nennen.
- **FR-006**: Ein platziertes Teil MUSS auf eine andere Farbe seiner Ausführung umstellbar sein, als ein Schritt im Verlauf, ohne Position, Größe, Ebene oder Maße zu ändern. Beim Wechsel der Ausführung MUSS die Farbe wählbar sein, mit der Regel aus Story 2, Szenario 5, wenn keine gewählt ist.
- **FR-007**: Eine Ausführung, die vor dieser Spec bestand, MUSS ohne Änderung ihres Aussehens und ohne Eingriff des Nutzers weiter gelten, und alle Projekte, die sie nutzen, MÜSSEN unverändert aussehen und sich öffnen lassen.
- **FR-008**: Das Entfernen einer Farbe aus einer Ausführung MUSS Projekte unberührt lassen (Fassung). Die Prüfung MUSS ein Teil mit einer Farbe, die seine Ausführung nicht mehr anbietet, als Hinweis (nicht als Fehler) melden.
- **FR-009**: Eine Farbe, die in einer Ausführung geführt wird, MUSS sich nicht löschen lassen. Der Befehl MUSS die Ausführungen nennen. Ebenso MUSS das Entfernen einer Farbe aus einer Ausführung abgewiesen werden, solange ein Katalogobjekt sie für eines seiner Teile festhält, und der Befehl MUSS die Objekte nennen.

**Katalogobjekte**

- **FR-022**: Ein Katalogobjekt MUSS je Teil neben der Ausführung auch die Farbe festhalten, festgelegt beim Zusammenstellen (von Hand und per Befehl). Das Einsetzen des Objekts MUSS ohne Rückfrage nach der Farbe geschehen und jedem Teil genau diese Farbe geben. Ein Objekt, das vor dieser Spec bestand, MUSS sich nach dem Update unverändert einsetzen lassen: Seine Teile behalten die eine Farbe ihrer Ausführung (oder die ihres Materials, wenn sie keine hat).

**Texturen**

- **FR-010**: Eine Farbe MUSS optional eine **Textur** tragen können. Die Farbe bleibt der Grundton. Die Textur ist ein Muster, das die Farbe nicht ersetzt.
- **FR-011**: Die Texturen MÜSSEN aus einer festen, mitgelieferten Auswahl kommen. Sie MUSS mindestens enthalten: Holzmaserung hell, Holzmaserung dunkel, Furnier und Maserung quer. Jedes Muster MUSS eine feste Größe in Millimetern und eine feste Stärke haben, die der Nutzer an der Farbe nicht einstellt: Er wählt nur das Muster (die Varianten hell, dunkel und quer sind eigene Muster). Eigene Bilder als Textur sind nicht Teil dieser Spec. Die Auswahl MUSS sich in einer späteren Version erweitern lassen, ohne dass vorhandene Projekte sich ändern.
- **FR-012**: Die Textur MUSS überall erscheinen, wo ein Teil mit seiner Farbe gezeigt wird: in der Ansicht des Editors, in den Kacheln des Katalogs, in den Vorschauen der Projekte auf der Startseite und in der Vorschau, die ein Agent von einem Projekt abruft.
- **FR-013**: Die Textur MUSS die Durchsichtigkeit der Farbe respektieren. Sie MUSS eine feste Größe und Richtung in Millimetern in der Ebene des Entwurfs haben und sich beim Verschieben, Skalieren, Drehen und Spiegeln eines Teils nicht verändern (siehe Annahmen).
- **FR-014**: Die Textur DARF weder die Kontur noch die Prüfungen, die Maße, die Stückliste oder den Export beeinflussen. Sie ist Darstellung. Die Textur MUSS überall genannt werden, wo die Farbe genannt wird (heute die Materialliste für Agenten, eine künftige Stückliste übernimmt es mit ihrer Spec).
- **FR-015**: Eine Textur, die diese Version nicht kennt, MUSS als glatte Farbe angezeigt werden, ohne Fehler, und ihr Name MUSS erhalten bleiben.
- **FR-016**: Die Textur steht, wie die Farbe, in der Fassung eines platzierten Teils. Ändert sich eine Farbe im Katalog (Textur, Farbwert, Durchsichtigkeit), MUSS jedes Teil, dessen Katalogteil sie in einer Ausführung führt oder als Farbe seines Materials nutzt, als "Katalog ist neuer" gelten. Das Teil ändert sich erst, wenn der Nutzer oder ein Agent es aktualisiert, nie stillschweigend. Eine Änderung nur des Namens der Farbe löst den Hinweis nicht aus.
- **FR-017**: Der mitgelieferte Katalog MUSS für Holzfarben eine passende Textur setzen, wenn er in einem leeren Vault angelegt wird, und DARF bestehende Farben nicht ändern.

**Agenten und Oberfläche**

- **FR-018**: Jede Handlung, die der Nutzer in der Oberfläche für Farben einer Ausführung, die Farbwahl beim Platzieren und die Textur einer Farbe ausführen kann, MUSS auch als Befehl bestehen, und jeder Befehl MUSS in der Beschreibung der Befehle für Agenten stehen. Beide Wege MÜSSEN dieselben Regeln und denselben Verlauf haben.
- **FR-019**: Die Beschreibung der Befehle MUSS die gültigen Texturen nennen, damit ein Agent sie nicht raten muss.
- **FR-020**: Die Vorschau für Agenten MUSS mit Texturen innerhalb ihrer Größengrenze bleiben. Reicht sie nicht aus, MUSS sie zuerst die Konturen vereinfachen und dann auf Texturen verzichten und das in der Antwort sagen.
- **FR-021**: Die Auswahl einer Textur an einer Farbe MUSS das Muster in der Auswahl zeigen, nicht nur seinen Namen, und das Farbfeld überall, wo es eine Farbe mit Textur zeigt, MUSS die Textur andeuten.

### Key Entities *(include if feature involves data)*

- **Farbe** (besteht aus Spec 001): Name, Farbwert, Durchsichtigkeit. Neu: eine optionale **Textur**.
- **Textur**: ein mitgeliefertes Muster mit einem festen Namen (zum Beispiel "Holzmaserung hell"), das auf den Grundton einer Farbe gelegt wird. Gehört zu keinem einzelnen Teil und keinem Material, nur zu einer Farbe.
- **Ausführung** (besteht aus Spec 001): Material, Größenangabe, Bezugsquellen. Neu: **null bis viele Farben** statt genau einer.
- **Katalogobjekt** (besteht aus Spec 001): fasst mehrere Katalogteile mit ihrer Anordnung zusammen. Neu: Es hält je Teil neben der Ausführung auch **die Farbe** fest.
- **Teil in einem Projekt** (besteht aus Spec 001): trägt weiter eine Kopie von Material, Farbe und Größe (Fassung). Die Kopie der Farbe enthält jetzt auch die Textur. Welche der Farben seiner Ausführung es trägt, ist eine Wahl des Nutzers oder Agenten.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Ein Nutzer legt ein Katalogteil an, das in drei Farben zu haben ist, mit einer einzigen Ausführung, ohne Größen oder Bezugsquellen zu wiederholen, und er braucht dafür höchstens so viele Schritte wie für eine Ausführung mit einer Farbe plus je einen Klick je weitere Farbe.
- **SC-002**: Jedes vorhandene Projekt und jeder vorhandene Katalog öffnet sich nach dem Update mit identischem Aussehen und identischen Teilen. Ein Test über die mitgelieferten Beispielprojekte und die Testprojekte belegt es.
- **SC-003**: Eine Farbe mit Textur zeigt dieselbe Textur an allen vier Stellen (Ansicht, Katalogkachel, Projektvorschau, Vorschau für Agenten). Ein Test vergleicht sie.
- **SC-004**: Der Wechsel der Farbe eines platzierten Teils ist ein einziger Schritt im Verlauf, und Rückgängig stellt die vorige Farbe samt Textur wieder her.
- **SC-005**: Alles, was die Oberfläche für Farben je Ausführung, die Farbwahl beim Platzieren und die Textur kann, ist auch über Befehle möglich. Die Abdeckungsprüfung der Befehle meldet keine Lücke.
- **SC-006**: Die Vorschau eines Projekts mit zweihundert texturierten Teilen bleibt unter ihrer Größengrenze oder meldet, was sie weggelassen hat. Die Startseite mit hundert Projekten braucht nicht länger, bis sie bedienbar ist, als vorher.
- **SC-007**: In einem neuen Vault sehen die Beispielprojekte nach Holz aus, ohne dass der Nutzer etwas einstellt.

## Assumptions

- Jede Kombination aus Ausführung und Farbe ist eine Wahl. Einen eigenen Preis je Farbe gibt es nicht: Wer unterschiedliche Preise braucht, legt eine Ausführung je Preis an. (Entschieden mit dem Nutzer: mehrere Farben je Ausführung.)
- Texturen sind mitgelieferte Muster, kein Bildupload. Sie sind Vektormuster ohne Bilddaten im Vault. (Entschieden mit dem Nutzer.) Eigene Bilder können eine spätere Spec ergänzen.
- Die Textur hängt an der **Farbe**, nicht am Material und nicht am Teil. "Holzmaserung" ist also eine Eigenschaft der Farbe "Natur", und wer dasselbe Material ohne Maserung will, legt eine Farbe ohne Textur an.
- Das Muster ist ein Bild, keine Fertigungsangabe: Die Maserrichtung eines echten Sperrholzes steht in dieser Spec nicht fest und beeinflusst keine Prüfung. Das Muster liegt fest in der Ebene des Entwurfs und dreht sich nicht mit dem Teil. Wer es quer braucht, wählt "Maserung quer". Eine spätere Spec kann die Maserrichtung als Fertigungsregel nachreichen.
- Größe und Stärke eines Musters sind nicht einstellbar (entschieden in der Klärung). Wer eine gröbere oder feinere Maserung will, bekommt dafür in einer späteren Version ein weiteres Muster oder einstellbare Werte, ohne dass sich vorhandene Projekte ändern.
- Die Auswahl der mitgelieferten Texturen ist klein (etwa vier bis acht) und wird in der Erweiterung mitgeliefert, nicht vom Nutzer erweitert.
- Die erste Farbe einer Ausführung ist ihre Standardfarbe (für Kacheln, für Platzieren ohne Angabe durch einen Agenten, für die Vorschau im Katalog).
- **Nicht Teil dieser Spec**: Ein einzelnes Teil trägt genau eine Farbe (mit optionaler Textur), keine Farbflächen oder Bemalung innerhalb seiner Kontur. Eine spätere Spec kann ein Aussehen mit mehreren Farben an Katalogteilen nachreichen (zum Beispiel aus einem farbigen SVG). Diese Spec verbaut das nicht: Sie behandelt Farbe und Textur einer Ausführung als deren Aussehen, das sich später erweitern lässt, ohne dass vorhandene Projekte sich ändern.
- Die 3D-Ansicht (spätere Spec) übernimmt Farbe und Textur aus der Fassung. Diese Spec ändert sie nicht.
- Der Katalog darf wachsen: Die mitgelieferten Farben und Materialien aus Spec 001 bleiben, nur die Holzfarben bekommen bei einem leeren Vault eine Textur.
