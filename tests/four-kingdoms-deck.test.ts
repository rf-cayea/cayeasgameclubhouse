import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {CardArtwork} from '../src/components/CardArtwork';
import {FOUR_KINGDOMS_DECK_ID,fourKingdomsFace} from '../src/lib/four-kingdoms-deck';
import {SHARED_DECKS,PLAYING_CARDS_WITH_JOKERS} from '../src/lib/playing-decks';
import {REWARD_CRATE_POOLS,REWARD_CRATE_META} from '../src/lib/reward-crates';
import {ECONOMY_CATALOG} from '../src/lib/economy-protocol';
import {EconomyStore} from '../server/economy';
import {PokerRooms} from '../server/poker-rooms';
import {TestD1} from './helpers/d1';
import manifest from '../src/lib/media-manifest.json';
const deck=SHARED_DECKS.find(d=>d.id===FOUR_KINGDOMS_DECK_ID)!;
describe('Fantasy Four Kingdoms Poker Deck',()=>{
 it('provides all 54 exact face windows, keeps the supplied sheets intact, and conceals every face behind one back',()=>{
  expect(deck.name).toBe('Fantasy Four Kingdoms Poker Deck');
  expect(ECONOMY_CATALOG.find(i=>i.id===deck.id)?.slot).toBe('card_deck');
  const windows=new Set<string>();
  for(const card of PLAYING_CARDS_WITH_JOKERS){
   const face=fourKingdomsFace(card)!;expect(face).not.toBeNull();
   expect(face.x).toBeGreaterThanOrEqual(0);expect(face.x+face.width).toBeLessThanOrEqual(1536);expect(face.y+face.height).toBeLessThanOrEqual(1024);
   windows.add(JSON.stringify(face));
   const html=renderToStaticMarkup(createElement(CardArtwork,{deck,card}));
   expect(html).toContain(`four-kingdoms-${card}`);expect(html).toContain(`/media/decks/fantasy-four-kingdoms/${face.sheet}`);expect(html).not.toContain('undefined');
  }
  expect(windows.size).toBe(54);expect(fourKingdomsFace('ZZ')).toBeNull();
  const backs=PLAYING_CARDS_WITH_JOKERS.map(card=>renderToStaticMarkup(createElement(CardArtwork,{deck,card,back:true})));
  expect(new Set(backs).size).toBe(1);expect(backs[0]).not.toContain('<image');
  const assets=Object.entries(manifest).filter(([key])=>key.startsWith('decks/fantasy-four-kingdoms/'));
  expect(assets).toHaveLength(5);
  for(const [,item] of assets){const bytes=readFileSync(new URL('../'+item.path,import.meta.url));expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);}
 });
 it('combines card, Cribbage, Solitaire and Poker+ fragments into one permanent deck unlock',async()=>{
  const db=new TestD1(),id='11111111-1111-4111-8111-111111111111',actor={principal:`member:${id}`,jokers:false},store=new EconomyStore(db,Date.now,()=>0);
  try{
   const owned=[...new Set(Object.values(REWARD_CRATE_POOLS).flat().filter(i=>i.id!==deck.id).map(i=>i.id))];
   await store.ensureMember(actor,{wallet:{points:500,owned,equipped:{}},awards:[]});
   let n=0;
   for(const kind of ['cards','cribbage'] as const){
    const crateId=(kind==='cards'?'hearts':'cribbage')+':'+randomUUID();db.sqlite.prepare("INSERT INTO economy_ledger(id,user_id,source,kind,currency,amount,cash,label,detail,created_at) VALUES(?,?,?,'reward','points',0,0,'Earned test crate',?,?)").run(randomUUID(),id,REWARD_CRATE_META[kind].earned+crateId,JSON.stringify({game:kind==='cards'?'hearts':'cribbage',channel:'bot'}),Date.now());
    const result=await store.command(actor,{operation:'open_reward_crate',collection:kind,crateId});n++;
    expect(result.receipt.crate).toMatchObject({itemId:deck.id,fragments:n,unlocked:false});
    for(const related of ['cards','cribbage','solitaire'] as const)expect(result.rewardCrates?.[related].fragments[deck.id]).toBe(n);
   }
   const poker=new PokerRooms(db,Date.now,()=>0);await poker.read(actor);
   const row=db.sqlite.prepare('SELECT data FROM poker_accounts WHERE principal=?').get(actor.principal)!,account=JSON.parse(String(row.data)),crateId=randomUUID();account.crates=[{id:crateId,channel:'computer',earnedAt:Date.now()}];db.sqlite.prepare('UPDATE poker_accounts SET data=? WHERE principal=?').run(JSON.stringify(account),actor.principal);
   const request={operation:'open_crate',crateId,requestId:randomUUID()};
   const result=await poker.command(actor,request);expect(result.account.recent[0]).toMatchObject({itemId:deck.id,fragments:3,unlocked:true});
   await poker.command(actor,request);
   const view=await store.read(actor);expect(view.wallet.owned.filter(i=>i===deck.id)).toHaveLength(1);expect(view.rewardCrates?.solitaire.fragments[deck.id]).toBe(3);
  }finally{db.sqlite.close();}
 });
});
