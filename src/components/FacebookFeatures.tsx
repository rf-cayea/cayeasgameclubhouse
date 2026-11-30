import {GameShare} from './GameShare';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { connectFacebook, facebookRequest, facebookShareUrl, getFacebookConfig, type FacebookConfig, type FacebookFriends } from '@/lib/facebook';
import { useSocialAction } from '@/lib/social';
import { PlayerProfileCard, SocialFeedback } from './PlayerProfileCard';

export function FacebookLoginButton({ friends = false }: { friends?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function connect() {
    setBusy(true); setError('');
    try { await connectFacebook(friends); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Facebook could not connect.'); setBusy(false); }
  }
  return <div><button type="button" className="btn-ghost-gold w-full" disabled={busy} onClick={() => void connect()}>{busy ? 'Opening Facebook…' : friends ? 'Connect Facebook & allow friends' : 'Continue with Facebook'}</button>{error && <p role="alert" className="mt-2 text-sm social-error">{error}</p>}</div>;
}
export function FacebookShare({ path, label = 'Share on Facebook' }: { path: string; label?: string }) {
  return <GameShare path={path} label={label.replace(/ on Facebook$/, '').replace(/^Share$/, 'Share & invite')}/>;
}
export function FacebookFriendsPanel({ userId }: { userId: string }) {
  const [data, setData] = useState<FacebookFriends | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const generation = useRef(0), action = useSocialAction(userId);
  useEffect(() => () => { ++generation.current; }, [userId]);
  async function run(operation: 'discover' | 'stop') {
    if (busy) return;
    const version = generation.current; setBusy(true); setError('');
    try { const result = await facebookRequest(userId, operation); if (version === generation.current) setData(result); }
    catch (cause) { if (version === generation.current) { setData(null); setError(cause instanceof Error ? cause.message : 'Facebook friends could not load.'); } }
    finally { if (version === generation.current) setBusy(false); }
  }
  return <section className="card-hub"><div className="social-heading"><div><p className="social-eyebrow">PLAY WITH FAMILIAR FACES</p><h2 className="font-display text-2xl text-gold">Facebook friends</h2></div><FacebookShare path="/" label="Share the Clubhouse"/></div><p className="social-subtle">Find Facebook friends who play here and opt in to discovery. Facebook only returns friends who use this same app and allow friends permission.</p><p className="social-subtle">Choosing Find Facebook friends also lets those friends discover your Clubhouse player card. Requests and invitations stay under your control.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><FacebookLoginButton friends/><button className="btn-gold" disabled={busy} onClick={() => void run('discover')}>{busy ? 'Please wait…' : 'Find Facebook friends'}</button></div><button className="social-text-button mt-3" disabled={busy} onClick={() => void run('stop')}>Stop Facebook discovery & remove saved match</button>{error && <p role="alert" className="social-error mt-3">{error}</p>}{data && <><p role="status" className="mt-3">{!data.discoverable ? 'Facebook discovery is off. Your Clubhouse friends stay connected.' : data.players.length ? `${data.players.length} Facebook ${data.players.length === 1 ? 'friend found' : 'friends found'}.` : 'No matching friends yet. Ask your friends to connect Facebook and choose Find Facebook friends here too.'}</p>{data.hasMore && <p className="social-subtle">Showing matches from the first 100 Facebook friends returned.</p>}<div className="social-player-list">{data.players.map(player => <PlayerProfileCard key={player.userId} player={player} action={action}/>)}</div></>}<SocialFeedback action={action}/><p className="social-subtle mt-4"><Link to="/privacy">Privacy & Facebook data removal</Link></p></section>;
}
