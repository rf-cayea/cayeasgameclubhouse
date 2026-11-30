import {afterEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {TestD1} from './helpers/d1';
import {EconomyStore} from '../server/economy';
import {CollectiblesStore} from '../server/collectibles';
import {SEASON_CARDS,type AlbumState} from '../src/lib/collectibles';

const actor={principal:'member:11111111-1111-4111-8111-111111111111'},id=actor.principal.slice(7);
const dbs:TestD1[]=[];afterEach(()=>dbs.splice(0).forEach(db=>db.sqlite.close()));
async function setup(){
 const db=new TestD1();dbs.push(db);const economy=new EconomyStore(db),store=new CollectiblesStore(db);
 await economy.ensureMember(actor,{wallet:{points:1000,owned:[],equipped:{}},awards:[]});await store.read(actor);
 function seed(cards:Record<string,number>,wildCards?:AlbumState['wildCards']){const row=db.sqlite.prepare('SELECT data FROM collectible_albums WHERE user_id=?').get(id)!;const state=JSON.parse(String(row.data))as AlbumState;state.cards=cards;if(wildCards)state.wildCards=wildCards;db.sqlite.prepare('UPDATE collectible_albums SET data=?,revision=revision+1 WHERE user_id=?').run(JSON.stringify(state),id);}
 const command=(operation:'exchange_wild'|'redeem_wild',cardId:string,requestId=randomUUID())=>({operation,cardId,requestId});
 return{db,store,economy,seed,command};
}
describe('rarity-matched collectible Wild Cards',()=>{
 it.each([1,2,3,4]as const)('keeps one original and exchanges five copies for a %s-star Wild Card, then unlocks a chosen missing card once',async stars=>{
  const{store,economy,seed,command}=await setup();const[source,target]=SEASON_CARDS.filter(card=>card.stars===stars);seed({[source.id]:6});
  const before=await economy.wallet(actor),exchange=command('exchange_wild',source.id);
  const receipts=await Promise.all([store.command(actor,exchange),store.command(actor,exchange)]);
  expect(receipts.map(receipt=>receipt.alreadyApplied).sort()).toEqual([false,true]);
  let album=await store.read(actor);expect(album.cards[source.id]).toBe(1);expect(album.wildCards?.[stars]).toBe(1);expect(album.unique).toBe(1);
  const redeem=command('redeem_wild',target.id);await Promise.all([store.command(actor,redeem),store.command(actor,redeem)]);
  album=await store.read(actor);expect(album.cards).toEqual({[source.id]:1,[target.id]:1});expect(album.wildCards?.[stars]).toBe(0);expect(album.unique).toBe(2);expect(await economy.wallet(actor)).toEqual(before);
 });
 it('requires six copies of a single card and never combines different duplicate cards',async()=>{
  const{store,seed,command}=await setup();const[a,b]=SEASON_CARDS;seed({[a.id]:5,[b.id]:5});
  await expect(store.command(actor,command('exchange_wild',a.id))).rejects.toMatchObject({status:409});
  expect((await store.read(actor)).cards).toEqual({[a.id]:5,[b.id]:5});
 });
 it('rejects an already collected card, a different rarity, a forged card and a guest',async()=>{
  const{store,seed,command}=await setup();const common=SEASON_CARDS.find(card=>card.stars===1)!,rare=SEASON_CARDS.find(card=>card.stars===3)!;
  seed({[common.id]:1},{1:1});
  await expect(store.command(actor,command('redeem_wild',common.id))).rejects.toMatchObject({status:409});
  await expect(store.command(actor,{...command('redeem_wild',rare.id),stars:1})).rejects.toMatchObject({status:409});
  await expect(store.command(actor,command('redeem_wild','forged'))).rejects.toMatchObject({status:400});
  await expect(store.command({principal:'guest:example'},command('exchange_wild',common.id))).rejects.toMatchObject({status:401});
  expect((await store.read(actor)).wildCards?.[1]).toBe(1);
 });
 it('allows only one of two competing exchanges when six copies are available',async()=>{
  const{store,seed,command}=await setup(),card=SEASON_CARDS[0];seed({[card.id]:6});
  const results=await Promise.allSettled([store.command(actor,command('exchange_wild',card.id)),store.command(actor,command('exchange_wild',card.id))]);
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  const album=await store.read(actor);expect(album.cards[card.id]).toBe(1);expect(album.wildCards?.[card.stars]).toBe(1);
 });
 it('supports two exchanges from eleven copies while preserving the original',async()=>{
  const{store,seed,command}=await setup(),card=SEASON_CARDS[0];seed({[card.id]:11});
  await Promise.all([store.command(actor,command('exchange_wild',card.id)),store.command(actor,command('exchange_wild',card.id))]);
  const album=await store.read(actor);expect(album.cards[card.id]).toBe(1);expect(album.wildCards?.[card.stars]).toBe(2);
 });
 it('cannot redeem the same Wild Card for two different missing cards concurrently',async()=>{
  const{store,seed,command}=await setup();const[a,b]=SEASON_CARDS.filter(card=>card.stars===1);seed({},{1:1});
  const results=await Promise.allSettled([store.command(actor,command('redeem_wild',a.id)),store.command(actor,command('redeem_wild',b.id))]);
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  const album=await store.read(actor);expect(album.unique).toBe(1);expect(album.wildCards?.[1]).toBe(0);
 });
 it('rejects reused action IDs with another card or another operation',async()=>{
  const{store,seed,command}=await setup();const[a,b]=SEASON_CARDS.filter(card=>card.stars===1);seed({[a.id]:6,[b.id]:6});
  const requestId=randomUUID();await store.command(actor,command('exchange_wild',a.id,requestId));
  await expect(store.command(actor,command('exchange_wild',b.id,requestId))).rejects.toMatchObject({status:409});
  await expect(store.command(actor,command('redeem_wild',b.id,requestId))).rejects.toMatchObject({status:409});
  expect((await store.read(actor)).cards[b.id]).toBe(6);expect((await store.read(actor)).wildCards?.[1]).toBe(1);
 });
});

it('does not exchange a copy held in a pending trade, and permits exchange after its return',async()=>{
 const{db,store,economy,seed,command}=await setup(),card=SEASON_CARDS[0],otherId='22222222-2222-4222-8222-222222222222';
 await economy.ensureMember({principal:`member:${otherId}`});
 db.sqlite.prepare('INSERT INTO social_profiles(user_id,gamer_name,name_key,created_at,updated_at) VALUES(?,?,?,?,?)').run(otherId,'WildPeer','wildpeer',1,1);
 seed({[card.id]:6});
 const offer=await store.command(actor,{operation:'offer_trade',recipient:'WildPeer',give:card.id,requestId:randomUUID()});
 await expect(store.command(actor,command('exchange_wild',card.id))).rejects.toMatchObject({status:409});
 await store.command(actor,{operation:'cancel_trade',tradeId:offer.tradeId});
 await store.command(actor,command('exchange_wild',card.id));
 const album=await store.read(actor);expect(album.cards[card.id]).toBe(1);expect(album.wildCards?.[card.stars]).toBe(1);
});
