import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { readStorage, writeStorage } from '../lib/storage';

const KEY = 'survey-bi.guide';

interface GuideState {
  on: boolean;
  setOn: (on: boolean) => void;
}

const Ctx = createContext<GuideState>({ on: false, setOn: () => {} });

/** Guide mode is off by default and remembered per browser. */
export function GuideProvider({ children }: { children: ReactNode }) {
  const [on, setState] = useState(() => readStorage(KEY) === 'on');
  const setOn = useCallback((next: boolean) => {
    setState(next);
    writeStorage(KEY, next ? 'on' : null);
  }, []);
  const value = useMemo(() => ({ on, setOn }), [on, setOn]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGuide() {
  return useContext(Ctx);
}
