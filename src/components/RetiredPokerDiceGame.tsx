import { Link } from '@tanstack/react-router';
import { GAMEHUB_ANNOUNCEMENT, POKER_DICE_RETIREMENT } from '@/lib/clubhouse-updates';
import { HubNav } from './HubNav';

export function RetiredPokerDiceGame({ name }: { name: string }) {
  return <><HubNav/><main className="game-shell">
    <section className="card-hub" aria-labelledby="game-retired-title">
      <h1 id="game-retired-title">{name} is no longer available</h1>
      <p>{POKER_DICE_RETIREMENT}</p>
      <p>{GAMEHUB_ANNOUNCEMENT} <Link to="/projects" hash="gamehub">Read about the Gamehub</Link>.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link className="btn-gold" to="/">Browse available games</Link>
        <Link className="btn-ghost-gold" to="/rewards" hash="retired-rewards-title">Check replacement rewards</Link>
      </div>
    </section>
  </main></>;
}
