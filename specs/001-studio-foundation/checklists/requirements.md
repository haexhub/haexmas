# Specification Quality Checklist: Schwibbogen-Studio, Fundament

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-09
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Begriffe der Plattform (Vault, Agent, Wirkungsart, Freigabe, Passwortmanager) kommen vor, weil sie für den Nutzer sichtbar sind und die Randbedingungen der Aufgabe beschreiben. Technologie, Sprache und Bibliotheken werden nicht festgelegt.
- "SVG-Pfad" und "Polygon" sind Eingabeformate aus der Aufgabe, keine Wahl der Umsetzung.
- Bewusst entschieden ohne Rückfrage (siehe Assumptions): Koordinatensystem, mehrere Instanzen einer Vorlage erlaubt, Mindeststegbreite 1,5 mm, Verlauf je Projekt mit mindestens 200 Schritten, Objekte nur eine Ebene tief und nur gleichmäßig skalierbar, Duplikate ohne Verknüpfung zum Original. Wer andere Werte will, sagt es in `/speckit-clarify`.
- Antworten des Nutzers vom 2026-12-09 stehen im Abschnitt Clarifications der Spec: kein Zwang auf Bögen, Dicke je Ebene frei, vollwertiger visueller Editor, KI als Helfer ohne Sperre, einzelne Objekte ohne volle Ebene.
- Produktbild geändert (2026-12-09): kein reiner Schwibbogen- und kein reiner Holz-Editor, sondern ein CAD/CAM für Plattenkonstruktionen aus beliebigen Materialien. Folgen: Schwibbogen als Vorlage über dem Kern, Materialart, Farbe, Durchsichtigkeit und Mindeststegbreite als freie Materialdaten, vollständige Lage im Raum je Teil schon im Dokument, zweisprachige Texte und Beispielprojekte für andere Nutzer. Das Produkt heißt haex-mas.
- Erweitert (2026-12-09, zweite Runde): Produkt aus Platten, 3D-Druckteilen und Zukaufteilen mit Stückliste und Fertigungspaketen, hybrider Arbeitsweise (Agent erstellt in die Ablage, Nutzer platziert) und Code-Bausteinen von Agenten. Diese Spec setzt davon nur Plattenteile, Ablage und den neutralen Kern um, der Rest steht in `docs/produktbild.md`.
- Dritte Runde (2026-12-09): Alle erzeugten und importierten Teile sollen in einem Katalog des Vaults landen. Der Katalog selbst ist die nächste Spec. Diese Spec liefert Herkunft, Vorschaubild, Maße und stabile Kennung, damit er nichts nachrüsten muss.
- Vierte Runde (2026-12-09): Der Katalog ist der Ursprung aller Teile und gehört jetzt zu dieser Spec (statt zur nächsten). Teile entstehen dort per Agent, Konstruktion von Hand oder Import, mit Ausführungen (Material, Farbe, Größen oder frei skalierbar, Preis, Bezugsquelle) und Tags. Die Ablage entfällt, der Editor zeigt den Katalog. Teile aus Vorlagen bekommen auch einen Katalogeintrag. Farben sind frei definierbare Daten. Offen für die Planung: Aufbau der Suche und der Fassung.
- Nicht in dieser Spec, aber vom Kern vorbereitet: eigene Vorlagen (auch von Agenten geschrieben), Teilen mit anderen Nutzern, Fertigungsparameter wie Schnittfuge, Gravur, Verbindungen, 3D-Bearbeitung und Verformen von Material.
- Der Umfang des Vektor-Editors (Knoten und Kurven, Zeichenwerkzeuge, Muster) ist bewusst in eine spätere Spec verschoben (Reihenfolge in `docs/produktbild.md`), damit diese Spec mit dem Rahmen (Auswahl, Griffe, Einrasten, Eigenschaften, Liste, Verlauf) klein genug zum Umsetzen bleibt.
- Offen für die Planung, nicht für die Spec: Aufbau der Bogenformen (genaue Kurvenparameter), Umrechnung von Kurven in Konturen, Ablage des Verlaufs, Grenzen für die Größe von Befehlsantworten.
