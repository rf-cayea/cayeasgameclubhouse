import {ECONOMY_CATALOG} from '../src/lib/economy-protocol';
import {actPoker,type PokerState} from '../src/lib/poker';
import {randomUUID} from 'node:crypto';
import {afterEach,describe,it,expect} from 'vitest';
import {PokerRooms} from '../server/poker-rooms';
import {EconomyStore} from '../server/economy';
import {TestD1} from './helpers/d1';
import type {Identity} from '../server/rooms';
import type {PokerAction,PokerOptions} from '../src/lib/poker-protocol';
const dbs:TestD1[]=[];afterEach(()=>dbs.splice(0).forEach(d=>d.sqlite.close()));
const host:Identity={principal:'member:11111111-1111-4111-8111-111111111111',jokers:false},peer:Identity={principal:'member:22222222-2222-4222-8222-222222222222',jokers:false},guest:Identity={principal:'guest:poker',jokers:false};
const options:PokerOptions={variant:'classic',jokers:false,mode:'computer',capacity:3,buyIn:1000,hands:5,difficulty:'normal',listed:false,deck:'spades-deck-classic',table:'spades-table-classic'};
function setup(){const db=new TestD1();dbs.push(db);let time=1000000;const store=new PokerRooms(db,()=>time,n=>Math.min(n-1,Math.floor(n*.4))),economy=new EconomyStore(db,()=>time,()=>0);const send=(actor:Identity,action:PokerAction,id=randomUUID())=>store.command(actor,{...action,requestId:id});return {db,store,economy,send,tick:()=>time+=46000};}
describe('Poker Gold accounts and authoritative tables',()=>{
 it('grants 100,000 Gold once, reserves a buy-in once, and refunds a lobby exit once',async()=>{const {store,send}=setup();expect((await store.read(host)).account.gold).toBe(100000);expect((await store.read(host)).account.gold).toBe(100000);expect((await store.read(guest)).account.gold).toBe(0);const action={operation:'create' as const,name:'Host',options:{...options,mode:'online' as const,buyIn:25000,listed:true}},id=randomUUID();const r=await send(host,action,id);expect(r.account.gold).toBe(75000);expect((await send(host,action,id)).account.gold).toBe(75000);await expect(send(host,{...action,options:{...action.options,buyIn:10000}},id)).rejects.toMatchObject({status:409});const left=await send(host,{operation:'leave'});expect(left.account.gold).toBe(100000);expect(left.room).toBeNull();expect((await store.read(host)).account.gold).toBe(100000);});
 it('enforces paid modes, cosmetics, available Gold and online member access on the server',async()=>{const {send,db,store}=setup();for(const variant of ['holdem','omaha'] as const)await expect(send(host,{operation:'create',name:'Host',options:{...options,variant}})).rejects.toMatchObject({status:403});await expect(send(host,{operation:'create',name:'Host',options:{...options,jokers:true}})).rejects.toMatchObject({status:403});await expect(send(host,{operation:'create',name:'Host',options:{...options,deck:'card-deck-fantasy'}})).rejects.toMatchObject({status:403});await expect(send(guest,{operation:'create',name:'Guest',options:{...options,mode:'online'}})).rejects.toMatchObject({status:401});await store.read(host);db.sqlite.prepare("UPDATE poker_accounts SET data=json_set(data,'$.gold',100) WHERE principal=?").run(host.principal);await expect(send(host,{operation:'create',name:'Host',options})).rejects.toThrow('enough Poker Gold');});
 it('runs real-player lobbies with ready checks, revision guards and hidden cards',async()=>{const {send,store}=setup();let r=await send(host,{operation:'create',name:'Host',options:{...options,mode:'online',listed:true,variant:'stud'}});expect((await store.read(peer)).tables).toMatchObject([{code:r.room!.code,buyIn:1000,humans:1}]);let other=await send(peer,{operation:'join',name:'Friend',code:r.room!.code});await expect(send(host,{operation:'start',revision:other.room!.revision})).rejects.toThrow('everyone is ready');other=await send(peer,{operation:'ready',revision:other.room!.revision,ready:true});r=await send(host,{operation:'start',revision:other.room!.revision});expect(r.room!.game!.seats[1].hand.filter(Boolean)).toHaveLength(1);expect(r.room!.game!.seats[0].hand.filter(Boolean)).toHaveLength(3);expect(JSON.stringify(r.room)).not.toContain('member:');expect(r.room!.game).not.toHaveProperty('deck');expect((await store.read(peer)).tables).toEqual([]);await expect(send(host,{operation:'move',revision:r.room!.revision-1,move:{type:'check'}})).rejects.toMatchObject({status:409});const outsider={...host,principal:'member:33333333-3333-4333-8333-333333333333'};await expect(send(outsider,{operation:'join',name:'Late',code:r.room!.code})).rejects.toMatchObject({status:409});});
 it('completes five computer hands, settles Gold once, and opens a crate atomically with a shared fragment',async()=>{const {send,store,economy,tick,db}=setup();await economy.ensureMember(host);let r=await send(host,{operation:'create',name:'Host',options:{...options,capacity:2}});let loops=0;while(r.room?.game?.phase!=='finished'){
  if(++loops>150)throw new Error('No progress');const room=r.room!,g=room.game!;
  if(g.phase==='showdown')r=await send(host,{operation:'next',revision:room.revision});
  else if(g.turn===room.seat)r=await send(host,{operation:'move',revision:room.revision,move:{type:g.legal.canCheck?'check':'call'}});
  else{tick();r=await store.read(host);}
 }
 expect(r.account.activeRoom).toBeNull();expect(r.account.crates).toHaveLength(0);const finalGold=r.account.gold;expect((await store.read(host)).account.gold).toBe(finalGold);expect((await store.read(host)).account.crates).toHaveLength(0);
 const fixtureCrate={id:randomUUID(),channel:'computer',earnedAt:1};db.sqlite.prepare("UPDATE poker_accounts SET data=json_set(data,'$.crates',json(?)) WHERE principal=?").run(JSON.stringify([fixtureCrate]),host.principal);r=await store.read(host);
 const action={operation:'open_crate' as const,crateId:r.account.crates[0].id},id=randomUUID();r=await send(host,action,id);expect(r.account.recent[0].gold).toBeGreaterThanOrEqual(300);expect(r.account.recent[0].gold).toBeLessThanOrEqual(550);expect(r.account.gold).toBe(finalGold+r.account.recent[0].gold);expect((await send(host,action,id)).account.gold).toBe(r.account.gold);expect((await send(host,action)).account.gold).toBe(r.account.gold);
 const view=await economy.read(host);expect(view.rewardCrates!.cards.fragments[r.account.recent[0].itemId]).toBe(1);expect(view.rewardCrates!.cards.unopened).toBe(0);expect(db.sqlite.prepare("SELECT count(*) n FROM economy_ledger WHERE source LIKE 'poker-card-fragment:%'").get()!.n).toBe(1);
 await send(host,{operation:'leave'});expect((await store.read(host)).room).toBeNull();
 });
 it('returns remaining Gold after leaving during a hand without a crate',async()=>{const {send,store,tick}=setup();let r=await send(host,{operation:'create',name:'Host',options});r=await send(host,{operation:'leave'});for(let n=0;n<60&&r.account.activeRoom;n++){tick();r=await store.read(host);}expect(r.account.activeRoom).toBeNull();expect(r.account.crates).toHaveLength(0);expect(r.account.gold).toBeGreaterThan(99000);expect(r.room).toBeNull();});
});

