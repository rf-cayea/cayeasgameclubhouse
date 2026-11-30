import { supabase } from '@/integrations/supabase/client';
type MemberSession = { user: { id: string; email?: string }; access_token: string };
let cached: Promise<{ data: { session: MemberSession | null }; error: Error | null }> | undefined;
export function memberSession() {
  if (supabase) return supabase.auth.getSession();
  if (!cached) cached = fetch('/api/member', { credentials: 'same-origin', cache: 'no-store' })
    .then(async response => {
      if (!response.ok) return { data: { session: null }, error: null };
      const value = await response.json();
      return { data: { session: value.user ? { user: value.user, access_token: '' } : null }, error: null };
    }).catch(() => { cached = undefined; return { data: { session: null }, error: new Error('Your private account could not reconnect. Refresh to try again.') }; });
  return cached;
}
