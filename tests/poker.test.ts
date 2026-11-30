import {describe,it,expect} from 'vitest';
import {randomInt} from 'node:crypto';
import {evaluateFive,bestPokerHand,compareScore,POKER_VARIANTS,startPoker,shufflePoker,actPoker,pokerBot,nextPokerHand,pokerLegal,settlePoker,smartDiscards,bestSort,type PokerState} from '../src/lib/poker';
const cards=(s:string)=>s.split(' ');
describe('Poker+ hand evaluator',()=>{
 it.each([
 ['AS KS QS JS TS',8,14],['AC 2D 3H 4S 5C',4,5],['KS KH KD KC 2S',7,13],['9S 9H 9D 2S 2H',6,9],['AH JH 8H 6H 2H',5,14],['QS QH QD 9C 2C',3,12],['AS AH KD KC 2S',2,14],['JS JH AD KC 2S',1,11],['AS KD 9H 4C 2S',0,14],['AS KS QS JS X1',8,14],['AC AD AH AS X1',9,14],['9C 9D 9S X1 X2',9,9],['AC 2D 3H 4S X1',4,5],['AC AH KD X1 X2',7,14],['2H 4H 7H X1 X2',5,14],
 ])('scores %s correctly',(text,category,high)=>{expect(evaluateFive(cards(text)).score.slice(0,2)).toEqual([category,high]);});
 it('compares all kickers and treats suits equally',()=>{expect(compareScore(evaluateFive(cards('AS AD KC JH 9D')).score,evaluateFive(cards('AH AC KD JS 8D')).score)).toBeGreaterThan(0);expect(compareScore(evaluateFive(cards('AS KD QC JH 9D')).score,evaluateFive(cards('AH KC QD JS 9C')).score)).toBe(0);});
 it('enforces Omaha exactly two hole cards and three community cards',()=>{const hole=cards('AS AH 2C 3D'),board=cards('KS QS JS TS 9S');expect(bestPokerHand(hole,board,'holdem')?.name).toBe('Royal flush');expect(bestPokerHand(hole,board,'omaha')?.score[0]).toBe(1);expect(bestPokerHand(hole,board,'omaha')?.cards.filter(c=>hole.includes(c))).toHaveLength(2);});
 it('keeps only matching ranks in smart draw and preserves all cards in best sort',()=>{const h=cards('AC AD 7S 4H 2C');expect(smartDiscards(h)).toEqual(cards('7S 4H 2C'));expect(new Set(bestSort(h,[],'draw'))).toEqual(new Set(h));expect(bestSort(h,[],'draw').slice(0,2)).toEqual(['AC','AD']);expect(smartDiscards(cards('AS KS QS JS TS'))).toEqual([]);});
});
describe('Poker+ fixed-limit engine',()=>{
 it.each(POKER_VARIANTS.flatMap(v=>[false,true].map(jokers=>[v.id,jokers] as const)))('completes %s (jokers %s), keeps all cards distinct and conserves Gold',(variant,jokers)=>{
  for(const count of [2,3,6])for(const buyIn of [1000,25000]){
   const s=startPoker(Array.from({length:count},(_,i)=>`Seat ${i}`),{variant,jokers,difficulty:'hard',hands:5,buyIn},shufflePoker(jokers,randomInt));let moves=0;
   while(s.phase!=='finished'){
    if(++moves>1200)throw new Error('Table did not progress');
    const physical=[...s.deck,...s.board,...(s.drawDiscard??[]),...s.seats.flatMap(p=>p.hand)];expect(new Set(physical).size).toBe(physical.length);
    if(s.phase==='showdown'){expect(s.seats.reduce((sum,p)=>sum+p.stack,0)).toBe(count*buyIn);nextPokerHand(s,shufflePoker(jokers,randomInt));}
    else{expect(s.seats.reduce((sum,p)=>sum+p.stack+p.contribution,0)).toBe(count*buyIn);actPoker(s,s.turn,pokerBot(s,s.turn,randomInt),randomInt);}
   }expect(s.seats.reduce((sum,p)=>sum+p.stack,0)).toBe(count*buyIn);
  }
 });
 it('handles side pots, an uncalled bet and split pots with odd chips',()=>{
  const s=startPoker(['A','B','C'],{variant:'classic',jokers:false,difficulty:'normal',hands:5},shufflePoker(false,randomInt));
  const hands=['AS AH AD AC KS','KH KD KC QS QH','JS JH JD 9C 9H'];s.seats.forEach((p,i)=>{p.stack=0;p.contribution=[50,100,200][i];p.hand=cards(hands[i]);p.folded=false;});settlePoker(s);expect(s.seats.map(p=>p.stack)).toEqual([150,100,100]);expect(s.pots.map(p=>p.amount)).toEqual([150,100,100]);
  s.seats.forEach((p,i)=>{p.stack=0;p.contribution=5;p.hand=cards(['AS KD QH JC 9S','AH KC QD JS 9H','2S 2H 5D 6C 8H'][i]);p.folded=i===2;});s.dealer=0;settlePoker(s);expect(s.seats.map(p=>p.stack)).toEqual([7,8,0]);
 });
 it('caps raises and permits a short all-in call',()=>{const s=startPoker(['A','B'],{variant:'holdem',jokers:false,difficulty:'normal',hands:5,buyIn:5000},shufflePoker(false,randomInt));expect(s.currentBet).toBe(50);while(s.raises<4){expect(pokerLegal(s,s.turn).canRaise).toBe(true);actPoker(s,s.turn,{type:'raise'});}expect(pokerLegal(s,s.turn).canRaise).toBe(false);const seat=s.turn;s.seats[seat].stack=3;expect(pokerLegal(s,seat).call).toBe(3);actPoker(s,seat,{type:'call'});expect(s.seats[seat].allIn).toBe(true);});
 it('rejects invalid draws and opponent moves',()=>{const s=startPoker(['A','B'],{variant:'draw',jokers:false,difficulty:'normal',hands:5},shufflePoker(false,randomInt));expect(()=>actPoker(s,1-s.turn,{type:'check'})).toThrow('turn');while(s.phase==='betting')actPoker(s,s.turn,{type:'check'});expect(s.phase).toBe('draw');expect(()=>actPoker(s,s.turn,{type:'draw',cards:[...s.seats[s.turn].hand,'AS']})).toThrow('zero to five');});
 it('computer decisions cannot inspect private opponent cards or the undealt pack',()=>{const s=startPoker(['A','B'],{variant:'holdem',jokers:false,difficulty:'hard',hands:5},shufflePoker(false,randomInt));const seat=s.turn,other=1-seat;const move=pokerBot(s,seat,()=>22);s.seats[other].hand=['X1','X2'];s.deck=[];expect(pokerBot(s,seat,()=>22)).toEqual(move);});
});