describe('Poker+ multiplayer settlement and concurrent requests',()=>{
 it('transfers only table Gold between real players and awards 700–1,000 Gold crates once',async()=>{
  const {send,store,economy,db}=setup();await economy.ensureMember(host);await economy.ensureMember(peer);
  let r=await send(host,{operation:'create',name:'Host',options:{...options,mode:'online',capacity:2,buyIn:10000}});
  let other=await send(peer,{operation:'join',name:'Friend',code:r.room!.code});other=await send(peer,{operation:'ready',ready:true,revision:other.room!.revision});r=await send(host,{operation:'start',revision:other.room!.revision});
  let count=0;while(r.room!.game!.phase!=='finished'){
   if(++count>100)throw new Error('No progress');const room=r.room!,g=room.game!;
   if(g.phase==='showdown')await send(host,{operation:'next',revision:room.revision});
   else {const actor=g.turn===0?host:peer,personal=await store.read(actor);await send(actor,{operation:'move',revision:personal.room!.revision,move:{type:personal.room!.game!.legal.canCheck?'check':'call'}});}
   r=await store.read(host);
  }
  const p=await store.read(peer);expect(r.account.gold+p.account.gold).toBe(200000);expect(r.account.crates).toHaveLength(0);expect(p.account.crates).toHaveLength(0);
  const fixtureCrate={id:randomUUID(),channel:'human',earnedAt:1};db.sqlite.prepare("UPDATE poker_accounts SET data=json_set(data,'$.crates',json(?)) WHERE principal=?").run(JSON.stringify([fixtureCrate]),peer.principal);p.account.crates=[fixtureCrate as typeof p.account.crates[number]];
  const gold=p.account.gold,opened=await send(peer,{operation:'open_crate',crateId:p.account.crates[0].id});expect(opened.account.recent[0].gold).toBeGreaterThanOrEqual(700);expect(opened.account.recent[0].gold).toBeLessThanOrEqual(1000);expect(opened.account.gold).toBe(gold+opened.account.recent[0].gold);
 });
 it('permits only one concurrent buy-in and never repeats the first-play gift',async()=>{const {send,store,db}=setup();await Promise.all([store.read(host),store.read(host),store.read(host)]);const r=await Promise.allSettled([send(host,{operation:'create',name:'Host',options:{...options,mode:'online',buyIn:25000}}),send(host,{operation:'create',name:'Host',options:{...options,mode:'online',buyIn:25000}})]);expect(r.filter(v=>v.status==='fulfilled')).toHaveLength(1);expect((await store.read(host)).account.gold).toBe(75000);expect(db.sqlite.prepare('SELECT count(*) n FROM poker_rooms').get()!.n).toBe(1);});
});

