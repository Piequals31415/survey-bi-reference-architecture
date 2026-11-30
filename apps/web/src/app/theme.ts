import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '../lib/storage';

export type ThemePreference = 'system' | 'light' | 'dark';
const KEY = 'survey-bi.theme';

const query = () => window.matchMedia?.('(prefers-color-scheme: dark)');

function subscribeSystem(cb: () => void) {
  const mq = query();
  mq?.addEventListener('change', cb);
  return () => mq?.removeEventListener('change', cb);
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    const stored = readStorage(KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  });
  const systemDark = useSyncExternalStore(
    subscribeSystem,
    () => query()?.matches ?? false,
    () => false,
  );
  const resolved: 'light' | 'dark' =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  const update = useCallback((next: ThemePreference) => {
    setPreference(next);
    writeStorage(KEY, next === 'system' ? null : next);
  }, []);

  return { preference, resolved, setPreference: update };
}
