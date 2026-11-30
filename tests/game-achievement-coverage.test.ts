import {describe,it,expect} from 'vitest';
import {ACHIEVEMENTS} from '../src/lib/achievement-catalog';
import {GAME_LIBRARY} from '../src/lib/game-library';
import {crateCollectionForGame} from '../src/lib/reward-crates';
import {EconomyStore} from '../server/economy';
import {PokerRooms} from '../server/poker-rooms';
import {TestD1} from './helpers/d1';
describe('achievement coverage across the Clubhouse',()=>{
 it('has milestones for all playable games, with existing Crazy 8’s and Hearts crates and online awards',()=>{
  for(const game of Object.keys(GAME_LIBRARY)){
   const badges=ACHIEVEMENTS.filter(b=>b.group===game);expect(badges.length,game).toBeGreaterThan(0);
   expect(badges.some(b=>b.goal>1),game).toBe(true);
  }
  expect(new Set(ACHIEVEMENTS.map(b=>b.id)).size).toBe(ACHIEVEMENTS.length);
  for(const game of ['crazy-eights','hearts']){expect(crateCollectionForGame(game)).toBe('cards');expect(ACHIEVEMENTS.filter(b=>b.group===game)).toHaveLength(9);expect(ACHIEVEMENTS.some(b=>b.id===`${game}-rivals-1`)).toBe(true);}
 });
 it('credits historic Poker+ progress, rejects locked claims, and pays each new milestone once',async()=>{
  const db=new TestD1(),id='11111111-1111-4111-8111-111111111111',actor={principal:`member:${id}`,jokers:false},economy=new EconomyStore(db),poker=new PokerRooms(db);
  try{
   await economy.ensureMember(actor);await poker.read(actor);
   const row=db.sqlite.prepare('SELECT data FROM poker_accounts WHERE principal=?').get(actor.principal)!,account=JSON.parse(String(row.data));
   account.matches=5;account.hands=50;account.crateWins={computer:2,human:1};
   db.sqlite.prepare('UPDATE poker_accounts SET data=? WHERE principal=?').run(JSON.stringify(account),actor.principal);
   const before=await economy.read(actor);expect(before.stats).toMatchObject({pokerMatches:5,pokerHands:50,pokerWins:3,pokerHumanWins:1,gamesPlayed:1,totalFinishes:5});
   expect(before.achievements.find(b=>b.id==='poker-rivals-1')).toMatchObject({unlocked:true,progress:1});
   await expect(economy.command(actor,{operation:'claim_achievement',achievementId:'poker-victory-100',amount:99999})).rejects.toMatchObject({code:'achievement_locked'});
   const badge=before.achievements.find(b=>b.id==='poker-milestone-5')!,request={operation:'claim_achievement',achievementId:badge.id};
   await economy.command(actor,request);await economy.command(actor,request);
   const after=await economy.read(actor);expect(after.wallet.points-before.wallet.points).toBe(badge.reward);expect(after.achievements.find(b=>b.id===badge.id)?.claimed).toBe(true);
  }finally{db.sqlite.close();}
 });
});