describe('different poker modes follow their complete hand sequences',()=>{
 const fresh=(variant:'classic'|'draw'|'stud'|'holdem'|'omaha',count=2)=>startPoker(Array.from({length:count},(_,i)=>`Player ${i}`),{variant,jokers:false,difficulty:'normal',hands:5},shufflePoker(false,randomInt));
 const finishBet=(s:PokerState)=>{const street=s.street;while(s.phase==='betting'&&s.street===street){const legal=pokerLegal(s,s.turn);actPoker(s,s.turn,{type:legal.canCheck?'check':'call'},randomInt);}};
 it('Classic ends after one betting round, with five unchanged private cards',()=>{const s=fresh('classic'),before=s.seats.map(p=>[...p.hand]);finishBet(s);expect(s.phase).toBe('showdown');expect(s.seats.map(p=>p.hand)).toEqual(before);expect(s.board).toEqual([]);});
 it('Draw preserves held cards, exchanges the exact selected cards once, then requires final betting',()=>{const s=fresh('draw');finishBet(s);expect(s.phase).toBe('draw');const seat=s.turn,before=[...s.seats[seat].hand],keep=before.slice(0,2);actPoker(s,seat,{type:'draw',cards:before.slice(2)},randomInt);expect(s.seats[seat].hand.filter(c=>keep.includes(c))).toEqual(keep);expect(s.seats[seat].hand.filter(c=>before.slice(2).includes(c))).toEqual([]);expect(s.seats[seat].drawn).toBe(true);actPoker(s,s.turn,{type:'draw',cards:[]},randomInt);expect(s.phase).toBe('betting');expect(s.street).toBe(1);expect(pokerLegal(s,s.turn).canCheck).toBe(true);finishBet(s);expect(s.phase).toBe('showdown');});
 it('supports holding all five, drawing all five, and recycling stock at a six-player table without redrawing own discards',()=>{const s=fresh('draw',6);finishBet(s);const discarded:Record<number,string[]>={};while(s.phase==='draw'){const seat=s.turn;discarded[seat]=[...s.seats[seat].hand];actPoker(s,seat,{type:'draw',cards:discarded[seat]},randomInt);expect(s.seats[seat].hand.some(c=>discarded[seat].includes(c))).toBe(false);const physical=[...s.deck,...s.seats.flatMap(p=>p.hand),...(s.drawDiscard??[])];expect(physical).toHaveLength(52);expect(new Set(physical).size).toBe(52);}expect(s.phase).toBe('betting');finishBet(s);expect(s.phase).toBe('showdown');});
 it('Stud deals three, four, five, six and seven cards over five separate betting rounds, with no community board',()=>{const s=fresh('stud');for(const count of [3,4,5,6,7]){expect(s.phase).toBe('betting');expect(s.seats.map(p=>p.hand.length)).toEqual([count,count]);expect(s.board).toEqual([]);finishBet(s);}expect(s.phase).toBe('showdown');});
 it.each(['holdem','omaha'] as const)('%s keeps its private hand and deals 0, 3, 4, 5 community cards over four betting rounds',variant=>{const s=fresh(variant),holes=s.seats.map(p=>[...p.hand]);expect(holes[0]).toHaveLength(variant==='omaha'?4:2);for(const count of [0,3,4,5]){expect(s.phase).toBe('betting');expect(s.board).toHaveLength(count);expect(s.seats.map(p=>p.hand)).toEqual(holes);finishBet(s);}expect(s.phase).toBe('showdown');});
 it('a rejected betting action leaves the turn, queue and raise rights unchanged',()=>{const s=fresh('holdem'),before=structuredClone(s);expect(()=>actPoker(s,s.turn,{type:'check'})).toThrow('legal');expect(s).toEqual(before);});
});