describe('Poker+ store and shared deck rewards',()=>{
 it.each(['holdem','omaha'] as const)('opens %s with the same single bundle purchase',async variant=>{const {db,economy,send}=setup();await economy.ensureMember(host);db.sqlite.prepare('UPDATE economy_wallets SET points=2000 WHERE user_id=?').run(host.principal.slice(7));const bought=await economy.command(host,{operation:'purchase',itemId:'poker-community',payment:'cash'});expect(bought.wallet.owned).toContain('poker-community');expect(bought.wallet.points).toBe(2000-ECONOMY_CATALOG.find(item=>item.id==='poker-community')!.cashPrice);const r=await send({...host,owned:bought.wallet.owned},{operation:'create',name:'Host',options:{...options,variant}});expect(r.room!.game!.seats[0].hand).toHaveLength(variant==='omaha'?4:2);});
 it('combines Poker+ fragments with the shared deck collection and unlocks at three',async()=>{const {db,store,send,economy}=setup();await economy.ensureMember(host);await store.read(host);const row=db.sqlite.prepare('SELECT data FROM poker_accounts WHERE principal=?').get(host.principal)!;const account=JSON.parse(String(row.data));account.crates=Array.from({length:3},()=>({id:randomUUID(),channel:'computer',earnedAt:1}));db.sqlite.prepare('UPDATE poker_accounts SET data=? WHERE principal=?').run(JSON.stringify(account),host.principal);const deterministic=new PokerRooms(db,()=>1,()=>0);for(const c of account.crates)await deterministic.command(host,{operation:'open_crate',crateId:c.id,requestId:randomUUID()});expect((await economy.wallet(host)).owned).toContain('card-deck-standard');expect((await economy.read(host)).rewardCrates!.cards.fragments['card-deck-standard']).toBe(3);const r=await send({...host,owned:['card-deck-standard']},{operation:'create',name:'Host',options:{...options,deck:'card-deck-standard'}});expect(r.room!.options.deck).toBe('card-deck-standard');});
});

