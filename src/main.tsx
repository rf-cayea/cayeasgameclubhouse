import { loadClubhouseConfig } from './lib/runtime-config';

const pageConfig = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="clubhouse-supabase-${name}"]`)?.content;
const root = document.getElementById('root')!;
let starting = false;
let retry: HTMLButtonElement | undefined;

async function start() {
  if (starting) return;
  starting = true;
  retry?.remove();
  const status = root.querySelector('.clubhouse-splash p:last-of-type');
  if (status) status.textContent = 'Connecting to your clubhouse…';
  try {
    const current = window.__CLUBHOUSE_CONFIG__;
    window.__CLUBHOUSE_CONFIG__ = await loadClubhouseConfig({
      supabaseUrl: pageConfig('url') || current?.supabaseUrl || import.meta.env.VITE_SUPABASE_URL,
      supabaseKey: pageConfig('key') || current?.supabaseKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
    });
    // Static imports initialize the account singleton immediately. Import the
    // application only after its runtime configuration has arrived.
    await import('./app');
  } catch {
    if (status) status.textContent = 'The Clubhouse couldn’t connect. Check your connection and try again.';
    retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.style.cssText = 'padding:12px 24px;border:1px solid #edd295;border-radius:12px;background:#15142b;color:#edd295;cursor:pointer;font:16px system-ui';
    retry.addEventListener('click', () => void start());
    (root.querySelector('.clubhouse-splash') || root).append(retry);
  } finally {
    starting = false;
  }
}

void start();
