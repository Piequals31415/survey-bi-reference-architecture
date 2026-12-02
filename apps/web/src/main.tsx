import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './design/tokens.css';
import './design/base.css';
import './design/components.css';
import './app/layout.css';
import './charts/charts.css';
import './views/views.css';
import './guide/guide.css';
import './connect/connect.css';
import { App } from './App';
import { demoData } from './data/demoData';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App data={demoData} />
  </StrictMode>,
);
