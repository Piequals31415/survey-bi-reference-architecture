import { LinkButton } from '../design/components';
import { useHref } from '../app/state';

export function NotFound() {
  const href = useHref();
  return (
    <div className="page not-found">
      <h1>Seite nicht gefunden</h1>
      <p className="text-2">Diese Ansicht gibt es nicht.</p>
      <div>
        <LinkButton variant="primary" href={href('/')}>
          Zur Übersicht
        </LinkButton>
      </div>
    </div>
  );
}
