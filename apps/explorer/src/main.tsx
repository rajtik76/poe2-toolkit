import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { browserFetchers } from './data/treeBundle';
import './ui/tokens.css';
import './ui/ui.css';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App base={`${import.meta.env.BASE_URL}data/tree`} fetchers={browserFetchers} />
  </StrictMode>,
);
