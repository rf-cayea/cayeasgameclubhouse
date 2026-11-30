import { D6_DICE_SETS } from './d6-dice';
export const DICE_FRAGMENTS_REQUIRED = 3;
export const CRATE_POLICY={human:{wins:5,min:50,max:100},bot:{wins:7,min:15,max:40}} as const;
export const DICE_CRATE_CASH={min:15,max:100} as const;
export const DICE_CRATE_DESIGNS = D6_DICE_SETS;
export type DiceCrateGame = 'go-fish' | 'solitaire' | 'canasta' | 'mahjong' | 'cribbage' | 'billiards' | 'carrom' | 'backgammon' | 'five-dice' | 'farkle' | 'dominoes' | 'rummy' | 'spades' | 'hearts' | 'crazy-eights' | 'crown-court' | 'crown-chance';
export interface DiceCrateReward {
  crateId:string; channel?:'human'|'bot'; cash:number; itemId:string; fragments:number; unlocked:boolean; spare:boolean;
}
export interface DiceCrateView {
  unopened:number; totalEarned:number; progress?:{humanWins:number;computerWins:number};
  available:{id:string;game:DiceCrateGame;earnedAt:number}[];
  fragments:Record<string,number>; redeemableFragments?:Record<string,number>;
  recent:DiceCrateReward[];
}
