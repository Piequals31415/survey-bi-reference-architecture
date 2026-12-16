// Presentation mode (#43): a guided tour through the app. Each step opens a view and
// highlights the element marked with `data-tour="<target>"`.
export interface TourStep {
  path: string;
  target: string;
  title: string;
  text: string;
}

export const STEPS: TourStep[] = [
  {
    path: '/',
    target: 'shell',
    title: 'Mandant und Modus',
    text: 'Hier wählst du das Unternehmen und den Verknüpfungsmodus (M1 Aggregat, M2 Pseudonym). Alle Seiten zeigen diesen Lauf.',
  },
  {
    path: '/',
    target: 'nav',
    title: 'Navigation',
    text: 'Links findest du die vier Rollen (Zonen A–D), die Verarbeitung und die Demo-Assistenten zum Anbinden neuer Quellen.',
  },
  {
    path: '/',
    target: 'home.arch',
    title: 'Architektur',
    text: 'Jede Fläche ist eine Zone mit eigener Rolle. Daten fließen nur nach rechts: pseudonymisiert zum Treuhänder, als Aggregate in die BI.',
  },
  {
    path: '/',
    target: 'home.tenant',
    title: 'Aktiver Mandant',
    text: 'Eckdaten des gewählten Unternehmens: Kundenstamm, Befragung und Anteil der Fälle, die verknüpft werden dürfen.',
  },
  {
    path: '/',
    target: 'home.modes',
    title: 'Verknüpfungsmodi',
    text: 'Der Modus bestimmt, wie Befragungs- und Unternehmensdaten zusammenkommen.',
  },
  {
    path: '/zone/a',
    target: 'zoneA.kpis',
    title: 'Zone A · Unternehmen',
    text: 'Die Quellsysteme des Unternehmens und wie viele Felder personenbezogen sind.',
  },
  {
    path: '/zone/a',
    target: 'zoneA.fields',
    title: 'Feldzuordnung',
    text: 'Jedes Quellfeld wird einem Standardfeld zugeordnet und eingestuft. Identifikatoren werden gehasht oder bleiben in Zone A.',
  },
  {
    path: '/zone/a',
    target: 'zoneA.hmac',
    title: 'Pseudonym statt Kundennummer',
    text: 'Die Kundennummer wird durch einen schlüsselbasierten Hash ersetzt. Den Schlüssel hat nur der Treuhänder.',
  },
  {
    path: '/zone/b',
    target: 'zoneB.kpis',
    title: 'Zone B · Marktforschung',
    text: 'Feldzeit, Rücklauf, ausgeschlossene Fälle und Einwilligungen der laufenden Befragung.',
  },
  {
    path: '/zone/b',
    target: 'zoneB.funnel',
    title: 'Vom Einladen zur Analyse',
    text: 'Jede Stufe lässt weniger Fälle übrig – am Ende stehen die Fälle, die verknüpft werden dürfen.',
  },
  {
    path: '/zone/b',
    target: 'zoneB.quality',
    title: 'Qualität und Einwilligung',
    text: 'Unaufmerksame Antworten werden markiert und ausgeschlossen. Einwilligungstexte sind versioniert.',
  },
  {
    path: '/zone/c',
    target: 'zoneC.kpis',
    title: 'Zone C · Treuhänder',
    text: 'Der Treuhänder sieht nur Pseudonyme. Hier steht, was er im aktuellen Lauf verarbeitet hat.',
  },
  {
    path: '/zone/c',
    target: 'zoneC.tabs',
    title: 'Arbeitsschritte',
    text: 'Einwilligungen prüfen, verknüpfen, fehlende Antworten ergänzen, gewichten und alles protokollieren.',
  },
  {
    path: '/zone/d',
    target: 'zoneD.kpis',
    title: 'Zone D · BI-Analyse',
    text: 'Gesamtwerte mit 95-%-Intervall: Der wahre Wert liegt mit hoher Sicherheit in diesem Bereich.',
  },
  {
    path: '/zone/d',
    target: 'zoneD.heat',
    title: 'Heatmap',
    text: 'Mittelwert je Kombination. Schraffierte Zellen sind unterdrückt – zu wenige Fälle oder Schutz vor Rückrechnung.',
  },
  {
    path: '/zone/d',
    target: 'zoneD.ci',
    title: 'Schätzer',
    text: 'Punkt = Schätzung, Linie = Unsicherheit. Unterdrückte Zellen erscheinen ohne Wert.',
  },
  {
    path: '/zone/d',
    target: 'zoneD.detail',
    title: 'Feinere Aufteilung',
    text: 'Je feiner die Aufteilung, desto mehr Zellen fallen unter k und werden unterdrückt.',
  },
  {
    path: '/zone/d',
    target: 'zone.notVisible',
    title: 'Gesperrt, nicht versteckt',
    text: 'Diese Daten erreichen die Rolle nie: Die Datenbankrechte der Zone verhindern den Zugriff.',
  },
  {
    path: '/pipeline',
    target: 'pipeline.steps',
    title: 'Pipeline',
    text: 'Alle Stufen eines Laufs, gruppiert nach Aufgabe. Die Farbe zeigt die Zone.',
  },
  {
    path: '/pipeline',
    target: 'pipeline.detail',
    title: 'Details einer Stufe',
    text: 'Eingang und Ausgang zählen Zeilen, das Protokoll listet, was passiert ist. Gleiche Konfiguration und gleicher Seed ergeben dasselbe Ergebnis.',
  },
  {
    path: '/gate',
    target: 'gate.kpis',
    title: 'Privacy Gate',
    text: 'Zellen mit weniger als k Fällen werden nicht veröffentlicht; bei Bedarf wird eine zweite unterdrückt.',
  },
  {
    path: '/gate',
    target: 'gate.compare',
    title: 'k ausprobieren',
    text: 'Hier stellst du die Mindestfallzahl k ein: größer ist sicherer, lässt aber mehr Lücken.',
  },
  {
    path: '/evaluation',
    target: 'eval.blockA',
    title: 'Stimmen die Ergebnisse?',
    text: 'Viele Wiederholungen mit bekannter Wahrheit, auf echten Daten oder im Simulator: Wie weit liegt jedes Verfahren im Mittel daneben? Kürzere Balken sind besser.',
  },
  {
    path: '/evaluation',
    target: 'eval.blockB',
    title: 'Schützt die Plattform?',
    text: 'Wie oft ein Angreifer mit und ohne Privacy Gate die Antwort einer Person ablesen könnte. 0 % heißt: niemand enttarnt.',
  },
  {
    path: '/connect/erp',
    target: 'connect.wizard',
    title: 'Neue Quelle anbinden (Demo)',
    text: 'System wählen, Zugang eintragen, Feldzuordnung prüfen, verbinden. Es wird nichts kontaktiert; die Quelle erscheint nur in der Architektur.',
  },
];