describe('Poker interaction regressions',()=>{
 it('computer poker waits for the human instead of silently standing pat or folding',async()=>{const {store,send,tick}=setup();let r=await send(host,{operation:'create',name:'Host',options:{...options,variant:'draw',capacity:2}});for(let i=0;i<8&&r.room!.game!.turn!==r.room!.seat;i++){tick();r=await store.read(host);}expect(r.room!.game!.turn).toBe(r.room!.seat);const before=r.room!.game;expect(before!.deadline).toBe(0);for(let i=0;i<30;i++)tick();r=await store.read(host);expect(r.room!.game!.turn).toBe(r.room!.seat);expect(r.room!.game!.seats[r.room!.seat].folded).toBe(false);expect(r.room!.game!.phase).toBe(before!.phase);});
 it('the server accepts a full five-card draw and publishes completion without revealing other hole cards',async()=>{const {send,store,tick}=setup();let r=await send(host,{operation:'create',name:'Host',options:{...options,variant:'draw',capacity:2}});for(let n=0;n<30;n++){const room=r.room!,g=room.game!;if(g.phase==='draw'&&g.turn===room.seat)break;if(g.turn===room.seat)r=await send(host,{operation:'move',revision:room.revision,move:{type:g.legal.canCheck?'check':'call'}});else{tick();r=await store.read(host);}}expect(r.room!.game!.phase).toBe('draw');const room=r.room!,before=room.game!.seats[room.seat].hand.filter((c):c is string=>Boolean(c));r=await send(host,{operation:'move',revision:room.revision,move:{type:'draw',cards:before}});expect(r.room!.game!.seats[room.seat].drawn).toBe(true);expect(r.room!.game!.seats[room.seat].hand.some(c=>c&&before.includes(c))).toBe(false);expect(r.room!.game!.seats[1].hand.every(c=>c===null)).toBe(true);});
});

it('resumes a pre-update Draw hand without resetting cards, Gold, or draw completion',async()=>{
 const {db,store,send,tick}=setup();let r=await send(host,{operation:'create',name:'Host',options:{...options,variant:'draw',capacity:2}});
 for(let n=0;n<30;n++){const room=r.room!,g=room.game!;if(g.phase==='draw'&&g.turn===room.seat)break;if(g.turn===room.seat)r=await send(host,{operation:'move',revision:room.revision,move:{type:g.legal.canCheck?'check':'call'}});else{tick();r=await store.read(host);}}
 const before=r.room!,cards=before.game!.seats[before.seat].hand.filter((c):c is string=>Boolean(c));r=await send(host,{operation:'move',revision:before.revision,move:{type:'draw',cards:cards.slice(2)}});
 const code=r.room!.code,row=db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(code)!,legacy=JSON.parse(String(row.data));delete legacy.game.drawDiscard;for(const p of legacy.game.seats)delete p.drawn;
 db.sqlite.prepare('UPDATE poker_rooms SET data=? WHERE code=?').run(JSON.stringify(legacy),code);const resumed=await store.read(host);
 expect(resumed.account.gold).toBe(r.account.gold);expect(resumed.room!.game!.seats[0].hand).toEqual(r.room!.game!.seats[0].hand);expect(resumed.room!.game!.seats[0].drawn).toBe(true);expect(resumed.room!.game!.phase).toBe('betting');
});

it('returns an uncalled bet and keeps an uncontested winner’s hole cards private',async()=>{
 const {db,store,send}=setup();let r=await send(host,{operation:'create',name:'Host',options:{...options,capacity:2}});
 const code=r.room!.code,row=db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(code)!;
 const fixture=JSON.parse(String(row.data)) as {game:PokerState;revision:number;deadline:number};
 actPoker(fixture.game,1,{type:'raise'});fixture.revision++;fixture.deadline=0;
 db.sqlite.prepare('UPDATE poker_rooms SET data=? WHERE code=?').run(JSON.stringify(fixture),code);
 r=await store.read(host);r=await send(host,{operation:'move',revision:r.room!.revision,move:{type:'fold'}});
 expect(r.room!.game!.phase).toBe('showdown');expect(r.room!.game!.pots).toContainEqual({amount:10,winners:[1],hand:'Uncalled bet returned'});
 expect(r.room!.game!.seats[1].hand.every(c=>c===null)).toBe(true);expect(r.room!.game!.seats[1].stack).toBe(1005);
});

