import { useEffect, useId, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useClubhouse } from '@/lib/clubhouse';
import { matchRequest } from '@/lib/matchmaking-api';
import { ECONOMY_CHANGED, useEconomyAction } from '@/lib/economy-api';
import { isLeaderboardGame, LEADERBOARD_GAMES, LEADERBOARD_REWARDS, type LeaderboardSelection, type LeaderboardView } from '@/lib/leaderboards';
import { PlayerAvatar } from './PlayerProfileCard';
import '@/styles/leaderboards.css';

const easternDate = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', dateStyle: 'medium' });
const gameOptions = Object.entries(LEADERBOARD_GAMES).sort((a, b) => a[1].localeCompare(b[1]));

interface LeaderboardProps {
  selection?: LeaderboardSelection;
  onSelectionChange?: (selection: LeaderboardSelection) => void;
}

export function MultiplayerLeaderboards(props: LeaderboardProps) {
  const { user } = useClubhouse();
  return <Leaderboards key={user?.id ?? 'guest'} userId={user?.id ?? null} {...props}/>;
}

function Leaderboards({ userId, selection, onSelectionChange }: LeaderboardProps & { userId: string | null }) {
  const titleId = useId();
  const { applyWallet } = useClubhouse();
  const action = useEconomyAction(userId);
  const [localSelection, setLocalSelection] = useState<LeaderboardSelection>({});
  const { game, period = 'week', key: periodKey } = selection ?? localSelection;
  const setSelection = onSelectionChange ?? setLocalSelection;
  const [response, setResponse] = useState<{ path: string; view: LeaderboardView } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const params = new URLSearchParams({ period });
  if (game) params.set('game', game);
  if (periodKey) params.set('key', periodKey);
  const path = `/api/leaderboards?${params}`;
  const view = response?.path === path ? response.view : null;
  const boardName = game ? LEADERBOARD_GAMES[game] : 'Overall';

  useEffect(() => {
    const request = new AbortController();
    let inFlight = false;
    async function load() {
      if (request.signal.aborted || inFlight) return;
      inFlight = true;
      setError('');
      setLoading(true);
      try {
        const next = await matchRequest<LeaderboardView>(path, userId, undefined, request.signal);
        if (!request.signal.aborted) setResponse({ path, view: next });
      } catch (cause) {
        if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Rankings could not load.');
      } finally {
        inFlight = false;
        if (!request.signal.aborted) setLoading(false);
      }
    }
    const update = () => { if (!document.hidden) void load(); };
    void load();
    const timer = setInterval(update, 30_000);
    window.addEventListener('focus', update);
    window.addEventListener(ECONOMY_CHANGED, update);
    return () => {
      request.abort();
      clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener(ECONOMY_CHANGED, update);
    };
  }, [path, userId, retry]);

  async function claim() {
    if (!userId || !view || game) return;
    const result = await action.run({ operation: 'claim_leaderboard_reward', period, periodKey: view.key }, 'Leaderboard reward collected.');
    if (result) {
      applyWallet(userId, result.wallet);
      setRetry(value => value + 1);
    }
  }

  return <section id="leaderboards" className="multiplayer-leaderboards" aria-labelledby={titleId}>
    <header><div><h2 id={titleId}>Real-player leaderboards</h2><p>The top 50 verified online winners, by game or across the Clubhouse. Overall standings award CH Cash.</p></div></header>
    <div className="leaderboard-controls">
      <label>Game<select value={game ?? ''} onChange={event => {
        const value = event.target.value;
        setSelection({ game: isLeaderboardGame(value) ? value : undefined, period });
      }}>
        <option value="">All multiplayer games</option>
        {gameOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select></label>
      <div role="group" aria-label="Ranking frequency">{(['week', 'month'] as const).map(value =>
        <button key={value} aria-pressed={period === value} onClick={() => setSelection({ game, period: value })}>
          {value === 'week' ? 'Weekly' : 'Monthly'}
        </button>,
      )}</div>
      {view && <label>Ranking period<select value={view.key} onChange={event => setSelection({ game, period, key: event.target.value })}>
        {view.periods.map(key => <option key={key} value={key}>{easternDate.format(new Date(`${key}T12:00:00Z`))}{key === view.periods[0] ? ' · current' : ''}</option>)}
      </select></label>}
      <button className="btn-ghost-gold" onClick={() => setRetry(value => value + 1)} disabled={loading}>Refresh</button>
    </div>
    {view && <p className="leaderboard-period-note">{view.ended ? 'Final standings' : 'Live standings'} · {view.ended ? 'Ended' : 'Ends'} {easternDate.format(view.endAt)} at midnight Eastern</p>}
    {view?.mine && <div className="leaderboard-your-rank">
      <strong>Your rank #{view.mine.rank}</strong><span>{view.mine.wins} verified {view.mine.wins === 1 ? 'win' : 'wins'}</span>
      {!game && <span>{view.mine.cash ? `${view.mine.cash.toLocaleString()} CH Cash ${view.ended ? 'reward' : 'projected'}` : 'Top 50 earns rewards'}</span>}
      {!game && view.ended && view.mine.cash > 0 && <button className="btn-gold" disabled={action.busy || view.claimed} onClick={() => void claim()}>
        {view.claimed ? 'Reward collected' : action.busy ? 'Collecting…' : `Collect ${view.mine.cash.toLocaleString()} CH Cash`}
      </button>}
    </div>}
    {!userId && <p><Link to="/auth" className="social-text-button">Sign in to see your rank</Link></p>}
    {view && <div key={path} className="leaderboard-table-wrap" role="region" aria-label={`${boardName} top 50 rankings`} tabIndex={0}>
      <table>
        <caption>{boardName} · {period === 'week' ? 'Weekly' : 'Monthly'} top 50</caption>
        <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Wins</th>{!game && <th scope="col">CH Cash</th>}</tr></thead>
        <tbody>
          {view.entries.map(entry => <tr key={entry.userId} data-you={entry.userId === userId} data-medal={entry.rank <= 3 ? entry.rank : undefined}>
            <td>{entry.rank}</td>
            <th scope="row"><div className="leaderboard-player">
              <PlayerAvatar avatar={entry.avatar}/>
              {entry.name === 'Clubhouse player' ? <span>{entry.name}</span> : <Link to="/players/$playerId" params={{ playerId: entry.userId }}>{entry.name}</Link>}
              {entry.userId === userId && <small>You</small>}
            </div></th>
            <td>{entry.wins.toLocaleString()}</td>{!game && <td>{entry.cash.toLocaleString()}</td>}
          </tr>)}
          {!view.entries.length && <tr><td colSpan={game ? 3 : 4}>No verified wins in this period yet. Win a full match against signed-in players to take a place on this board.</td></tr>}
        </tbody>
      </table>
    </div>}
    {view && view.entries.length > 8 && <p className="leaderboard-period-note">Scroll the standings to see all {view.entries.length} ranked players.</p>}
    {loading && !view && <p role="status">Loading multiplayer standings…</p>}
    {(error || action.error) && <p role="alert">{error || action.error}</p>}
    {action.notice && <p role="status">{action.notice}</p>}
    <details className="leaderboard-prizes">
      <summary>{game ? 'How ranking works' : 'Overall rewards and ranking rules'}</summary>
      {!game && <table><caption>CH Cash rewards per completed period</caption><thead><tr><th>Place</th><th>Weekly</th><th>Monthly</th></tr></thead><tbody>{LEADERBOARD_REWARDS.map(tier =>
        <tr key={tier.from}><th scope="row">{tier.from === tier.to ? `#${tier.from}` : `#${tier.from}–${tier.to}`}</th><td>{tier.week.toLocaleString()}</td><td>{tier.month.toLocaleString()}</td></tr>,
      )}</tbody></table>}
      <p>Only completed, verified wins against signed-in players count. Ties, computer games, guest play, abandoned matches and pass-and-play are excluded. Spades and Canasta partners each receive a win. Poker+ requires at least five completed hands and one clear winner.</p>
      <p>Weeks start on Mondays and months start on the first, at midnight Eastern. Ties in win totals go to whoever reached that total first.</p>
    </details>
  </section>;
}
