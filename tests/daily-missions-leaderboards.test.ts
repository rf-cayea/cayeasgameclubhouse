import {afterEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {TestD1} from './helpers/d1';
import {RoomStore} from '../server/rooms';
import {SpadesRoomStore} from '../server/spades-rooms';
import {initializeSocialNode,nodeSocialBinding} from '../server/social-node';
import {initializeEconomyNode} from '../server/economy-node';
import {EconomyStore} from '../server/economy';
import {FarkleRoomStore} from '../server/farkle-rooms';
import {DAILY_COMPLETION_SQL,dailyCompletionRows} from '../server/daily-completions';
import {LeaderboardStore,RANKED_WIN_SQL,rankedWinRows} from '../server/leaderboards';
import {DAILY_GAMES,DAILY_MISSIONS} from '../src/lib/daily-missions';
import {currentLeaderboardWindow,leaderboardWindow,leaderboardPrize} from '../src/lib/leaderboards';
const user='11111111-1111-4111-8111-111111111111',actor={principal:`member:${user}`,jokers:false},peer={principal:'member:22222222-2222-4222-8222-222222222222',jokers:false},start=Date.parse('2026-11-16T17:00:00Z');
const cleanup:(()=>void)[]=[];afterEach(()=>cleanup.splice(0).forEach(close=>close()));
async function setup(backend:'node'|'d1'){
 const cloud=backend==='d1'?new TestD1():null,local=cloud?null:new RoomStore(':memory:'),raw=cloud?.sqlite??local!.db;
 if(local){new SpadesRoomStore(raw);initializeSocialNode(raw);initializeEconomyNode(raw);}cleanup.push(()=>raw.close());
 const binding=cloud??nodeSocialBinding(raw);let now=start,selection=0;const store=new EconomyStore(binding,()=>now,(max)=>selection%max),leaderboard=new LeaderboardStore(binding,()=>now);
 await store.ensureMember(actor,{wallet:{points:1000,owned:[],equipped:{}},awards:[]});
 const event=(game:any,matchId=randomUUID(),time=now,player=actor)=>{for(const row of dailyCompletionRows(game,matchId,'online',true,[player],time))raw.prepare(DAILY_COMPLETION_SQL).run(...row);return matchId;};
 const win=(playerId=user,time=now,game='rummy',matchId=randomUUID())=>{for(const row of rankedWinRows(game,matchId,'online',[playerId],time))raw.prepare(RANKED_WIN_SQL).run(...row);return matchId;};
 return{store,raw,binding,event,win,leaderboard,setSelection:(value:number)=>{selection=value;},setTime:(time:number)=>{now=time;}};
}
describe('daily and leaderboard policy',()=>{
 it('has 46 distinct quests and 19 per-game bonuses',()=>{expect(DAILY_GAMES).toHaveLength(19);expect(DAILY_MISSIONS).toHaveLength(46);expect(new Set(DAILY_MISSIONS.map(m=>m.id)).size).toBe(46);});
 it('only builds completion rows for signed-in finishers and excludes practice, local games and departures',()=>{
  const id=randomUUID();for(const mode of ['guest','local','practice'])expect(dailyCompletionRows('carrom',id,mode,true,[actor],start)).toEqual([]);
  expect(dailyCompletionRows('carrom',id,'bot',false,[actor],start)).toEqual([]);
  expect(dailyCompletionRows('carrom',id,'online',true,[{principal:'guest:abc'},{...actor,withdrawn:true},{...peer,leaving:true}],start)).toEqual([]);
  expect(dailyCompletionRows('carrom',id,'bot',true,[actor,actor],start)).toHaveLength(1);
  expect(rankedWinRows('carrom',id,'bot',[user],start)).toEqual([]);
 });
 it('uses Monday and calendar-month boundaries in Eastern time including DST',()=>{
  expect(currentLeaderboardWindow('week',Date.parse('2026-11-16T04:59:59Z')).key).toBe('2026-11-09');
  expect(currentLeaderboardWindow('week',Date.parse('2026-11-16T05:00:00Z')).key).toBe('2026-11-16');
  const spring=leaderboardWindow('week','2026-03-02');expect(spring.endAt-spring.startAt).toBe(167*3600000);
  expect(currentLeaderboardWindow('month',Date.parse('2026-12-01T04:59:59Z')).key).toBe('2026-11-01');
  expect(currentLeaderboardWindow('month',Date.parse('2026-12-01T05:00:00Z')).key).toBe('2026-12-01');
  expect(leaderboardPrize('week',50)).toBe(50);expect(leaderboardPrize('month',50)).toBe(200);expect(leaderboardPrize('week',51)).toBe(0);
 });
});
describe.each(['node','d1'] as const)('daily play on %s',backend=>{
 it.each(DAILY_MISSIONS.slice(8))('assigns, tracks and pays the new $name quest once',async mission=>{
  const{store,event,setSelection}=await setup(backend);setSelection(DAILY_MISSIONS.filter(m=>m.id.startsWith('hard-')===mission.id.startsWith('hard-')).findIndex(m=>m.id===mission.id));
  const daily=(await store.read(actor)).dailyPlay!;expect(daily.quests[mission.id.startsWith('hard-')?2:0]!.id).toBe(mission.id);
  const command={operation:'claim_daily_quest',dayKey:daily.dayKey,missionId:mission.id};
  await expect(store.command(actor,command)).rejects.toMatchObject({status:409});
  for(let i=0;i<mission.goal;i++)event(mission.games[0]);const before=await store.wallet(actor);const result=await store.command(actor,command);
  expect(result.wallet[mission.currency]).toBe(before[mission.currency]+mission.reward);
  expect((await store.command(actor,command)).receipt.alreadyApplied).toBe(true);
 });
 it('persists four quests, allows four refreshes, and rejects a fifth or removed quest claim',async()=>{
  const{store,event}=await setup(backend),initial=(await store.read(actor)).dailyPlay!;
  expect(initial.quests.map(q=>q.id)).toEqual(['carrom-practice','backgammon-race','hard-pocket-marathon','hard-backgammon-endurance']);expect((await store.read(actor)).dailyPlay!.quests).toEqual(initial.quests);
  const command={operation:'refresh_daily_quest',dayKey:initial.dayKey,missionId:initial.quests[0]!.id};
  const [a,b]=await Promise.all([store.command(actor,command),store.command(actor,command)]);
  expect([a.receipt.alreadyApplied,b.receipt.alreadyApplied].sort()).toEqual([false,true]);expect(a.dailyPlay!.refreshesRemaining).toBe(3);
  expect(a.dailyPlay!.quests.map(q=>q.id)).toEqual(['dice-double','backgammon-race','hard-pocket-marathon','hard-backgammon-endurance']);
  let next=a;
  for(let i=0;i<3;i++){
    const quest=next.dailyPlay!.quests[i%2===0?2:0];
    next=await store.command(actor,{...command,missionId:quest.id});
    expect(next.dailyPlay!.quests.filter(q=>q.id.startsWith('hard-'))).toHaveLength(2);
    expect(next.dailyPlay!.refreshesRemaining).toBe(2-i);
  }
  expect(next.dailyPlay!.refreshUsed).toBe(true);
  await expect(store.command(actor,{...command,missionId:'backgammon-race'})).rejects.toMatchObject({code:'refresh_used'});
  event('carrom');await expect(store.command(actor,{operation:'claim_daily_quest',dayKey:initial.dayKey,missionId:'carrom-practice'})).rejects.toMatchObject({status:409});
 });
 it('upgrades an existing three-mission day and retains an already-used legacy refresh',async()=>{
  const{store,raw}=await setup(backend),initial=(await store.read(actor)).dailyPlay!;
  const refreshed=await store.command(actor,{operation:'refresh_daily_quest',dayKey:initial.dayKey,missionId:initial.quests[0].id});
  const ids=refreshed.dailyPlay!.quests.slice(0,3).map(q=>q.id);
  const source=`daily-quests-refresh:${initial.dayKey}`;
  raw.prepare('UPDATE economy_ledger SET source=?,detail=? WHERE user_id=? AND source=?').run(source,JSON.stringify({ids,dailyReward:{missionId:initial.quests[0].id}}),user,source+':'+initial.quests[0].id);
  const upgraded=(await store.read(actor)).dailyPlay!;
  expect(upgraded.quests.slice(0,3).map(q=>q.id)).toEqual(ids);
  expect(upgraded.quests).toHaveLength(4);
  expect(upgraded.quests.filter(q=>q.id.startsWith('hard-'))).toHaveLength(2);
  expect(upgraded.refreshesRemaining).toBe(3);
 });
 it('counts real completion events once, pays each game daily once, and resets at Eastern midnight',async()=>{
  const{store,event,setTime}=await setup(backend),dayKey=(await store.read(actor)).dailyPlay!.dayKey;
  for(const game of DAILY_GAMES){const id=event(game.game);event(game.game,id);const result=await store.command(actor,{operation:'claim_daily_game',dayKey,game:game.game});expect(result.dailyPlay!.games.find(g=>g.game===game.game)).toMatchObject({completed:1,claimed:true});}
  expect((await store.wallet(actor)).points).toBe(1095);
  const again=await store.command(actor,{operation:'claim_daily_game',dayKey,game:'carrom'});expect(again.receipt.alreadyApplied).toBe(true);expect(again.wallet.points).toBe(1095);
  setTime(Date.parse('2026-11-17T05:00:00Z'));const next=(await store.read(actor)).dailyPlay!;expect(next.games.every(g=>!g.completed&&!g.claimed)).toBe(true);expect(next.refreshUsed).toBe(false);
  await expect(store.command(actor,{operation:'claim_daily_game',dayKey:next.dayKey,game:'carrom'})).rejects.toMatchObject({status:409});
 });
 it('awards quest points to the matching currency, prevents collecting twice and cannot replace collected quests',async()=>{
  const{store,event}=await setup(backend),daily=(await store.read(actor)).dailyPlay!;event('carrom');
  const command={operation:'claim_daily_quest',dayKey:daily.dayKey,missionId:'carrom-practice'};
  const [a,b]=await Promise.all([store.command(actor,command),store.command(actor,command)]);expect([a.receipt.alreadyApplied,b.receipt.alreadyApplied].sort()).toEqual([false,true]);expect((await store.wallet(actor)).carrom_points).toBe(15);
  await expect(store.command(actor,{operation:'refresh_daily_quest',dayKey:daily.dayKey,missionId:'carrom-practice'})).rejects.toMatchObject({status:409});
  await expect(store.command(actor,{operation:'claim_daily_quest',dayKey:daily.dayKey,missionId:'backgammon-race'})).rejects.toMatchObject({status:409});
 });
 it('does not accept forged counts, altered amounts, other-player events, or future dates',async()=>{
  const{store,event}=await setup(backend),daily=(await store.read(actor)).dailyPlay!;event('carrom',randomUUID(),start,peer);
  for(const command of[{operation:'claim_daily_game',dayKey:daily.dayKey,game:'carrom'},{operation:'claim_daily_game',dayKey:daily.dayKey,game:'carrom',completed:1},{operation:'claim_daily_quest',dayKey:daily.dayKey,missionId:'carrom-practice',reward:999},{operation:'claim_daily_game',dayKey:'2026-11-17',game:'carrom'}])await expect(store.command(actor,command)).rejects.toBeDefined();
 });
});
describe.each(['node','d1'] as const)('multiplayer standings on %s',backend=>{
 it('ranks 55 players, exposes only top 50 plus personal rank, finalizes weekly/monthly payouts and retries once',async()=>{
  const{store,win,leaderboard,setTime,raw}=await setup(backend);
  const ids=Array.from({length:55},(_,i)=>i===0?user:`${String(i).padStart(8,'0')}-1111-4111-8111-111111111111`);
  const insert=raw.prepare(RANKED_WIN_SQL);raw.exec('BEGIN');for(let i=0;i<55;i++)for(let j=0;j<55-i;j++){const row=rankedWinRows('rummy',randomUUID(),'online',[ids[i]!],start+j)[0]!;insert.run(...row);}raw.exec('COMMIT');
  const duplicate=win(user,start+100,'carrom');win(user,start+100,'carrom',duplicate);
  const board=await leaderboard.read('week',null,user);expect(board.entries).toHaveLength(50);expect(board.mine).toMatchObject({rank:1,wins:56,cash:1000});expect(board.ended).toBe(false);
  expect((await leaderboard.read('week',null,ids[54]!)).mine).toMatchObject({rank:55,cash:0});
  await expect(store.command(actor,{operation:'claim_leaderboard_reward',period:'week',periodKey:board.key})).rejects.toMatchObject({code:'period_active'});
  setTime(Date.parse('2026-11-23T05:00:00Z'));expect((await leaderboard.read('week',board.key,user)).ended).toBe(true);
  const command={operation:'claim_leaderboard_reward',period:'week',periodKey:board.key};const [a,b]=await Promise.all([store.command(actor,command),store.command(actor,command)]);expect([a.receipt.alreadyApplied,b.receipt.alreadyApplied].sort()).toEqual([false,true]);expect((await store.wallet(actor)).points).toBe(2000);
  setTime(Date.parse('2026-12-01T05:00:00Z'));const month=await store.command(actor,{operation:'claim_leaderboard_reward',period:'month',periodKey:'2026-11-01'});expect(month.wallet.points).toBe(6000);
  setTime(Date.parse('2027-03-01T17:00:00Z'));const old=await store.command(actor,command);expect(old.receipt.alreadyApplied).toBe(true);expect(old.wallet.points).toBe(6000);
 });
 it('settles ties by first reaching the final total and rejects ineligible/future/forged claims',async()=>{
  const{store,leaderboard,win,setTime}=await setup(backend);win(user,start+200);win(peer.principal.slice(7),start+100);
  const board=await leaderboard.read('week',null,user);expect(board.entries.map(entry=>entry.userId)).toEqual([peer.principal.slice(7),user]);
  await expect(leaderboard.read('week','2026-11-17')).rejects.toBeDefined();await expect(leaderboard.read('month','2026-12-01')).rejects.toBeDefined();
  await expect(store.command(actor,{operation:'claim_leaderboard_reward',period:'week',periodKey:board.key,cash:99999})).rejects.toBeDefined();
  setTime(Date.parse('2026-11-23T05:00:00Z'));await store.ensureMember({principal:'member:33333333-3333-4333-8333-333333333333'});
  await expect(store.command({principal:'member:33333333-3333-4333-8333-333333333333'},{operation:'claim_leaderboard_reward',period:'week',periodKey:board.key})).rejects.toMatchObject({code:'rank_ineligible'});
 });
});
it('records both multiplayer finishers for daily bonuses but only the verified winner for rankings',async()=>{
 const{store,raw,binding,leaderboard}=await setup('d1');await store.ensureMember(peer);const rooms=new FarkleRoomStore(binding,()=>start,()=>.25);
 const send=(who:typeof actor,command:any)=>rooms.command(who,{requestId:randomUUID(),...command});
 let room=(await send(actor,{operation:'create',name:'Alice',options:{mode:'online',seats:2,level:'normal'}})).view;
 await send(peer,{operation:'join',code:room.code,name:'Bob'});await send(peer,{operation:'ready',code:room.code,ready:true});room=await rooms.get(room.code,actor.principal);room=(await send(actor,{operation:'start',code:room.code,revision:room.revision})).view;
 const row=JSON.parse(raw.prepare('SELECT data FROM farkle_rooms WHERE code=?').get(room.code)!.data as string);row.state.scores=[9950,0];row.state.turn=0;row.state.turnPoints=300;row.state.rolls=1;raw.prepare('UPDATE farkle_rooms SET data=? WHERE code=?').run(JSON.stringify(row),room.code);
 const command={operation:'move',code:room.code,revision:room.revision,move:{t:'bank'},requestId:randomUUID()};const finished=await rooms.command(actor,command);expect(finished.view.status).toBe('finished');await rooms.command(actor,command);
 for(const who of[actor,peer]){const view=(await store.read(who)).dailyPlay!;expect(view.games.find(game=>game.game==='farkle')!.completed).toBe(1);const paid=await store.command(who,{operation:'claim_daily_game',dayKey:view.dayKey,game:'farkle'});expect(paid.receipt.cash).toBe(5);}
 expect((await leaderboard.read('week',null,user)).entries).toMatchObject([{userId:user,wins:1}]);
});
