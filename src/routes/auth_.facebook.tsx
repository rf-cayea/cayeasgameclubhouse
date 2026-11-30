import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { HubNav } from '@/components/HubNav';
import { supabase } from '@/integrations/supabase/client';
import { facebookReturn } from '@/lib/facebook-return';
import { FacebookLoginButton } from '@/components/FacebookFeatures';
export const Route = createFileRoute('/auth_/facebook')({ component: FacebookReturnPage });
function FacebookReturnPage() {
  const job = useRef<Promise<void> | null>(null), [status, setStatus] = useState('Completing Facebook sign-in…'), [done, setDone] = useState(false), [failed, setFailed] = useState(false);
  const [friends] = useState(() => { try { return sessionStorage.getItem('clubhouse-facebook-friends') === '1'; } catch { return false; } });
  useEffect(() => {
    let active = true;
    if (!job.current) job.current = (async () => {
      if (facebookReturn?.error) throw new Error('Facebook sign-in was cancelled or permission was declined. Your Clubhouse account is unchanged.');
      if (!supabase) throw new Error('Facebook sign-in is awaiting account setup.');
      const result = facebookReturn?.code ? await supabase.auth.exchangeCodeForSession(facebookReturn.code) : await supabase.auth.getSession();
      if (result.error || !result.data.session) throw new Error('Facebook could not complete sign-in. Please try again.');
      const verified = await supabase.auth.getUser();
      if (verified.error || !verified.data.user?.identities?.some(i => i.provider === 'facebook')) throw new Error('Facebook was not linked. Please try connecting again.');
      let expected: string | null = null;
      try { expected = sessionStorage.getItem('clubhouse-facebook-account'); sessionStorage.removeItem('clubhouse-facebook-account'); sessionStorage.removeItem('clubhouse-facebook-friends'); } catch { /* Optional return state. */ }
      if (expected && verified.data.user.id !== expected) {
        await supabase.auth.signOut({ scope: 'local' });
        throw new Error('Facebook selected a different Clubhouse account. Sign in to your original account and connect the matching Facebook login. Your original progress is unchanged.');
      }
    })();
    void job.current.then(() => { if (active) { setDone(true); setStatus('Facebook is connected. Your Clubhouse account is ready.'); } }).catch(cause => { if (active) { setFailed(true); setStatus(cause.message); } }).finally(() => { if (active) history.replaceState(history.state, '', '/auth/facebook'); });
    return () => { active = false; };
  }, []);
  return <><HubNav/><main className="mx-auto max-w-lg px-4 py-10"><section className="card-hub"><h1 className="font-display text-3xl text-gold">{done ? 'Welcome to the Clubhouse' : failed ? 'Facebook needs attention' : 'Connecting Facebook'}</h1><p className="mt-4" role={failed ? 'alert' : 'status'}>{status}</p>{done && <Link to={friends ? '/friends' : '/clubhouse'} className="btn-gold mt-4 inline-block">{friends ? 'Find Facebook friends' : 'Visit the Clubhouse'}</Link>}{failed && <div className="mt-4"><FacebookLoginButton friends={friends}/><Link to="/auth" className="social-text-button">Use email sign-in</Link></div>}</section></main></>;
}
