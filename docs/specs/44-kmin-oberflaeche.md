# Spec #44: Mindestfallzahl k in der Oberfläche

## Entscheidung
k wird **aus der Kopfleiste entfernt** und nur noch dort angeboten, wo es fachlich wirkt: auf der Seite **Privacy Gate** („k ausprobieren“). Standard bleibt k = 5 (bzw. der erste verfügbare Wert).

Begründung: Für die Demo sind Mandant und Modus die zentralen Schalter; k ist ein Parameter des Gates und verwirrt in der globalen Kopfleiste.

## Umsetzung
- `SegmentedControl` „k = min-n“ aus `Layout.tsx` entfernen.
- k bleibt im URL-Parameter `k`, damit geteilte Links und das Gate weiter funktionieren.
- Seiten, die k anzeigen (Badge auf der Startseite, Gate-Kennzahlen), bleiben unverändert.
- Erklärtexte, die auf „k oben wählen“ verweisen, anpassen.

## Akzeptanz
- In der Kopfleiste gibt es keine k-Auswahl mehr.
- Auf dem Privacy Gate lässt sich k weiterhin wechseln; der Wechsel wirkt auf alle Seiten.
