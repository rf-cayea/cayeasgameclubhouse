import {loginDayKey} from '../src/lib/login-rewards';
import {RANKED_WIN_SQL,rankedWinRows} from './leaderboards';
import {DAILY_COMPLETION_SQL,dailyCompletionRows} from './daily-completions';
import {randomBytes,randomInt,randomUUID} from 'node:crypto';
import {POKER_START_GOLD,POKER_VARIANTS,actPoker,nextPokerHand,pokerBot,pokerLegal,pokerPack,shufflePoker,startPoker,type PokerState,type PokerMove} from '../src/lib/poker';
import type {PokerOptions,PokerAccountView,PokerRoomView,PokerResponse,PokerTableSummary,PokerCrate,PokerCrateReceipt,PokerRequest} from '../src/lib/poker-protocol';
import {CLASSIC_DECK,CLASSIC_VENUE,SPADES_VENUES} from '../src/lib/spades-cosmetics';
import {ownsPlayingDeck,playingDeck,canonicalDeckId} from '../src/lib/playing-decks';
import {canonicalCardTable,ownsCardTable} from '../src/lib/card-table-themes';
import {containsProfanity} from '../src/lib/moderation';
import {RummyError} from '../src/lib/rummy-protocol';
import {pokerComputerName} from '../src/lib/poker-players';
import type {Identity} from './rooms';
import type {D1Binding,D1Statement} from './database';
import {EconomyStore} from './economy';
interface Account extends PokerAccountView {revision:number;dailyGoldDay?:string;crateWins?:{human:number;computer:number}}
interface Player {principal:string;name:string;seat:number;ready:boolean;leaving:boolean;funded:boolean;withdrawn:boolean}
interface Room { dailyTracking?:boolean;code:string;revision:number;host:string;options:PokerOptions;players:Player[];game:PokerState|null;updatedAt:number;deadline:number;matchId:string;completed:boolean}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const CODE=/^[A-F0-9]{8}$/;
const stale=()=>new RummyError('The table changed. Review the latest action and try again.',409,'stale');
const isMember=(principal:string)=>principal.startsWith('member:');
function name(value:unknown){const n=typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' '):'';if(n.length<2||n.length>24||/[\p{C}<>]/u.test(n)||containsProfanity(n))throw new RummyError('Use a friendly name with 2–24 characters.');return n;}
function options(value:unknown):PokerOptions {
 if(!value||typeof value!=='object')throw new RummyError('Choose table options.');const o=value as PokerOptions;
 if(!POKER_VARIANTS.some(v=>v.id===o.variant)||typeof o.jokers!=='boolean'||!['computer','online'].includes(o.mode)||!Number.isInteger(o.capacity)||o.capacity<2||o.capacity>6||![5,12].includes(o.hands)||![1000,5000,10000,25000].includes(o.buyIn)||!['easy','normal','hard'].includes(o.difficulty)||typeof o.listed!=='boolean'||typeof o.deck!=='string'||typeof o.table!=='string')throw new RummyError('Choose valid Poker+ table options.');
 return {variant:o.variant,jokers:o.jokers,mode:o.mode,capacity:o.capacity,buyIn:o.buyIn,hands:o.hands,difficulty:o.difficulty,listed:o.mode==='online'&&o.listed,deck:canonicalDeckId(o.deck),table:canonicalCardTable(o.table)};
}
function parse(input:unknown):PokerRequest {
 if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Choose an action.');const v=input as Record<string,unknown>;
 if(typeof v.requestId!=='string'||!UUID.test(v.requestId))throw new RummyError('A unique action ID is required.');const requestId=v.requestId.toLowerCase();
 if(v.operation==='create')return{operation:'create',requestId,name:name(v.name),options:options(v.options)};
 if(v.operation==='join'&&typeof v.code==='string'&&CODE.test(v.code.toUpperCase()))return{operation:'join',requestId,name:name(v.name),code:v.code.toUpperCase()};
 if(v.operation==='open_crate'&&typeof v.crateId==='string'&&UUID.test(v.crateId))return{operation:'open_crate',requestId,crateId:v.crateId.toLowerCase()};
 if(v.operation==='claim_daily_gold'&&typeof v.dayKey==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.dayKey))return {operation:'claim_daily_gold',requestId,dayKey:v.dayKey};
 if(v.operation==='leave')return {operation:'leave',requestId};
 if(!Number.isSafeInteger(v.revision)||Number(v.revision)<1)throw stale();const revision=Number(v.revision);
 if(v.operation==='ready'&&typeof v.ready==='boolean')return{operation:'ready',ready:v.ready,revision,requestId};
 if(v.operation==='start'||v.operation==='next')return{operation:v.operation,revision,requestId};
 if(v.operation==='move'&&v.move&&typeof v.move==='object'){
  const m=v.move as PokerMove;if(['fold','check','call','raise'].includes(m.type))return{operation:'move',revision,requestId,move:{type:m.type} as PokerMove};
  if(m.type==='draw'&&Array.isArray(m.cards)&&m.cards.length<=5&&m.cards.every(c=>typeof c==='string'&&/^(?:[2-9TJQKA][CDHS]|X[12])$/.test(c)))return{operation:'move',revision,requestId,move:{type:'draw',cards:m.cards}};
 }throw new RummyError('That Poker+ action is invalid.');
}
function checkAccess(actor:Identity,o:PokerOptions,appearance=false){
 if(o.mode==='online'&&!isMember(actor.principal))throw new RummyError('Sign in to join online Gold tables. Computer practice is open to guests.',401);
 if(['holdem','omaha'].includes(o.variant)&&!actor.owned?.includes('poker-community'))throw new RummyError('Unlock the Hold’em & Omaha bundle in the store first.',403);
 if(o.jokers&&!actor.owned?.includes('poker-jokers'))throw new RummyError('Unlock Poker+ Joker Mode in the store first.',403);
 if(appearance){
  if(o.deck!==CLASSIC_DECK.id&&(!playingDeck(o.deck)||!ownsPlayingDeck(actor.owned??[],o.deck)))throw new RummyError('Choose a deck from your shared collection.',403);
  if(o.table!==CLASSIC_VENUE.id&&(!SPADES_VENUES.some(t=>t.id===o.table)||!ownsCardTable(actor.owned??[],o.table)))throw new RummyError('Choose a table from your shared collection.',403);
 }
}
function view(room:Room,principal:string):PokerRoomView {
 const me=room.players.find(p=>p.principal===principal&&!p.withdrawn);if(!me)throw new RummyError('You are no longer seated at this table.',403);
 const s=room.game,show=s&&(s.phase==='showdown'||s.phase==='finished')&&s.seats.filter(p=>!p.folded).length>1;
 return {code:room.code,revision:room.revision,host:room.host===principal,seat:me.seat,options:room.options,players:room.players.filter(p=>!p.withdrawn).map(({seat,name,ready,leaving})=>({seat,name,ready,leaving})),game:s?{
  lastMove:s.lastMove??null,phase:s.phase,street:s.street,turn:s.turn,dealer:s.dealer,handNumber:s.handNumber,handLimit:s.handLimit,board:s.board,seats:s.seats.map((p,i)=>({...p,hand:p.hand.map((c,n)=>i===me.seat||(show&&!p.folded)||(s.variant==='stud'&&n>=2&&n<=5)?c:null)})),pots:s.pots,pot:s.phase==='showdown'||s.phase==='finished'?0:s.seats.reduce((sum,p)=>sum+p.contribution,0),log:s.log,legal:pokerLegal(s,me.seat),deadline:room.options.mode==='computer'&&s.turn===me.seat&&!me.leaving?0:room.deadline,leaving:me.leaving,
 }:null};
}
export class PokerRooms {
 constructor(private db:D1Binding,private now=Date.now,private random=(n:number)=>randomInt(n)){}
 private stmt(sql:string,...args:unknown[]){return this.db.prepare(sql).bind(...args);}
 private first<T>(sql:string,...args:unknown[]){return this.stmt(sql,...args).first<T>();}
 private async account(principal:string):Promise<Account>{
  const initial:Account={revision:0,member:isMember(principal),gold:isMember(principal)?POKER_START_GOLD:0,activeRoom:null,lastRoom:null,crates:[],recent:[],hands:0,matches:0};
  await this.stmt('INSERT OR IGNORE INTO poker_accounts(principal,data) VALUES(?,?)',principal,JSON.stringify(initial)).run();
  const row=await this.first<{data:string}>('SELECT data FROM poker_accounts WHERE principal=?',principal);return JSON.parse(row!.data);
 }
 private async load(code:string){
  const row=await this.first<{data:string}>('SELECT data FROM poker_rooms WHERE code=?',code);if(!row)throw new RummyError('Table not found.',404);
  const room=JSON.parse(row.data) as Room,s=room.game;
  // The roster owns identity. Never rotate or infer names from turn/dealer order.
  const used=room.players.filter(p=>!p.principal.startsWith('bot:')).map(p=>p.name);
  for(const p of [...room.players].sort((a,b)=>a.seat-b.seat)){
   if(p.principal.startsWith('bot:')){
    if(used.some(n=>n.normalize('NFKC').toLocaleLowerCase('en-US')===p.name.normalize('NFKC').toLocaleLowerCase('en-US')))p.name=pokerComputerName(used);
    used.push(p.name);
   }
   if(s?.seats[p.seat]){s.seats[p.seat].name=p.name;s.seats[p.seat].bot=p.principal.startsWith('bot:');}
  }
  if(s?.variant==='draw'&&!s.drawDiscard){
   const inPlay=new Set([...s.deck,...s.board,...s.seats.flatMap(p=>p.hand)]);
   s.drawDiscard=pokerPack(s.jokers).filter(c=>!inPlay.has(c));
   s.seats.forEach((p,i)=>{p.drawn=s.street>0&&(s.phase!=='draw'||!s.drawPending.includes(i));});
  }
  return room;
 }
 private accountWrites(principal:string,a:Account):D1Statement[]{const revision=a.revision;return [this.stmt("INSERT INTO command_guards(valid) SELECT CASE WHEN (SELECT json_extract(data,'$.revision') FROM poker_accounts WHERE principal=?)=? THEN 1 ELSE 0 END",principal,revision),this.stmt('UPDATE poker_accounts SET data=? WHERE principal=?',JSON.stringify({...a,revision:revision+1}),principal)];}
 private deadline(room:Room){const s=room.game;if(!s)return;const p=room.players.find(p=>p.seat===s.turn&&!p.withdrawn);room.deadline=room.options.mode==='computer'&&p&&!p.leaving&&!p.principal.startsWith('bot:')?0:this.now()+(p&&!p.leaving&&!p.principal.startsWith('bot:')?45000:1000);}
 private start(room:Room){const names=Array.from({length:room.options.mode==='computer'?room.options.capacity:room.players.length},(_,i)=>room.players.find(p=>p.seat===i)!.name);room.game=startPoker(names,room.options,shufflePoker(room.options.jokers,this.random));room.game.seats.forEach((p,i)=>{p.bot=Boolean(room.players.find(player=>player.seat===i)?.principal.startsWith('bot:'));});this.deadline(room);}
 private async list(actor:Identity):Promise<PokerTableSummary[]>{
  const id=isMember(actor.principal)?actor.principal.slice(7):'';
  const row=await this.first<{data:string}>(`SELECT json_group_array(json(data)) data FROM (SELECT data FROM poker_rooms WHERE json_extract(data,'$.options.listed')=1 AND json_extract(data,'$.game') IS NULL AND json_extract(data,'$.updatedAt')>? AND json_array_length(data,'$.players')<json_extract(data,'$.options.capacity') AND NOT EXISTS(SELECT 1 FROM json_each(data,'$.players') p JOIN social_blocks b ON (b.blocker_id=? AND b.blocked_id=substr(json_extract(p.value,'$.principal'),8)) OR (b.blocked_id=? AND b.blocker_id=substr(json_extract(p.value,'$.principal'),8))) ORDER BY json_extract(data,'$.updatedAt') DESC LIMIT 30)`,this.now()-7200000,id,id);
  return (JSON.parse(row?.data??'[]') as Room[]).map(r=>({code:r.code,host:r.players.find(p=>p.principal===r.host)!.name,variant:r.options.variant,jokers:r.options.jokers,humans:r.players.length,capacity:r.options.capacity,buyIn:r.options.buyIn,hands:r.options.hands}));
 }
 private async completion(room:Room,accounts:Map<string,Account>,statements:D1Statement[]){
  const s=room.game;if(!s||!['showdown','finished'].includes(s.phase))return;
  const ending=s.phase==='finished';
  for(const player of room.players){
   if(player.withdrawn||player.principal.startsWith('bot:'))continue;
   const account=accounts.get(player.principal)??await this.account(player.principal);accounts.set(player.principal,account);
   // Each resolved hand is counted exactly once by its hand-number receipt in the room.
   if(ending||player.leaving){
    if(player.funded){if(account.activeRoom!==room.code)throw new Error('Poker escrow ownership mismatch.');account.gold+=s.seats[player.seat].stack;player.funded=false;}
    account.activeRoom=null;account.lastRoom=ending&&!player.leaving?room.code:null;
    if(ending&&!player.leaving&&!room.completed&&account.member){
     account.matches++;account.hands+=s.handNumber;
     if(s.handNumber>=5 && s.seats[player.seat].stack>Math.max(...s.seats.filter((_,i)=>i!==player.seat).map(seat=>seat.stack))){
      const channel=room.options.mode==='online'?'human':'computer',required=channel==='human'?5:7;
      account.crateWins??={human:0,computer:0};account.crateWins[channel]++;
      if(account.crateWins[channel]%required===0)account.crates.push({id:randomUUID(),channel,earnedAt:this.now()});
     }
    }
    if(player.leaving){player.withdrawn=true;s.seats[player.seat].stack=0;}
   }
  }
  if(ending)room.completed=true;
  if(!ending&&s.seats.filter(p=>p.stack>0).length<2){s.phase='finished';await this.completion(room,accounts,statements);}
  // Completed members can review the final hand until returning to the lobby.

 }
 private async commit(room:Room|null,accounts:Map<string,Account>,extra:D1Statement[]=[]){
  const statements:D1Statement[]=[];
  if(room){const revision=room.revision;room.revision++;room.updatedAt=this.now();statements.push(this.stmt("INSERT INTO command_guards(valid) SELECT CASE WHEN COALESCE((SELECT json_extract(data,'$.revision') FROM poker_rooms WHERE code=?),0)=? THEN 1 ELSE 0 END",room.code,revision),this.stmt('INSERT INTO poker_rooms(code,data) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data',room.code,JSON.stringify(room)));}
  if(room?.dailyTracking&&room.completed&&room.game?.phase==='finished'&&room.game.handNumber>=5&&room.options.mode==='online'&&room.players.filter(player=>!player.withdrawn).every(player=>isMember(player.principal))){
   const top=Math.max(...room.game.seats.map(seat=>seat.stack)),winners=room.players.filter(player=>!player.withdrawn&&!player.leaving&&room.game!.seats[player.seat].stack===top);
   if(winners.length===1)for(const row of rankedWinRows('poker',room.matchId,'online',[winners[0]!.principal.slice(7)],this.now()))statements.push(this.stmt(RANKED_WIN_SQL,...row));
  }
  if(room)for(const row of dailyCompletionRows('poker',room.matchId,room.options.mode,Boolean(room.dailyTracking&&room.completed&&room.game?.phase==='finished'),room.players,this.now()))statements.push(this.stmt(DAILY_COMPLETION_SQL,...row));
  for(const [principal,a] of accounts)statements.push(...this.accountWrites(principal,a));
  await this.db.batch([...statements,...extra,this.stmt('DELETE FROM command_guards')]);
 }
 private conflict(e:unknown){return /room_revision_matches|UNIQUE constraint failed/.test(String(e));}
 async read(actor:Identity,attempts=5,reviewCode?:string):Promise<PokerResponse>{
  let a=await this.account(actor.principal),room:Room|null=(a.activeRoom??a.lastRoom)?await this.load((a.activeRoom??a.lastRoom)!):null;
  if(!room&&reviewCode){const r=await this.load(reviewCode);if(r.game?.phase==='finished'&&r.players.some(p=>p.principal===actor.principal&&!p.withdrawn))room=r;}
  const s=room?.game;
  const turnPlayer=room?.players.find(p=>p.seat===s?.turn&&!p.withdrawn);
  const timed=room?.options.mode==='online'||!turnPlayer||turnPlayer.leaving||turnPlayer.principal.startsWith('bot:');
  if(room&&s&&timed&&['betting','draw'].includes(s.phase)&&this.now()>=room.deadline){
   const p=room.players.find(p=>p.seat===s.turn&&!p.withdrawn),automated=!p||p.leaving||room.options.mode==='computer'&&p.principal.startsWith('bot:');
   let move:PokerMove;
   if(automated&&!p?.leaving)move=pokerBot(s,s.turn,this.random);
   else if(s.phase==='draw')move={type:'draw',cards:[]};
   else move={type:pokerLegal(s,s.turn).canCheck?'check':'fold'};
   actPoker(s,s.turn,move,this.random);this.deadline(room);const accounts=new Map<string,Account>();await this.completion(room,accounts,[]);
   try{await this.commit(room,accounts);}catch(e){if(attempts>1&&this.conflict(e))return this.read(actor,attempts-1,reviewCode);throw e;}
   a=await this.account(actor.principal);if(room.players.find(p=>p.principal===actor.principal)?.withdrawn)room=null;
  }
  return {account:this.publicAccount(a),room:room?view(room,actor.principal):null,tables:room?[]:await this.list(actor)};
 }
 private publicAccount(a:Account):PokerAccountView {const {revision,...publicData}=a;void revision;return {...publicData,dailyGold:{dayKey:loginDayKey(this.now()),claimed:a.dailyGoldDay===loginDayKey(this.now()),amount:1000}};}
 async command(actor:Identity,input:unknown,attempts=5):Promise<PokerResponse>{
  const c=parse(input),payload=JSON.stringify(c),principal=actor.principal;
  const prior=await this.first<{payload:string}>('SELECT payload FROM poker_requests WHERE principal=? AND request_id=?',principal,c.requestId);
  if(prior){if(prior.payload!==payload)throw new RummyError('This action ID was used for another action.',409);return this.read(actor);}
  const a=await this.account(principal),accounts=new Map([[principal,a]]);let room:Room|null=null;const extra:D1Statement[]=[];
  const reserve=(account:Account,code:string,buyIn:number)=>{if(account.activeRoom)throw new RummyError('Leave your current Poker+ table before joining another.',409);if(account.member){if(account.gold<buyIn)throw new RummyError('You do not have enough Poker Gold for this buy-in.',409);account.gold-=buyIn;}account.activeRoom=code;account.lastRoom=null;};
  if(c.operation==='claim_daily_gold'){
   if(!a.member)throw new RummyError('Sign in to claim daily Poker Gold.',401);
   if(c.dayKey!==loginDayKey(this.now()))throw new RummyError('The daily bonus reset. Refresh Poker+ to claim today’s bonus.',409);
   if(a.dailyGoldDay===c.dayKey)return this.read(actor);
   if(!Number.isSafeInteger(a.gold)||a.gold+1000>2000000000)throw new RummyError('This bonus would exceed your Gold balance limit.',409);
   a.gold+=1000;a.dailyGoldDay=c.dayKey;
  }else if(c.operation==='open_crate'){
   if(!a.member)throw new RummyError('Sign in to collect Poker Gold and deck fragments.',401);
   const index=a.crates.findIndex(crate=>crate.id===c.crateId);if(index<0){if(a.recent.some(r=>r.id===c.crateId))return this.read(actor);throw new RummyError('That reward crate is unavailable.',404);}
   const crate=a.crates[index],gold=crate.channel==='human'?700+this.random(301):300+this.random(251);
   const fragment=await new EconomyStore(this.db,this.now,this.random).pokerFragmentPlan(actor,crate.id);extra.push(...fragment.statements);
   a.gold+=gold;a.crates.splice(index,1);const receipt:PokerCrateReceipt={id:crate.id,gold,itemId:fragment.itemId,fragments:fragment.fragments,unlocked:fragment.unlocked};a.recent=[receipt,...a.recent].slice(0,8);
  } else if(c.operation==='create'){
   checkAccess(actor,c.options,true);if(c.options.listed&&actor.nameFlagged)throw new RummyError('Update your gamer name before hosting a public table.',403);
   const code=randomBytes(4).toString('hex').toUpperCase();reserve(a,code,c.options.buyIn);
   room={code,dailyTracking:true,revision:0,host:principal,options:c.options,players:[{principal,name:c.name,seat:0,ready:true,leaving:false,funded:a.member,withdrawn:false}],game:null,updatedAt:this.now(),deadline:0,matchId:randomUUID(),completed:false};
   if(c.options.mode==='computer'){
    // Bots have practice stacks; they never have accounts or receive rewards.
    for(let i=1;i<c.options.capacity;i++)room.players.push({principal:`bot:${code}:${i}`,name:pokerComputerName(room.players.map(p=>p.name)),seat:i,ready:true,leaving:false,funded:false,withdrawn:false});this.start(room);
   }
  }else if(c.operation==='join'){
   room=await this.load(c.code);checkAccess(actor,room.options);
   if(room.options.mode!=='online'||room.game||room.players.length>=room.options.capacity)throw new RummyError('This table is full or has already started.',409);
   if(room.options.listed&&actor.nameFlagged)throw new RummyError('Update your gamer name before joining a public table.',403);
   const peers=room.players.map(p=>p.principal.slice(7)),id=principal.slice(7);const blocked=await this.first(`SELECT 1 FROM social_blocks b JOIN json_each(?) p ON (b.blocker_id=? AND b.blocked_id=p.value) OR (b.blocked_id=? AND b.blocker_id=p.value) LIMIT 1`,JSON.stringify(peers),id,id);if(blocked)throw new RummyError('This table is unavailable.',403);
   reserve(a,room.code,room.options.buyIn);room.players.push({principal,name:c.name,seat:room.players.length,ready:false,leaving:false,funded:true,withdrawn:false});
  }else{
   if(!a.activeRoom&&!a.lastRoom)throw new RummyError('You are not seated at a Poker+ table.',409);room=await this.load((a.activeRoom??a.lastRoom)!);const p=room.players.find(p=>p.principal===principal&&!p.withdrawn);if(!p)throw new RummyError('Join the table first.',403);
   if('revision' in c&&c.revision!==room.revision)throw stale();
   if(c.operation==='leave'){
    if(!room.game){if(p.funded){a.gold+=room.options.buyIn;p.funded=false;}a.activeRoom=null;room.players=room.players.filter(other=>other!==p);room.players.forEach((other,i)=>{other.seat=i;});if(room.host===principal&&room.players.length){room.host=room.players[0].principal;room.players[0].ready=true;}if(!room.players.length)room.options.listed=false;}
    else {p.leaving=true;if(room.game.turn===p.seat&&['betting','draw'].includes(room.game.phase))room.deadline=Math.min(room.deadline,this.now()+1000);}
   }else if(c.operation==='ready'){
    if(room.game||room.host===principal)throw new RummyError('Only guests in the lobby can change Ready.');p.ready=c.ready;
   }else if(c.operation==='start'){
    if(room.host!==principal||room.game||room.players.length<2||room.players.some(p=>!p.ready))throw new RummyError('The host can start when at least two players are seated and everyone is ready.');this.start(room);
   }else if(c.operation==='next'){
    if(!room.game||room.game.phase!=='showdown')throw new RummyError('Finish this hand first.');nextPokerHand(room.game,shufflePoker(room.options.jokers,this.random));this.deadline(room);
   }else if(c.operation==='move'){
    if(!room.game||p.leaving)throw new RummyError('Wait for your next table.');try{actPoker(room.game,p.seat,c.move,this.random);}catch(e){throw new RummyError(e instanceof Error?e.message:'Choose a legal move.');}this.deadline(room);
   }
  }
  if(room)await this.completion(room,accounts,extra);
  extra.push(this.stmt('INSERT INTO poker_requests(principal,request_id,payload,created_at) VALUES(?,?,?,?)',principal,c.requestId,payload,this.now()));
  try{await this.commit(room,accounts,extra);}catch(e){if(attempts>1&&this.conflict(e))return this.command(actor,input,attempts-1);throw e;}
  const latest=await this.account(principal);return {account:this.publicAccount(latest),room:room&&room.players.some(p=>p.principal===principal&&!p.withdrawn)?view(room,principal):(latest.activeRoom??latest.lastRoom)?view(await this.load((latest.activeRoom??latest.lastRoom)!),principal):null,tables:latest.activeRoom?[]:await this.list(actor)};
 }
}
