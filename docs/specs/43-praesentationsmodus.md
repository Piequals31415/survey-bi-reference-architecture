# Spec #43: Guide durch Präsentationsmodus ersetzen

## Problem
Der Guide-Modus (#27) blendet statische Erklärkästen in jede Seite ein. Gewünscht ist stattdessen eine geführte Tour.

## Entfernen
- `apps/web/src/guide/` komplett (Komponenten, Kontext, Inhalte, Styles, Tests).
- Einbindung in `App.tsx`, `Layout.tsx` (Toggle, Banner), `main.tsx` und alle Views.
- Gespeicherter Schalter `survey-bi.guide` entfällt.

## Präsentationsmodus
- Button „Präsentation“ in der Kopfleiste startet die Tour (nicht persistent).
- `src/tour/steps.ts`: geordnete Schritte `{ path, target, title, text }`.
- Jeder Schritt öffnet seine Ansicht (Mandant/Modus/k im URL bleiben erhalten) und hebt das Element mit `data-tour="<target>"` hervor (Rahmen + abgedunkelter Hintergrund, Scroll in die Mitte).
- Schwebendes Panel: „Schritt n von N“, Fortschrittsbalken, Titel, Text, Zurück/Weiter, auf dem letzten Schritt „Beenden“, Schließen-Knopf.
- Tastatur: ← / → blättern, Esc beendet.
- Reihenfolge: Kopfleiste → Navigation → Startseite → Zonen A–D → Pipeline → Privacy Gate → Evaluation → Quellen anbinden.

## Akzeptanz (Tests in `tour.test.tsx`)
- Kein Guide-Toggle und keine Guide-Notizen mehr.
- Jeder Schritt öffnet die richtige Ansicht und findet sein Ziel-Element.
- Zurück ist auf Schritt 1 deaktiviert; Konfiguration bleibt erhalten; Esc und „Beenden“ schließen die Tour und entfernen die Hervorhebung.
- Keine Bezüge zur Arbeit in den Texten.
