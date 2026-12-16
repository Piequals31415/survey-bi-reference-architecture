import { useId, type KeyboardEvent, type ReactNode } from 'react';

export const GLOSSARY = {
  bias: {
    term: 'Verzerrung',
    text: 'Wie weit das Ergebnis im Mittel über alle Wiederholungen neben der Wahrheit liegt. 0 heißt: Es trifft im Mittel genau.',
  },
  imputation: {
    term: 'Imputation',
    text: 'Fehlende Antworten werden geschätzt und aufgefüllt. Hot-Deck übernimmt die Antwort einer ähnlichen Person, MICE schätzt sie mehrmals aus den übrigen Angaben.',
  },
  raking: {
    term: 'Gewichtung (Raking)',
    text: 'Gruppen, die unter den Teilnehmenden zu selten sind, zählen stärker – bis Region, Alter usw. wieder zur Grundgesamtheit passen.',
  },
  k: {
    term: 'k-Schwelle',
    text: 'Eine Tabellenzelle wird nur veröffentlicht, wenn mindestens k Personen darin stecken. Kleinere Zellen blendet das Privacy Gate aus.',
  },
  mcar: {
    term: 'MCAR',
    text: 'Völlig zufällige Lücken: Wer fehlt, unterscheidet sich nicht von den anderen.',
  },
  mar: {
    term: 'MAR',
    text: 'Lücken hängen von bekannten Merkmalen ab, z. B. antworten Ältere öfter. Mit diesen Merkmalen lässt sich das ausgleichen.',
  },
  mnar: {
    term: 'MNAR',
    text: 'Lücken hängen von der Antwort selbst ab, z. B. antworten Unzufriedene seltener. Das lässt sich kaum ausgleichen.',
  },
  cc: {
    term: 'CC',
    text: 'Complete Case: Nur vollständige Antworten werden ausgewertet, Lücken werden weggelassen.',
  },
  crm: {
    term: 'CRM-Merkmale',
    text: 'Genaue Angaben aus den Unternehmensdaten, z. B. Alter oder Einkommen. Nur nutzbar, wenn die Person der Verknüpfung zugestimmt hat (Modus M2).',
  },
  disclosure: {
    term: 'Enttarnung',
    text: 'Ein Angreifer kennt Merkmale wie Region und Altersgruppe und liest aus den veröffentlichten Tabellen die genaue Antwort einer Person ab.',
  },
} as const;

export type GlossaryId = keyof typeof GLOSSARY;

/** Inline term with its explanation on hover, keyboard focus or tap. */
export function Term({ id, children }: { id: GlossaryId; children?: ReactNode }) {
  const tipId = useId();
  const entry = GLOSSARY[id];
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') e.currentTarget.blur();
  };
  return (
    <span className="term">
      <button type="button" className="term__trigger" aria-describedby={tipId} onKeyDown={onKey}>
        {children ?? entry.term}
      </button>
      <span role="tooltip" id={tipId} className="term__tip">
        <strong>{entry.term}:</strong> {entry.text}
      </span>
    </span>
  );
}

/** All terms as a definition list (also readable without hovering). */
export function GlossaryList() {
  return (
    <dl className="glossary">
      {Object.entries(GLOSSARY).map(([id, e]) => (
        <div key={id} className="glossary__entry">
          <dt>{e.term}</dt>
          <dd>{e.text}</dd>
        </div>
      ))}
    </dl>
  );
}
