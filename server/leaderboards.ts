import type {D1Binding} from './database';
import {readJsonGroups} from './json-groups';
import {RummyError} from '../src/lib/rummy-protocol';
import {currentLeaderboardWindow,leaderboardWindow,leaderboardPrize,isLeaderboardGame,LEADERBOARD_GAMES,type LeaderboardEntry,type LeaderboardView} from '../src/lib/leaderboards';
export const RANKED_WIN_SQL='INSERT OR IGNORE INTO multiplayer_win_events(user_id,game,match_id,week_key,month_key,completed_at) VALUES(?,?,?,?,?,?)';
/** Only server-verified wins against signed-in humans may call this builder. */
export function rankedWinRows(game:string,matchId:string,mode:string,winners:(string|null)[],now:number):[string,string,string,string,string,number][]{
 if(mode!=='online')return[];
 const week=currentLeaderboardWindow('week',now).key,month=currentLeaderboardWindow('month',now).key;
 return [...new Set(winners.filter((id):id is string=>Boolean(id&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))))].map(id=>[id,game,matchId,week,month,now]);
}
const historicalRooms = {
  'go-fish': { table: 'go_fish_rooms', source: 'go-fish:win:' },
  mancala: { table: 'mancala_rooms', source: 'mancala-complete:' },
  cribbage: { table: 'cribbage_rooms', source: 'cribbage-complete:' },
  billiards: { table: 'billiards_rooms', source: 'billiards-complete:' },
} as const;

export class LeaderboardStore{
 constructor(private db:D1Binding,private now=Date.now){}
 async read(period:unknown,key:unknown,userId:string|null=null,game:unknown=null):Promise<LeaderboardView>{
  if(period!=='week'&&period!=='month')throw new RummyError('Choose weekly or monthly rankings.');
  if(game!=null&&!isLeaderboardGame(game))throw new RummyError('Choose an available multiplayer game.');
  const current=currentLeaderboardWindow(period,this.now());let window=current;
  if(key!==undefined&&key!==null&&key!==''){if(typeof key!=='string')throw new RummyError('Choose a ranking period.');try{window=leaderboardWindow(period,key);}catch{throw new RummyError('Choose a valid ranking period.');}}
  if(window.key>current.key)throw new RummyError('Future ranking periods are not available.');
  const column=period==='week'?'week_key':'month_key';
  const archive = game && Object.hasOwn(historicalRooms, game) ? historicalRooms[game as keyof typeof historicalRooms] : null;
  const hasArchive = archive && await this.db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
  ).bind(archive.table).first();
  // Archived results are for the individual game boards. Overall reward periods use
  // the recorded ranking events so previously finalized payouts keep their standings.
  const historicalWins = archive && hasArchive ? `
    UNION ALL
    SELECT d.user_id,d.game,d.match_id,date(d.day_key,'weekday 0','-6 days'),substr(d.day_key,1,7)||'-01',d.completed_at
    FROM daily_match_events d
    JOIN economy_ledger l ON l.user_id=d.user_id AND l.source='${archive.source}'||d.match_id
    JOIN ${archive.table} room ON room.code=upper(substr(d.match_id,1,8))
    WHERE d.game=? AND l.kind='reward'
      AND json_extract(l.detail,'$.won')=1 AND json_extract(l.detail,'$.computer')=0
      AND coalesce(json_extract(room.data,'$.computer'),0)=0
      AND json_array_length(room.data,'$.members')>=2
      AND NOT EXISTS (SELECT 1 FROM json_each(room.data,'$.members') WHERE type<>'text' OR value NOT GLOB 'member:*')
      AND json_type(room.data,'$.state.winner')='integer'
      AND json_extract(room.data,'$.members['||json_extract(room.data,'$.state.winner')||']')='member:'||d.user_id
      AND NOT EXISTS (
        SELECT 1 FROM multiplayer_win_events e WHERE e.user_id=d.user_id AND e.game=d.game AND e.match_id=d.match_id
      )
  ` : '';
  const wins = `wins AS (
    SELECT user_id,game,match_id,week_key,month_key,completed_at FROM multiplayer_win_events
    ${historicalWins}
  )`;
  const games = game ? [game] : Object.keys(LEADERBOARD_GAMES);
  const filter = `game IN (${games.map(() => '?').join(',')})`;
  const visible = `p.name_flagged=0 AND NOT EXISTS(
    SELECT 1 FROM social_blocks b WHERE (b.blocker_id=v.id AND b.blocked_id=r.user_id) OR (b.blocker_id=r.user_id AND b.blocked_id=v.id)
  )`;
  const ranking = `WITH viewer(id) AS (VALUES (?)), ${wins}, totals AS (
    SELECT user_id,count(*) wins,max(completed_at) last_win FROM wins
    WHERE ${column}=? AND ${filter} GROUP BY user_id
  ), ranked AS (
    SELECT user_id,wins,row_number() OVER(ORDER BY wins DESC,last_win ASC,user_id ASC) rank FROM totals
  )
  SELECT r.rank,r.user_id userId,
    CASE WHEN ${visible} THEN p.gamer_name ELSE 'Clubhouse player' END name,
    CASE WHEN ${visible} THEN p.avatar ELSE 'jade' END avatar,
    r.wins
  FROM ranked r CROSS JOIN viewer v LEFT JOIN social_profiles p ON p.user_id=r.user_id`;
  const archiveValues = historicalWins ? [game] : [];
  const values = [userId, ...archiveValues, window.key, ...games];
  const [entries,mine,periods,receipt]=await Promise.all([
   readJsonGroups<LeaderboardEntry>(this.db,[{sql:`SELECT json_group_array(json_object('rank',rank,'userId',userId,'name',name,'avatar',avatar,'wins',wins)) FROM (${ranking} WHERE r.rank<=50 ORDER BY r.rank)`,values}]),
   userId?this.db.prepare(`${ranking} WHERE r.user_id=?`).bind(...values,userId).first<LeaderboardEntry>():null,
   readJsonGroups<{key:string}>(this.db,[{sql:`WITH ${wins} SELECT json_group_array(json_object('key',period_key)) FROM (SELECT DISTINCT ${column} period_key FROM wins WHERE ${filter} ORDER BY period_key DESC)`,values:[...archiveValues,...games]}]),
   userId&&!game?this.db.prepare('SELECT id FROM economy_ledger WHERE user_id=? AND source=?').bind(userId,`leaderboard:${period}:${window.key}`).first():null,
  ]);
  const prize=(row:LeaderboardEntry)=>({...row,cash:game?0:leaderboardPrize(period,row.rank)});
  return {...window,game:game??null,ended:this.now()>=window.endAt,entries:entries.map(prize),mine:mine?prize(mine):null,claimed:Boolean(receipt),periods:[...new Set([current.key,...periods.map(item=>item.key)])].sort().reverse()};
 }
}
