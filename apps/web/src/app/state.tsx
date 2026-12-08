import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { availableKs, availableModes, findRun, findTenant } from '../data/load';
import type { DemoData, Mode, Run, Tenant } from '../data/types';
import { buildHash, parseHash, useLocation } from '../lib/router';

// The selected tenant, mode and k live in the URL query, so every view is shareable.
interface AppState {
  data: DemoData;
  tenant: Tenant;
  run: Run;
  modes: Mode[];
  ks: number[];
  path: string;
  params: URLSearchParams;
  navigate: (path: string, patch?: Record<string, string | null>) => void;
  setTenant: (id: string) => void;
  setMode: (mode: Mode) => void;
  setK: (k: number) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ data, children }: { data: DemoData; children: ReactNode }) {
  const { path, params, navigate } = useLocation();
  const tenantId = params.get('t') ?? undefined;
  const modeParam = params.get('m') as Mode | null;
  const kParam = params.get('k');

  const value = useMemo<AppState>(() => {
    const tenant = findTenant(data, tenantId);
    const modes = availableModes(tenant);
    const mode = modeParam && modes.includes(modeParam) ? modeParam : modes[0];
    const ks = availableKs(tenant, mode);
    const k = kParam ? Number(kParam) : ks.includes(5) ? 5 : ks[0];
    const run = findRun(tenant, mode, k);
    return {
      data,
      tenant,
      run,
      modes,
      ks,
      path,
      params,
      navigate,
      setTenant: (id) => navigate(path, { t: id }),
      setMode: (m) => navigate(path, { m }),
      setK: (next) => navigate(path, { k: String(next) }),
    };
  }, [data, tenantId, modeParam, kParam, path, params, navigate]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useAppState outside AppStateProvider');
  return value;
}

/** Link target that keeps the current configuration. A query in `target` overrides it. */
export function useHref() {
  const { params } = useAppState();
  return (target: string) => {
    const { path, params: own } = parseHash(target);
    const merged = new URLSearchParams(params);
    own.forEach((value, key) => merged.set(key, value));
    return buildHash(path, merged);
  };
}
