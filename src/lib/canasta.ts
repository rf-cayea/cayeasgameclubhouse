/** Classic Canasta: two decks, four jokers, two players or four in partnerships. */
import { PLAYING_CARDS_WITH_JOKERS } from './playing-decks';
export type CanastaCard = string;
export interface CanastaMeld { rank:string; cards:CanastaCard[] }
export interface Canasta {
 variant?:'classic'|'hand-foot'|'samba'; feet?:string[][]; inFoot?:boolean[];
 seats:2|4; dealer:number; round:number; turn:number; phase:'draw'|'meld'|'round'|'finished';
 hands:CanastaCard[][]; stock:CanastaCard[]; pile:CanastaCard[]; frozen:boolean;
 melds:Record<string,CanastaCard[]>[]; reds:CanastaCard[][]; scores:number[]; lastScores:number[];
 winner:number|null; ended:boolean; message:string; exposed:boolean[]; turnConcealed:boolean; turnBaseRanks:string[];
}
export type CanastaAction = {op:'go_out';melds:CanastaMeld[]}|{op:'draw'}|{op:'take';melds:CanastaMeld[]}|{op:'meld';melds:CanastaMeld[]}|{op:'discard';card:string}|{op:'next'};
export const face=(c:string)=>c.split(':')[0];
export const rank=(c:string)=>face(c).replace(/[SHDC]$/,'').replace(/^T$/,'10');
export const wild=(c:string)=>rank(c)==='2'||face(c).startsWith('X');
export const redThree=(c:string)=>/^3[HD]$/.test(face(c));
export const blackThree=(c:string)=>/^3[SC]$/.test(face(c));
export const cardPoints=(c:string)=>face(c).startsWith('X')?50:['A','2'].includes(rank(c))?20:['K','Q','J','10','9','8'].includes(rank(c))?10:5;
export const openingMinimum=(score:number)=>score<0?15:score<1500?50:score<3000?90:120;
export const team=(seat:number)=>seat%2;
export const canastas=(s:Canasta,t:number)=>Object.values(s.melds[t]).filter(m=>m.length>=7).length;
export const canGoOut=(s:Canasta,t:number)=>s.variant==='hand-foot'?Object.values(s.melds[t]).filter(m=>m.length>=7&&!m.some(wild)).length>=2&&Object.values(s.melds[t]).filter(m=>m.length>=7&&m.some(wild)).length>=2&&s.hands.every((_,p)=>team(p)!==t||s.inFoot?.[p]):canastas(s,t)>=(s.variant==='samba'?2:s.seats===2?2:1);
export const pack=()=>[0,1].flatMap(copy=>PLAYING_CARDS_WITH_JOKERS.map(c=>`${c}:${copy}`));
export function bestSort(cards:string[]):string[]{
 const groups=new Map<string,number>();cards.forEach(c=>groups.set(rank(c),(groups.get(rank(c))??0)+1));
 const order='4 5 6 7 8 9 10 J Q K A 2 X1 X2 3'.split(' ');
 return [...cards].sort((a,b)=>{
  const zone=(c:string)=>blackThree(c)?2:wild(c)?1:0;
  return zone(a)-zone(b)||(zone(a)===0?(groups.get(rank(b))??0)-(groups.get(rank(a))??0):0)||order.indexOf(rank(a))-order.indexOf(rank(b))||face(a).localeCompare(face(b))||a.localeCompare(b);
 });
}
function exposeReds(s:Canasta,seat:number,replace:boolean){
 const hand=s.hands[seat];
 for(let i=0;i<hand.length;){
  if(!redThree(hand[i])){i++;continue;}
  s.reds[team(seat)].push(hand.splice(i,1)[0]);
  if(replace&&s.stock.length)hand.push(s.stock.pop()!);
 }
}
export function dealCanasta(seats:2|4=4,previous?:Canasta,rng= Math.random,variant:NonNullable<Canasta['variant']>=previous?.variant??'classic'):Canasta {
 const stock=variant==='classic'?pack():Array.from({length:variant==='samba'?3:5},(_,copy)=>PLAYING_CARDS_WITH_JOKERS.map(c=>`${c}:${copy}`)).flat();for(let i=stock.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[stock[i],stock[j]]=[stock[j],stock[i]];}
 const dealer=previous?(previous.dealer+1)%seats:seats-1;
 const s:Canasta={variant,seats,dealer,round:(previous?.round??0)+1,turn:(dealer+1)%seats,phase:'draw',hands:Array.from({length:seats},()=>[]),stock,pile:[],frozen:false,melds:[{},{}],reds:[[],[]],scores:previous?[...previous.scores]:[0,0],lastScores:[0,0],winner:null,ended:false,message:'Draw from the stock or claim the discard pile.',exposed:Array(seats).fill(false),turnConcealed:true,turnBaseRanks:[]};
 if(variant==='hand-foot'){s.feet=Array.from({length:seats},()=>Array.from({length:11},()=>s.stock.pop()!));s.inFoot=Array(seats).fill(false);}
 for(let n=0;n<(variant==='samba'?15:variant==='hand-foot'?11:seats===2?15:11);n++)for(let p=0;p<seats;p++)s.hands[(dealer+1+p)%seats].push(s.stock.pop()!);
 do {s.pile.push(s.stock.pop()!);if(wild(s.pile.at(-1)!)||redThree(s.pile.at(-1)!))s.frozen=true;else break;}while(s.stock.length);
 for(let p=0;p<seats;p++)exposeReds(s,p,true);
 return s;
}
function enterFoot(s:Canasta,p:number){if(!s.feet?.[p]?.length)return false;s.hands[p]=s.feet[p];s.feet[p]=[];s.inFoot![p]=true;exposeReds(s,p,true);return true;}
function fail(message:string):never {throw new Error(message);}
function finishRound(s:Canasta,out:number|null){
 s.lastScores=s.melds.map((melds,t)=>{
  const cards=Object.values(melds).flat();
  const red=s.reds[t].length===4?800:s.reds[t].length*100;
  const bonus=Object.values(melds).reduce((n,m)=>n+(m.length>=7?(rank(m[0])!==rank(m[1])?1500:m.some(wild)?300:500):0),0);
  const hands=s.hands.flatMap((h,p)=>team(p)===t?[...h,...(s.feet?.[p]??[])]:[]);
  const concealed=out!==null&&team(out)===t&&s.turnConcealed&&Object.entries(melds).some(([r,m])=>!s.turnBaseRanks.includes(r)&&m.length>=7);
  return cards.reduce((n,c)=>n+cardPoints(c),0)+bonus+(cards.length?red:-red)+(out!==null&&team(out)===t?(concealed?200:100):0)-hands.reduce((n,c)=>n+cardPoints(c),0);
 });
 s.scores=s.scores.map((n,t)=>n+s.lastScores[t]);
 const won=(s.variant==='hand-foot'?s.round>=4:Math.max(...s.scores)>=(s.variant==='samba'?10000:5000))&&s.scores[0]!==s.scores[1];
 s.winner=won?(s.scores[0]>s.scores[1]?0:1):null;s.phase=won?'finished':'round';
 s.message=out===null?'The stock is exhausted. Round scored.':`Player ${out+1} went out. Round scored.`;
}
function checkedGroups(s:Canasta,groups:CanastaMeld[],top?:string):{melds:Record<string,string[]>;used:string[];points:number}{
 if(!Array.isArray(groups)||groups.length>13)fail('Choose valid melds.');
 const t=team(s.turn),melds=structuredClone(s.melds[t]),hand=s.hands[s.turn],used:string[]=[];
 let points=top?cardPoints(top):0,topUsed=false;
 for(const group of groups){
  if(!group||typeof group.rank!=='string'||!Array.isArray(group.cards)||group.cards.some(c=>typeof c!=='string'))fail('Choose valid melds.');
  const r=group.rank;const sequence=s.variant==='samba'&&r.startsWith('run:');if(!sequence&&!['4','5','6','7','8','9','10','J','Q','K','A','3'].includes(r))fail('Choose a natural rank from 4 through Ace.');
  const add=[...group.cards];
  for(const c of add){if(!hand.includes(c)||used.includes(c))fail('Each selected card must be in your hand, once.');used.push(c);points+=cardPoints(c);}
  if(top&&!topUsed&&rank(top)===r){add.push(top);topUsed=true;}
  if(!add.length)fail('Select cards for this meld.');
  const combined=[...(melds[r]??[]),...add];
  if(sequence){
   const order='4 5 6 7 8 9 10 J Q K A'.split(' ');const sorted=[...combined].sort((a,b)=>order.indexOf(rank(a))-order.indexOf(rank(b)));
   if(sorted.length<3||sorted.length>7||sorted.some((c,i)=>wild(c)||!order.includes(rank(c))||face(c).slice(-1)!==face(sorted[0]).slice(-1)||(i>0&&order.indexOf(rank(c))!==order.indexOf(rank(sorted[i-1]))+1)))fail('Samba sequences need 3–7 consecutive natural cards of one suit, from 4 through Ace.');
  }else if(r==='3'){
   if(combined.length<3||combined.length>4||combined.some(c=>!blackThree(c)))fail('Black threes can only form a natural set of three or four when going out.');
  }else{
   if(combined.some(c=>!wild(c)&&rank(c)!==r))fail('A meld contains one matching rank plus optional twos or jokers.');
   if(combined.length<3||combined.filter(c=>!wild(c)).length<2||combined.filter(wild).length>3)fail('Melds need at least three cards, two naturals, and at most three wild cards.');
  }
  if(s.variant==='samba'&&!sequence&&(combined.filter(wild).length>2||combined.filter(c=>!wild(c)).length<2*combined.filter(wild).length))fail('Samba sets allow at most two wilds, with two naturals for each wild.');
  melds[r]=combined;
 }
 if(top&&!topUsed){const r=rank(top);if(!melds[r])fail('Meld the top discard using cards from your hand.');melds[r].push(top);}
 return {melds,used,points};
}
function beginMelding(s:Canasta){s.phase='meld';s.turnConcealed=!s.exposed[s.turn];s.turnBaseRanks=Object.keys(s.melds[team(s.turn)]);}
function applyMelds(s:Canasta,groups:CanastaMeld[],top?:string){
 const t=team(s.turn),before=s.melds[t],result=checkedGroups(s,groups,top);
 if(!result.used.length&&!top)fail('Select cards to meld.');
 const rest=s.hands[s.turn].filter(c=>!result.used.includes(c));
 const preview={...s,melds:s.melds.map((m,i)=>i===t?result.melds:m)};
 const hasFoot=!!s.feet?.[s.turn]?.length;const mayOut=hasFoot||canGoOut(preview,t),already=Object.keys(before).length>0;
 if(!already&&result.points<openingMinimum(s.scores[t])&&!(rest.length<=1&&mayOut&&!top))fail(`Your opening melds need ${openingMinimum(s.scores[t])} card points. Queue several melds together if needed.`);
 if(rest.length<2&&!mayOut&&!top)fail(`Keep at least two cards until your side has ${s.seats===2?'two canastas':'a canasta'}.`);
 if(result.melds['3']&&(!mayOut||rest.length>1||top))fail('Meld black threes only when going out, with at most one card left to discard.');
 if(result.used.some(c=>s.turnBaseRanks.includes(rank(c)))||groups.some(g=>s.turnBaseRanks.includes(g.rank)))s.turnConcealed=false;
 s.hands[s.turn]=rest;s.melds[t]=result.melds;s.exposed[s.turn]=true;
 if(!rest.length&&!top&&enterFoot(s,s.turn)){s.message='Your hand is finished. Continue with your foot.';return;}
 if(!rest.length&&!top){finishRound(s,s.turn);return;}
 s.message='Meld more cards, or select one card to discard.';
}
/** Pure validated transitions. Callers must separately enforce the acting seat. */
export function playCanasta(state:Canasta,action:CanastaAction):Canasta {
 if(state.ended||state.phase==='finished')fail('This match is over.');
 if(action.op==='next'){if(state.phase!=='round')fail('Finish the round first.');return dealCanasta(state.seats,state);}
 if(state.phase==='round')fail('Deal the next round.');
 const s=structuredClone(state),t=team(s.turn);
 if(action.op==='draw'){
  if(s.phase!=='draw')fail('You already drew this turn.');
  if(!s.stock.length){
   const top=s.pile.at(-1);let forced=false;
   if(top&&!s.frozen&&Object.keys(s.melds[t]).length&&s.melds[t][rank(top)]&&!wild(top)&&!blackThree(top)){try{playCanasta(s,{op:'take',melds:[]});forced=true;}catch{}}
   if(forced)fail('With no stock, you must claim the matching unfrozen discard.');
   finishRound(s,null);return s;
  }
  beginMelding(s);let gained=0;
  for(let n=0;n<(s.variant&&s.variant!=='classic'?2:s.seats===2?2:1)&&s.stock.length;n++){
   s.hands[s.turn].push(s.stock.pop()!);const old=s.hands[s.turn].length;exposeReds(s,s.turn,true);gained+=s.hands[s.turn].length-old+1;
  }
  // A red three alone at the end leaves no replacement and immediately ends play.
  if(!gained&&!s.stock.length){finishRound(s,null);return s;}
  s.message='Select matching cards to meld, or one card to discard.';return s;
 }
 if(action.op==='take'){
  if(s.phase!=='draw')fail('Claim the pile instead of drawing.');
  const top=s.pile.at(-1);if(!top||wild(top)||rank(top)==='3')fail('A wild card or black three blocks the discard pile.');
  const r=rank(top),natural=action.melds.filter(g=>g.rank===r).flatMap(g=>g.cards).filter(c=>!wild(c)&&rank(c)===r);
  if((s.variant==='samba'||s.frozen||!Object.keys(s.melds[t]).length)&&natural.length<2)fail('A frozen pile needs two matching natural cards from your hand.');
  beginMelding(s);applyMelds(s,action.melds,top);
  s.hands[s.turn].push(...s.pile.slice(0,-1));s.pile=[];s.frozen=false;exposeReds(s,s.turn,false);
  if(!s.hands[s.turn].length&&enterFoot(s,s.turn))return s;
  if(!s.hands[s.turn].length){if(!canGoOut(s,t))fail('You need a canasta before going out.');finishRound(s,s.turn);}
  else if(s.hands[s.turn].length===1&&!s.feet?.[s.turn]?.length&&!canGoOut(s,t))fail('Keep a card after your final discard until you have enough canastas.');
  s.message=(s.phase as string)==='meld'?'Pile claimed. Meld more cards, then discard one.':s.message;return s;
 }
 if(s.phase!=='meld')fail('Draw or claim the discard pile first.');
 if(action.op==='go_out'){
  const result=checkedGroups(s,action.melds),preview={...s,melds:s.melds.map((m,i)=>i===t?result.melds:m)};
  if(!canGoOut(preview,t))fail(s.variant==='hand-foot'?'Going out requires two natural and two mixed canastas, with every partner playing their foot.':`Going out requires ${s.variant==='samba'||s.seats===2?'two canastas':'one canasta'}.`);
  if(s.feet?.[s.turn]?.length)fail('Finish your hand and enter your foot before going out.');
  const rest=s.hands[s.turn].filter(c=>!result.used.includes(c));
  if(rest.length>1)fail('Queue all remaining cards into legal melds, leaving at most one card for your final discard.');
  if(action.melds.length)applyMelds(s,action.melds);
  if((s.phase as string)==='round'||(s.phase as string)==='finished')return s;
  if(rest.length===1)return playCanasta(s,{op:'discard',card:rest[0]});
  finishRound(s,s.turn);return s;
 }
 if(action.op==='meld'){applyMelds(s,action.melds);return s;}
 if(action.op==='discard'){
  if(!s.hands[s.turn].includes(action.card))fail('Select one card from your hand.');
  if(s.hands[s.turn].length===1&&!s.feet?.[s.turn]?.length&&!canGoOut(s,t))fail(`You need ${s.seats===2?'two canastas':'a canasta'} before going out.`);
  s.hands[s.turn]=s.hands[s.turn].filter(c=>c!==action.card);s.pile.push(action.card);s.frozen ||= wild(action.card);
  if(!s.hands[s.turn].length&&!enterFoot(s,s.turn)){finishRound(s,s.turn);return s;}
  s.turn=(s.turn+1)%s.seats;s.phase='draw';s.message=`Player ${s.turn+1}: draw from the stock or claim the pile.`;return s;
 }
 return fail('Choose a legal action.');
}
/** Candidate melds use only this hand and public melds. No hidden stock or other hands. */
export function suggestedMelds(s:Canasta,seat=s.turn,top?:string):CanastaMeld[]{
 let hand=s.hands[seat];const t=team(seat),groups:CanastaMeld[]=[],wilds=hand.filter(wild),ranks=['A','K','Q','J','10','9','8','7','6','5','4'];
 if(s.variant==='samba'&&!top){
  for(const suit of ['S','H','D','C']){const order='4 5 6 7 8 9 10 J Q K A'.split(' ');let run:string[]=[];
   const save=()=>{if(run.length>=3){const cards=run.slice(0,7);groups.push({rank:'run:'+cards.slice().sort().join(','),cards});hand=hand.filter(c=>!cards.includes(c));}run=[];};
   for(const r of order){const c=hand.find(c=>rank(c)===r&&face(c).endsWith(suit));if(c)run.push(c);else save();}save();
  }
 }
 if(top)ranks.sort((a,b)=>Number(b===rank(top))-Number(a===rank(top)));
 for(const r of ranks){
  const natural=hand.filter(c=>rank(c)===r&&!wild(c)),existing=s.melds[t][r]??[];
  const picked=[...natural],includesTop=top&&rank(top)===r;
  const min=(s.frozen||!Object.keys(s.melds[t]).length)&&includesTop?2:0;
  if(includesTop&&natural.length<min)continue;
  if(!existing.length&&natural.length+(includesTop?1:0)<2)continue;
  const need=Math.max(0,3-existing.length-natural.length-(includesTop?1:0));
  if(need>wilds.length||need+existing.filter(wild).length>3)continue;
  picked.push(...wilds.splice(0,need));
  // Complete canastas with spare wilds, but keep naturals pure when possible.
  if(existing.length+picked.length+(includesTop?1:0)>=4&&existing.length+picked.length+(includesTop?1:0)<7){
   const n=Math.min(7-existing.length-picked.length-(includesTop?1:0),3-existing.filter(wild).length-picked.filter(wild).length,wilds.length);
   if(n>0)picked.push(...wilds.splice(0,n));
  }
  if(picked.length)groups.push({rank:r,cards:picked});
 }
 return groups;
}
export function discardSuggestion(s:Canasta,seat=s.turn):string {
 const hand=s.hands[seat],opponent=s.melds[1-team(seat)];
 return [...hand].sort((a,b)=>{
  const cost=(c:string)=>blackThree(c)?-100:(wild(c)?300:0)+(opponent[rank(c)]?80:0)+(hand.filter(x=>rank(x)===rank(c)).length-1)*20+cardPoints(c);
  return cost(a)-cost(b);
 })[0];
}
export function pileSuggestion(s:Canasta):CanastaMeld[]|null {
 const groups=suggestedMelds(s,s.turn,s.pile.at(-1));
 const top=s.pile.at(-1),r=top?rank(top):'',natural=s.hands[s.turn].filter(c=>!wild(c)&&rank(c)===r).slice(0,2);
 const variants=[groups,...groups.map((_,i)=>groups.slice(0,i)),...(natural.length===2?[[{rank:r,cards:natural}]]:[]),[]];
 for(const melds of variants){try{playCanasta(s,{op:'take',melds});return melds;}catch{}}
 return null;
}
export type CanastaLevel='easy'|'normal'|'hard';
export function botCanasta(state:Canasta,level:CanastaLevel='normal',rng=Math.random):Canasta {
 let s=state;if(s.phase==='round')return s;
 if(s.phase==='draw'){
  try {if(s.stock.length&&(level==='easy'&&s.pile.length<5||level==='normal'&&s.pile.length<3))throw new Error('Prefer stock');const melds=pileSuggestion(s);if(!melds)throw new Error('Draw');s=playCanasta(s,{op:'take',melds});}catch{s=playCanasta(s,{op:'draw'});}
 }
 if(s.phase!=='meld')return s;
 const groups=suggestedMelds(s).map(g=>level==='easy'?{...g,cards:g.cards.filter(c=>!wild(c))}:g).filter(g=>g.cards.length),variants=[groups];
 // Do not strand the last card when short of a canasta.
 for(let n=groups.length-1;n>0;n--)variants.push(groups.slice(0,n));
 for(const melds of variants){if(!melds.length)continue;try{s=playCanasta(s,{op:'meld',melds});break;}catch{/* Try a smaller legal batch. */}}
 if(s.phase==='meld'){
  let card=discardSuggestion(s);
  if(level!=='hard'){const pool=s.hands[s.turn].filter(c=>!wild(c));if(pool.length)card=level==='easy'?pool[Math.floor(rng()*pool.length)]:[...pool].sort((a,b)=>s.hands[s.turn].filter(c=>rank(c)===rank(a)).length-s.hands[s.turn].filter(c=>rank(c)===rank(b)).length||cardPoints(a)-cardPoints(b))[0];}
  s=playCanasta(s,{op:'discard',card});
 }
 return s;
}
export function canastaHint(s:Canasta,seat:number):{text:string;cards:string[];melds?:CanastaMeld[];action?:'draw'|'take'|'meld'|'discard'} {
 if(s.phase==='round')return {text:'Review the round score, then deal the next round.',cards:[]};
 if(s.phase==='finished')return {text:'The match is finished. Visit Rewards to collect earned bonuses.',cards:[]};
 if(seat!==s.turn)return {text:'Wait for your turn. Best Sort can organize your hand while you wait.',cards:[]};
 if(s.phase==='draw'){
  const melds=pileSuggestion(s);
  if(melds)return {text:'You can claim the entire discard pile. These melds use its top card and meet your opening requirement.',cards:melds.flatMap(m=>m.cards),melds,action:'take'};
  return {text:`Draw ${s.seats===2?'two cards':'a card'} from the stock. Your current cards cannot legally claim the discard pile.`,cards:[],action:'draw'};
 }
 const groups=suggestedMelds(s,seat);
 for(let n=groups.length;n>0;n--){const melds=groups.slice(0,n);try{playCanasta(s,{op:'meld',melds});return {text:'These matching cards form legal melds. Queue them together, then play the queued melds.',cards:melds.flatMap(m=>m.cards),melds,action:'meld'};}catch{}}
 const c=discardSuggestion(s,seat);
 return {text:`Consider discarding ${face(c)}${blackThree(c)?' to block the next player from claiming the pile':''}. This suggestion considers matching ranks and the opponents’ visible melds.`,cards:[c],action:'discard'};
}
