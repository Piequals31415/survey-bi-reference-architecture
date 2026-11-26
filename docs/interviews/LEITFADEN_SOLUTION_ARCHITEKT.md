# Interviewleitfaden: Enterprise Solution Architect

**Experteninterview zur Problemvalidierung**

Dieser Leitfaden gehört zur Hausarbeit „Referenzarchitektur zur Integration von Befragungs- und Unternehmensdaten“. Das Interview fragt bewusst **nicht** nach der Architektur. Es soll klären, warum Befragungs- und Unternehmensdaten in der Praxis selten zusammenfinden, warum auch KI daran wenig ändert und welche Rolle Datenqualität und Datenschutz dabei spielen. Die Antworten fließen in Problemstellung und Anforderungen der Hausarbeit ein.

## Inhalt

1. [Einordnung](#1-einordnung)
2. [Rahmen des Interviews](#2-rahmen-des-interviews)
3. [Ablauf](#3-ablauf)
4. [Fragen](#4-fragen)
5. [Auswertung](#5-auswertung)
6. [Hinweise zu den Belegen](#6-hinweise-zu-den-belegen)
7. [Quellen](#7-quellen)

---

## 1. Einordnung

| Aspekt | Festlegung |
|---|---|
| Methode | Leitfadengestütztes Experteninterview (Meuser & Nagel 2009; Bogner, Littig & Menz 2014) |
| Rolle im DSR-Vorgehen | Problemidentifikation und Motivation (Peffers et al. 2007, Aktivität 1) |
| Fragetyp | Konfrontationsfragen: Jede Frage stellt einen belegten Befund zugespitzt zur Diskussion |
| Zielperson | Enterprise Solution Architect (Systemlandschaft, Integration, Architektur-Governance) |

**Warum Konfrontationsfragen?** Expertinnen und Experten neigen in Interviews zu allgemeinen, sozial erwünschten Aussagen. Eine zugespitzte These mit einem empirischen Befund zwingt sie, Position zu beziehen und diese mit eigener Erfahrung zu begründen (Bogner, Littig & Menz 2014). Damit die Fragen nicht als Suggestivfragen wirken, stützt sich jede auf eine nachprüfbare Quelle, und der Experte wird ausdrücklich eingeladen, zu widersprechen.

## 2. Rahmen des Interviews

| Punkt | Festlegung |
|---|---|
| Dauer | ca. 30–40 Minuten |
| Form | Online oder persönlich, Audioaufzeichnung |
| Einwilligung | Mündlich vor Beginn der Aufnahme, zusätzlich schriftlich |
| Anonymisierung | Name und Unternehmen werden im Transkript ersetzt (z. B. „E1“) |
| Transkription | Inhaltlich-semantisch nach Dresing & Pehl |

## 3. Ablauf

1. **Begrüßung:** Dank, Thema der Arbeit in zwei Sätzen, geplante Dauer.
2. **Einwilligung:** Aufzeichnung, Anonymisierung, Recht auf Abbruch.
3. **Hinweis zur Fragetechnik:** *„Ich werde Ihnen einige zugespitzte Thesen aus Studien vorlegen. Sie dürfen gerne widersprechen, gerade das interessiert mich.“*
4. **Kurzvorstellung:** *„Beschreiben Sie bitte kurz Ihre Rolle und Ihre Erfahrung mit BI- und Datenprojekten.“*
5. **Fragen 1–7** (Abschnitt 4).
6. **Abschluss:** *„Gibt es etwas, das wir noch nicht angesprochen haben und das Ihnen wichtig ist?“* Danach Dank und Ausblick auf die Arbeit.

Zum Vertiefen eignen sich neutrale Aufrechterhaltungsfragen wie *„Können Sie ein konkretes Beispiel nennen?“* oder *„Woran machen Sie das fest?“*.

## 4. Fragen

Die Fragen richten sich an die Sicht eines **Enterprise Solution Architect**: Systemlandschaft, Integration über Systemgrenzen hinweg, Governance, Investitionsentscheidungen und Architekturprinzipien. Details der BI-Umsetzung und rechtliche Einzelfragen werden bewusst ausgelassen. Unter jeder Frage steht, welchen Teil der Hausarbeit sie stützt.

### Frage 1: Marktforschung als Insel

> Laut Oxford Economics und SAP haben nur 25 % der Unternehmen ihre Kundenerfahrungs-Daten vollständig integriert. Ist es ein Versagen der Enterprise-Architektur, dass Befragungsdaten in den meisten Systemlandschaften eine Insel bleiben?

**Beleg:** Oxford Economics & SAP (2026), n = 300, berichtet von CMSWire.
**Hausarbeit:** Problemstellung – Befragungen stehen isoliert neben BI.

### Frage 2: KI vor dem Fundament

> Forrester sagt, der Erfolg von KI hänge von der Reife der IT- und Datengrundlagen ab und nicht von besseren Modellen. Warum werden KI-Initiativen trotzdem genehmigt, bevor die Grundlagen stehen? Ist das ein Versagen der Architektur-Governance?

**Beleg:** Forrester, *The CIO's Guide To AI Readiness* (2025), zitiert nach ITBrief.
**Hausarbeit:** Problemstellung – Integration und Grundlagen fehlen, nicht die Technik.

### Frage 3: Datenqualität ohne Verantwortlichen

> Gartner erwartet, dass mindestens 30 % der GenAI-Projekte vor allem wegen schlechter Datenqualität abgebrochen werden. Datenqualität gilt seit Jahrzehnten als Problem Nummer eins. Ist das überhaupt ein technisches Problem, oder eines, für das in der Organisation schlicht niemand verantwortlich ist?

**Beleg:** Gartner, Pressemitteilung vom 29.07.2024 (Prognose).
**Hausarbeit:** Anforderungen R4 und R7 – Methodische Qualität, Nachvollziehbarkeit.

### Frage 4: Privacy by Design auf dem Papier

> Die DSGVO verlangt in Art. 25 Datenschutz durch Technikgestaltung. Trotzdem nennen laut Bitkom 88 % der Unternehmen den Datenschutz als größte Hürde der Digitalisierung. Wird Datenschutz in Lösungsarchitekturen wirklich von Anfang an mitgedacht, oder nachträglich angeschraubt, wenn die Fachabteilung schon fertig geplant hat?

**Beleg:** DSGVO Art. 25; Bitkom (2025), Hürden der Digitalisierung.
**Hausarbeit:** Architekturprinzipien – Compliance als Code (P6); Anforderungen R1, R2.

### Frage 5: Anonymität als Illusion

> Sweeney hat gezeigt, dass 87 % der US-Bevölkerung allein über Postleitzahl, Geschlecht und Geburtsdatum eindeutig identifizierbar sind. Reicht es dann, Anonymisierung einzelnen Systemen zu überlassen, oder kann Datenschutz bei der Verknüpfung von Daten nur auf Ebene der Gesamtarchitektur gelöst werden?

**Beleg:** Sweeney (2000; 2002).
**Hausarbeit:** Anforderungen R1 und R3 – Anonymität, Trennungsgebot; Re-Identifikationsrisiko (Forschungsfrage).

### Frage 6: Plattform gekauft, Problem vergessen

> RAND nennt als eine Hauptursache für gescheiterte KI-Projekte, dass sich Unternehmen mehr auf die neueste Technologie konzentrieren als auf das eigentliche Problem. Kaufen Unternehmen zu oft Plattformen, bevor sie wissen, welches Problem diese lösen sollen?

**Beleg:** RAND, RR-A2680-1 (2024).
**Hausarbeit:** Problemstellung – Ursachen jenseits der Technik; Anforderung R5 (Übertragbarkeit statt Einzellösung).

### Frage 7: Ehrliche Erfolgsbilanz

> Laut MIT erzielen 95 % der Unternehmen mit GenAI-Pilotprojekten keine messbare Wirkung auf den Gewinn, RAND schätzt die Fehlschlagquote von KI-Projekten auf über 80 %. Wie viele der Daten- und KI-Vorhaben, die Sie architektonisch begleitet haben, hatten einen messbaren Nutzen, und woran lag es bei den anderen?

**Beleg:** MIT NANDA, *The GenAI Divide* (2025); RAND, RR-A2680-1 (2024).
**Hausarbeit:** Problemstellung und Fazit.

## 5. Auswertung

Die Transkripte werden mit der inhaltlich strukturierenden qualitativen Inhaltsanalyse nach Kuckartz (2018) ausgewertet. Die Hauptkategorien werden deduktiv aus den Fragen abgeleitet, Unterkategorien induktiv aus dem Material ergänzt.

| Hauptkategorie | Fragen | Verwendung in der Hausarbeit |
|---|---|---|
| K1 Integration in der Systemlandschaft | 1 | Problemstellung |
| K2 KI, Investitionen und Governance | 2, 6, 7 | Problemstellung, Fazit |
| K3 Datenqualität und Verantwortung | 3 | Anforderungen R4, R7 |
| K4 Datenschutz als Architekturaufgabe | 4, 5 | Anforderungen R1–R3, Prinzip P6, Forschungsfrage |

## 6. Hinweise zu den Belegen

- **RAND:** Der Bericht schreibt selbst „by some estimates“. Die 80 % sind als Schätzung zu zitieren, nicht als gemessene Quote.
- **MIT NANDA:** Vorläufiger Bericht mit begrenzter Stichprobe. Die 95 % wurden in Medien häufig verkürzt dargestellt.
- **Gartner:** Prognose, keine Messung.
- **Oxford Economics & SAP:** Herstellernahe Studie, als solche kenntlich machen.
- **Zweitquellen:** Forrester und Oxford Economics liegen nur über Zweitquellen vor und sind vor der Verwendung in der Hausarbeit im Original zu prüfen. Bitkom, Gartner und RAND sind frei zugänglich.

## 7. Quellen

**Methodik**

- Bogner, A.; Littig, B.; Menz, W. (2014): *Interviews mit Experten. Eine praxisorientierte Einführung.* Wiesbaden: Springer VS.
- Dresing, T.; Pehl, T. (2018): *Praxisbuch Interview, Transkription & Analyse.* 8. Aufl. Marburg.
- Kuckartz, U. (2018): *Qualitative Inhaltsanalyse. Methoden, Praxis, Computerunterstützung.* 4. Aufl. Weinheim: Beltz Juventa.
- Meuser, M.; Nagel, U. (2009): Das Experteninterview – konzeptionelle Grundlagen und methodische Anlage. In: Pickel, S. et al. (Hrsg.): *Methoden der vergleichenden Politik- und Sozialwissenschaft.* Wiesbaden: VS, S. 465–479.
- Peffers, K. et al. (2007): A Design Science Research Methodology for Information Systems Research. *Journal of Management Information Systems* 24 (3), S. 45–77.

**Belege der Fragen**

- CMSWire (2026): *Customer Feedback Management Keeps Stalling on Data, Not AI* (Oxford Economics & SAP). <https://www.cmswire.com/customer-experience/customer-feedback-management-keeps-stalling-on-data-not-ai/>
- Groves, R. M. et al. (2009): *Survey Methodology.* 2. Aufl. Hoboken: Wiley.

- DSGVO: Verordnung (EU) 2016/679, Art. 25 – Datenschutz durch Technikgestaltung und durch datenschutzfreundliche Voreinstellungen.
- Bitkom (2025): Hürden der Digitalisierung, berichtet von Computerwoche. <https://www.computerwoche.de/article/3844111/bitkom-umfrage-digitalisierung-droht-deutsche-firmen-abzuhangen.html>
- Gartner (2024): *Gartner Predicts 30% of Generative AI Projects Will Be Abandoned After Proof of Concept By End of 2025.* <https://www.gartner.com/en/newsroom/press-releases/2024-07-29-gartner-predicts-30-percent-of-generative-ai-projects-will-be-abandoned-after-proof-of-concept-by-end-of-2025>
- ITBrief (2025): *Forrester warns AI spend outpaces core IT readiness.* <https://itbrief.asia/story/forrester-warns-ai-spend-outpaces-core-it-readiness>
- MIT NANDA (2025): *The GenAI Divide: State of AI in Business 2025*, berichtet von The Register. <https://www.theregister.com/2025/08/18/generative_ai_zero_return_95_percent>
- Sweeney, L. (2000): *Simple Demographics Often Identify People Uniquely.* Carnegie Mellon University, Data Privacy Working Paper 3.
- Sweeney, L. (2002): k-Anonymity: A Model for Protecting Privacy. *International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems* 10 (5), S. 557–570.
- RAND (2024): Ryseff, J.; De Bruhl, B.; Newberry, S.: *The Root Causes of Failure for Artificial Intelligence Projects and How They Can Succeed.* RR-A2680-1. <https://www.rand.org/pubs/research_reports/RRA2680-1.html>
