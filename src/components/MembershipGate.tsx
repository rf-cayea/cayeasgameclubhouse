import {useEffect,useState,type ReactNode} from 'react';
import {Link,useLocation} from '@tanstack/react-router';
import {useClubhouseAccount} from '@/lib/clubhouse-account';
import {membershipRequest,pendingTerms,rememberTerms} from '@/lib/membership-api';
import {notifyEconomy} from '@/lib/economy-api';
import {supabase} from '@/integrations/supabase/client';
import {TermsJoinChecks} from './TermsJoinChecks';
import type {TermsProof} from '@/lib/terms';
import {ClubhouseLogo} from './ClubhouseLogo';
export function MembershipGate({children}:{children:ReactNode}){
 const {user}=useClubhouseAccount(),location=useLocation();
 const publicPage=['/terms','/privacy','/support','/projects','/updates'].includes(location.pathname)||location.pathname.startsWith('/auth/');
 return !user||publicPage?<>{children}</>:<MemberReview key={user.id} userId={user.id}>{children}</MemberReview>;
}
function MemberReview({userId,children}:{userId:string;children:ReactNode}){
 const [state,setState]=useState<'loading'|'required'|'accepted'|'error'>('loading'),[error,setError]=useState(''),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;setState('loading');setError('');void (async()=>{let status=await membershipRequest(userId);if(!status.accepted){const p=await pendingTerms();if(p){try{status=await membershipRequest(userId,p);}catch{rememberTerms(null);}}}if(active){setState(status.accepted?'accepted':'required');if(status.accepted){rememberTerms(null);notifyEconomy();}}})().catch(e=>{if(active){setError(e.message);setState('error');}});return()=>{active=false;};},[userId,retry]);
 async function agree(proof:TermsProof){setBusy(true);setError('');try{const status=await membershipRequest(userId,proof);if(!status.accepted)throw new Error('Your agreement could not be confirmed. Try again.');rememberTerms(null);setState('accepted');notifyEconomy();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function signOut(){if(supabase){const r=await supabase.auth.signOut({scope:'local'});if(r.error)setError(r.error.message);}else location.assign('/signout-with-chatgpt?return_to=%2F');}
 if(state==='accepted')return <>{children}</>;
 return <main className="membership-review-page"><a href="/" className="legal-brand"><ClubhouseLogo decorative/><span>Cayea’s Game Clubhouse</span></a><div className="legal-card"><p className="legal-kicker">YOUR ACCOUNT AND PROGRESS STAY SAVED</p><h1>{state==='loading'?'Checking your membership…':'A safer Clubhouse for everyone'}</h1>{state==='loading'?<p role="status">Checking your saved terms agreement.</p>:state==='error'?<><p role="alert" className="legal-error">{error}</p><button className="btn-gold" onClick={()=>setRetry(n=>n+1)}>Retry membership check</button></>:<><p>Before continuing, view and agree to the current Terms of Use and Community Standards. This does not reset your games, collections or earned currency.</p><TermsJoinChecks onApproved={agree} busy={busy}/>{error&&<p role="alert" className="legal-error">{error}</p>}</>}<nav className="legal-links"><Link to="/terms">Terms &amp; safety</Link><Link to="/privacy">Privacy</Link><Link to="/support">Contact support</Link><button onClick={()=>void signOut()}>Sign out</button><button onClick={()=>window.location.reload()}>Reload page</button></nav></div></main>;
}
