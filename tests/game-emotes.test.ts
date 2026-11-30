import {afterEach,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {GameEmoteStore} from '../server/game-emotes';
import {EMOTE_GAMES,gameEmotes,type EmoteGame} from '../src/lib/game-emotes';
import {TestD1} from './helpers/d1';

const tables={rummy:'rooms',spades:'spades_rooms','five-dice':'five_dice_rooms',farkle:'farkle_rooms','crown-court':'crown_court_rooms','crown-chance':'crown_chance_rooms',dominoes:'domino_rooms',backgammon:'backgammon_rooms',carrom:'carrom_rooms',poker:'poker_rooms','crazy-eights':'classic_card_rooms',hearts:'classic_card_rooms'} as const;
const actor='guest:host',peer='member:11111111-1111-4111-8111-111111111111',code='AABB1234';
const dbs:TestD1[]=[];afterEach(()=>dbs.splice(0).forEach(db=>db.sqlite.close()));
function setup(game:keyof typeof tables='carrom'){
 const db=new TestD1();dbs.push(db);let time=10000;const store=new GameEmoteStore(db,()=>time);
 const members=[{principal:actor,id:'host',name:'Host',ready:true},{principal:peer,id:'peer',name:'Peer',ready:true}];
 const room={code,kind:game==='crazy-eights'?'eights':game==='hearts'?'hearts':undefined,status:'playing',members:game==='poker'||game==='hearts'||game==='crazy-eights'?undefined:members,players:members,options:{},state:{privateHand:['hidden']},revision:4};
 const table=tables[game],updated=table==='rooms'||table==='spades_rooms';
 db.sqlite.prepare(`INSERT INTO ${table}(code,data${updated?',updated_at':''}) VALUES(?,?${updated?',1':''})`).run(code,JSON.stringify(room));
 return{db,store,room,table,tick:(ms:number)=>time+=ms,send:(emoteId='hello',requestId=randomUUID())=>store.send(actor,game,code,{emoteId,requestId})};
}
describe('seven game-specific player emotes',()=>{
 it('supplies exactly seven distinct phrases to all supported games',()=>{
  expect(EMOTE_GAMES).toHaveLength(21);
  for(const game of EMOTE_GAMES){const emotes=gameEmotes(game);expect(emotes).toHaveLength(7);expect(emotes.slice(0,3).map(emote=>emote.label)).toEqual(['Hello!','Your turn!','Good game!']);expect(new Set(emotes.map(emote=>emote.id)).size).toBe(7);expect(new Set(emotes.map(emote=>emote.label)).size).toBe(7);}
  expect(gameEmotes('carrom').map(emote=>emote.label)).toContain('Queen covered!');expect(gameEmotes('farkle').map(emote=>emote.label)).toContain('Hot dice!');
 });
 it.each(Object.keys(tables) as (keyof typeof tables)[])('shares %s emotes only with the real table roster',async game=>{
  const{db,store,send,table}=setup(game),before=db.sqlite.prepare(`SELECT data FROM ${table} WHERE code=?`).get(code)!.data;
  await send('game-1');const view=await store.read(peer,game,code);expect(view.events).toMatchObject([{emoteId:'game-1',name:'Host',createdAt:10000}]);expect(JSON.stringify(view)).not.toContain('hidden');expect(JSON.stringify(view)).not.toContain(actor);
  await expect(store.read('guest:outsider',game,code)).rejects.toMatchObject({status:403});await expect(store.send('guest:outsider',game,code,{emoteId:'hello',requestId:randomUUID()})).rejects.toMatchObject({status:403});
  expect(db.sqlite.prepare(`SELECT data FROM ${table} WHERE code=?`).get(code)!.data).toBe(before);
 });
 it('rejects arbitrary text, forged sender names, unknown emotes and malformed IDs',async()=>{
  const{store}=setup();
  for(const input of [{requestId:randomUUID(),emoteId:'hello',name:'Spoofed'},{requestId:randomUUID(),emoteId:'custom text'},{requestId:'bad',emoteId:'hello'},{requestId:randomUUID(),emoteId:'hello',text:'custom text'}])await expect(store.send(actor,'carrom',code,input)).rejects.toMatchObject({status:400});
  await expect(store.read(actor,"carrom';DROP TABLE rooms",code)).rejects.toMatchObject({status:400});
 });
 it('deduplicates retries and atomically enforces the three-second sender cooldown',async()=>{
  const{store,send,tick}=setup(),requestId=randomUUID();await Promise.all([send('hello',requestId),send('hello',requestId)]);expect((await store.read(peer,'carrom',code)).events).toHaveLength(1);
  await expect(send('your-turn')).rejects.toMatchObject({status:429});tick(3000);
  const results=await Promise.allSettled([send('your-turn'),send('good-game')]);expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);expect((await store.read(peer,'carrom',code)).events).toHaveLength(2);
  await expect(send('game-1',requestId)).rejects.toMatchObject({status:409});
 });
 it('expires old reactions and cleans old event records without affecting game data',async()=>{
  const{db,store,send,tick}=setup();await send();tick(15001);expect((await store.read(peer,'carrom',code)).events).toEqual([]);tick(600000);await send();expect(db.sqlite.prepare('SELECT count(*) n FROM game_emotes').get()!.n).toBe(1);
 });
 it('blocks a departed player and a player requesting the other classic-card game',async()=>{
  const{db,store,room,table}=setup('hearts');await expect(store.read(actor,'crazy-eights',code)).rejects.toMatchObject({status:403});
  room.players=room.players.filter(player=>player.principal!==peer);db.sqlite.prepare(`UPDATE ${table} SET data=? WHERE code=?`).run(JSON.stringify(room),code);await expect(store.read(peer,'hearts',code)).rejects.toMatchObject({status:403});
 });
 it.each(['faith-3','3-gems'] as EmoteGame[])('keeps solo %s reactions local instead of publishing them to a table',async game=>{
  const{store}=setup();await expect(store.read(actor,game,code)).rejects.toMatchObject({status:400});
 });
});

describe('new game table memberships',()=>{
 it.each(['canasta','go-fish','cribbage','billiards','mancala'] as const)('supports string members in %s and rejects outsiders',async game=>{
  const {db,store}=setup();const table=game.replace('-','_')+'_rooms';
  db.sqlite.exec(`CREATE TABLE IF NOT EXISTS ${table}(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL)`);
  db.sqlite.prepare(`INSERT INTO ${table}(code,revision,data) VALUES(?,0,?)`).run(code,JSON.stringify({members:[actor,peer]}));
  const result=await store.send(actor,game,code,{requestId:randomUUID(),emoteId:'game-1'});expect(result.events[0].name).toBe('Player 1');
  expect((await store.read(peer,game,code)).events).toHaveLength(1);await expect(store.read('guest:outsider',game,code)).rejects.toMatchObject({status:403});
 });
});

describe('individual emote senders',()=>{
 it('returns distinct stable sender IDs and a roster before anyone sends',async()=>{
  const {store,send}=setup();const before=await store.read(actor,'carrom',code);
  expect(before.players).toHaveLength(2);expect(before.players!.filter(player=>player.self)).toHaveLength(1);
  expect(before.players![0].id).not.toBe(before.players![1].id);
  const result=await send();expect(result.events[0].senderId).toBe(before.players!.find(player=>player.self)!.id);
  const otherView=await store.read(peer,'carrom',code);expect(otherView.events[0].senderId).toBe(result.events[0].senderId);
  expect(JSON.stringify(result)).not.toContain(actor);expect(JSON.stringify(result)).not.toContain(peer);
 });
});
