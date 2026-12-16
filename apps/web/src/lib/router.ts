import { useCallback, useSyncExternalStore } from 'react';

// Minimal hash router: "#/zone/c?t=online_shop&m=M2&k=5". Hash routing keeps the app working
// on GitHub Pages sub-paths and via file:// without server rewrites.

export interface Location {
  path: string;
  params: URLSearchParams;
}

export function parseHash(hash: string): Location {
  const raw = hash.replace(/^#/, '') || '/';
  const [pathPart, query = ''] = raw.split('?');
  const path = '/' + pathPart.replace(/^\/+/, '').replace(/\/+$/, '');
  return { path, params: new URLSearchParams(query) };
}

export function buildHash(path: string, params: URLSearchParams): string {
  const q = params.toString();
  return `#${path}${q ? `?${q}` : ''}`;
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

const getHash = () => window.location.hash;

export function useLocation() {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  const location = parseHash(hash);

  const navigate = useCallback((path: string, patch?: Record<string, string | null>) => {
    const current = parseHash(window.location.hash);
    const params = new URLSearchParams(current.params);
    for (const [key, value] of Object.entries(patch ?? {})) {
      if (value == null) params.delete(key);
      else params.set(key, value);
    }
    const next = buildHash(path, params);
    if (next !== window.location.hash) window.location.hash = next;
  }, []);

  return { ...location, navigate };
}

/** Query keys that belong to a single view and are not carried over to other links. */
const VIEW_LOCAL_PARAMS = ['tab', 'quelle'];

/**
 * Link target that keeps the current query (tenant, mode, k). `path` may carry its own query
 * (e.g. "/zone/c?tab=linkage"); those keys override the current ones. View-local keys such as
 * `tab` are only kept when the target sets them, so they never leak into other views.
 */
export function hrefFor(path: string, params: URLSearchParams) {
  const [pathPart, query = ''] = path.split('?');
  const merged = new URLSearchParams(params);
  for (const key of VIEW_LOCAL_PARAMS) merged.delete(key);
  for (const [key, value] of new URLSearchParams(query)) merged.set(key, value);
  return buildHash(pathPart, merged);
}
