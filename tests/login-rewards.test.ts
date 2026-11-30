import {CollectiblesStore} from '../server/collectibles';
import {afterEach,describe,expect,it} from 'vitest';
import {TestD1} from './helpers/d1';
import {RoomStore} from '../server/rooms';
import {SpadesRoomStore} from '../server/spades-rooms';
import {initializeEconomyNode} from '../server/economy-node';
import {initializeSocialNode,nodeSocialBinding} from '../server/social-node';
import {EconomyStore} from '../server/economy';
import {LOGIN_REWARDS,LOGIN_POINT_CURRENCIES,loginDayKey,loginRewardsView} from '../src/lib/login-rewards';
import {ACTIVE_REWARD_CRATE_COLLECTIONS,REWARD_CRATE_POOLS} from '../src/lib/reward-crates';
import {ECONOMY_CATALOG} from '../src/lib/economy-protocol';
const id='11111111-1111-4111-8111-111111111111',actor={principal:`member:${id}`},start=Date.parse('2026-11-16T17:00:00Z');
const cleanup:(()=>void)[]=[];afterEach(()=>cleanup.splice(0).forEach(close=>close()));
async function setup(backend:'node'|'d1',random=(n:number)=>0){
 const cloud=backend==='d1'?new TestD1():null,local=cloud?null:new RoomStore(':memory:'),raw=cloud?.sqlite??local!.db;
 if(local){new SpadesRoomStore(raw);initializeSocialNode(raw);initializeEconomyNode(raw);}cleanup.push(()=>raw.close());
 let now=start;const store=new EconomyStore(cloud??nodeSocialBinding(raw),()=>now,random);
 await store.ensureMember(actor,{wallet:{points:1000,owned:[],equipped:{}},awards:[]});
 return{store,raw,album:new CollectiblesStore(cloud??nodeSocialBinding(raw),()=>now,random),setTime:(time:number)=>{now=time;}};
}
const pools=ACTIVE_REWARD_CRATE_COLLECTIONS.map(collection=>REWARD_CRATE_POOLS[collection]),slots=[...new Set(ECONOMY_CATALOG.filter(item=>pools.some(pool=>pool.some(piece=>piece.id===item.id))).map(item=>item.slot))];
describe('login reward policy and Eastern calendar',()=>{
 it('increases Cash, fragment count and the entire points range each day, within 25–100',()=>{
  expect(LOGIN_REWARDS).toHaveLength(7);expect(LOGIN_POINT_CURRENCIES).not.toEqual(expect.arrayContaining(['crown_court_points']));expect(LOGIN_POINT_CURRENCIES).not.toEqual(expect.arrayContaining(['crown_chance_points']));expect(LOGIN_POINT_CURRENCIES).not.toEqual(expect.arrayContaining(['poker_dice_points']));expect(slots).not.toContain('poker_dice');
  for(const [index,reward] of LOGIN_REWARDS.entries()){expect(reward.minPoints).toBeGreaterThanOrEqual(25);expect(reward.maxPoints).toBeLessThanOrEqual(100);if(index){const before=LOGIN_REWARDS[index-1]!;expect(reward.cash).toBeGreaterThan(before.cash);expect(reward.fragments).toBeGreaterThan(before.fragments);expect(reward.minPoints).toBeGreaterThan(before.maxPoints);}}
 });
 it.each([
  ['2026-11-16T04:59:59Z','2026-11-15','2026-11-16T05:00:00.000Z'],
  ['2026-11-16T05:00:00Z','2026-11-16','2026-11-17T05:00:00.000Z'],
  ['2026-03-08T05:00:00Z','2026-03-08','2026-03-09T04:00:00.000Z'],
  ['2026-11-01T04:00:00Z','2026-11-01','2026-11-02T05:00:00.000Z'],
 ])('resets on the correct Eastern midnight including DST: %s',(time,key,reset)=>{const view=loginRewardsView(Date.parse(time),[]);expect(view.dayKey).toBe(key);expect(new Date(view.nextResetAt).toISOString()).toBe(reset);});
});
describe.each(['node','d1'] as const)('daily login crates on %s',backend=>{
 it('claims once across concurrent tabs, preserves its roll on retry and does not alter game-crate counters',async()=>{
  const{store}=await setup(backend),before=await store.read(actor),dayKey=before.loginRewards!.dayKey;
  const [a,b]=await Promise.all([store.command(actor,{operation:'claim_login_crate',dayKey}),store.command(actor,{operation:'claim_login_crate',dayKey})]);
  expect([a.receipt.alreadyApplied,b.receipt.alreadyApplied].sort()).toEqual([false,true]);expect(a.receipt.loginCrate).toEqual(b.receipt.loginCrate);
  const after=await store.read(actor);expect(after.wallet.points).toBe(1025);expect(after.wallet.f3_points).toBe(25);expect(after.loginRewards).toMatchObject({day:1,claimedToday:true,available:false});
  expect(after.rewardCrates!.poker.totalEarned).toBe(before.rewardCrates!.poker.totalEarned);expect(after.rewardCrates!.poker.totalEarned).toBe(0);
  const item=a.receipt.loginCrate!.fragments[0]!;expect(after.rewardCrates![item.collection].fragments[item.itemId]).toBe(1);
 });
 it('tracks seven escalating claims, pauses missed days, wraps to Day 1 and never pays an old retry again',async()=>{
  const{store,setTime,album}=await setup(backend);let last:any;
  for(let day=1;day<=7;day++){
   setTime(start+(day-1)*3*86400000);const view=(await store.read(actor)).loginRewards!;expect(view.day).toBe(day);
   last=await store.command(actor,{operation:'claim_login_crate',dayKey:view.dayKey});const crate=last.receipt.loginCrate!;
   expect(crate).toMatchObject({day,cash:LOGIN_REWARDS[day-1]!.cash,amount:LOGIN_REWARDS[day-1]!.minPoints});expect(crate.fragments).toHaveLength(day);expect((await album.read(actor)).packs.at(-1)!.stars).toBe(LOGIN_REWARDS[day-1]!.boosterStars);
  }
  expect(last.wallet.points).toBe(1675);expect(last.wallet.f3_points).toBe(LOGIN_REWARDS.reduce((sum,reward)=>sum+reward.minPoints,0));expect(last.loginRewards.recent).toHaveLength(7);expect((await album.read(actor)).packs).toHaveLength(7);
  expect(last.wallet.owned.length).toBeGreaterThan(0);
  const old=await store.command(actor,{operation:'claim_login_crate',dayKey:loginDayKey(start)});expect(old.receipt.alreadyApplied).toBe(true);expect(old.wallet.points).toBe(1675);
  setTime(start+21*86400000);const next=(await store.read(actor)).loginRewards!;expect(next).toMatchObject({day:1,available:true,claimedToday:false});
  const result=await store.command(actor,{operation:'claim_login_crate',dayKey:next.dayKey});expect(result.wallet.points).toBe(1700);
 });
 it('rejects forged rewards, future dates, stale unopened dates and guests',async()=>{
  const{store}=await setup(backend);for(const command of[{operation:'claim_login_crate',dayKey:'2026-11-16',cash:999},{operation:'claim_login_crate',dayKey:'tomorrow'},{operation:'claim_login_crate',dayKey:'2026-11-17'},{operation:'claim_login_crate',dayKey:'2026-11-15'}])await expect(store.command(actor,command)).rejects.toBeDefined();
  await expect(store.command({principal:'guest:test'},{operation:'claim_login_crate',dayKey:'2026-11-16'})).rejects.toBeDefined();expect((await store.wallet(actor)).points).toBe(1000);
 });
 it.each(LOGIN_POINT_CURRENCIES)('awards the selected random currency %s and supports the inclusive maximum roll',async currency=>{
  let calls=0;const{store}=await setup(backend,max=>{calls++;return calls===1?LOGIN_POINT_CURRENCIES.indexOf(currency):calls===2?max-1:0;});
  const result=await store.command(actor,{operation:'claim_login_crate',dayKey:'2026-11-16'});expect(result.receipt.loginCrate).toMatchObject({currency,amount:35});expect(result.wallet[currency]).toBe(35);
 });
 it.each(slots)('includes collectible fragments for slot %s in the daily pool',async slot=>{
  let calls=0;const{store}=await setup(backend,max=>{calls++;return calls===3?slots.indexOf(slot):0;});
  const result=await store.command(actor,{operation:'claim_login_crate',dayKey:'2026-11-16'}),fragment=result.receipt.loginCrate!.fragments[0]!;
  expect(ECONOMY_CATALOG.find(item=>item.id===fragment.itemId)!.slot).toBe(slot);expect(result.rewardCrates![fragment.collection].fragments[fragment.itemId]).toBe(1);
  await store.command(actor,{operation:'buy_fragments',itemId:fragment.itemId,count:1,payment:'cash',requestId:'33333333-3333-4333-8333-333333333333'});
  const completed=await store.command(actor,{operation:'buy_fragments',itemId:fragment.itemId,count:1,payment:'cash',requestId:'44444444-4444-4444-8444-444444444444'});expect(completed.wallet.owned).toContain(fragment.itemId);
 });
});
