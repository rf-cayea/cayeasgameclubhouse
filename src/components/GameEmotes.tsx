import {useEffect,useRef,useState} from 'react';
import {gameEmotes,type EmoteView,type GameEmoteOptions,type TableEmote} from '@/lib/game-emotes';
import {matchRequest} from '@/lib/matchmaking-api';
import {GamePanel} from './GameChrome';
import '@/styles/game-emotes.css';

export function GameEmotes(options:GameEmoteOptions){return <EmoteControls key={`${options.game}:${options.roomCode??''}:${options.userId??'guest'}`} {...options}/>;}
function EmoteControls({game,roomCode,userId}:GameEmoteOptions){
 const [open,setOpen]=useState(false),[muted,setMuted]=useState(()=>{try{return localStorage.getItem('clubhouse-emotes-muted')==='true';}catch{return false;}}),[events,setEvents]=useState<TableEmote[]>([]),[error,setError]=useState(''),[sending,setSending]=useState(false),[until,setUntil]=useState(0),[clock,setClock]=useState(Date.now);
 const muteKey=`clubhouse-emotes-muted-players:${userId??'guest'}`;
 const [players,setPlayers]=useState<NonNullable<EmoteView['players']>>([]);
 const [mutedPlayers,setMutedPlayers]=useState<string[]>(()=>{try{const saved=JSON.parse(localStorage.getItem(muteKey)??'[]');return Array.isArray(saved)?saved.filter((id):id is string=>typeof id==='string'):[];}catch{return [];}});
 function togglePlayer(id:string){setMutedPlayers(previous=>{const next=previous.includes(id)?previous.filter(value=>value!==id):[...previous,id];try{localStorage.setItem(muteKey,JSON.stringify(next));}catch{/* Keep the mute active for this visit. */}return next;});}
 const flight=useRef(false),mounted=useRef(true),choices=gameEmotes(game),shared=Boolean(roomCode&&/^[A-F0-9]{8}$/.test(roomCode));
 const normalize=(view:EmoteView)=>view.events.map(event=>({...event,createdAt:Date.now()-(view.serverTime-event.createdAt)}));
 const path=`/api/emotes?game=${encodeURIComponent(game)}&room=${encodeURIComponent(roomCode??'')}`;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{
  if(!shared)return;let closed=false,inFlight=false;const controller=new AbortController();
  async function load(){if(closed||inFlight||document.hidden)return;inFlight=true;try{const result=await matchRequest<EmoteView>(path,userId,undefined,controller.signal);if(!closed){setEvents(normalize(result));setPlayers(result.players??[]);}}catch{if(!closed)setEvents([]);}finally{inFlight=false;}}
  void load();const timer=setInterval(()=>void load(),3000);return()=>{closed=true;controller.abort();clearInterval(timer);};
 },[path,userId,shared,muted]);
 async function send(emoteId:string){if(flight.current||Date.now()<until||muted)return;flight.current=true;setSending(true);setError('');setUntil(Date.now()+3000);
  try{if(shared){const result=await matchRequest<EmoteView>(path,userId,{requestId:crypto.randomUUID(),emoteId});if(mounted.current){setEvents(normalize(result));setPlayers(result.players??[]);}}else setEvents([{id:crypto.randomUUID(),emoteId,name:'You',createdAt:Date.now()}]);if(mounted.current)setOpen(false);}
  catch(cause){if(mounted.current)setError(cause instanceof Error?cause.message:'The emote could not be sent.');}
  finally{flight.current=false;if(mounted.current)setSending(false);}
 }
 const visible=muted?[]:events.filter(event=>!mutedPlayers.includes(event.senderId??'')&&clock-event.createdAt<8000&&clock-event.createdAt>=-2000).slice(-3);
 return <div className="game-emotes">
  <button className="game-emotes-trigger" aria-label="Player emotes" title="Player emotes" onClick={()=>setOpen(true)} aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 40 40" focusable="false"><circle cx="20" cy="20" r="17" fill="currentColor"/><circle cx="14" cy="16" r="2" fill="#182734"/><circle cx="26" cy="16" r="2" fill="#182734"/><path d="M12 24 Q20 33 28 24" fill="none" stroke="#182734" strokeWidth="2.6" strokeLinecap="round"/></svg></button>
  {!!visible.length&&<aside className="game-emotes-bubbles" aria-live="polite" aria-label="Player emotes received">{visible.map(event=>{const emote=choices.find(choice=>choice.id===event.emoteId);return emote?<p key={event.id}><strong>{event.name}</strong><span>{emote.icon} {emote.label}</span></p>:null;})}</aside>}
  {open&&<GamePanel title="Player emotes" close={()=>setOpen(false)}><p>{shared?'Send a quick reaction to the players at this table.':'Personal reactions: shown on this device while playing solo or practicing.'}</p><div className="game-emotes-choices" role="group" aria-label="Seven game emotes">{choices.map(emote=><button key={emote.id} disabled={sending||clock<until||muted} onClick={()=>void send(emote.id)}><span aria-hidden="true">{emote.icon}</span>{emote.label}</button>)}</div><p>One emote every three seconds. Reactions disappear automatically.</p><button className="btn-ghost-gold" aria-pressed={muted} onClick={()=>{const next=!muted;setMuted(next);setEvents([]);try{localStorage.setItem('clubhouse-emotes-muted',String(next));}catch{}}}>{muted?'Unmute all emotes':'Mute all emotes'}</button>{shared&&<section className="emote-player-mutes" aria-label="Mute individual players"><h3>Individual player emotes</h3><p>Mute only the players you choose. Other players’ reactions remain visible. These preferences are saved on this device.</p>{players.filter(player=>!player.self).map(player=><div key={player.id}><span>{player.name}</span><button className="btn-ghost-gold" aria-pressed={mutedPlayers.includes(player.id)} onClick={()=>togglePlayer(player.id)}>{mutedPlayers.includes(player.id)?'Unmute':'Mute'} {player.name}</button></div>)}{!players.some(player=>!player.self)&&<p>Other players will appear here when they join the table.</p>}</section>}{error&&<p role="alert">{error}</p>}</GamePanel>}
 </div>;
}
