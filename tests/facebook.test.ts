import { afterEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));
import { facebookCommand, facebookConfig } from '../server/facebook';
import { facebookShareMeta } from '../server/facebook-sharing';
import { TestD1 } from './helpers/d1';
import { SocialStore } from '../server/social';
const a = '11111111-1111-4111-8111-111111111111', b = '22222222-2222-4222-8222-222222222222';
const actor = { principal: `member:${a}` }, env = { SUPABASE_URL: 'https://accounts.example.test', SUPABASE_PUBLISHABLE_KEY: 'public-test-key' };
const command = { operation: 'discover', providerToken: 'provider-token-for-test' };
let db: TestD1;
let dbOpen = false;
afterEach(() => { if (dbOpen) { db.sqlite.close(); dbOpen = false; } vi.restoreAllMocks(); });
function setup(options: { mismatch?: boolean; denied?: boolean; expired?: boolean } = {}) {
  db = new TestD1(); dbOpen = true;
  auth.getUser.mockResolvedValue({ data: { user: { id: a, identities: [{ provider: 'facebook', identity_data: { sub: '12345' } }] } }, error: null });
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    expect(init?.headers).toEqual({ Authorization: `Bearer ${command.providerToken}` });
    expect(url).not.toContain(command.providerToken);
    if (options.expired) return Response.json({ error: { code: 190 } }, { status: 400 });
    if (url.endsWith('/me?fields=id')) return Response.json({ id: options.mismatch ? '67890' : '12345' });
    if (url.endsWith('/me/permissions')) return Response.json({ data: [{ permission: 'user_friends', status: options.denied ? 'declined' : 'granted' }] });
    if (url.endsWith('/me/friends?fields=id&limit=100')) return Response.json({ data: [{ id: '67890' }] });
    throw new Error(`Unexpected request: ${url}`);
  });
  return fetcher;
}
describe('Facebook discovery', () => {
  it('rejects unsigned players without contacting Facebook', async () => {
    const fetcher = setup();
    await expect(facebookCommand(db, { principal: 'guest:test' }, null, env, command)).rejects.toThrow('Sign in');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects tokens for a different linked Facebook identity', async () => {
    setup({ mismatch: true });
    await expect(facebookCommand(db, actor, 'Bearer member-token', env, command)).rejects.toThrow('does not match');
    expect(db.sqlite.prepare('SELECT count(*) AS n FROM social_facebook_links').get()?.n).toBe(0);
  });
  it('does not opt in when friends permission was denied', async () => {
    setup({ denied: true });
    await expect(facebookCommand(db, actor, 'Bearer member-token', env, command)).rejects.toThrow('permission was not granted');
    expect(db.sqlite.prepare('SELECT count(*) AS n FROM social_facebook_links').get()?.n).toBe(0);
  });
  it('explains expired tokens', async () => {
    setup({ expired: true });
    await expect(facebookCommand(db, actor, 'Bearer member-token', env, command)).rejects.toThrow('expired');
  });
  it('matches opted-in player cards without adding friendships or returning provider tokens', async () => {
    setup(); const social = new SocialStore(db); await social.ensureProfile({ principal: `member:${b}` });
    await db.prepare('INSERT INTO social_facebook_links VALUES(?,?,?)').bind(b, '67890', 1).run();
    const result = await facebookCommand(db, actor, 'Bearer member-token', env, command);
    expect(result.players.map(p => p.userId)).toEqual([b]); expect(result.discoverable).toBe(true);
    expect(JSON.stringify(result)).not.toContain(command.providerToken);
    expect(db.sqlite.prepare('SELECT count(*) AS n FROM social_friends').get()?.n).toBe(0);
  });
  it.each(['incoming','outgoing'])('omits players blocked in either direction: %s', async direction => {
    setup(); const social = new SocialStore(db); await social.ensureProfile(actor); await social.ensureProfile({ principal: `member:${b}` });
    await db.prepare('INSERT INTO social_facebook_links VALUES(?,?,?)').bind(b, '67890', 1).run();
    await db.prepare('INSERT INTO social_blocks VALUES(?,?,?)').bind(direction === 'incoming' ? b : a, direction === 'incoming' ? a : b, 1).run();
    expect((await facebookCommand(db, actor, 'Bearer member-token', env, command)).players).toEqual([]);
  });
  it('removes only the signed-in player matching record without a Facebook token', async () => {
    setup(); const social = new SocialStore(db); await social.ensureProfile(actor);
    await db.prepare('INSERT INTO social_facebook_links VALUES(?,?,?)').bind(a,'12345',1).run();
    const result = await facebookCommand(db, actor, 'Bearer member-token', {}, { operation: 'stop' });
    expect(result.discoverable).toBe(false);
    expect(db.sqlite.prepare('SELECT count(*) AS n FROM social_facebook_links').get()?.n).toBe(0);
    expect(db.sqlite.prepare('SELECT count(*) AS n FROM social_profiles').get()?.n).toBe(1);
  });
});
describe('Facebook readiness and sharing', () => {
  it('reports unconfigured login honestly', async () => { expect(await facebookConfig({})).toEqual({ loginEnabled: false, appId: null }); });
  it('returns only public configuration', async () => {
    vi.spyOn(globalThis,'fetch').mockResolvedValue(Response.json({ external: { facebook: true } }));
    expect(await facebookConfig({ ...env, FACEBOOK_APP_ID: '12345' })).toEqual({ loginEnabled: true, appId: '12345' });
  });
  it('renders game-specific share metadata', async () => {
    const html = '<meta property="og:title" content="Old" /><meta property="og:description" content="Old" />';
    expect(await facebookShareMeta(html,new URL('https://clubhouse.test/games/rummy'))).toContain('Rummy+');
    expect(await facebookShareMeta(html,new URL('https://clubhouse.test/players/11111111-1111-4111-8111-111111111111?achievement=made-up'))).not.toContain('made-up');
  });
});
