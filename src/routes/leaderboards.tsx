import { createFileRoute } from '@tanstack/react-router';
import { HubNav } from '@/components/HubNav';
import { MultiplayerLeaderboards } from '@/components/MultiplayerLeaderboards';
import { isLeaderboardGame, type LeaderboardSelection } from '@/lib/leaderboards';

export const Route = createFileRoute('/leaderboards')({
  validateSearch: (search: Record<string, unknown>): LeaderboardSelection => ({
    game: isLeaderboardGame(search.game) ? search.game : undefined,
    period: search.period === 'month' ? 'month' : undefined,
    key: typeof search.key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.key) ? search.key : undefined,
  }),
  head: () => ({ meta: [
    { title: 'Multiplayer Leaderboards | Cayea’s Game Clubhouse' },
    { name: 'description', content: 'See the top 50 real-player standings in each Clubhouse multiplayer game, weekly and monthly.' },
  ] }),
  component: LeaderboardsPage,
});

function LeaderboardsPage() {
  const selection = Route.useSearch(), navigate = Route.useNavigate();
  return <><HubNav/><main className="rewards-shell"><MultiplayerLeaderboards selection={selection} onSelectionChange={next => {
    void navigate({ search: next, resetScroll: false });
  }}/></main></>;
}
