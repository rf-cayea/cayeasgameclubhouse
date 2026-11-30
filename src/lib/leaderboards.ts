import type { ProfileAvatar } from './social-protocol';
import {loginDayKey} from './login-rewards';
export type LeaderboardPeriod='week'|'month';
export const LEADERBOARD_GAMES = {
  'go-fish': 'Go Fish', canasta: 'Canasta', mancala: 'Mancala',
  cribbage: 'Cribbage', billiards: 'Billiards', poker: 'Poker+',
  carrom: 'Carrom & Disc Pool', backgammon: 'Backgammon', farkle: 'Farkle',
  dominoes: 'Dominoes', 'five-dice': 'Quintsee', rummy: 'Rummy+',
  spades: 'Spades', 'crazy-eights': 'Crazy Eights', hearts: 'Hearts',
} as const;
export type LeaderboardGame = keyof typeof LEADERBOARD_GAMES;
export interface LeaderboardSelection { game?: LeaderboardGame; period?: LeaderboardPeriod; key?: string }
export function isLeaderboardGame(game: unknown): game is LeaderboardGame {
  return typeof game === 'string' && Object.hasOwn(LEADERBOARD_GAMES, game);
}
export function leaderboardGameForPath(path: string) {
  const slug = /^\/games\/([^/]+)\/?$/.exec(path)?.[1];
  return slug === 'quintsee' ? 'five-dice' : isLeaderboardGame(slug) ? slug : undefined;
}
export const LEADERBOARD_REWARDS=[
 {from:1,to:1,week:1000,month:4000},
 {from:2,to:2,week:750,month:3000},
 {from:3,to:3,week:500,month:2000},
 {from:4,to:10,week:250,month:1000},
 {from:11,to:25,week:100,month:400},
 {from:26,to:50,week:50,month:200},
] as const;
export function leaderboardPrize(period:LeaderboardPeriod,rank:number){return LEADERBOARD_REWARDS.find(tier=>rank>=tier.from&&rank<=tier.to)?.[period]??0;}
const dayOffset=(key:string,days:number)=>new Date(Date.parse(`${key}T12:00:00Z`)+days*86400000).toISOString().slice(0,10);
export function easternMidnight(key:string){let low=Date.parse(`${key}T00:00:00Z`),high=low+12*3600000;while(high-low>1){const mid=Math.floor((low+high)/2);if(loginDayKey(mid)<key)low=mid;else high=mid;}return high;}
export function leaderboardWindow(period:LeaderboardPeriod,key:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||Number.isNaN(Date.parse(`${key}T12:00:00Z`))||dayOffset(key,0)!==key)throw new Error('Invalid ranking period.');
 const date=new Date(`${key}T12:00:00Z`);if(period==='week'&&date.getUTCDay()!==1||period==='month'&&date.getUTCDate()!==1)throw new Error('Invalid ranking period start.');
 const next=period==='week'?dayOffset(key,7):new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1,12)).toISOString().slice(0,10);
 return {period,key,startAt:easternMidnight(key),endAt:easternMidnight(next)};
}
export function currentLeaderboardWindow(period:LeaderboardPeriod,now:number){const today=loginDayKey(now),date=new Date(`${today}T12:00:00Z`),key=period==='month'?`${today.slice(0,7)}-01`:dayOffset(today,-((date.getUTCDay()+6)%7));return leaderboardWindow(period,key);}
export interface LeaderboardEntry {rank:number;userId:string;name:string;avatar:ProfileAvatar;wins:number;cash:number}
export interface LeaderboardView {game:LeaderboardGame|null;period:LeaderboardPeriod;key:string;startAt:number;endAt:number;ended:boolean;entries:LeaderboardEntry[];mine:LeaderboardEntry|null;claimed:boolean;periods:string[]}
