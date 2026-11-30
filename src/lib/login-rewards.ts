import type {CardStars} from './collectibles';
import type {Currency} from './economy-protocol';
import type {RewardCrateCollection} from './reward-crates';
export const LOGIN_REWARDS = [
 {day:1,boosterStars:1,cash:25,fragments:1,minPoints:25,maxPoints:35},
 {day:2,boosterStars:1,cash:40,fragments:2,minPoints:36,maxPoints:46},
 {day:3,boosterStars:2,cash:60,fragments:3,minPoints:47,maxPoints:57},
 {day:4,boosterStars:2,cash:85,fragments:4,minPoints:58,maxPoints:68},
 {day:5,boosterStars:3,cash:115,fragments:5,minPoints:69,maxPoints:79},
 {day:6,boosterStars:3,cash:150,fragments:6,minPoints:80,maxPoints:90},
 {day:7,boosterStars:4,cash:200,fragments:7,minPoints:91,maxPoints:100},
] as const;
export const LOGIN_POINT_CURRENCIES=['backgammon_points','farkle_points','crazy_eights_points','hearts_points','canasta_points','solitaire_points','mancala_points','billiards_points','go_fish_points','f3_points','gems_points','rummy_points','spades_points','dice_points','carrom_points','domino_points','cribbage_points','mahjong_points'] as const;
export const LOGIN_POINT_NAMES:Record<Currency,string>={backgammon_points:'Backgammon points',farkle_points:'Farkle points',crown_court_points:'Crown & Court points',crown_chance_points:'Crown & Chance points',crazy_eights_points:'Crazy 8s points',hearts_points:'Hearts points',canasta_points:'Canasta points',solitaire_points:'Solitaire points',mancala_points:'Mancala points',billiards_points:'Billiards points',go_fish_points:'Go Fish points',poker_dice_points:'Poker Dice points',cribbage_points:'Cribbage points',mahjong_points:'Mahjong points',points:'CH Cash',f3_points:'Faith 3 points',gems_points:'3 Gems points',rummy_points:'Rummy+ points',spades_points:'Spades points',dice_points:'Dice points',carrom_points:'Carrom points',domino_points:'Dominoes points'};
export interface LoginFragment {itemId:string;name:string;collection:RewardCrateCollection;fragments:number;unlocked:boolean;spare:boolean}
export interface LoginCrate {dayKey:string;day:number;cash:number;amount:number;currency:typeof LOGIN_POINT_CURRENCIES[number] | 'crown_court_points' | 'crown_chance_points' | 'poker_dice_points';fragments:LoginFragment[];claimedAt:number;boosterStars?:CardStars}
export interface LoginRewardsView {dayKey:string;day:number;claimedToday:boolean;available:boolean;nextResetAt:number;recent:LoginCrate[]}
const easternDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
export function loginDayKey(timestamp:number){const parts=easternDate.formatToParts(timestamp),get=(type:string)=>parts.find(part=>part.type===type)!.value;return `${get('year')}-${get('month')}-${get('day')}`;}
export function loginRewardsView(now:number,recent:LoginCrate[]):LoginRewardsView{
 const dayKey=loginDayKey(now),latest=recent[0],claimedToday=latest?.dayKey===dayKey;
 let low=now,high=now+27*60*60*1000;
 while(high-low>1){const mid=Math.floor((low+high)/2);if(loginDayKey(mid)===dayKey)low=mid;else high=mid;}
 return {dayKey,day:!latest?1:claimedToday?latest.day:latest.day%7+1,claimedToday,available:!latest||latest.dayKey<dayKey,nextResetAt:high,recent};
}
