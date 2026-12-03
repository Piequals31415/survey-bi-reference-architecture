# Spec #45: Eigenes Smartphone-Layout

## Ziel
Unter 640 px Breite (`MOBILE_QUERY` in `src/lib/useMediaQuery.ts`) schaltet die App auf ein eigenes Layout. Das Desktop-Layout bleibt unverändert.

## Umsetzung
- **Navigation:** Seitenleiste entfällt; feste Bottom-Tabs (Überblick, Zonen, Pipeline, Gate, Menü). „Menü“ öffnet ein Bottom-Sheet mit allen Seiten und der Lauf-ID (schließt per Esc, Tippen außerhalb oder Navigation).
- **Zonen:** Auf Zonenseiten wechselt eine Leiste A–D zwischen den Rollen.
- **Kopfleiste:** kompakt – Untertitel ausgeblendet, Mandant und Modus in einer Zeile ohne sichtbare Labels (für Screenreader erhalten), Präsentation und Farbschema nur als Icons.
- **Architektur-Widget:** vertikal gestapelte Zonenkarten A → B → C → D mit Komponenten als Chips, Datenfluss-Hinweisen und „kein Rückfluss“; Demo-Quellen gestrichelt.
- **Tabellen/Diagramme:** einspaltige Raster; Tabellen und Heatmaps scrollen in ihrem Container, die Seite selbst nie horizontal.
- **Präsentationsmodus:** Panel sitzt oberhalb der Bottom-Tabs; Schritt „Navigation“ hebt die Tabs hervor.

## Akzeptanz
- Tests: Bottom-Tabs, Menü, Zonenleiste und alle Routen im Mobil-Layout; gestapeltes Architekturdiagramm.
- Manuell im Browser geprüft bei 360 px: keine Seite scrollt horizontal; Tour-Panel überlappt die Tabs nicht.
