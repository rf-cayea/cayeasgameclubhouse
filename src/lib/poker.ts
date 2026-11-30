import {pokerSeatLabel} from './poker-players';
/** Authoritative fixed-limit poker. All amounts are play-only Poker Gold. */
export type PokerVariant = 'classic' | 'draw' | 'stud' | 'holdem' | 'omaha';
export const POKER_VARIANTS: {id: PokerVariant; name: string; description: string; premium?: boolean}[] = [
  {id:'classic',name:'Classic Poker',description:'Five cards. One betting round. Best hand wins.'},
  {id:'draw',name:'Five-card Draw',description:'Bet, hold cards and draw replacements, then bet again.'},
  {id:'stud',name:'7-card Stud',description:'Two down, four up, one down. Read the table.'},
  {id:'holdem',name:'Texas Hold’em',description:'Two hole cards. Five community cards.',premium:true},
  {id:'omaha',name:'Omaha',description:'Four hole cards. Use exactly two plus three from the board.',premium:true},
];
export const POKER_BUY_IN = 1000;
export const POKER_START_GOLD = 100000;
export const rank = (card: string) => card[0] === 'X' ? 15 : '23456789TJQKA'.indexOf(card[0]) + 2;
export const compareScore = (a: number[], b: number[]) => {
  for(let i=0;i<Math.max(a.length,b.length);i++) if((a[i]??0)!==(b[i]??0))return (a[i]??0)-(b[i]??0);
  return 0;
};
export interface PokerHand {score:number[];name:string;cards:string[]}
const names=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush','Five of a kind'];
export function combinations<T>(values:T[],n:number):T[][] {if(!n)return [[]];if(values.length<n)return [];return values.flatMap((v,i)=>combinations(values.slice(i+1),n-1).map(t=>[v,...t]));}
function grouped(ranks:number[]) {
  const groups = [...new Set(ranks)].map(r=>[ranks.filter(v=>v===r).length,r]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const counts=groups.map(g=>g[0]),kick=groups.map(g=>g[1]);
  if(counts[0]===5)return [9,...kick];
  if(counts[0]===4)return [7,...kick];
  if(counts[0]===3&&counts[1]===2)return [6,...kick];
  if(counts[0]===3)return [3,...kick];
  if(counts[0]===2&&counts[1]===2)return [2,...kick];
  if(counts[0]===2)return [1,...kick];
  return [0,...ranks.sort((a,b)=>b-a)];
}
export function evaluateFive(cards:string[]):PokerHand {
  if(cards.length!==5||new Set(cards).size!==5||cards.some(c=>!/^(?:[2-9TJQKA][CDHS]|X[12])$/.test(c)))throw new Error('Evaluate five different playing cards.');
  const natural=cards.filter(c=>c[0]!=='X'),ranks=natural.map(rank),wild=5-natural.length;
  let score=grouped([...ranks]);
  const assign=(left:number,assigned:number[])=>{if(!left){const test=grouped([...ranks,...assigned]);if(compareScore(test,score)>0)score=test;return;}for(let r=2;r<=14;r++)assign(left-1,[...assigned,r]);};assign(wild,[]);
  const unique=[...new Set(ranks)],flush=natural.every(c=>c[1]===natural[0]?.[1]);
  if(flush){const fill=Array.from({length:13},(_,i)=>14-i).filter(r=>!ranks.includes(r)).slice(0,wild);const test=[5,...[...ranks,...fill].sort((a,b)=>b-a)];if(compareScore(test,score)>0)score=test;}
  if(unique.length===ranks.length)for(let high=14;high>=5;high--){const straight=high===5?[14,2,3,4,5]:Array.from({length:5},(_,i)=>high-i);if(unique.every(r=>straight.includes(r))){const test=[flush?8:4,high];if(compareScore(test,score)>0)score=test;break;}}
  return {score,name:score[0]===8&&score[1]===14?'Royal flush':names[score[0]],cards:[...cards]};
}
export function bestPokerHand(hole:string[],board:string[]=[],variant:PokerVariant='classic'):PokerHand|null {
  const sets=variant==='omaha'?combinations(hole,2).flatMap(h=>combinations(board,3).map(b=>[...h,...b])):combinations([...hole,...board],5);
  let best:PokerHand|null=null;for(const set of sets){const hand=evaluateFive(set);if(!best||compareScore(hand.score,best.score)>0)best=hand;}return best;
}
export function bestSort(hole:string[],board:string[],variant:PokerVariant) {const best=bestPokerHand(hole,board,variant),count=(card:string)=>(best?.cards??hole).filter(c=>rank(c)===rank(card)).length;return [...hole].sort((a,b)=>Number(best?.cards.includes(b))-Number(best?.cards.includes(a))||count(b)-count(a)||rank(b)-rank(a)||a.localeCompare(b));}
export function smartDiscards(cards:string[]) {
  const hand=bestPokerHand(cards);if(hand&&hand.score[0]>=4)return [];
  const natural=cards.filter(c=>c[0]!=='X');
  const flush=[...'CDHS'].map(s=>natural.filter(c=>c[1]===s));const four=flush.find(g=>g.length>=4);if(four)return cards.filter(c=>c[0]!=='X'&&!four.includes(c));
  const groups=natural.filter(c=>natural.filter(d=>rank(d)===rank(c)).length>1);
  const keep=groups.length?groups: [...natural].sort((a,b)=>rank(b)-rank(a)).slice(0,2);
  return cards.filter(c=>c[0]!=='X'&&!keep.includes(c)).slice(0,3);
}
export interface PokerSeat {name:string;bot?:boolean;stack:number;hand:string[];folded:boolean;roundBet:number;contribution:number;allIn:boolean;lastAction:string;drawn?:boolean}
export interface PokerPot {amount:number;winners:number[];hand:string}
export interface PokerState {
  variant:PokerVariant;jokers:boolean;buyIn:number;difficulty:'easy'|'normal'|'hard';seats:PokerSeat[];deck:string[];board:string[];
  phase:'betting'|'draw'|'showdown'|'finished';street:number;turn:number;dealer:number;handNumber:number;handLimit:number;
  lastMove?:{seat:number;action:string;handNumber:number};drawDiscard?:string[];currentBet:number;raises:number;pending:number[];raiseRights:number[];drawPending:number[];pots:PokerPot[];log:string[];
}
export function pokerPack(jokers:boolean){return [...[...'CDHS'].flatMap(s=>[...'23456789TJQKA'].map(r=>r+s)),...(jokers?['X1','X2']:[])];}
export function shufflePoker(jokers:boolean,random:(n:number)=>number) {const pack=pokerPack(jokers);for(let i=pack.length-1;i>0;i--){const j=random(i+1);[pack[i],pack[j]]=[pack[j],pack[i]];}return pack;}
const live=(s:PokerState)=>s.seats.map((p,i)=>!p.folded?i:-1).filter(i=>i>=0);
const capable=(s:PokerState)=>live(s).filter(i=>s.seats[i].stack>0);
const clockwise=(s:PokerState,from:number,eligible:number[])=>Array.from({length:s.seats.length},(_,i)=>(from+i+1)%s.seats.length).filter(i=>eligible.includes(i));
function log(s:PokerState,text:string){s.log=[...s.log,text].slice(-24);}
function pay(s:PokerState,i:number,amount:number){const p=s.seats[i],paid=Math.min(amount,p.stack);p.stack-=paid;p.contribution+=paid;p.roundBet+=paid;p.allIn=p.stack===0;return paid;}
export function pokerUnit(s:PokerState){return s.buyIn/1000*((s.variant==='stud'?s.street>=2:s.variant==='holdem'||s.variant==='omaha'?s.street>=2:s.street>=1)?20:10);}
function openStreet(s:PokerState,first:number){s.pending=clockwise(s,first-1,capable(s));s.raiseRights=[...s.pending];s.turn=s.pending[0]??-1;advance(s);}
function exposedStrength(cards:string[]) {const ranks=cards.map(rank),groups=[...new Set(ranks)].map(r=>[ranks.filter(n=>n===r).length,r]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]);return groups.flatMap(g=>g);}
function dealStreet(s:PokerState){
  s.street++;s.currentBet=0;s.raises=0;for(const p of s.seats)p.roundBet=0;
  if(s.variant==='draw'){s.phase='draw';s.drawPending=clockwise(s,s.dealer,live(s));s.turn=s.drawPending[0];return;}
  if(s.variant==='stud')for(const i of live(s))s.seats[i].hand.push(s.deck.pop()!);
  else {s.deck.pop();s.board.push(...Array.from({length:s.street===1?3:1},()=>s.deck.pop()!));}
  let first=clockwise(s,s.dealer,capable(s))[0]??-1;
  if(s.variant==='stud')for(const i of capable(s))if(first<0||compareScore(exposedStrength(s.seats[i].hand.slice(2,6)),exposedStrength(s.seats[first].hand.slice(2,6)))>0)first=i;
  log(s,s.variant==='stud'?`Street ${s.street+1} dealt.`:s.street===1?'The flop is dealt.':s.street===2?'The turn is dealt.':'The river is dealt.');openStreet(s,first);
}
export function settlePoker(s:PokerState){
  const remaining=live(s),levels=[...new Set(s.seats.map(p=>p.contribution).filter(n=>n>0))].sort((a,b)=>a-b);s.pots=[];
  let previous=0;for(const level of levels){const contributors=s.seats.map((p,i)=>p.contribution>=level?i:-1).filter(i=>i>=0),amount=(level-previous)*contributors.length;previous=level;
    const eligible=contributors.filter(i=>remaining.includes(i));
    // Unmatched contributions are returned, including a player who left the table.
    if(contributors.length===1){s.seats[contributors[0]].stack+=amount;s.pots.push({amount,winners:contributors,hand:'Uncalled bet returned'});continue;}
    if(!eligible.length)throw new Error('A contested pot must have an eligible player.');
    let winners=eligible,hand='Uncontested';if(remaining.length>1){const hands=eligible.map(i=>({i,hand:bestPokerHand(s.seats[i].hand,s.board,s.variant)!}));hands.sort((a,b)=>compareScore(b.hand.score,a.hand.score));winners=hands.filter(h=>compareScore(h.hand.score,hands[0].hand.score)===0).map(h=>h.i);hand=hands[0].hand.name;}
    const ordered=clockwise(s,s.dealer,winners),share=Math.floor(amount/winners.length);for(const i of winners)s.seats[i].stack+=share;for(let n=0;n<amount%winners.length;n++)s.seats[ordered[n]].stack++;s.pots.push({amount,winners,hand});
  }
  s.phase='showdown';s.pending=[];s.turn=-1;log(s,s.pots.map(p=>`${p.winners.map(i=>pokerSeatLabel(s.seats[i],i)).join(' & ')}: ${p.amount} Gold · ${p.hand}`).join(' / '));
  if(s.handNumber>=s.handLimit||s.seats.filter(p=>p.stack>0).length<2)s.phase='finished';
}
function advance(s:PokerState){
  if(live(s).length===1){settlePoker(s);return;}
  s.pending=s.pending.filter(i=>!s.seats[i].folded&&s.seats[i].stack>0);
  const active=capable(s);
  if(active.length<=1&&(!active.length||s.seats[active[0]].roundBet>=s.currentBet))s.pending=[];
  if(s.pending.length){s.turn=s.pending[0];return;}
  const last=s.variant==='stud'?4:s.variant==='holdem'||s.variant==='omaha'?3:s.variant==='draw'?1:0;
  if(s.street>=last){settlePoker(s);return;}dealStreet(s);
}
export function startPoker(names:string[],options:{variant:PokerVariant;jokers:boolean;difficulty:'easy'|'normal'|'hard';hands:number;buyIn?:number},deck:string[]):PokerState {
  if(names.length<2||names.length>6||![5,12].includes(options.hands))throw new Error('Choose 2–6 seats and 5 or 12 hands.');
  const s:PokerState={variant:options.variant,jokers:options.jokers,buyIn:options.buyIn??1000,difficulty:options.difficulty,seats:names.map(name=>({name,stack:options.buyIn??POKER_BUY_IN,hand:[],folded:false,roundBet:0,contribution:0,allIn:false,lastAction:''})),deck:[],board:[],phase:'betting',street:0,turn:0,dealer:-1,handNumber:0,handLimit:options.hands,currentBet:0,raises:0,pending:[],raiseRights:[],drawPending:[],pots:[],log:[]};return nextPokerHand(s,deck);
}
export function nextPokerHand(s:PokerState,deck:string[]){
  if(s.handNumber&&s.phase!=='showdown')throw new Error('Finish the current hand.');
  if(new Set(deck).size!==deck.length||deck.length!==(s.jokers?54:52)||pokerPack(s.jokers).some(c=>!deck.includes(c)))throw new Error('A complete shuffled pack is required.');
  s.deck=[...deck];s.board=[];s.phase='betting';s.street=0;s.currentBet=0;s.raises=0;s.pots=[];s.drawPending=[];s.drawDiscard=[];s.lastMove=undefined;s.handNumber++;
  const playing=s.seats.map((p,i)=>p.stack>0?i:-1).filter(i=>i>=0);s.dealer=clockwise(s,s.dealer,playing)[0];
  for(const p of s.seats){p.hand=[];p.folded=p.stack===0;p.roundBet=0;p.contribution=0;p.allIn=p.stack===0;p.lastAction=p.folded?'Out of Gold':'';p.drawn=false;}
  const count=s.variant==='omaha'?4:s.variant==='holdem'?2:s.variant==='stud'?3:5;
  for(let n=0;n<count;n++)for(const i of clockwise(s,s.dealer,playing))s.seats[i].hand.push(s.deck.pop()!);
  log(s,`Hand ${s.handNumber} · ${POKER_VARIANTS.find(v=>v.id===s.variant)!.name}`);
  let first=clockwise(s,s.dealer,playing)[0];
  if(s.variant==='holdem'||s.variant==='omaha'){
    const small=playing.length===2?s.dealer:first,big=clockwise(s,small,playing)[0];pay(s,small,5*s.buyIn/1000);pay(s,big,10*s.buyIn/1000);s.currentBet=10*s.buyIn/1000;s.raises=1;first=clockwise(s,big,playing)[0];
  }else{
    for(const i of playing){pay(s,i,5*s.buyIn/1000);s.seats[i].roundBet=0;}
    if(s.variant==='stud'){
      const low=[...playing].sort((a,b)=>rank(s.seats[a].hand[2])-rank(s.seats[b].hand[2])||'CDHS'.indexOf(s.seats[a].hand[2][1])-'CDHS'.indexOf(s.seats[b].hand[2][1]))[0];
      pay(s,low,5*s.buyIn/1000);s.currentBet=5*s.buyIn/1000;first=clockwise(s,low,playing)[0];log(s,`${pokerSeatLabel(s.seats[low],low)} posts the ${s.currentBet} Gold bring-in.`);
    }
  }openStreet(s,first);return s;
}
export interface PokerLegal {call:number;canCheck:boolean;canRaise:boolean;raiseTo:number;canFold:boolean}
export function pokerLegal(s:PokerState,seat:number):PokerLegal {const p=s.seats[seat],due=Math.max(0,s.currentBet-(p?.roundBet??0)),target=s.currentBet<pokerUnit(s)?pokerUnit(s):s.currentBet+pokerUnit(s);const turn=s.phase==='betting'&&s.turn===seat;return{call:turn?Math.min(due,p.stack):0,canCheck:turn&&due===0,canFold:turn,canRaise:turn&&s.raises<4&&s.raiseRights.includes(seat)&&p.stack>due&&capable(s).length>1,raiseTo:Math.min(target,p?.stack+(p?.roundBet??0))};}
export type PokerMove = {type:'fold'|'call'|'check'|'raise'}|{type:'draw';cards:string[]};
export function actPoker(s:PokerState,seat:number,move:PokerMove,random?:(n:number)=>number){
  if(s.turn!==seat)throw new Error('Wait for your turn.');
  if(s.phase==='draw'){
    if(move.type!=='draw'||move.cards.length>5||new Set(move.cards).size!==move.cards.length||move.cards.some(c=>!s.seats[seat].hand.includes(c)))throw new Error('Choose zero to five different cards to exchange.');
    const player=s.seats[seat],discarded=player.hand.filter(c=>move.cards.includes(c));
    // Current discards stay out until replacements are dealt, so you cannot redraw your own card.
    player.hand=player.hand.map(c=>{
      if(!move.cards.includes(c))return c;
      if(!s.deck.length){
        const recycled=[...(s.drawDiscard??[])];
        if(!recycled.length||!random)throw new Error('The dealer needs a shuffle before this draw.');
        for(let i=recycled.length-1;i>0;i--){const j=random(i+1);[recycled[i],recycled[j]]=[recycled[j],recycled[i]];}
        s.deck=recycled;s.drawDiscard=[];
      }
      return s.deck.pop()!;
    });
    s.drawDiscard=[...(s.drawDiscard??[]),...discarded];player.drawn=true;player.lastAction=move.cards.length?`Drew ${move.cards.length}`:'Stood pat';s.lastMove={seat,action:player.lastAction,handNumber:s.handNumber};log(s,`${pokerSeatLabel(player,seat)} exchanges ${move.cards.length} cards.`);s.drawPending.shift();if(s.drawPending.length)s.turn=s.drawPending[0];else {s.phase='betting';s.currentBet=0;s.raises=0;for(const p of s.seats)p.roundBet=0;openStreet(s,clockwise(s,s.dealer,capable(s))[0]??-1);}return s;
  }
  if(s.phase!=='betting'||move.type==='draw')throw new Error('That action is unavailable.');
  const p=s.seats[seat],legal=pokerLegal(s,seat);
  if(!(move.type==='fold'&&legal.canFold||move.type==='check'&&legal.canCheck||move.type==='call'&&legal.call>0||move.type==='raise'&&legal.canRaise))throw new Error('Choose a legal action.');
  s.pending.shift();s.raiseRights=s.raiseRights.filter(i=>i!==seat);
  if(move.type==='fold'){p.folded=true;p.lastAction='Fold';}
  else if(move.type==='check'&&legal.canCheck)p.lastAction='Check';
  else if(move.type==='call'&&legal.call>0){const paid=pay(s,seat,legal.call);p.lastAction=p.allIn?`All-in ${paid}`:`Call ${paid}`;}
  else if(move.type==='raise'&&legal.canRaise){const before=s.currentBet,target=legal.raiseTo;pay(s,seat,target-p.roundBet);s.currentBet=target;const full=target===(before<pokerUnit(s)?pokerUnit(s):before+pokerUnit(s));if(full){s.raises++;s.raiseRights=capable(s).filter(i=>i!==seat);}s.pending=clockwise(s,seat,capable(s).filter(i=>i!==seat&&s.seats[i].roundBet<target));p.lastAction=`${before?'Raise':'Bet'} to ${target}`;}
  else throw new Error('Choose a legal action.');
  s.lastMove={seat,action:p.lastAction,handNumber:s.handNumber};log(s,`${pokerSeatLabel(p,seat)}: ${p.lastAction}.`);advance(s);return s;
}
/** The decision depends only on this player's own cards and visible board. */
export function pokerBot(s:PokerState,seat:number,random:(n:number)=>number):PokerMove {
  if(s.phase==='draw')return {type:'draw',cards:smartDiscards(s.seats[seat].hand)};
  const p=s.seats[seat],legal=pokerLegal(s,seat),hand=bestPokerHand(p.hand,s.board,s.variant),ranks=p.hand.map(rank),pairs=ranks.length-new Set(ranks).size;
  const strength=hand?.score[0]??(pairs?1:ranks.some(r=>r>=13)?0.5:0),roll=random(100),tight=s.difficulty==='hard'?25:s.difficulty==='normal'?15:5;
  if(legal.canRaise&&((strength>=2&&roll<80)||(strength>=1&&roll<35)||(roll<6)))return {type:'raise'};
  if(legal.canCheck)return {type:'check'};
  if(strength<1&&roll<tight)return {type:'fold'};
  return {type:'call'};
}
