import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './backend/ErrorBoundary';
import { PitStopBackendProvider } from './backend/PitStopBackend';

const root = createRoot(document.getElementById('root')!);

if (import.meta.env.DEV && window.location.pathname.startsWith('/dev/handoff')) {
  void import('./dev/HandoffApp').then(({ default: HandoffApp }) => {
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <HandoffApp />
        </ErrorBoundary>
      </StrictMode>,
    );
  });
} else {
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <PitStopBackendProvider>
          <App />
        </PitStopBackendProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
