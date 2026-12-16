import { useId, type KeyboardEvent, type ReactNode } from 'react';

/** Short explanations for the tooltips; one sentence each. */
export const GLOSSARY = {
  bias: {
    term: 'Verzerrung',
    text: 'Wie weit das Ergebnis im Mittel aller Wiederholungen neben der Wahrheit liegt.',
  },
  imputation: {
    term: 'Imputation',
    text: 'Fehlende Antworten werden geschätzt und aufgefüllt.',
  },
  raking: {
    term: 'Gewichtung (Raking)',
    text: 'Seltene Gruppen zählen stärker, bis Region, Alter usw. zur Grundgesamtheit passen.',
  },
  k: {
    term: 'k-Schwelle',
    text: 'Eine Tabellenzelle erscheint nur, wenn mindestens k Personen darin stecken.',
  },
  mar: {
    term: 'MAR',
    text: 'Lücken hängen von bekannten Merkmalen ab, z. B. antworten Ältere öfter.',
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
