import './base.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
const App = import.meta.env.VITE_APP_MODE === 'public-mystery' ? null : lazy(() => import('./office/Office').then(m => ({ default: m.App })));

const MysteryApp = lazy(() => import('./mystery/ui/MysteryApp'));

/** `/mystery`, `?mystery` or `#mystery` opens Marion Mystery directly (invite links / QR codes). */
function wantsMystery(): boolean {
  const { pathname, search, hash } = window.location;
  return new URLSearchParams(search).get('sandbox') === 'mystery' || pathname.startsWith('/mystery') || new URLSearchParams(search).has('mystery') || hash.startsWith('#mystery');
}

// Offline shell (production only; dev server must stay uncached).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Sandboxed hosts (e.g. an embedded preview) may refuse service workers outright.
    try {
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    } catch {
      /* offline shell unavailable here */
    }
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#070b18' }} />}>
      {!App || wantsMystery() ? <MysteryApp /> : <App />}
    </Suspense>
  </StrictMode>,
);
