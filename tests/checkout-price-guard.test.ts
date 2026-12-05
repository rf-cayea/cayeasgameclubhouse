import { afterEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { TestD1 } from './helpers/d1';
import { EconomyStore } from '../server/economy';
import { ECONOMY_CATALOG, fragmentPrice } from '../src/lib/economy-protocol';
const id='11111111-1111-4111-8111-111111111111', actor={principal:`member:${id}`};
let db:TestD1;
afterEach(()=>db?.sqlite.close());
async function setup(){
  db=new TestD1(); const store=new EconomyStore(db,Date.now,()=>0);
  await store.ensureMember(actor,{wallet:{points:2000,rummy_points:2000,owned:[],equipped:{}},awards:[]});
  return store;
}
it('rejects a stale quote without changing balances or ownership, then debits once across concurrent confirmations',async()=>{
  const store=await setup(), item=ECONOMY_CATALOG.find(row=>row.id==='rummy-jokers')!;
  const command={operation:'purchase',itemId:item.id,payment:'game',expectedPrice:item.price};
  const before=await store.wallet(actor);
  await expect(store.command(actor,{...command,expectedPrice:item.price-1})).rejects.toMatchObject({code:'store_price_changed'});
  expect(await store.wallet(actor)).toEqual(before);
  const results=await Promise.all([store.command(actor,command),store.command(actor,command)]);
  expect(results.map(r=>r.receipt.chargedAmount).sort((a,b)=>Number(a)-Number(b))).toEqual([0,item.price]);
  const after=await store.wallet(actor);
  expect(after.rummy_points).toBe(before.rummy_points-item.price);
  expect(after.points).toBe(before.points);
  expect(after.owned).toContain(item.id);
  const replay=await store.command(actor,{...command,expectedPrice:1,payment:'cash'});
  expect(replay.receipt).toMatchObject({alreadyApplied:true,chargedAmount:0});
  expect(replay.wallet).toEqual(after);
});
it('rejects a second independent fragment confirmation at identical price and starting progress; replays original ID',async()=>{
  const store=await setup(),item=ECONOMY_CATALOG.find(row=>row.id==='card-deck-standard')!;
  const command={operation:'buy_fragments',itemId:item.id,count:1,payment:'cash',expectedPrice:fragmentPrice(item,'cash',0),expectedCollected:0,requestId:randomUUID()};
  const before=await store.wallet(actor);
  const first=await store.command(actor,command);
  await expect(store.command(actor,{...command,requestId:randomUUID()})).rejects.toMatchObject({code:'fragment_price_changed'});
  const replay=await store.command(actor,command);
  expect(replay.receipt).toMatchObject({alreadyApplied:true,chargedAmount:0,amount:command.expectedPrice});
  expect(replay.wallet.points).toBe(before.points-command.expectedPrice);
  expect(first.wallet.owned).not.toContain(item.id);
});

it('preserves the Mancala 25 percent reduction and current shared-deck price',()=>{
  expect(ECONOMY_CATALOG.find(row=>row.id==='mancala-gem-1')).toMatchObject({price:351,cashPrice:271});
  expect(ECONOMY_CATALOG.find(row=>row.id==='mancala-marble-1')).toMatchObject({price:294,cashPrice:227});
  expect(ECONOMY_CATALOG.find(row=>row.id==='card-deck-standard')).toMatchObject({price:704,cashPrice:543});
});
