// Explanations shown only in guide mode (#27). The default view stays short (#26).
export const GUIDE = {
  shell: {
    title: 'So funktioniert die Demo',
    text: 'Oben wählst du Mandant und Verknüpfungsmodus (M1 Aggregat, M2 Pseudonym), die Mindestfallzahl k auf der Seite Privacy Gate – alle Seiten zeigen diesen Lauf. Links findest du die vier Rollen (Zonen A–D) und die Verarbeitung.',
  },
  'home.arch': {
    title: 'Architektur',
    text: 'Jede Fläche ist eine Zone mit eigener Rolle. Daten fließen nur nach rechts: pseudonymisiert zum Treuhänder, als Aggregate in die BI. Ein Klick auf eine Zone öffnet ihre Sicht.',
  },
  'home.tenant': {
    title: 'Aktiver Mandant',
    text: 'Eckdaten des gewählten Unternehmens: Größe des Kundenstamms, Befragung und Anteil der Fälle, die verknüpft werden dürfen.',
  },
  'home.modes': {
    title: 'Verknüpfungsmodi',
    text: 'Der Modus bestimmt, wie Befragungs- und Unternehmensdaten zusammenkommen. Wechseln kannst du ihn oben in der Kopfzeile.',
  },
  'zone.notVisible': {
    title: 'Gesperrt, nicht versteckt',
    text: 'Diese Daten erreichen die Rolle nie: Die Datenbankrechte der Zone verhindern den Zugriff.',
  },
  'zoneA.kpis': {
    title: 'Unternehmensdaten',
    text: 'Die Quellsysteme des Unternehmens und wie viele Felder personenbezogen sind.',
  },
  'zoneA.fields': {
    title: 'Feldzuordnung',
    text: 'Jedes Quellfeld wird einem Standardfeld zugeordnet und eingestuft. Identifikatoren werden gehasht oder bleiben in Zone A, Merkmale werden exportiert.',
  },
  'zoneA.hmac': {
    title: 'Pseudonym statt Kundennummer',
    text: 'Die Kundennummer wird durch einen schlüsselbasierten Hash ersetzt. Den Schlüssel hat nur der Treuhänder, deshalb kann das Unternehmen Antworten nicht zuordnen.',
  },
  'zoneB.kpis': {
    title: 'Befragung',
    text: 'Feldzeit, Rücklauf, ausgeschlossene Fälle und Einwilligungen der laufenden Befragung.',
  },
  'zoneB.funnel': {
    title: 'Vom Einladen zur Analyse',
    text: 'Jede Stufe lässt weniger Fälle übrig – am Ende stehen die Fälle, die verknüpft werden dürfen.',
  },
  'zoneB.quality': {
    title: 'Qualität und Einwilligung',
    text: 'Unaufmerksame Antworten (zu schnell, immer dieselbe Antwort) werden markiert und ausgeschlossen. Einwilligungstexte sind versioniert.',
  },
  'zoneC.kpis': {
    title: 'Treuhänder',
    text: 'Der Treuhänder sieht nur Pseudonyme. Hier steht, was er im aktuellen Lauf verarbeitet hat.',
  },
  'zoneC.tabs': {
    title: 'Arbeitsschritte',
    text: 'Die Reiter folgen dem Ablauf: Einwilligungen prüfen, verknüpfen, fehlende Antworten analysieren und ergänzen, gewichten und alles protokollieren.',
  },
  'zoneD.kpis': {
    title: 'Ergebnisse',
    text: 'Gesamtwerte mit 95-%-Intervall: Der wahre Wert liegt mit hoher Sicherheit in diesem Bereich.',
  },
  'zoneD.heat': {
    title: 'Heatmap',
    text: 'Mittelwert je Kombination. Schraffierte Zellen sind unterdrückt – zu wenige Fälle (✕) oder Schutz vor Rückrechnung über Summen (◇).',
  },
  'zoneD.ci': {
    title: 'Schätzer',
    text: 'Punkt = Schätzung, Linie = Unsicherheit. Unterdrückte Zellen erscheinen ohne Wert.',
  },
  'zoneD.detail': {
    title: 'Feinere Aufteilung',
    text: 'Je feiner die Aufteilung, desto mehr Zellen fallen unter k und werden unterdrückt.',
  },
  'pipeline.steps': {
    title: 'Stufen',
    text: 'Alle Stufen eines Laufs, gruppiert nach Aufgabe. Die Farbe zeigt die Zone. Ein Klick öffnet die Details.',
  },
  'pipeline.detail': {
    title: 'Details einer Stufe',
    text: 'Eingang und Ausgang zählen Zeilen, das Protokoll listet, was passiert ist, die Lineage zeigt die beteiligten Tabellen. Gleiche Konfiguration und gleicher Seed ergeben dasselbe Ergebnis.',
  },
  'gate.kpis': {
    title: 'Mindestfallzahl k',
    text: 'Zellen mit weniger als k Fällen werden nicht veröffentlicht. Damit sich keine Zelle über Zeilen- oder Spaltensummen zurückrechnen lässt, wird bei Bedarf eine zweite unterdrückt.',
  },
  'gate.compare': {
    title: 'Vorher – nachher',
    text: 'Links die interne Tabelle, rechts das, was Zone D erhält. Probiere ein anderes k: größer ist sicherer, lässt aber mehr Lücken.',
  },
  'connect.wizard': {
    title: 'Neue Quelle anbinden (Demo)',
    text: 'Vorschau, wie eine neue Quelle angebunden würde: System wählen, Zugang eintragen, Feldzuordnung prüfen, verbinden. Es wird nichts kontaktiert; die Quelle erscheint nur in der Architektur dieser Demo.',
  },
  'eval.blockA': {
    title: 'Schätzgüte',
    text: 'Simulierte Wiederholungen mit bekannter Wahrheit: Wie weit liegen die Verfahren daneben (Bias), und wie oft enthält das Intervall den wahren Wert (Abdeckung)?',
  },
  'eval.blockB': {
    title: 'Geheimhaltung',
    text: 'Wie viele Zellen das Gate unterdrückt und wie oft ein Angreifer mit und ohne Gate eine Person aufdecken könnte.',
  },
} as const satisfies Record<string, { title: string; text: string }>;

export type GuideId = keyof typeof GUIDE;
