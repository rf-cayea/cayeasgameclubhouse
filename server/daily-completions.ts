import {DAILY_GAMES,type DailyGame} from '../src/lib/daily-missions';
import {loginDayKey} from '../src/lib/login-rewards';
const MEMBER=/^member:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
export const DAILY_COMPLETION_SQL='INSERT OR IGNORE INTO daily_match_events(user_id,game,match_id,day_key,completed_at) VALUES(?,?,?,?,?)';
/** Called only from authoritative completion transactions; never accepts client totals. */
export function dailyCompletionRows(game:DailyGame,matchId:string|undefined,mode:string,finished:boolean,players:{principal:string;withdrawn?:boolean;leaving?:boolean}[],now:number):[string,DailyGame,string,string,number][]{
 if(!finished||!matchId||!['bot','computer','online','puzzle'].includes(mode)||!DAILY_GAMES.some(item=>item.game===game))return[];
 const members=[...new Set(players.filter(player=>!player.withdrawn&&!player.leaving).map(player=>MEMBER.exec(player.principal)?.[1]?.toLowerCase()).filter((id):id is string=>Boolean(id)))];
 return members.map(user=>[user,game,matchId,loginDayKey(now),now]);
}
