import {createFileRoute,Link} from '@tanstack/react-router';
import {useEffect,useRef,useState} from 'react';
import {GameHeader,GamePanel} from '@/components/GameChrome';
import {RUMMY_DECK} from '@/components/CardArtwork';
import {RewardCrates} from '@/components/DiceCrateRewards';
import {useClubhouse} from '@/lib/clubhouse';
import {playingDeck,ownsPlayingDeck,SHARED_DECKS} from '@/lib/playing-decks';
import {matchRequest} from '@/lib/matchmaking-api';
import {notifyEconomy} from '@/lib/economy-api';
import {GoFishTable} from '@/components/GoFishTable';
import {useGameEffects} from '@/lib/game-cues';
import {TableAchievementGuide} from '@/components/TableAchievementGuide';
import type {FishLevel,FishRoom} from '../../server/go-fish-rooms';
import '@/styles/go-fish.css';

export const Route=createFileRoute('/games/go-fish')({
  validateSearch:(value:Record<string,unknown>):{room?:string}=>({room:typeof value.room==='string'&&/^[A-F0-9]{8}$/i.test(value.room)?value.room.toUpperCase():undefined}),
  head:()=>({links:[{rel:'preload',as:'image',href:'/go-fish-bite.avif'}],meta:[{title:'Go Fish — Cayea’s Game Clubhouse'},{name:'description',content:'Play Go Fish against a computer or invite a friend. Collect books, complete daily quests and earn shared-deck fragments.'}]}),
  component:FishGate,
});
function FishGate(){const {user}=useClubhouse();return <GoFish key={user?.id??'guest'}/>;}
function GoFish(){
 const {user,wallet,ready}=useClubhouse(),incoming=Route.useSearch().room,navigate=Route.useNavigate();
 const [room,setRoom]=useState<FishRoom|null>(null),[mode,setMode]=useState<'computer'|'online'>('computer'),[level,setLevel]=useState<FishLevel>('normal');
 const [deckId,setDeck]=useState(wallet?.equipped.spades_deck??RUMMY_DECK.id),[code,setCode]=useState(incoming??'');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[panel,setPanel]=useState<'rules'|'rewards'|'join'|'leave'|null>(null);
 const effects = useGameEffects();
 const latest=useRef<FishRoom|null>(null),pending=useRef(false),alive=useRef(true);
 latest.current=room;
 const deck=(ownsPlayingDeck(wallet?.owned??[],deckId)?playingDeck(deckId):undefined)??RUMMY_DECK;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(wallet?.equipped.spades_deck)setDeck(wallet.equipped.spades_deck);},[wallet?.equipped.spades_deck]);
 function accept(next:FishRoom){const old=latest.current;if(old&&old.code===next.code&&old.revision>next.revision)return;latest.current=next;setRoom(next);if(next.state.finished&&!next.state.message.includes('does not earn rewards')&&old?.state.finished!==true)notifyEconomy();}
 async function command(input:Record<string,unknown>){
  if(pending.current)return false;pending.current=true;setBusy(true);setError('');
  try{const current=latest.current,reply=await matchRequest<FishRoom>('/api/go-fish/room'+(input.op==='read'&&input.code?'?code='+input.code:''),user?.id??null,{...input,code:input.code??current?.code,revision:input.revision??current?.revision});
   if(!alive.current)return false;accept(reply);if(input.op==='create'||input.op==='join'){setPanel(null);setCode(reply.code);void navigate({search:{room:reply.computer?undefined:reply.code},replace:true});}return true;
  }catch(cause){if(alive.current)setError(cause instanceof Error?cause.message:'The Go Fish table could not connect.');const current=latest.current;if(current)try{const fresh=await matchRequest<FishRoom>('/api/go-fish/room?code='+current.code,user?.id??null);if(alive.current)accept(fresh);}catch{/* Keep the table visible for a retry. */}return false;}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{if(incoming&&ready&&!user)setError('Sign in before joining an online Go Fish table.');else if(incoming&&ready&&latest.current?.code!==incoming)void command({op:'join',code:incoming});},[incoming,ready,user?.id]);
 useEffect(()=>{if(!room||room.computer||room.state.finished)return;let stopped=false,reading=false;const timer=setInterval(async()=>{if(reading||pending.current||document.hidden)return;reading=true;try{const current=latest.current;if(!current)return;const next=await matchRequest<FishRoom>('/api/go-fish/room?code='+current.code,user?.id??null);if(!stopped&&alive.current&&latest.current?.code===current.code)accept(next);}catch(cause){if(!stopped&&alive.current)setError(cause instanceof Error?cause.message:'Could not refresh the Go Fish table.');}finally{reading=false;}},1800);return()=>{stopped=true;clearInterval(timer);};},[room?.code,room?.state.finished,user?.id]);
 async function leave(){if(room&&!await command({op:'leave'}))return;if(alive.current){latest.current=null;setRoom(null);setCode('');setError('');void navigate({search:{room:undefined},replace:true});setPanel(null);}}
 const create=()=>void command({op:'create',computer:mode==='computer',level});

 return <div className="game-viewport fish-scene">
  <GameHeader emotes={{game:'go-fish',userId:user?.id??null ,roomCode:room?.computer?null:room?.code}} title="Go Fish" shareRoomCode={room?.waiting?room.code:undefined}><button onClick={()=>setPanel('rules')}>Rules, milestones &amp; achievements</button><button onClick={()=>setPanel('rewards')}>Reward crates</button><button onClick={effects.toggle}>{effects.active?'Sound effects on':'Sound effects off'}</button><Link to="/rewards" search={{game:'go-fish'}}>Milestones &amp; achievements</Link><Link to="/store" search={{category:'decks'}}>Card decks</Link>{room&&<button disabled={busy} onClick={()=>room.state.finished?void leave():setPanel('leave')}>{room.state.finished?'New game':'Leave table'}</button>}</GameHeader>
  <main className="fish-main" aria-label="Go Fish playing table">
   {!room?<section className="clubhouse-setup fish-setup" aria-label="Go Fish setup"><p className="fish-eyebrow">COLLECT FOUR. MAKE A BOOK.</p><h2>Go Fish</h2><p>Ask for matching cards. Collect the most books to win!</p><ol className="fish-steps"><li>Pick a rank in your hand, like a King.</li><li>Ask your opponent for all their Kings.</li><li>Give the matching cards or say Go Fish. Then the asker draws from the pond.</li></ol>
    <p>Collect books of four. Choose the computer for practice or play with a friend. Complete a signed-in match to advance your daily quests.</p>
    <div className="fd-mode-switch" role="group" aria-label="Go Fish mode"><button aria-pressed={mode==='computer'} onClick={()=>setMode('computer')}>Vs computer</button><button aria-pressed={mode==='online'} onClick={()=>setMode('online')}>Play with a friend</button></div>
    {mode==='computer'&&<label>Computer difficulty<select value={level} onChange={event=>setLevel(event.target.value as FishLevel)}><option value="easy">Easy · relaxed play</option><option value="normal">Normal · balanced</option><option value="hard">Hard · asks from its strongest rank</option></select></label>}
    <label>Card deck<select value={deckId} onChange={event=>setDeck(event.target.value)}><option value={RUMMY_DECK.id}>Clubhouse Heritage</option>{SHARED_DECKS.filter(item=>item.id!==RUMMY_DECK.id&&ownsPlayingDeck(wallet?.owned??[],item.id)).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {mode==='online'&&<p>Host a private two-player table, then share the invite link or eight-character code. Your friend can join from any device.</p>}
    <div className="canasta-setup-actions"><button className="btn-gold" disabled={busy||!ready||(mode==='online'&&!user)} onClick={create}>{busy?'Opening table…':mode==='computer'?'Play Go Fish':'Create private table'}</button>{mode==='online'&&<button className="btn-ghost-gold" disabled={busy} onClick={()=>setPanel('join')}>Join with a room code</button>}{mode==='online'&&!user&&<Link className="btn-ghost-gold" to="/auth">Sign in to play online</Link>}</div>
    {!user&&<p>Guest computer practice is available. Sign in before a match to earn points, crates, daily rewards and achievements.</p>}
   </section>:room.waiting?<section className="clubhouse-setup" aria-label="Go Fish waiting room">
    <p className="canasta-eyebrow">YOUR PRIVATE TABLE IS READY</p><h2>Go Fish · {room.code}</h2><p>Waiting for one player to join. Use Share in the game menu to send an invite link, or send the eight-character room code below.</p><label>Room code<input readOnly value={room.code}/></label><div className="canasta-setup-actions"><button className="btn-ghost-gold" disabled={busy} onClick={()=>setPanel('join')}>Join a different room</button><button disabled={busy} onClick={()=>void leave()}>Cancel table</button></div>
   </section>:<>
    <GoFishTable key={room.code} room={room} deck={deck} busy={busy} points={wallet?.go_fish_points??0} move={input=>command({...input,revision:room.revision})}/>
    {room.computer&&room.state.finished&&room.state.winner===room.seat&&<p>{user?'Victory earned 40 Go Fish points.':'Guest practice complete. Sign in before your next match to earn rewards.'} Every five verified wins earns a shared poker-deck fragment crate.</p>}
    {!room.computer&&<p>Online wins earn 60 Go Fish points. Both completed player matches advance your daily quests.</p>}
    <div className="canasta-setup-actions"><button disabled={busy} onClick={()=>room.state.finished?void leave():setPanel('leave')}>{room.state.finished?'New game':'End game'}</button></div>
   </>}
   {error&&<p role="alert">{error}</p>}
  </main>
  {panel==='rules'&&<GamePanel title="Go Fish · rules, milestones & achievements" close={()=>setPanel(null)}><p>Each player starts with seven cards from a standard 52-card deck; jokers are not used. On your turn, ask for a rank that you hold. The other player selects and gives every matching card, then you ask again. When they have no match, they press Go Fish and you press Go Fish to draw one card from the pond. Drawing the requested rank keeps your turn. When you collect all four cards of a rank, the book is recorded automatically. The player with the most books when all thirteen are collected wins.</p><p>Shared poker decks change the card artwork only; Go Fish always uses a standard 52-card set. A signed-in computer win earns 40 Go Fish points. A signed-in online win earns 60. Every five verified computer or online wins earns a Go Fish reward crate with a shared poker-deck fragment. Completed matches also count for the daily Go Fish bonus and quests.</p><p>Milestones and achievements reward verified wins at 1, 5, 10, 25, 50 and 100 wins, with additional milestones at 10, 25, 50 and 100. Earn Go Fish points and CH Cash from the achievement rewards.</p><TableAchievementGuide game="go-fish"/></GamePanel>}
  {panel==='rewards'&&<GamePanel title="Go Fish poker-deck reward crates" close={()=>setPanel(null)}><RewardCrates collection="go-fish"/><Link to="/rewards" search={{game:'go-fish'}}>View Go Fish milestones &amp; achievements</Link></GamePanel>}
  {panel==='join'&&<GamePanel title="Join a Go Fish table" close={()=>setPanel(null)}><p>Enter the eight-character code from your friend’s invitation.</p><label>Room code<input aria-label="Go Fish room code" maxLength={8} value={code} onChange={event=>setCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g,''))}/></label><button className="btn-gold" disabled={busy||code.length!==8||!ready||!user} onClick={()=>void command({op:'join',code})}>Join table</button>{!user&&<p><Link to="/auth">Sign in</Link> to join an online Go Fish table.</p>}{error&&<p role="alert">{error}</p>}</GamePanel>}
  {panel==='leave'&&<GamePanel title="End this Go Fish match?" close={()=>setPanel(null)}><p>Leaving an unfinished match closes it. It will not earn points, crates or mission credit.</p><button className="btn-gold" disabled={busy} onClick={()=>void leave()}>End match</button></GamePanel>}
 </div>;
}
