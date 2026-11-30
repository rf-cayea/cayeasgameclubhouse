import {it,expect} from 'vitest';
import {layout,MAHJONG_LAYOUTS,dealMahjong,removePair,availablePairs,freeTiles,reshuffle} from '../src/lib/mahjong';
import {mahjongCommand,replayMahjong} from '../server/mahjong';
import {TestD1} from './helpers/d1';
import {EconomyStore} from '../server/economy';
import {MAHJONG_SETS} from '../src/lib/mahjong-designs';
it('provides 120 geometrically distinct, supported layouts and 20 themed sets',()=>{
 expect(MAHJONG_LAYOUTS).toHaveLength(120);expect(MAHJONG_SETS).toHaveLength(20);expect(layout(0)).toHaveLength(144);
 const geometries=MAHJONG_LAYOUTS.map(l=>JSON.stringify(layout(l.id).map(({x,y,z})=>[x,y,z])));
 expect(new Set(geometries).size).toBe(120);
});
it.each(MAHJONG_LAYOUTS)('$name has a complete legal solution',l=>{
 const deal=dealMahjong(l.id,123456),actions=deal.solution.map(([a,b])=>({type:'pair' as const,a,b}));
 expect(replayMahjong(l.id,123456,actions)).toBe(true);
});
it('blocks covered tiles and closed sides, permits open sides, and preserves remaining faces on shuffle',()=>{
 const deal=dealMahjong(0,8842);expect(freeTiles(deal.tiles).length).toBeLessThan(deal.tiles.length);
 const blocked=deal.tiles.find(t=>!freeTiles(deal.tiles).some(f=>f.id===t.id))!;
 expect(removePair(deal.tiles,blocked.id,deal.solution[0][0])).toBeNull();
 const next=removePair(deal.tiles,...deal.solution[0])!,changed=reshuffle(next,888)!;
 expect(changed.map(t=>t.face).sort()).toEqual(next.map(t=>t.face).sort());expect(availablePairs(changed).length).toBeGreaterThan(0);
});
it('credits verified clears once and includes Mahjong and Cribbage daily bonuses',async()=>{
 const db=new TestD1(),principal='member:11111111-1111-4111-8111-111111111111',economy=new EconomyStore(db);
 await economy.ensureMember({principal},{wallet:{points:0,owned:[],equipped:{}},awards:[]});
 const run=await mahjongCommand(db,principal,{op:'start',layout:0}) as {id:string;seed:number};
 await expect(mahjongCommand(db,'guest:other',{op:'complete',id:run.id,actions:[]})).rejects.toThrow();
 const actions=dealMahjong(0,run.seed).solution.map(([a,b])=>({type:'pair',a,b}));
 await mahjongCommand(db,principal,{op:'complete',id:run.id,actions});
 await mahjongCommand(db,principal,{op:'complete',id:run.id,actions});
 const view=await economy.read({principal});expect(view.wallet.mahjong_points).toBe(30);
 expect(view.dailyPlay!.games.find(g=>g.game==='mahjong')!.completed).toBe(1);
 expect(view.dailyPlay!.games.some(g=>g.game==='cribbage')).toBe(true);
 const login=await economy.command({principal},{operation:'claim_login_crate',dayKey:view.loginRewards!.dayKey});
 expect(login.wallet.mahjong_points).toBeGreaterThanOrEqual(30);db.sqlite.close();
});
it('earns Mahjong crates, unlocks a portrait set with three fragments and equips it',async()=>{
 const db=new TestD1(),principal='member:22222222-2222-4222-8222-222222222222',economy=new EconomyStore(db,Date.now,()=>0);
 await economy.ensureMember({principal},{wallet:{points:0,owned:[],equipped:{}},awards:[]});
 for(let i=0;i<21;i++){
  const run=await mahjongCommand(db,principal,{op:'start',layout:3}) as {id:string;seed:number};
  const actions=dealMahjong(3,run.seed).solution.map(([a,b])=>({type:'pair',a,b}));
  await mahjongCommand(db,principal,{op:'complete',id:run.id,actions});
 }
 const snapshot=await economy.read({principal});expect(snapshot.rewardCrates!.mahjong.unopened).toBe(3);expect(snapshot.wallet.mahjong_points).toBe(630);
 for(const crate of snapshot.rewardCrates!.mahjong.available)await economy.command({principal},{operation:'open_reward_crate',collection:'mahjong',crateId:crate.id});
 const item=MAHJONG_SETS[0],result=await economy.command({principal},{operation:'equip',slot:'mahjong_tiles',itemId:item.id});
 expect(result.wallet.owned).toContain(item.id);expect(result.wallet.equipped.mahjong_tiles).toBe(item.id);
 db.sqlite.close();
});
