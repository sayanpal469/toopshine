import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/manrope';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/caveat-brush';
import './styles/index.css';
import App from './App';
import { hydrateCatalog } from './data/remote';

// Live catalogue first (falls back to the bundled one if the API is unreachable), then render.
hydrateCatalog().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
});
