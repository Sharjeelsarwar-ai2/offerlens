import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import { ErrorBoundary } from './ErrorBoundary';
import { AuthProvider } from './auth/AuthProvider';
import { initAppCheckEarly } from './ai/engine';

// Warm App Check at startup (28 Nov 2026): the reCAPTCHA widget
// is ready before the first AI call, so the first run does not hit
// a stale-token 401. Non-blocking; a warm-up failure is ignored.
initAppCheckEarly();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary
          fallback={
            <div className="mx-auto max-w-3xl px-4 py-16 text-center">
              <h1 className="text-2xl font-semibold">Something went wrong.</h1>
              <p className="mt-2 text-muted">Reload the page to try again. Nothing was sent anywhere.</p>
            </div>
          }
        >
          <App />
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
