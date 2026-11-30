import {pokerSeatLabel} from './poker-players';
import type {PokerVariant} from './poker';
export function pokerSteps(variant:PokerVariant){
 return variant==='draw'?['Deal','First bet','Hold & draw','Final bet','Showdown']:variant==='stud'?['3rd','4th','5th','6th','7th','Showdown']:variant==='holdem'||variant==='omaha'?['Preflop','Flop','Turn','River','Showdown']:['Deal','Bet','Showdown'];
}
export function pokerStep(variant:PokerVariant,game:{phase:string;street:number}){
 const steps=pokerSteps(variant);
 if(game.phase==='showdown'||game.phase==='finished')return steps.length-1;
 if(variant==='draw')return game.phase==='draw'?2:game.street===0?1:3;
 if(variant==='stud'||variant==='holdem'||variant==='omaha')return game.street;
 return 1;
}
export function pokerOutcome(pots:{amount:number;winners:number[];hand:string}[],seats:{name:string;bot?:boolean}[]){
 const grouped=new Map<string,{amount:number;winners:number[];hand:string}>();
 for(const pot of pots){if(pot.hand==='Uncalled bet returned')continue;const key=JSON.stringify([pot.winners,pot.hand]),prior=grouped.get(key);grouped.set(key,{...pot,amount:pot.amount+(prior?.amount??0)});}
 return [...grouped.values()].map(p=>`${p.winners.map(w=>pokerSeatLabel(seats[w],w)).join(' & ')} · ${p.hand} · ${p.amount.toLocaleString()} Gold`).join(' / ');
}
