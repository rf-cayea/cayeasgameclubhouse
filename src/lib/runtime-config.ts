export type ClubhouseConfig = { supabaseUrl?: string; supabaseKey?: string };

/** Resolve runtime settings before importing any account-dependent modules. */
export async function loadClubhouseConfig(current: ClubhouseConfig, fetcher: typeof fetch = fetch): Promise<ClubhouseConfig> {
  if (current.supabaseUrl?.trim() && current.supabaseKey?.trim()) return current;
  const response = await fetcher('/api/backend/config', {
    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('Clubhouse connection unavailable.');
  const config: unknown = await response.json();
  if (!config || typeof config !== 'object'
    || !('supabaseUrl' in config) || typeof config.supabaseUrl !== 'string'
    || !('supabaseKey' in config) || typeof config.supabaseKey !== 'string') {
    throw new Error('Clubhouse connection settings unavailable.');
  }
  return { supabaseUrl: config.supabaseUrl, supabaseKey: config.supabaseKey };
}
