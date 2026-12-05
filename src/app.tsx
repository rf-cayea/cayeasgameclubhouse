import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { createRouter, ErrorComponent, RouterProvider } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { parseClubhouseSearch } from './lib/router-search';
import './styles.css';
import './styles/neon-clubhouse.css';
import './styles/app-flow.css';
import './styles/reward-cinema.css';
import './styles/experience.css';
import { BrandLoading } from './components/CompanyBrand';

function RouteLoadError({ error }: { error: unknown }) {
  const staleAssets = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css|loading chunk .* failed/i.test(error instanceof Error ? error.message : String(error));

  useEffect(() => {
    if (!staleAssets) return;
    try {
      const key = 'clubhouse-reloaded-build';
      if (sessionStorage.getItem(key) === import.meta.url) return;
      sessionStorage.setItem(key, import.meta.url);
      window.location.reload();
    } catch { /* The reload button also works when session storage is unavailable. */ }
  }, [staleAssets]);

  return staleAssets ? <main className="mx-auto max-w-lg p-8">
    <p>The Clubhouse page could not load. Reload to open the latest version.</p>
    <button className="btn-gold mt-4" onClick={() => window.location.reload()}>Reload Clubhouse</button>
  </main> : <ErrorComponent error={error} />;
}

const router = createRouter({ routeTree, defaultErrorComponent: RouteLoadError, defaultPendingComponent: BrandLoading, defaultPendingMs: 250, defaultPendingMinMs: 100, parseSearch: parseClubhouseSearch, defaultPreload: 'intent', defaultPreloadDelay: 180, scrollRestoration: true });
declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}

// Deter casual image saving; leave game input and intentional downloads alone.
function preventImageSave(event: Event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const image = target.closest('img, picture, svg image');
  if (!image || image.closest('[data-allow-image-download], a[download]')) return;
  event.preventDefault();
}

document.addEventListener('contextmenu', preventImageSave, true);
document.addEventListener('dragstart', preventImageSave, true);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>,
);

// Register only the production PWA; development uses fresh Vite modules.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = () => { void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => { /* Install controls retain manual instructions if registration is unavailable. */ }); };
  if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
}
