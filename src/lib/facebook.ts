import {pendingTerms,reviewTerms} from './membership-api';
import { supabase } from '@/integrations/supabase/client';
import { fetchWithSession } from './auth-fetch';
import type { PlayerProfile } from './social-protocol';
export interface FacebookConfig { loginEnabled: boolean; appId: string | null }
export interface FacebookFriends { players: PlayerProfile[]; discoverable: boolean; hasMore: boolean }
let configJob: Promise<FacebookConfig> | null = null;
export function getFacebookConfig(): Promise<FacebookConfig> {
  if (!configJob) configJob = loadConfig().catch(error => { configJob = null; throw error; });
  return configJob;
}
async function loadConfig(): Promise<FacebookConfig> {
  const response = await fetch('/api/facebook/config', { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('Facebook connection status could not load. Try again.');
  return response.json();
}
export async function connectFacebook(friends = false) {
  if (!supabase) throw new Error('Member accounts are not connected yet.');
  const config = await getFacebookConfig();
  if (!config.loginEnabled) throw new Error('Facebook sign-in is awaiting setup by the Clubhouse owner. Email sign-in is available.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if(!data.session){const proof=await pendingTerms();if(!proof)throw new Error('Open account setup and view and agree to the Terms of Use before Facebook sign-in.');await reviewTerms({operation:'ready',...proof});}
  const options = { redirectTo: new URL('/auth/facebook', location.origin).href, scopes: friends ? 'email,user_friends' : 'email', ...(friends ? { queryParams: { auth_type: 'rerequest' } } : {}) };
  // Explicit identity linking keeps a signed-in player's existing wallet.
  const linked = data.session?.user.identities?.some(identity => identity.provider === 'facebook');
  try { sessionStorage.setItem('clubhouse-facebook-friends', friends ? '1' : '0');
    if (data.session) sessionStorage.setItem('clubhouse-facebook-account', data.session.user.id); else sessionStorage.removeItem('clubhouse-facebook-account'); } catch { /* Optional return preference. */ }
  const result = data.session && !linked
    ? await supabase.auth.linkIdentity({ provider: 'facebook', options })
    : await supabase.auth.signInWithOAuth({ provider: 'facebook', options });
  if (result.error) throw result.error;
}
export async function facebookRequest(userId: string, operation: 'discover' | 'stop'): Promise<FacebookFriends> {
  if (!supabase) throw new Error('Sign in to connect Facebook.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const session = data.session;
  if (!session || session.user.id !== userId) throw new Error('Your account changed. Sign in again.');
  if (operation === 'discover' && !session.provider_token) throw new Error('Reconnect Facebook to refresh your Facebook session.');
  const response = await fetchWithSession('/api/social/facebook', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ operation, ...(operation === 'discover' ? { providerToken: session.provider_token } : {}) }), signal: AbortSignal.timeout(20000) }, session);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Facebook friends could not load.');
  return result;
}
export function facebookShareUrl(path: string, appId?: string | null, origin = location.origin) {
  const target = new URL(path, origin);
  if (target.origin !== origin) throw new Error('Share a Clubhouse page.');
  // Never include room passwords, invitation tokens, or auth query strings.
  const achievement = target.pathname.startsWith('/players/') ? target.searchParams.get('achievement') : null;
  target.search = ''; target.hash = '';
  if (achievement && /^[a-z0-9-]{1,80}$/.test(achievement)) target.searchParams.set('achievement', achievement);
  const url = new URL(appId ? 'https://www.facebook.com/dialog/share' : 'https://www.facebook.com/sharer/sharer.php');
  if (appId) { url.searchParams.set('app_id', appId); url.searchParams.set('display', 'popup'); url.searchParams.set('href', target.href); url.searchParams.set('redirect_uri', new URL('/friends', origin).href); }
  else url.searchParams.set('u', target.href);
  return url.href;
}
