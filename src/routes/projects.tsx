import { CompanyLogo } from '@/components/CompanyBrand';
import { HubNav } from '@/components/HubNav';
import { createFileRoute, Link } from '@tanstack/react-router';
import '@/styles/clubhouse-editorial.css';

export const Route = createFileRoute('/projects')({
  head: () => ({ meta: [
    { title: 'Card Guru III Games Projects | Cayea’s Game Clubhouse' },
    { name: 'description', content: 'Explore Echoes of Eternity and the upcoming original-games Gamehub from Card Guru III Games.' },
  ] }),
  component: StudioProjects,
});

function StudioProjects() {
  return <><HubNav /><main className="clubhouse-editorial">
    <header className="clubhouse-editorial-hero clubhouse-studio-hero">
      <div>
        <h1>Card Guru III Games projects</h1>
        <p>Original games from Richard Cayea. Explore a trading card duel and a new home for the studio’s original games.</p>
      </div>
      <CompanyLogo />
    </header>
    <div className="clubhouse-project-grid">
      <article id="echoes-of-eternity" className="clubhouse-project" aria-labelledby="echoes-title">
        <p className="clubhouse-project-type">Trading card game</p>
        <h2 id="echoes-title">Echoes of Eternity</h2>
        <p>Build a deck and duel with units, items, enchantments, and traps. Draw on Essence to play cards and decide when to reveal the secrets in your vault.</p>
        <p>The digital game includes solo duels against The Hollow and an account-based deck builder with starter decks and expansion cards.</p>
        <Link to="/projects" hash="echoes-of-eternity">Link to Echoes of Eternity</Link>
      </article>
      <article id="gamehub" className="clubhouse-project" aria-labelledby="gamehub-title">
        <p className="clubhouse-project-type">Coming soon</p>
        <h2 id="gamehub-title">Card Guru III Games Gamehub</h2>
        <p>A new home for original Card Guru III Games titles. The Gamehub is in development, and its launch details will appear in Clubhouse Updates.</p>
        <Link to="/updates" hash="poker-dice-retirement">Read the Gamehub announcement</Link>
      </article>
    </div>
    <p className="clubhouse-editorial-footer">Play links will appear here when they’re available. <Link to="/updates">Read Clubhouse Updates</Link></p>
  </main></>;
}
