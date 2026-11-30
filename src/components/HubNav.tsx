import { hubRequest } from '@/lib/social-hub';
import { NotificationsBell } from './SocialNotifications';
import { AppWindow } from './AppFlow';
import { ExperienceButton } from './ClubhouseExperience';
import { ClubhouseLogo } from './ClubhouseLogo';
import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useClubhouse } from '@/lib/clubhouse';
import { supabase } from '@/integrations/supabase/client';

export function HubNav() {
  const { user, wallet } = useClubhouse();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState('');
  async function signOut() {
    try{const registration=await navigator.serviceWorker?.getRegistration(),subscription=await registration?.pushManager.getSubscription();if(user&&subscription){await hubRequest(user.id,{operation:'unsubscribe',endpoint:subscription.endpoint});await subscription.unsubscribe();}}catch{/* Account sign-out must remain available. */}
    if (!supabase) { window.location.assign('/signout-with-chatgpt?return_to=%2F'); return; }
    const result = await supabase.auth.signOut({ scope: 'local' });
    if (result.error) setError(result.error.message);
  }
  return <><header className="hub-neon-nav" onKeyDown={e => { if (e.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); } }}>
    <nav className="hub-neon-nav-inner" aria-label="Main navigation">
      <Link to="/" className="clubhouse-nav-brand"><ClubhouseLogo decorative/><span><small>CAYEA DIGITAL PRESENTS</small>Cayea’s Game Clubhouse</span></Link>
      <NotificationsBell/><button ref={trigger} className="hub-menu-toggle" aria-expanded={open} aria-controls="clubhouse-main-links" onClick={() => setOpen(!open)}>Menu ☰</button>
      <div id="clubhouse-main-links" className="hub-neon-nav-links" data-open={open} onClick={e => { if ((e.target as HTMLElement).closest('a,button')) setOpen(false); }}>
        <Link to="/" activeOptions={{ exact: true }}>Discover</Link><Link to="/my-games">My games</Link><Link to="/friends">Friends</Link><Link to="/rewards">Rewards</Link><Link to="/leaderboards">Leaderboards</Link><Link to="/collectibles">Collections</Link><Link to="/store" search={{category:'decks',game:'rummy'}}>Store</Link><Link to="/downloads">Downloads</Link><Link to="/updates">Updates</Link>
        <Link to={user ? "/profile" : "/auth"} className="nav-account"><span className="account-orb" aria-hidden="true">RC</span><span>{user ? 'My player card' : 'Sign in'}<small>{wallet ? `${wallet.points.toLocaleString()} CH Cash` : 'One account. Every game.'}</small></span></Link>
        <ExperienceButton/>{user && <button className="nav-signout" onClick={() => void signOut()} aria-label="Sign out of your account"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M10 4H4v16h6M14 7l5 5-5 5M8 12h11"/></svg></button>}
      </div>
    </nav>{error && <p role="alert">{error}</p>}
    <div className="private-strip"><span><span className="status-dot"/> OPEN TO EVERYONE</span><span>CH Cash is in-game currency · No real money</span></div>
  </header><nav className="app-bottom-nav" aria-label="Mobile shortcuts"><Link to="/" activeOptions={{exact:true}}><span aria-hidden="true">⌂</span>Home</Link><Link to="/my-games"><span aria-hidden="true">▦</span>My games</Link><Link to="/store" search={{category:'decks',game:'rummy'}}><span aria-hidden="true">◇</span>Store</Link><Link to="/rewards"><span aria-hidden="true">✧</span>Rewards</Link><button onClick={()=>setOpen(true)}><span aria-hidden="true">☰</span>More</button></nav>{open&&<AppWindow title="Explore the Clubhouse" close={()=>setOpen(false)}><nav className="app-menu-grid" aria-label="All Clubhouse pages" onClick={e=>{if((e.target as HTMLElement).closest('a'))setOpen(false);}}><Link to="/">⌂ Discover games</Link><Link to="/my-games">▦ My games</Link><Link to="/store" search={{category:'decks',game:'rummy'}}>◇ Store & themes</Link><Link to="/rewards">✧ Rewards</Link><Link to="/friends">♧ Friends & invites</Link><Link to="/collectibles">▱ Card collection</Link><Link to="/profile">◎ My player card</Link><Link to="/leaderboards">♛ Leaderboards</Link><Link to="/downloads">↓ Install & downloads</Link><Link to="/about">? Player guide</Link><Link to="/updates">Clubhouse updates</Link><Link to="/projects">Card Guru III Games projects</Link><Link to="/support">Contact support</Link><Link to="/terms">Terms of Use &amp; Community Standards</Link><Link to="/terms" hash="safety">Safety &amp; reporting</Link><Link to="/privacy">Privacy Policy</Link><ExperienceButton/>{user?<button onClick={()=>void signOut()}>Sign out</button>:<Link to="/auth">Sign in</Link>}</nav></AppWindow>}</>;
}
