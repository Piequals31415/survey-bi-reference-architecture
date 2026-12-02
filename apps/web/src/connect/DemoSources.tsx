import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { readStorage, writeStorage } from '../lib/storage';
import type { DemoSource } from './types';

const KEY = 'survey-bi.demo-sources';

interface DemoSourcesState {
  sources: DemoSource[];
  add: (s: DemoSource) => void;
  remove: (connectorId: string) => void;
}

const Ctx = createContext<DemoSourcesState>({ sources: [], add: () => {}, remove: () => {} });

function load(): DemoSource[] {
  try {
    const parsed: unknown = JSON.parse(readStorage(KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter(
          (s): s is DemoSource =>
            typeof s?.connectorId === 'string' && (s.zone === 'a' || s.zone === 'b'),
        )
      : [];
  } catch {
    return [];
  }
}

/** Sources "connected" in the demo connectors; kept in the browser only. */
export function DemoSourcesProvider({ children }: { children: ReactNode }) {
  const [sources, setSources] = useState<DemoSource[]>(load);
  const persist = useCallback((next: DemoSource[]) => {
    setSources(next);
    writeStorage(KEY, next.length ? JSON.stringify(next) : null);
  }, []);
  const value = useMemo<DemoSourcesState>(
    () => ({
      sources,
      add: (s) => persist([...sources.filter((x) => x.connectorId !== s.connectorId), s]),
      remove: (id) => persist(sources.filter((x) => x.connectorId !== id)),
    }),
    [sources, persist],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemoSources() {
  return useContext(Ctx);
}
