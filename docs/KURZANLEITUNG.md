# Kurzanleitung: PoC ansehen

Der Prototyp läuft vollständig im Browser. Es ist **keine Installation** nötig – kein Python, kein Node, kein Docker, kein Konto.

## 1. Öffnen

Variante A – online: <https://piequals31415.github.io/survey-bi-reference-architecture/>

Variante B – offline (z. B. per Mail, USB-Stick oder Moodle weitergegeben):

1. `survey-bi-poc.html` aus dem [aktuellen Release](https://github.com/Piequals31415/survey-bi-reference-architecture/releases/latest) herunterladen.
2. Doppelklick auf die Datei – sie öffnet sich im Standardbrowser (Firefox, Chrome, Edge oder Safari).
3. Eine Internetverbindung ist nicht nötig: Programmcode, Schriften und Datenpaket stecken in der Datei.

Alternativ enthält das ZIP `survey-bi-poc-<version>.zip` dieselbe Seite als Ordner; dort `index.html` per Doppelklick öffnen.

## 2. Mandant und Modus wählen

In der Kopfzeile:

- **Mandant**: *Stadtwerke Musterstadt* oder *Online-Shop GmbH*
- **Modus**: *M1* (Verknüpfung nur auf Aggregatebene) oder *M2* (Verknüpfung auf Personenebene mit zusätzlicher Einwilligung)
- **k = min-n**: Mindestfallzahl des Privacy Gates (3, 5 oder 10)

## 3. Durch die Zonen klicken

In der linken Navigation:

| Ansicht | Was sie zeigt |
|---|---|
| Überblick | Architektur und Vertrauenszonen auf einen Blick |
| A · Unternehmen | Was das Unternehmen sieht – und was nicht |
| B · Marktforschung | Befragungsdaten ohne Klaridentitäten |
| C · Treuhänder | Einwilligungen, Linkage, Imputation, Gewichtung, Audit-Log |
| D · BI-Analyse | Nur freigegebene Ergebnisse nach dem Privacy Gate |
| Pipeline | Die Verarbeitungsstufen eines Laufs |
| Privacy Gate | Unterdrückung kleiner Zellen, `k` interaktiv ausprobieren |
| Evaluation | Ergebnisse des Experiments |

Jede Ansicht hat eine eigene Adresse (z. B. `…#/zone/c`); Lesezeichen und Zurück-Taste funktionieren.

## Optional: Experiment reproduzieren

Für Interessierte, nicht nötig zum Ansehen: Mit Docker lässt sich die Pipeline lokal starten, siehe [README](../README.md#schnellstart).
