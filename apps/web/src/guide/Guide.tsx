import { Icon } from '../design/components';
import { GUIDE, type GuideId } from './content';
import { useGuide } from './GuideContext';

/** Explanation that only appears in guide mode. */
export function Guide({ id }: { id: GuideId }) {
  const { on } = useGuide();
  if (!on) return null;
  const g = GUIDE[id];
  return (
    <aside className="guide-note" data-guide={id} aria-label={`Erklärung: ${g.title}`}>
      <span className="guide-note__icon" aria-hidden="true">
        ?
      </span>
      <div>
        <p className="guide-note__title">{g.title}</p>
        <p className="guide-note__text">{g.text}</p>
      </div>
    </aside>
  );
}

export function GuideToggle() {
  const { on, setOn } = useGuide();
  return (
    <button
      type="button"
      className={`btn btn--sm guide-toggle${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={() => setOn(!on)}
      title={on ? 'Guide-Modus ausschalten' : 'Guide-Modus einschalten: Erklärungen einblenden'}
    >
      <Icon name="info" size={16} />
      Guide
    </button>
  );
}
