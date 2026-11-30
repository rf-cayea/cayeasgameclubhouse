import {useEffect,type ReactNode} from 'react';
import {useLocation} from '@tanstack/react-router';
import {useClubhouseAccount,restoreSession} from '@/lib/clubhouse-account';
import {playerReturnPath} from '@/lib/player-return';
export function InvitationAccountGate({children}:{children:ReactNode}){
 const route=useLocation(),{user,ready,error}=useClubhouseAccount();
 const destination=playerReturnPath(window.location.href,window.location.origin);
 const invitation=route.pathname.startsWith('/games/')&&Boolean(destination);
 useEffect(()=>{if(invitation&&destination){try{sessionStorage.setItem('clubhouse-player-return',destination);}catch{/* The sign-in URL also preserves the invitation. */}}},[invitation,destination]);
 if(!invitation)return <>{children}</>;
 if(!ready)return <main className="mx-auto max-w-lg px-4 py-10"><h1>Opening your invitation</h1><p role="status">Checking your saved Clubhouse account before joining the table…</p></main>;
 if(user)return <>{children}</>;
 return <main className="mx-auto max-w-lg px-4 py-10"><section className="card-hub"><h1>Join with your Clubhouse account</h1><p>Sign in before joining this invited table so your eligible wins, quests and rewards count toward your account. Your table invitation is saved.</p><a className="btn-gold mt-4 inline-block" href={'/auth?next='+encodeURIComponent(destination!)}>Sign in and join table</a><button className="btn-ghost-gold mt-4" onClick={()=>void restoreSession()}>Check saved sign-in again</button>{error&&<p role="alert">{error}</p>}<p className="mt-4">If this opened inside a messaging or social app, open this same invitation in the browser where you normally use the Clubhouse, or in the installed Clubhouse app. Those apps may use separate sign-in storage.</p><label className="block mt-4">Saved invitation<input className="w-full" readOnly value={window.location.href} onFocus={event=>event.currentTarget.select()}/></label></section></main>;
}
