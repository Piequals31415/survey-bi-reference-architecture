# Architekturdokumentation

**Referenzarchitektur zur Integration von Befragungs- und Unternehmensdaten**

Dieses Dokument beschreibt die Referenzarchitektur (das Artefakt im Sinne der Design Science Research) und ihre Instanziierung als Prototyp. Es ist die verbindliche Grundlage für die Implementierung.

## Inhalt

1. [Einordnung](#1-einordnung)
2. [Problemstellung und Forschungsfrage](#2-problemstellung-und-forschungsfrage)
3. [Anforderungen](#3-anforderungen)
4. [Architekturprinzipien](#4-architekturprinzipien)
5. [Zonenmodell](#5-zonenmodell)
6. [Verknüpfungsmodi](#6-verknüpfungsmodi)
7. [Pipeline](#7-pipeline)
8. [Governance](#8-governance)
9. [Instanziierung im Prototyp](#9-instanziierung-im-prototyp)
10. [Zuordnungsmatrix](#10-zuordnungsmatrix)
11. [Abgrenzungen und offene Punkte](#11-abgrenzungen-und-offene-punkte)
12. [Literatur](#12-literatur)

---

## 1. Einordnung

Die Arbeit folgt dem Vorgehen der Design Science Research (Hevner et al. 2004; Peffers et al. 2007). Dabei werden zwei Artefakttypen unterschieden (March & Smith 1995):

| Artefakttyp | In diesem Projekt |
|---|---|
| **Modell** | Die technologieunabhängige Referenzarchitektur (Abschnitte 3–8) |
| **Instanziierung** | Der Prototyp als simulierte SaaS-Plattform (Abschnitt 9) |

Der Erkenntnisbeitrag lässt sich als **Exaptation** einordnen (Gregor & Hevner 2013): Bewährte Lösungsmuster aus der medizinischen Forschung – insbesondere das Treuhänderprinzip und datenschutzgerechtes Record Linkage (Pommerening et al. 2014; Schnell et al. 2009) – werden auf ein neues Problemfeld übertragen, die Verknüpfung von Marktforschungs- und Unternehmensdaten.

## 2. Problemstellung und Forschungsfrage

Unternehmen verfügen über umfangreiche operative Daten (CRM, ERP, Transaktionen), wissen daraus aber wenig über Einstellungen und Zufriedenheit ihrer Kund:innen. Befragungen liefern genau diese Informationen, stehen jedoch meist isoliert neben den Business-Intelligence-Systemen. Eine Verknüpfung verspricht einen erheblichen Mehrwert, kollidiert aber mit den Grundprinzipien der Marktforschung: der Anonymität der Befragten, der Bindung an eine Einwilligung und dem Trennungsgebot zwischen Forschung und forschungsfremden Tätigkeiten wie Werbung oder Vertrieb.

Bestehende Arbeiten behandeln entweder die berufsethischen und rechtlichen Anforderungen der Marktforschung oder die technische Datenintegration im BI-Umfeld. Eine Architektur, die beides systematisch zusammenführt, fehlt bislang.

> **Forschungsfrage:** Wie lässt sich eine Referenzarchitektur gestalten, die Befragungs- und Unternehmensdaten integriert, ohne Anonymität, Einwilligung und Trennungsgebot zu verletzen – und welchen Zielkonflikt zwischen Re-Identifikationsrisiko und analytischem Nutzen weisen die Integrationsvarianten auf?

## 3. Anforderungen

Die Anforderungen werden aus Berufsstandards, Datenschutzrecht, Survey-Methodologie und der Literatur zu Referenzarchitekturen abgeleitet.

| ID | Anforderung | Beschreibung | Grundlage |
|---|---|---|---|
| **R1** | Anonymität | Kein Datensatz, der das Unternehmen erreicht, darf eine Re-Identifikation von Befragten ermöglichen. | ICC/ESOMAR 2016; DSGVO ErwG 26; Sweeney 2002; Hundepool et al. 2012 |
| **R2** | Einwilligung und Zweckbindung | Eine Verknüpfung auf Personenebene erfolgt nur mit ausdrücklicher Einwilligung und nur für den eingewilligten Zweck. | DSGVO Art. 5 Abs. 1 lit. b, Art. 6 Abs. 1 lit. a, Art. 7; ICC/ESOMAR 2016 |
| **R3** | Trennungsgebot | Forschungsdaten fließen nicht auf Personenebene in operative Systeme (CRM, Marketing, Vertrieb) zurück. | ADM et al. (Erklärung zum ICC/ESOMAR-Kodex); DSGVO Art. 22 |
| **R4** | Methodische Qualität | Die Verarbeitung adressiert die Fehlerquellen des Total Survey Error, insbesondere Nonresponse und Messfehler. | Groves et al. 2009; Groves & Lyberg 2010; Rubin 1987 |
| **R5** | Unternehmensunabhängigkeit | Die Architektur ist ohne Codeänderung auf beliebige Unternehmen übertragbar. | Cloutier et al. 2010; Fettke & Loos 2007 |
| **R6** | Skalierbarkeit | Dieselbe Verarbeitungslogik ist auf größere Datenmengen und andere Plattformen übertragbar. | Cloutier et al. 2010; Kimball & Ross 2013 |
| **R7** | Nachvollziehbarkeit | Jeder Verarbeitungsschritt ist dokumentiert, protokolliert und reproduzierbar. | DSGVO Art. 5 Abs. 2, Art. 30; DDI Alliance |

## 4. Architekturprinzipien

Aus den Anforderungen ergeben sich sechs Gestaltungsprinzipien:

| Nr. | Prinzip | Bezug |
|---|---|---|
| P1 | **Keine Partei hält Identität und Antworten zugleich.** Identitäten bleiben im Unternehmen, Antworten in der Forschung, verknüpft wird nur pseudonymisiert beim Treuhänder. | R1, R2 |
| P2 | **Einbahnstraße.** Daten fließen nur in Richtung BI, nie auf Personenebene zurück. | R3 |
| P3 | **Ein einziger Ausgang.** Daten verlassen die Treuhandzone ausschließlich über das Privacy Gate. | R1, R3 |
| P4 | **Methodik vor Geheimhaltung.** Imputation und Gewichtung laufen vor der Geheimhaltungsprüfung, damit diese die tatsächlich veröffentlichten Daten prüft. | R1, R4 |
| P5 | **Konfiguration statt Code.** Unternehmensspezifisches wird ausschließlich konfiguriert (Feldzuordnung, Modus, Schwellenwerte). | R5 |
| P6 | **Compliance als Code.** Anforderungen werden durch automatisierte Prüfungen nachgewiesen, nicht nur behauptet. | R1–R3, R7 |

## 5. Zonenmodell

Die Architektur trennt vier Vertrauenszonen und eine Governance-Schicht als Querschnitt.

```mermaid
flowchart TB
    subgraph ZA["Zone A – Unternehmensdomäne (enthält Identitäten)"]
        A1["CRM"]
        A2["ERP / Transaktionen"]
        A3["Webshop / Touchpoints"]
        AP["Pseudonymisierter Export<br/>Schlüssel-Hash + minimale Merkmale"]
        A1 & A2 & A3 --> AP
    end

    subgraph ZB["Zone B – Forschungsdomäne"]
        B1["Befragungsplattform"]
        B2["Rohantworten + Paradaten"]
        B3["Einwilligungsregister"]
        BP["Pseudonymisierter Export<br/>Schlüssel-Hash + eingewilligte Antworten"]
        B1 --> B2
        B2 & B3 --> BP
    end

    subgraph ZC["Zone C – Treuhänder / Trusted Linkage Zone"]
        C1["Consent-Gate<br/>Einwilligung · Zweckbindung"]
        C2a["Aggregat-Join über gemeinsame Dimensionen<br/>Modus M1"]
        C2b["Individuelles Record Linkage<br/>HMAC / Bloom-Filter · Modus M2/M3"]
        C3["Survey-Methodik<br/>Missing-Diagnose · Item-Imputation<br/>Gewichtung · Skalenbildung"]
        C4["Synthetisierung (MI-basiert)<br/>Modus M3 · optional"]
        C5["Privacy Gate – Statistische Geheimhaltung<br/>min-n · k-Anonymität · Unterdrückung"]
        C1 --> C2a & C2b
        C2a & C2b --> C3
        C3 --> C5
        C3 --> C4 --> C5
    end

    subgraph ZD["Zone D – BI / Analytics"]
        D1["Data Mart<br/>Sternschema: Survey-Fakten × Business-Dimensionen"]
        D2["Semantic Layer"]
        D3["Dashboards / KPIs<br/>inkl. Konfidenzintervalle"]
        D1 --> D2 --> D3
    end

    subgraph ZG["Querschnitt – Governance"]
        G1["Konfiguration<br/>Mapping · Linkage-Modus · k / min-n"]
        G2["Metadaten & Codebuch<br/>DDI · Missing-Codes · Imputations-Flags"]
        G3["Lineage & Audit-Log"]
        G4["Aufbewahrungs- & Löschfristen"]
    end

    AP -->|"nur pseudonymisiert"| C1
    BP -->|"nur pseudonymisiert"| C1
    C5 -->|"nur Aggregate / k-anonymisierte /<br/>synthetische Daten"| D1
    A1 x-.-x|"KEIN Rückfluss auf Personenebene<br/>(Trennungsgebot)"| D3
    ZG -.-|"steuert & protokolliert"| ZC

    classDef zoneA fill:#fde2e2,stroke:#c0392b,color:#000
    classDef zoneB fill:#e2ecfd,stroke:#2c5aa0,color:#000
    classDef zoneC fill:#fff4d6,stroke:#b8860b,color:#000
    classDef zoneD fill:#e2f7e6,stroke:#27864a,color:#000
    classDef gov fill:#eeeeee,stroke:#555,color:#000
    class A1,A2,A3,AP zoneA
    class B1,B2,B3,BP zoneB
    class C1,C2a,C2b,C3,C4,C5 zoneC
    class D1,D2,D3 zoneD
    class G1,G2,G3,G4 gov
```

| Zone | Zweck | Enthält | Darf nicht |
|---|---|---|---|
| **A – Unternehmen** | Operative Systeme des Unternehmens | Identitäten, Stamm- und Transaktionsdaten | Befragungsantworten einsehen |
| **B – Forschung** | Durchführung der Befragung | Antworten, Paradaten, Einwilligungen | Unternehmensdaten auf Personenebene einsehen |
| **C – Treuhänder** | Verknüpfung, Methodik, Geheimhaltung | Pseudonymisierte, verknüpfte Daten | Klaridentitäten erhalten; Daten ohne Privacy Gate weitergeben |
| **D – BI** | Auswertung und Berichtswesen | Aggregate, k-anonymisierte oder synthetische Daten | Personenbezogene Daten enthalten; in Zone A zurückschreiben |

**Pseudonymisierung:** Zone A und Zone B bilden das Pseudonym mit einem schlüsselbasierten Hash (HMAC) aus einem gemeinsamen Merkmal, z. B. der Kundennummer. Den Schlüssel verwaltet der Treuhänder. Ohne Schlüssel kann keine Partei das Pseudonym zurückrechnen (DSGVO Art. 4 Nr. 5).

## 6. Verknüpfungsmodi

Die Architektur legt sich nicht auf eine Verknüpfungsart fest. Jedes Unternehmen wählt den Modus passend zu seiner Einwilligungslage.

| Modus | Verknüpfung über | Erforderliche Einwilligung | Ausgabe an Zone D | Risiko |
|---|---|---|---|---|
| **M1 – Aggregat** | Gemeinsame Dimensionen (Region, Produkt, Segment, Zeitraum) | Reguläre Befragungseinwilligung | Kennzahlen je Segment | gering |
| **M2 – Pseudonymisiert** | HMAC bzw. Bloom-Filter beim Treuhänder | Ausdrückliche Einwilligung in die Verknüpfung | Aggregate mit min-n und k-Anonymität | mittel |
| **M3 – Synthetisch** | Wie M2, anschließend Synthetisierung in Zone C | Wie M2 | Synthetische Mikrodaten | gering, aber Nutzenverlust |

M3 beruht auf multipler Imputation (Rubin 1993; Reiter 2005): Statt nur fehlende Werte werden alle Werte aus einem gelernten Modell neu gezogen. Imputation und Synthetisierung nutzen daher dieselbe Methodenkomponente.

## 7. Pipeline

```mermaid
flowchart TB
    S1["1 · Ingest<br/>Adapter je Quelle → getrennte Rohdatenzonen<br/>TSE: Verarbeitungsfehler"]
    S2["2 · Validierung<br/>Schema · Speeder · Straightlining · Attention Checks<br/>TSE: Messfehler"]
    S3["3 · Harmonisierung<br/>Kanonisches Datenmodell · Codebuch · Missing-Codes<br/>TSE: Verarbeitungsfehler"]
    S4["4 · Consent-Gate<br/>Einwilligung · Zweckbindung<br/>DSGVO Art. 6/7"]
    S5["5 · Pseudonymisierung & Linkage<br/>M1 Dimensionen · M2/M3 Hash-Linkage · Match-Rate"]

    subgraph S6["6 · Survey-Methodik (Zone C)"]
        S6a["6a · Missing-Diagnose<br/>Missing-Typen · MCAR-Test · Muster"]
        S6b["6b · Item-Imputation<br/>Hot-Deck / MICE · CRM als Hilfsvariablen<br/>NUR für Teilnehmende · Imputations-Flags<br/>TSE: Item-Nonresponse"]
        S6c["6c · Gewichtung<br/>Raking an CRM-Randverteilungen<br/>TSE: Unit-Nonresponse, Coverage"]
        S6d["6d · Skalenbildung & Pooling<br/>NPS · CSAT · Cronbachs α · Rubins Regeln"]
        S6a --> S6b --> S6c --> S6d
    end

    S7["7 · Statistische Geheimhaltung<br/>min-n · k-Anonymität · Generalisierung · Unterdrückung<br/>Prüfung NACH Imputation"]
    S8["8 · Bereitstellung<br/>Sternschema · Semantic Layer · Dashboard"]

    S1 --> S2 --> S3 --> S4 --> S5 --> S6a
    S6d --> S7 --> S8

    X1["✗ Keine Massenimputation auf die CRM-Grundgesamtheit<br/>(Profiling · Trennungsgebot)"]
    X1 -.- S6b

    classDef etl fill:#e2ecfd,stroke:#2c5aa0,color:#000
    classDef method fill:#fff4d6,stroke:#b8860b,color:#000
    classDef privacy fill:#fde2e2,stroke:#c0392b,color:#000
    classDef serve fill:#e2f7e6,stroke:#27864a,color:#000
    classDef rule fill:#ffffff,stroke:#c0392b,stroke-dasharray:4 3,color:#c0392b
    class S1,S2,S3 etl
    class S4,S5,S7 privacy
    class S6a,S6b,S6c,S6d method
    class S8 serve
    class X1 rule
```

| Stufe | Zone | Aufgabe | Fehlerquelle (TSE) bzw. Bezug |
|---|---|---|---|
| 1 Ingest | A, B | Quelladapter laden Daten in getrennte Rohdatenbereiche | Verarbeitungsfehler |
| 2 Validierung | A, B | Schemaprüfung; Qualitätsindikatoren der Befragung (Speeder, Straightlining, Attention Checks) | Messfehler |
| 3 Harmonisierung | A, B | Abbildung auf das kanonische Datenmodell; Codebuch; Missing-Codes | Verarbeitungsfehler |
| 4 Consent-Gate | C | Filterung nach Einwilligung und Zweck | R2 |
| 5 Pseudonymisierung & Linkage | A, B → C | Pseudonymbildung an der Quelle, Verknüpfung beim Treuhänder, Ausweis der Match-Rate | R1 |
| 6a Missing-Diagnose | C | Missing-Typen, Ausfallquoten je Item, MCAR-Test (Little 1988), Ausfallmuster | Item-Nonresponse |
| 6b Item-Imputation | C | Hot-Deck bzw. MICE, Kennzeichnung jedes imputierten Werts | Item-Nonresponse |
| 6c Gewichtung | C | Raking an Randverteilungen aus dem CRM (Deville & Särndal 1992) | Unit-Nonresponse, Coverage |
| 6d Skalenbildung | C | NPS, CSAT, Reliabilität (Cronbachs α); Zusammenführung multipler Imputationen | Messfehler |
| 7 Geheimhaltung | C | Mindestfallzahl, k-Anonymität, Generalisierung, Unterdrückung | R1, R3 |
| 8 Bereitstellung | D | Sternschema (Kimball & Ross 2013), Semantic Layer, Dashboards | R7 |

Die Verfahren der Stufen 2 und 6a–6d sind im Paket `methods-core` umgesetzt ([README](../services/methods/packages/methods-core/README.md)).

### 7.1 Fehlende Werte

Fehlende Werte werden nach ihrer Ursache unterschieden und im Codebuch gekennzeichnet. Nur ein Teil davon wird imputiert.

| Missing-Typ | Beispiel | Behandlung |
|---|---|---|
| Nicht zutreffend (Filterführung) | Frage wurde per Filter übersprungen | Nie imputieren (strukturell fehlend) |
| „Weiß nicht“ / keine Meinung | Explizite Antwortoption | Eigene Kategorie, standardmäßig nicht imputieren |
| Verweigert / Item-Nonresponse | Frage ohne Antwort übergangen | Imputation |
| Abbruch | Abbruch nach Frage 12 | Imputation nur oberhalb einer Mindestbearbeitungsquote, sonst Unit-Nonresponse |
| Unit-Nonresponse | Eingeladene Person nimmt nicht teil | Gewichtung, keine Imputation |
| Linkage-Ausfall | Kein Treffer im CRM | Kennzeichnen und auf Selektivität prüfen |

**Regeln:**

1. **Klassifikation nach Rubin (1976):** Die Diagnose prüft die Plausibilität von MCAR und dokumentiert die Annahme (MCAR, MAR oder MNAR).
2. **Hilfsvariablen:** In Modus M2 dürfen CRM-Merkmale als Prädiktoren der Imputation dienen. Das macht die MAR-Annahme plausibler und ist ein methodischer Mehrwert der Integration.
3. **Geltungsbereich:** Imputiert wird ausschließlich für Teilnehmende mit gültiger Einwilligung. Eine Massenimputation von Befragungsvariablen auf die gesamte CRM-Grundgesamtheit ist ausgeschlossen, da sie individuelle Einstellungswerte für Nicht-Befragte erzeugen würde (Profiling, Verstoß gegen das Trennungsgebot).
4. **Unsicherheit:** Bei multipler Imputation werden die Ergebnisse in Zone C nach Rubins Regeln (Rubin 1987) zusammengeführt. Zone D erhält nur gepoolte Schätzer mit Konfidenzintervallen.
5. **Kennzeichnung:** Jeder imputierte Wert trägt Flag und Verfahren.

### 7.2 Statistische Geheimhaltung

Das Privacy Gate ist der einzige Ausgang aus Zone C. Es prüft jede Ausgabe gegen konfigurierbare Schwellenwerte:

- **Mindestfallzahl (min-n):** Aggregate mit weniger als *n* Fällen werden unterdrückt.
- **k-Anonymität (Sweeney 2002):** Jede Kombination quasi-identifizierender Merkmale kommt mindestens *k*-mal vor.
- **Generalisierung und Unterdrückung:** Merkmale werden vergröbert (z. B. Altersklassen statt Alter), verbleibende Verstöße unterdrückt.
- **Sekundäre Unterdrückung:** Verhindert die Rückrechnung unterdrückter Zellen über Randsummen (Hundepool et al. 2012).

Der Zielkonflikt zwischen Re-Identifikationsrisiko und analytischem Nutzen wird als R-U-Confidentiality-Map dargestellt (Duncan et al. 2001) und ist Gegenstand der Evaluation.

## 8. Governance

| Baustein | Inhalt |
|---|---|
| Konfiguration | Feldzuordnung je Quelle, Verknüpfungsmodus, Schwellenwerte, Imputationsverfahren – versioniert je Mandant |
| Metadaten & Codebuch | Variablen, Skalen, Missing-Codes, Imputations-Flags in Anlehnung an DDI |
| Einwilligungsregister | Einwilligungen mit Version des Einwilligungstexts, Zweck und Zeitpunkt; Widerrufe |
| Lineage & Audit-Log | Wer hat wann welchen Lauf mit welcher Konfiguration ausgelöst; welche Daten sind in welche Ausgabe eingeflossen |
| Aufbewahrung & Löschung | Löschfristen je Zone; Umsetzung von Betroffenenanfragen; Widerruf entfernt Daten vor dem nächsten Lauf |

## 9. Instanziierung im Prototyp

Der Prototyp simuliert die Referenzarchitektur als mandantenfähige SaaS-Plattform mit grafischer Oberfläche.

### 9.1 Mandanten und Rollen

Jedes Unternehmen ist ein **Mandant**. Der Prototyp enthält zwei fiktive Mandanten mit unterschiedlichen Quellsystemen (Stadtwerke Musterstadt, Online-Shop GmbH) und belegt damit R5.

Jede Zone entspricht einer **Rolle** mit eigener Sicht:

| Rolle | Zone | Sicht |
|---|---|---|
| Unternehmen (Datenlieferant) | A | Datenquellen, Feldzuordnung, Kennzeichnung personenbezogener Felder |
| Marktforschung | B | Befragungen, Einwilligungstexte, Rücklauf, Qualitätsindikatoren |
| Treuhänder | C | Einwilligungsregister, Match-Rate, Audit-Log, Betroffenenanfragen |
| BI-Analyse | D | Auswertungen ausschließlich auf Aggregatebene |

### 9.2 Komponenten

```mermaid
flowchart LR
    W["Web-Frontend<br/>React"] --> P["Plattform-Service<br/>Spring Boot"]
    P -->|"Stufen 6–7"| M["Methoden-Service<br/>Python, zustandslos"]
    P --> DB[("PostgreSQL<br/>Control Plane +<br/>Schema je Zone und Mandant")]
    S["Simulator<br/>Python"] -.->|"erzeugt Quelldaten"| DB
    E["Evaluation<br/>Python"] -.->|"nutzt methods-core"| M
```

| Komponente | Technologie | Verantwortung |
|---|---|---|
| Web-Frontend | React, TypeScript | Darstellung, Rollenansichten; keine Fachlogik |
| Plattform-Service | Java, Spring Boot (Modulith, Batch, Security) | Mandanten, Rollen, Einwilligungen, Audit, Orchestrierung der Pipeline, Stufen 1–5 und 8 |
| Methoden-Service | Python, FastAPI | Stufen 6–7; zustandslos, ohne Datenbankzugriff |
| Datenbank | PostgreSQL | Control Plane; Data Plane mit einem Schema je Zone und Mandant und einer Datenbankrolle je Zone (Details in [DATENBANK.md](DATENBANK.md)) |
| Simulator | Python | Simuliert die Umgebung (Quellsysteme, Befragte); nicht Teil des Produkts |
| Evaluation | Python | Simulationsexperiment; nutzt dasselbe Paket `methods-core` wie der Methoden-Service |

Zwei Entscheidungen sind für die Argumentation zentral:

- **Zustandsloser Methoden-Service:** Er erhält Daten vom Plattform-Service und gibt Ergebnisse zurück, besitzt aber keine Datenbankzugänge. Das verkleinert die Angriffsfläche und erlaubt horizontale Skalierung.
- **Evaluierter Code ist ausgelieferter Code:** Experiment und Produkt verwenden dieselbe Methodenbibliothek. Die Evaluation misst damit genau das Verhalten der Plattform.

### 9.3 Simulierte Aspekte

| Realität | Prototyp |
|---|---|
| Zonen gehören zu getrennten Organisationen mit eigener Infrastruktur | Logische Trennung über Schemas, Datenbankrollen und Dienste in einer Installation |
| Anbindung realer Quellsysteme | Datei-Upload bzw. simulierte Schnittstellen |
| Reale Kund:innen und Befragte | Synthetische Daten mit bekannter Ground Truth |
| Betrieb als SaaS mit Plattform-Service und Datenbank | Statische Auslieferung (GitHub Pages bzw. offline): Der Demo-Export führt die Pipeline (Stufen 1–8) mit dem echten `methods-core` aus und schreibt je Mandant und Konfiguration (M1/M2 × k ∈ {3, 5, 10}) vorberechnete Läufe als JSON; die Oberfläche schaltet nur zwischen ihnen um. Schema-Validierung und R1-Prüfung brechen den Export bei Verstößen ab ([demo-export](../services/methods/packages/demo-export/README.md)) |

## 10. Zuordnungsmatrix

| Anforderung | Prinzip | Komponente | Nachweis |
|---|---|---|---|
| R1 Anonymität | P1, P3, P4 | Pseudonymisierung (Stufe 5), Privacy Gate (Stufe 7) | Automatisierte Prüfung: keine personenbezogenen Spalten und keine Zelle unter min-n in Zone D; Re-Identifikationsrate im Experiment |
| R2 Einwilligung | P1 | Consent-Gate (Stufe 4), Einwilligungsregister | Prüfung: keine verknüpften Datensätze ohne gültige Einwilligung |
| R3 Trennungsgebot | P2, P3 | Zonenmodell, Datenbankrollen, Imputationsregel | Rechtetest: kein Schreibzugriff aus Zone C/D auf Zone A; keine Befragungsvariablen für Nicht-Teilnehmende |
| R4 Methodische Qualität | P4 | Stufen 2, 6a–6d | Bias, RMSE und Konfidenzintervall-Abdeckung gegenüber der Ground Truth |
| R5 Unternehmensunabhängigkeit | P5 | Kanonisches Datenmodell, Adapter, Konfiguration | Zwei Mandanten mit unterschiedlichen Quellschemas ohne Codeänderung |
| R6 Skalierbarkeit | P5 | Zustandsloser Methoden-Service, schema-basierte Mandantentrennung | Argumentativ; Laufzeitmessung bei steigender Fallzahl |
| R7 Nachvollziehbarkeit | P6 | Audit-Log, Lineage, Codebuch, versionierte Konfiguration | Jeder Lauf ist mit Konfiguration und Seed reproduzierbar |

## 11. Abgrenzungen und offene Punkte

- **Nicht im Umfang:** Befragungsgestaltung (Fragebogendesign, Stichprobenziehung im Detail), rechtliche Einzelfallprüfung, produktive Anbindung realer Quellsysteme.
- **Bewusste Vereinfachung:** Die Zonen sind im Prototyp logisch, nicht organisatorisch getrennt.
- **Offen:** Genaue Faktoren und Stufen des Simulationsexperiments (Issue #5); Bloom-Filter-Linkage und Synthetisierung (M3) als spätere Ausbaustufe.

## 12. Literatur

> Arbeitsliste – Angaben vor Verwendung in der Hausarbeit anhand der Originalquellen prüfen.

- ADM, ASI, BVM & DGOF: *Erklärung für das Gebiet der Bundesrepublik Deutschland zum ICC/ESOMAR Internationalen Kodex für die Markt-, Meinungs- und Sozialforschung und Datenanalytik.*
- Cloutier, R., Muller, G., Verma, D., Nilchiani, R., Hole, E. & Bone, M. (2010): The Concept of Reference Architectures. *Systems Engineering*, 13(1), 14–27.
- DDI Alliance: *Data Documentation Initiative* (Metadatenstandard).
- Deville, J.-C. & Särndal, C.-E. (1992): Calibration Estimators in Survey Sampling. *Journal of the American Statistical Association*, 87(418), 376–382.
- Duncan, G. T., Keller-McNulty, S. A. & Stokes, S. L. (2001): *Disclosure Risk vs. Data Utility: The R-U Confidentiality Map.* Technical Report, National Institute of Statistical Sciences.
- Fettke, P. & Loos, P. (Hrsg.) (2007): *Reference Modeling for Business Systems Analysis.* Idea Group.
- Gregor, S. & Hevner, A. R. (2013): Positioning and Presenting Design Science Research for Maximum Impact. *MIS Quarterly*, 37(2), 337–355.
- Groves, R. M., Fowler, F. J., Couper, M. P., Lepkowski, J. M., Singer, E. & Tourangeau, R. (2009): *Survey Methodology.* 2. Aufl., Wiley.
- Groves, R. M. & Lyberg, L. (2010): Total Survey Error: Past, Present, and Future. *Public Opinion Quarterly*, 74(5), 849–879.
- Hevner, A. R., March, S. T., Park, J. & Ram, S. (2004): Design Science in Information Systems Research. *MIS Quarterly*, 28(1), 75–105.
- Hundepool, A. et al. (2012): *Statistical Disclosure Control.* Wiley.
- ICC/ESOMAR (2016): *International Code on Market, Opinion and Social Research and Data Analytics.*
- Kimball, R. & Ross, M. (2013): *The Data Warehouse Toolkit.* 3. Aufl., Wiley.
- Little, R. J. A. (1988): A Test of Missing Completely at Random for Multivariate Data with Missing Values. *Journal of the American Statistical Association*, 83(404), 1198–1202.
- March, S. T. & Smith, G. F. (1995): Design and Natural Science Research on Information Technology. *Decision Support Systems*, 15(4), 251–266.
- Peffers, K., Tuunanen, T., Rothenberger, M. A. & Chatterjee, S. (2007): A Design Science Research Methodology for Information Systems Research. *Journal of Management Information Systems*, 24(3), 45–77.
- Pommerening, K., Drepper, J., Helbing, K. & Ganslandt, T. (2014): *Leitfaden zum Datenschutz in medizinischen Forschungsprojekten.* TMF-Schriftenreihe, MWV.
- Reiter, J. P. (2005): Releasing Multiply Imputed, Synthetic Public Use Microdata. *Journal of the Royal Statistical Society: Series A*, 168(1), 185–205.
- Rubin, D. B. (1976): Inference and Missing Data. *Biometrika*, 63(3), 581–592.
- Rubin, D. B. (1987): *Multiple Imputation for Nonresponse in Surveys.* Wiley.
- Rubin, D. B. (1993): Statistical Disclosure Limitation. *Journal of Official Statistics*, 9(2), 461–468.
- Schnell, R., Bachteler, T. & Reiher, J. (2009): Privacy-preserving Record Linkage Using Bloom Filters. *BMC Medical Informatics and Decision Making*, 9, 41.
- Sweeney, L. (2002): k-Anonymity: A Model for Protecting Privacy. *International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems*, 10(5), 557–570.
- Verordnung (EU) 2016/679 (Datenschutz-Grundverordnung, DSGVO).
