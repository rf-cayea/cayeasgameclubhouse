import {useState} from 'react';
import {useClubhouseAccount} from '@/lib/clubhouse';
import {useSocialAction,useSocialResource} from '@/lib/social';
import type {FriendsView,InvitesView} from '@/lib/social-protocol';
import {SOCIAL_GAME_NAMES} from '@/lib/social-protocol';
import {CLUBHOUSE_PUBLIC_ORIGIN,shareGame,gameplayImage,publicShareTarget,shareDestinations} from '@/lib/game-sharing';
import {AppWindow} from './AppFlow';
import '@/styles/game-sharing.css';
export function GameShare({path,label='Share & invite',roomCode}:{path:string;label?:string;roomCode?:string}){const [open,setOpen]=useState(false);return <><button className="social-text-button game-share-trigger" onClick={()=>setOpen(true)} aria-label={label}>↗ <span>{label}</span></button>{open&&<ShareWindow path={path} roomCode={roomCode} close={()=>setOpen(false)}/>}</>;}
function ClubhouseQr() {
 return <section className="game-share-qr" aria-label="Clubhouse QR code">
  <img src="/branding/clubhouse-qr.png" width={520} height={690} alt="Scan this QR code to open Cayea’s Game Clubhouse"/>
  <div>
   <h3>Clubhouse QR code</h3>
   <p>Scan with a phone camera to open the Clubhouse home page.</p>
   <a className="btn-ghost-gold" href="/branding/clubhouse-qr.png" download="cayeas-game-clubhouse-qr.png">Download QR code</a>
  </div>
 </section>;
}

function ShareWindow({path,roomCode,close}:{path:string;roomCode?:string;close:()=>void}){
 const {user}=useClubhouseAccount(),game=shareGame(path),title=game?.label??'the Clubhouse',base=publicShareTarget(path,CLUBHOUSE_PUBLIC_ORIGIN),[notice,setNotice]=useState(''),[error,setError]=useState(''),[mode,setMode]=useState<'game'|'table'>(roomCode?'table':'game');
 const canInvite=Boolean(roomCode&&/^[A-Z0-9]{6,12}$/.test(roomCode)),target=new URL(base);if(mode==='table'&&canInvite)target.searchParams.set('room',roomCode!);const url=target.href;
 async function copy(){setError('');try{await navigator.clipboard.writeText(url);setNotice('Link copied. Send it to a friend.');}catch{setError('Copy the link from the field below.');}}
 async function nativeShare(){setError('');try{await navigator.share({title:`${title} · Cayea’s Game Clubhouse`,text:`Play ${title} with me!`,url});}catch(cause){if(!(cause instanceof Error&&cause.name==='AbortError'))setError('Your device could not open sharing. Choose an option below.');}}
 return <AppWindow title={`Share ${title}`} close={close}><div className="game-share-preview"><img src={gameplayImage(path)} alt={game?`${title} sample gameplay`:'Cayea’s Game Clubhouse'} onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src='/branding/clubhouse-share.jpg';}}/><div><small>CAYEA’S GAME CLUBHOUSE · GAME PREVIEW</small><h3>{title}</h3><p>Bring a friend. Make it a game night.</p></div></div><p className="game-share-note">{game?'Preview uses a sample game. Your current hand, chat and player details are not included.':'One link to the whole Clubhouse.'}</p>{canInvite&&<label className="app-select-label">Link type<select value={mode} onChange={e=>setMode(e.target.value as 'game'|'table')}><option value="game">Game page · anyone can play</option><option value="table">This waiting table · join my match</option></select></label>}{mode==='table'&&<p>Anyone you send this table link to can try to join an open seat.</p>}<div className="game-share-actions">{typeof navigator.share==='function'&&<button className="btn-gold" onClick={()=>void nativeShare()}>Share with apps…</button>}<button className="btn-gold" onClick={()=>void copy()}>Copy {mode==='table'?'invitation':'game link'}</button>{shareDestinations(url,title).map(d=><a className="btn-ghost-gold" key={d.name} href={d.href} target={d.href.startsWith('https:')?'_blank':undefined} rel="noopener noreferrer">{d.name}</a>)}</div><label className="game-share-link">Your share link<input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label><ClubhouseQr/>{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}<details className="game-share-friend-details"><summary>Invite a Clubhouse friend</summary>{user?<ShareFriendPicker userId={user.id} game={game?.slug} roomCode={roomCode}/>:<p><a href="/auth">Sign in</a> to send direct game invites, or send a link using the options above.</p>}</details></AppWindow>;
}
function ShareFriendPicker({userId,game,roomCode}:{userId:string;game?:string;roomCode?:string}){
 const friends=useSocialResource<FriendsView>('/api/social/friends',userId),tables=useSocialResource<InvitesView>('/api/social/invites',userId),action=useSocialAction(userId),[friend,setFriend]=useState(''),[chosen,setChosen]=useState('');
 const rooms=(tables.data?.rooms??[]).filter(r=>!game||r.game===game),table=rooms.find(r=>`${r.game}:${r.code}`===chosen)??rooms.find(r=>r.code===roomCode)??rooms[0],list=friends.data?.friends??[],recipient=list.find(p=>p.userId===friend)??list[0];
 return <div className="game-share-friends">{friends.error&&<p role="alert">{friends.error}</p>}{tables.error&&<p role="alert">{tables.error}</p>}{!friends.data||!tables.data?<p>Loading friends and your waiting tables…</p>:!list.length?<p><a href="/friends">Find or add friends →</a></p>:!table?<><p>Host an online {game?SOCIAL_GAME_NAMES[game as keyof typeof SOCIAL_GAME_NAMES]??'game':''} table first, then invite a friend here. Friends can accept from their notifications.</p>{game&&<a href={baseGamePath(game)}>Open game setup →</a>}</>:<><label className="app-select-label">Friend<select value={recipient?.userId??''} onChange={e=>setFriend(e.target.value)}>{[...list].sort((a,b)=>Number(!!b.online)-Number(!!a.online)).map(p=><option key={p.userId} value={p.userId}>@{p.gamerName}{p.online?' · Online':''}</option>)}</select></label><label className="app-select-label">Your waiting table<select value={`${table.game}:${table.code}`} onChange={e=>setChosen(e.target.value)}>{rooms.map(r=><option key={`${r.game}:${r.code}`} value={`${r.game}:${r.code}`}>{SOCIAL_GAME_NAMES[r.game]} · {r.code} · {r.occupied}/{r.capacity}</option>)}</select></label><button className="btn-gold" disabled={action.busy||!recipient} onClick={()=>recipient&&void action.run({operation:'invite',targetUserId:recipient.userId,game:table.game,code:table.code},'Invitation sent. Your friend can accept & play from their inbox.')}>{action.busy?'Sending…':'Send direct invitation'}</button></>}{action.error&&<p role="alert">{action.error}</p>}{action.notice&&<p role="status">{action.notice}</p>}<a href="/friends?inbox=1">Friends & invitations →</a></div>;
}
const baseGamePath=(slug:string)=>`/games/${slug==='five-dice'?'quintsee':slug}`;
