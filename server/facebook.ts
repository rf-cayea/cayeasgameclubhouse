import { createClient } from '@supabase/supabase-js';
import { RummyError } from '../src/lib/rummy-protocol';
import { memberId } from '../src/lib/rummy-rewards';
import { SocialStore, type SocialIdentity } from './social';
import type { D1Binding } from './database';

export interface FacebookEnvironment {
  SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string; SUPABASE_ANON_KEY?: string;
  FACEBOOK_APP_ID?: string;
}
export async function facebookConfig(env: FacebookEnvironment) {
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  let loginEnabled = false;
  if (env.SUPABASE_URL && key) {
    try {
      const response = await fetch(`${env.SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
      if (response.ok) loginEnabled = (await response.json() as { external?: { facebook?: boolean } }).external?.facebook === true;
    } catch { /* Report unavailable rather than advertising a working login. */ }
  }
  return { loginEnabled, appId: /^\d+$/.test(env.FACEBOOK_APP_ID || '') ? env.FACEBOOK_APP_ID : null };
}

/** Graph bearer tokens never enter the database, logs, or API response. */
export async function facebookCommand(db: D1Binding, actor: SocialIdentity, authorization: string | null, env: FacebookEnvironment, input: unknown) {
  const viewer = memberId(actor.principal);
  if (!viewer || !authorization?.startsWith('Bearer ')) throw new RummyError('Sign in to your Clubhouse account first.', 401);
  if (!input || typeof input !== 'object') throw new RummyError('Invalid Facebook request.');
  const command = input as { operation?: string; providerToken?: string };
  if (command.operation === 'stop') {
    await db.prepare('DELETE FROM social_facebook_links WHERE user_id=?').bind(viewer).run();
    return { players: [], discoverable: false, hasMore: false };
  }
  if (command.operation !== 'discover' || typeof command.providerToken !== 'string' || command.providerToken.length < 8 || command.providerToken.length > 8192) throw new RummyError('Reconnect Facebook to find friends.');
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  if (!env.SUPABASE_URL || !key) throw new RummyError('Facebook accounts are not configured yet.', 503);
  const client = createClient(env.SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const verified = await client.auth.getUser(authorization.slice(7));
  if (verified.error || verified.data.user?.id !== viewer) throw new RummyError('Your account changed. Sign in again.', 401);
  const identity = verified.data.user.identities?.find(item => item.provider === 'facebook');
  const facebookId = identity?.identity_data?.sub || identity?.identity_data?.provider_id;
  if (typeof facebookId !== 'string' || !/^\d+$/.test(facebookId)) throw new RummyError('Connect Facebook to this Clubhouse account first.', 403);
  async function graph(path: string) {
    let response: Response;
    try { response = await fetch(`https://graph.facebook.com/v27.0/${path}`, { headers: { Authorization: `Bearer ${command.providerToken}` }, signal: AbortSignal.timeout(8000) }); }
    catch { throw new RummyError('Facebook could not be reached. Try again shortly.', 502); }
    const data = await response.json() as { id?: string; data?: { id?: string; permission?: string; status?: string }[]; paging?: { next?: string }; error?: { code?: number } };
    if (!response.ok || data.error) throw new RummyError(data.error?.code === 190 ? 'Your Facebook session expired. Reconnect Facebook.' : 'Facebook could not load friends. Check permissions or try again later.', 403);
    return data;
  }
  // Comparing /me to the server-verified linked identity prevents attaching a
  // different person's Facebook token to a Clubhouse account.
  if ((await graph('me?fields=id')).id !== facebookId) throw new RummyError('This Facebook account does not match your linked account.', 403);
  const permissions = await graph('me/permissions');
  if (!permissions.data?.some(p => p.permission === 'user_friends' && p.status === 'granted')) throw new RummyError('Facebook friends permission was not granted. Reconnect and allow friend discovery.', 403);
  const friends = await graph('me/friends?fields=id&limit=100');
  const social = new SocialStore(db); await social.ensureProfile(actor);
  const occupied = await db.prepare('SELECT user_id FROM social_facebook_links WHERE facebook_id=?').bind(facebookId).first<{ user_id: string }>();
  if (occupied && occupied.user_id !== viewer) throw new RummyError('This Facebook account is already connected to another player.', 409);
  await db.prepare('INSERT INTO social_facebook_links(user_id,facebook_id,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET facebook_id=excluded.facebook_id,updated_at=excluded.updated_at').bind(viewer, facebookId, Date.now()).run();
  const ids = [...new Set((friends.data || []).map(p => p.id).filter((id): id is string => typeof id === 'string' && /^\d+$/.test(id)))].slice(0,100);
  const players = await social.facebookMatches(actor, ids);
  return { players, discoverable: true, hasMore: Boolean(friends.paging?.next) };
}
