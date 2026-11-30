import {describe,it,expect} from 'vitest';
import {handScore,pegScore,deal,discard,botDiscard,canPeg,peg,showHand} from '../src/lib/cribbage';
import {cribRoom} from '../server/cribbage-rooms';
import {tableMatches} from '../server/table-matchmaking';
import {TestD1} from './helpers/d1';
describe('cribbage',()=>{
 it('counts the 29 hand, duplicate runs, nobs and the stricter crib flush',()=>{
 expect(handScore(['5H','5D','5C','JS'],'5S').total).toBe(29);
 expect(handScore(['3H','3D','4C','5S'],'KH').parts.find(p=>p.name==='Runs')?.points).toBe(6);
 expect(handScore(['AH','2H','6H','9H'],'KC').parts.find(p=>p.name==='Flush')?.points).toBe(4);
 expect(handScore(['AH','2H','6H','9H'],'KC',true).parts.find(p=>p.name==='Flush')).toBeUndefined();
 expect(pegScore(['7H','8C'])).toBe(2);
 expect(pegScore(['3H','3D','3C'])).toBe(6);
 expect(pegScore(['KH','3H','5C','4D'])).toBe(3);
 });
 it.each([2,3])('plays a complete %i-player game without stuck turns or duplicate cards',seats=>{
 let s=deal(seats),actions=0;
 while(s.winner===null&&actions++<12000){
  if(s.phase==='discard'){const seat=s.kept.findIndex(h=>!h.length);s=discard(s,seat,botDiscard(s,seat));}
  else if(s.phase==='pegging')s=peg(s,canPeg(s,s.turn)[0]);
  else if(s.phase==='show')s=s.showIndex>s.seats?deal(seats,s):showHand(s);
 }
 expect(s.winner).not.toBeNull();expect(s.scores[s.winner!]).toBe(121);expect(actions).toBeLessThan(12000);
 });
 it('keeps online hands and starter private, rejects spectators and stale moves',async()=>{
 const db=new TestD1(),a=await cribRoom(db,'a',{op:'create',seats:3}),b=await cribRoom(db,'b',{op:'join',code:a.code}),c=await cribRoom(db,'c',{op:'join',code:a.code});
 expect(c.waiting).toBe(false);expect(c.state.hands[0].every(x=>x==='?')).toBe(true);expect(c.state.starter).toBe('?');
 await expect(cribRoom(db,'outsider',{code:a.code})).rejects.toThrow();
 const fresh=await cribRoom(db,'a',{code:a.code});
 const next=await cribRoom(db,'a',{op:'discard',code:a.code,revision:fresh.revision,cards:[fresh.state.hands[0][0]]});
 expect(next.state.crib.every(x=>x==='?')).toBe(true);
 await expect(cribRoom(db,'b',{op:'discard',code:a.code,revision:b.revision,cards:[b.state.hands[1][0]]})).rejects.toThrow();
 const end=await cribRoom(db,'a',{op:'end',code:a.code});expect(end.state.phase).toBe('finished');db.sqlite.close();
 });
 it.each(['cribbage','billiards'] as const)('lists a public %s table and removes it when full',async game=>{
 const db=new TestD1(),host=await tableMatches(db,'a',game,{op:'create',seats:2,mode:8}) as {code:string};
 const listing=await tableMatches(db,'b',game,null) as {rooms:{code:string}[]};expect(listing.rooms.map(r=>r.code)).toContain(host.code);
 if(game==='cribbage')await cribRoom(db,'b',{op:'join',code:host.code});
 else {const{poolRoom}=await import('../server/billiards-rooms');await poolRoom(db,'b',host.code,{op:'join'},true);}
 expect((await tableMatches(db,'b',game,null) as {rooms:unknown[]}).rooms).toHaveLength(0);db.sqlite.close();
 });
});

it('earns Cribbage crates once, drops board sets and shared poker deck fragments',async()=>{
 const {EconomyStore}=await import('../server/economy');
 const {CRIB_SETS}=await import('../src/lib/cribbage-designs');
 const {SHARED_DECKS}=await import('../src/lib/playing-decks');
 const db=new TestD1(),principal='member:11111111-1111-4111-8111-111111111111';
 let choice=0;const economy=new EconomyStore(db,Date.now,n=>choice%n);
 await economy.ensureMember({principal},{wallet:{points:0,owned:[],equipped:{}},awards:[]});
 expect(CRIB_SETS).toHaveLength(20);
 for(let i=1;i<=14;i++){
  const r={code:i.toString(16).padStart(8,'0'),computer:true,seat:0,state:{winner:0,message:'Hand · 8 points',shots:14}};
  await economy.settleBilliards(principal,r,[principal,'computer:0'],'cribbage');
  await economy.settleBilliards(principal,r,[principal,'computer:0'],'cribbage');
 }
 const before=await economy.read({principal});expect(before.rewardCrates!.cribbage.unopened).toBe(2);
 const first=await economy.command({principal},{operation:'open_reward_crate',collection:'cribbage',crateId:before.rewardCrates!.cribbage.available[0].id});
 expect(CRIB_SETS.some(d=>d.id===first.receipt.itemId)).toBe(true);
 choice=20;
 const second=await economy.command({principal},{operation:'open_reward_crate',collection:'cribbage',crateId:before.rewardCrates!.cribbage.available[1].id});
 expect(SHARED_DECKS.some(d=>d.id===second.receipt.itemId)).toBe(true);
 db.sqlite.close();
});

it('releases a guest waiting seat and closes a host table when leaving',async()=>{
 const db=new TestD1(),host=await cribRoom(db,'a',{op:'create',seats:3});
 await cribRoom(db,'b',{op:'join',code:host.code});
 await cribRoom(db,'b',{op:'leave',code:host.code});
 const waiting=await cribRoom(db,'a',{code:host.code});expect(waiting.count).toBe(1);expect(waiting.waiting).toBe(true);
 await expect(cribRoom(db,'b',{code:host.code})).rejects.toThrow();
 await cribRoom(db,'a',{op:'leave',code:host.code});
 await expect(cribRoom(db,'c',{op:'join',code:host.code})).rejects.toThrow();
 db.sqlite.close();
});
