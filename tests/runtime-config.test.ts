import { describe, expect, it, vi } from 'vitest';
import { loadClubhouseConfig } from '../src/lib/runtime-config';

const config = { supabaseUrl: 'https://accounts.example.test', supabaseKey: 'public-test-key' };

describe('account configuration on the first visit', () => {
  it('waits for runtime settings when the static homepage has none', async () => {
    let complete!: (response: Response) => void;
    const fetcher = vi.fn<typeof fetch>(() => new Promise(resolve => { complete = resolve; }));
    const ready = vi.fn();
    const startup = loadClubhouseConfig({}, fetcher).then(ready);
    await Promise.resolve();
    expect(ready).not.toHaveBeenCalled();
    complete(Response.json(config));
    await startup;
    expect(ready).toHaveBeenCalledWith(config);
    expect(fetcher).toHaveBeenCalledWith('/api/backend/config', expect.objectContaining({ cache: 'no-store', credentials: 'same-origin' }));
  });

  it('uses settings already embedded in a direct sign-in link', async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(await loadClubhouseConfig(config, fetcher)).toEqual(config);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('recovers from a temporary outage without reloading the document', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('Unavailable', { status: 503 }))
      .mockResolvedValueOnce(Response.json(config));
    await expect(loadClubhouseConfig({}, fetcher)).rejects.toThrow('connection unavailable');
    expect(await loadClubhouseConfig({}, fetcher)).toEqual(config);
  });

  it('rejects an HTML fallback instead of starting with missing account settings', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ page: 'not account settings' }));
    await expect(loadClubhouseConfig({}, fetcher)).rejects.toThrow('settings unavailable');
  });
});
