import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Icon } from '../design/components';
import { useAppState } from '../app/state';
import { STEPS } from './steps';
import { prefersTop, SETTLE_MS } from './placement';

interface TourState {
  /** Index of the current step, or null when the tour is not running. */
  step: number | null;
  start: () => void;
  go: (index: number) => void;
  stop: () => void;
}

const Ctx = createContext<TourState>({ step: null, start: () => {}, go: () => {}, stop: () => {} });

export function TourProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<number | null>(null);
  const go = useCallback((i: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, i))), []);
  const start = useCallback(() => setStep(0), []);
  const stop = useCallback(() => setStep(null), []);
  const value = useMemo(() => ({ step, start, go, stop }), [step, start, go, stop]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {step != null && <TourPanel />}
    </Ctx.Provider>
  );
}

export function useTour() {
  return useContext(Ctx);
}

function TourPanel() {
  const { step, go, stop } = useTour();
  const { path, navigate } = useAppState();
  const panel = useRef<HTMLDivElement>(null);
  // Distance of the panel to the lower viewport edge while docked there.
  const bottomGap = useRef(0);
  // Offset from the top while the panel is docked there, null while docked at the bottom.
  const [top, setTop] = useState<number | null>(null);
  const i = step ?? 0;
  const s = STEPS[i];
  const last = i === STEPS.length - 1;

  // Open the step's view.
  useEffect(() => {
    if (path !== s.path) navigate(s.path);
  }, [path, s.path, navigate]);

  // Highlight the target once the view is rendered and keep the panel off it.
  useEffect(() => {
    if (path !== s.path) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`);
    const box = panel.current;
    if (!el || !box) return;
    el.classList.add('tour-target');

    const topbarHeight = () => document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0;
    const measureGap = () => {
      if (!box.classList.contains('tour--top'))
        bottomGap.current = window.innerHeight - box.getBoundingClientRect().bottom;
    };

    // Center the target in the space between top bar and panel; show the start of
    // targets that are too tall for it.
    measureGap();
    const above = topbarHeight() + 8;
    const below = box.offsetHeight + bottomGap.current + 8;
    const fits = el.offsetHeight + above + below <= window.innerHeight;
    el.style.scrollMarginTop = `${above}px`;
    el.style.scrollMarginBottom = `${below}px`;
    el.scrollIntoView?.({ block: fits ? 'center' : 'start', behavior: 'smooth' });
    el.style.scrollMarginTop = '';
    el.style.scrollMarginBottom = '';

    // The page may not scroll far enough, so check where the target ended up.
    const place = () => {
      measureGap();
      const header = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
      const offset = Math.max(0, header) + 12;
      const { left, right } = box.getBoundingClientRect();
      const size = { left, right, height: box.offsetHeight };
      const flip = prefersTop(
        el.getBoundingClientRect(),
        size,
        window.innerHeight,
        bottomGap.current,
        offset,
      );
      setTop(flip ? offset : null);
    };
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(place, SETTLE_MS);
    };
    schedule();
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      el.classList.remove('tour-target');
    };
  }, [path, s.path, s.target]);

  useEffect(() => {
    panel.current?.focus();
  }, [i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stop();
      else if (e.key === 'ArrowRight' && !isField(e.target)) go(i + 1);
      else if (e.key === 'ArrowLeft' && !isField(e.target)) go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, go, stop]);

  return (
    <div
      ref={panel}
      className={`tour${top != null ? ' tour--top' : ''}`}
      style={top != null ? { top } : undefined}
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-title"
      tabIndex={-1}
    >
      <div className="tour__head">
        <span className="tour__count">
          Schritt {i + 1} von {STEPS.length}
        </span>
        <button
          type="button"
          className="btn btn--ghost btn--sm tour__close"
          onClick={stop}
          aria-label="Präsentation beenden"
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="tour__steps">
        <div
          className="tour__progress"
          role="progressbar"
          aria-label="Fortschritt"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={i + 1}
        >
          <span style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="tour__dots" role="group" aria-label="Zu Schritt springen">
          {STEPS.map((step, n) => (
            <button
              key={step.target}
              type="button"
              className={`tour__dot${n < i ? ' is-done' : ''}`}
              aria-label={`Schritt ${n + 1}: ${step.title}`}
              aria-current={n === i ? 'step' : undefined}
              title={`${n + 1}. ${step.title}`}
              onClick={() => go(n)}
            />
          ))}
        </div>
      </div>
      <p id="tour-title" className="tour__title">
        {s.title}
      </p>
      <p className="tour__text" aria-live="polite">
        {s.text}
      </p>
      <div className="tour__actions">
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => go(i - 1)}
          disabled={i === 0}
        >
          <Icon name="arrowLeft" size={16} />
          Zurück
        </button>
        {last ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={stop}>
            Beenden
          </button>
        ) : (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => go(i + 1)}>
            Weiter
            <Icon name="arrowRight" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

function isField(t: EventTarget | null) {
  return t instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
}

export function TourButton() {
  const { step, start, stop } = useTour();
  const on = step != null;
  return (
    <button
      type="button"
      className={`btn btn--sm tour-toggle${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={on ? stop : start}
      title={on ? 'Präsentation beenden' : 'Präsentation starten: geführte Tour durch die Demo'}
    >
      <Icon name="play" size={16} />
      <span className="tour-toggle__label">Präsentation</span>
    </button>
  );
}