describe('stable poker player identity',()=>{
 it('keeps computer names unique against a matching human name, including case',async()=>{
  for(const playerName of ['Nova','NOVA','Ｎｏｖａ']){const {send}=setup();const r=await send(guest,{operation:'create',name:playerName,options:{...options,capacity:6}});const seats=r.room!.game!.seats;expect(new Set(seats.map(p=>p.name.normalize('NFKC').toLowerCase())).size).toBe(6);expect(seats[0]).toMatchObject({name:playerName.normalize('NFKC'),bot:false});expect(seats.slice(1).every(p=>p.bot)).toBe(true);}
 });
 it('reconnects by roster seat even when stored names are stale and the dealer moved',async()=>{
  const {send,store,db}=setup();const r=await send(host,{operation:'create',name:'Nova',options});const code=r.room!.code;
  const row=db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(code)!;const room=JSON.parse(String(row.data));const original=structuredClone(room.game.seats);room.players.reverse();room.game.dealer=2;room.game.seats[0].name='Atlas';room.game.seats[1].name='Wrong computer';room.game.seats[2].name='Host';
  db.sqlite.prepare('UPDATE poker_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
  const again=await store.read(host);expect(again.room!.game!.seats.map(p=>p.name)).toEqual(['Nova','Orion','Vega']);expect(again.room!.game!.seats.map(p=>({hand:p.hand,stack:p.stack}))).toEqual(original.map((p:{hand:string[];stack:number},i:number)=>({hand:i===0?p.hand:p.hand.map(()=>null),stack:p.stack})));expect(again.account.gold).toBe(99000);
 });
 it('repairs an old colliding computer name without moving its cards or Gold',async()=>{
  const {send,store,db}=setup();const r=await send(host,{operation:'create',name:'Nova',options});const code=r.room!.code;const row=db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(code)!;const room=JSON.parse(String(row.data));room.players[1].name='nova';room.game.seats[1].name='nova';const cards=room.game.seats[1].hand,stack=room.game.seats[1].stack;db.sqlite.prepare('UPDATE poker_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);const again=await store.read(host);expect(again.room!.game!.seats[1]).toMatchObject({name:'Orion',stack,bot:true});const saved=JSON.parse(String(db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(code)!.data));expect(saved.game.seats[1].hand).toEqual(cards);
 });
 it('attributes the last move to its seat rather than the next computer to act',async()=>{
  const {send,store,tick}=setup();const r=await send(host,{operation:'create',name:'Host',options});expect(r.room!.game!.turn).toBe(1);tick();const next=await store.read(host);expect(next.room!.game!.turn).toBe(2);expect(next.room!.game!.lastMove).toMatchObject({seat:1,handNumber:1});expect(next.room!.game!.log.join(' ')).toContain('Nova (CPU 1):');
 });
});

// Trusted room fixtures test the real command settlement and replay guards.
it.each(['computer','online'] as const)('awards Poker Gold crates only at the %s win threshold',async mode=>{
 const {send,store,economy,db}=setup();await economy.ensureMember(host);await economy.ensureMember(peer);
 const required=mode==='computer'?7:5;
 for(let n=1;n<=required;n++){
  let r=await send(host,{operation:'create',name:'Host',options:{...options,mode,capacity:2}});
  if(mode==='online'){
   let p=await send(peer,{operation:'join',name:'Peer',code:r.room!.code});
   p=await send(peer,{operation:'ready',revision:p.room!.revision,ready:true});
   r=await send(host,{operation:'start',revision:p.room!.revision});
  }
  const room=JSON.parse(String(db.sqlite.prepare('SELECT data FROM poker_rooms WHERE code=?').get(r.room!.code)!.data));
  room.game.phase='showdown';room.game.handNumber=5;room.game.seats[0].stack=2000;room.game.seats[1].stack=0;
  db.sqlite.prepare('UPDATE poker_rooms SET data=? WHERE code=?').run(JSON.stringify(room),room.code);
  const requestId=randomUUID();r=await send(host,{operation:'next',revision:room.revision},requestId);
  expect(r.account.crates).toHaveLength(n===required?1:0);
  expect((await send(host,{operation:'next',revision:room.revision},requestId)).account.crates).toHaveLength(n===required?1:0);
 }
 expect((await store.read(host)).account.crates[0].channel).toBe(mode==='computer'?'computer':'human');
 expect((await store.read(peer)).account.crates).toHaveLength(0);
});
