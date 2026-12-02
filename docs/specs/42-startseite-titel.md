# Spec #42: Startseiten-Titel ersetzen

## Problem
Die Überschrift „Befragungs- und Unternehmensdaten verknüpfen – ohne Anonymität zu opfern.“ wirkt für einen Prototyp zu werblich und zu lang.

## Lösung
- Neuer, kurzer Titel: **„Survey-BI“** mit Akzent **„Prototyp einer Datenplattform“**.
- Eyebrow, Einleitung, Buttons und Kennzahlen bleiben.
- Das Architektur-Widget darunter bleibt unverändert.

## Akzeptanz
- `h1` der Startseite enthält den neuen Titel, nicht mehr den alten Satz.
- Test in `views.test.tsx` prüft den Titel.
