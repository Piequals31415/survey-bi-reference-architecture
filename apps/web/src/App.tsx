import { useEffect, type ReactElement } from 'react';
import { Layout } from './app/Layout';
import { AppStateProvider, useAppState } from './app/state';
import { NAV } from './app/routes';
import { useTheme } from './app/theme';
import { GuideProvider } from './guide/GuideContext';
import { DemoSourcesProvider } from './connect/DemoSources';
import type { DemoData } from './data/types';
import { ConnectErp } from './views/ConnectErp';
import { ConnectSurvey } from './views/ConnectSurvey';
import { Evaluation } from './views/Evaluation';
import { Gate } from './views/Gate';
import { Home } from './views/Home';
import { NotFound } from './views/NotFound';
import { Pipeline } from './views/Pipeline';
import { ZoneA } from './views/ZoneA';
import { ZoneB } from './views/ZoneB';
import { ZoneC } from './views/ZoneC';
import { ZoneD } from './views/ZoneD';

const ROUTES: Record<string, () => ReactElement> = {
  '/': Home,
  '/zone/a': ZoneA,
  '/zone/b': ZoneB,
  '/zone/c': ZoneC,
  '/zone/d': ZoneD,
  '/pipeline': Pipeline,
  '/gate': Gate,
  '/evaluation': Evaluation,
  '/connect/erp': ConnectErp,
  '/connect/survey': ConnectSurvey,
};

function Routes() {
  const { path } = useAppState();
  const View = ROUTES[path] ?? NotFound;

  useEffect(() => {
    const item = NAV.find((n) => n.path === path);
    document.title = item && item.path !== '/' ? `${item.label} · Survey-BI` : 'Survey-BI';
    window.scrollTo({ top: 0 });
  }, [path]);

  return <View />;
}

export function App({ data }: { data: DemoData }) {
  const theme = useTheme();
  return (
    <AppStateProvider data={data}>
      <GuideProvider>
        <DemoSourcesProvider>
          <Layout theme={theme.preference} onTheme={theme.setPreference}>
            <Routes />
          </Layout>
        </DemoSourcesProvider>
      </GuideProvider>
    </AppStateProvider>
  );
}
