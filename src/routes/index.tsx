import { CLUBHOUSE_DESCRIPTION, CURRENT_CLUBHOUSE_RELEASE } from '@/lib/clubhouse-updates';
import { CH_CASH_DESCRIPTION } from '@/lib/ch-cash';
import { GameShare } from '@/components/GameShare';
import { FacebookShare } from '@/components/FacebookFeatures';
import {HomeRewards} from '@/components/HomeRewards';
import { HeroAtmosphere } from '@/components/ClubhouseExperience';
import { InstallClubhouse } from '@/components/CompanyBrand';
import { FreeToPlayDemo } from '@/components/FreeToPlayDemo';
import { CardArtwork } from '@/components/CardArtwork';
import { SHARED_DECKS } from '@/lib/playing-decks';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { HubNav } from '@/components/HubNav';
import { GAMES, useClubhouse } from '@/lib/clubhouse';
import { GAME_LIBRARY, LIBRARY_FILTERS, filterGames, gamePath, readGameList, writeGameList, type LibraryFilter } from '@/lib/game-library';
import { ClubhouseLogo } from '@/components/ClubhouseLogo';
import '@/styles/clubhouse-editorial.css';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Cayea’s Game Clubhouse — Your next great game starts here' }, { name: 'description', content: CLUBHOUSE_DESCRIPTION }] }),
  component: Hub,
});

function Hub() {
  const { user, wallet, error } = useClubhouse();
  const [filter, setFilter] = useState<LibraryFilter>('All games');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState(() => readGameList('clubhouse-favorites-v1'));
  const [recent] = useState(() => readGameList('clubhouse-recent-v1'));
  const shown = filterGames(GAMES, filter, query, favorites);
  const last = recent[0] && GAME_LIBRARY[recent[0]];
  function favorite(slug: string) {
    setFavorites(current => { const next = current.includes(slug) ? current.filter(x => x !== slug) : [...current, slug]; writeGameList('clubhouse-favorites-v1', next); return next; });
  }
  return <><HubNav /><main className="gaming-home"><nav aria-label="Policies and community standards" className="legal-links" style={{padding:"1rem",display:"flex",gap:"1rem",flexWrap:"wrap"}}><Link to="/terms">Terms of Use</Link><Link to="/privacy">Privacy Policy</Link><Link to="/terms" hash="safety">Community Standards</Link><Link to="/support">Contact Support</Link></nav>
    {error && <p className="library-alert" role="alert">{error}</p>}
    <HomeRewards/><div className="home-welcome"><div><p className="gaming-eyebrow">YOUR NEXT GREAT PLAY</p><h2>Good games start here<span>.</span></h2></div><Link to="/updates" className="build-tag"><span className="status-dot"/> {CURRENT_CLUBHOUSE_RELEASE.version}</Link></div><section className="club-hero" aria-labelledby="club-hero-title">
      <HeroAtmosphere/><div className="hero-copy"><div className="gaming-eyebrow"><span className="status-dot" /> WELCOME TO CAYEA’S GAME CLUBHOUSE</div>
        <h1 id="club-hero-title">One more round.<br /><span>A world of possibility.</span></h1>
        <p>Explore {GAMES.length} free games, from classic card tables to dice games. {CH_CASH_DESCRIPTION}</p>
        <div className="hero-actions"><a href="#game-library" className="neon-button">Find your next game <span aria-hidden="true">→</span></a><Link to="/matchmaking" className="secondary-button">Find a table <span aria-hidden="true">→</span></Link></div>
        <GameShare path="/" label="Share the Clubhouse"/><div className="hero-meta"><span><i /> Free to play</span><span>Solo &amp; multiplayer</span><span>One shared account</span></div>
      </div>
      <div className="hero-company-art"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><ClubhouseLogo className="hero-guru"/><div className="hero-art-caption"><span className="status-dot"/> THE HOME OF YOUR NEXT FAVORITE</div></div>
      <div className="hero-bottom"><span className="hero-stat"><strong>{GAMES.length}</strong> GAMES TO DISCOVER</span><span>CONCEPTS &amp; VIBE CODING BY <strong>RICHARD CAYEA</strong></span><a href="/about#credits">Meet the makers <span aria-hidden="true">→</span></a></div>
    </section>
    <section className="club-quicklinks" aria-label="Your clubhouse">
      <a href={last ? gamePath(recent[0]) : '#game-library'}><span className="quick-icon">▷</span><span><small>{last ? 'RECENTLY OPENED' : 'READY WHEN YOU ARE'}</small><strong>{last ? last.label : 'Find your next game'}</strong></span><span aria-hidden="true">→</span></a>
      <Link to="/rewards"><span className="quick-icon">✧</span><span><small>{user ? 'Your balance' : 'PLAY. EARN. MAKE IT YOURS.'}</small><strong>{user && wallet ? `${wallet.points.toLocaleString()} CH Cash` : 'Rewards worth playing for'}</strong></span><span aria-hidden="true">→</span></Link>
      <Link to="/collectibles"><span className="quick-icon">▱</span><span><small>HARVEST &amp; HEARTH</small><strong>Build your card collection</strong></span><span aria-hidden="true">→</span></Link>
    </section>
    {recent.length>0&&<section className="home-accessed" aria-labelledby="home-accessed-title"><header><h2 id="home-accessed-title">Your opened games</h2><Link to="/my-games">All my games →</Link></header><div className="accessed-games">{recent.slice(0,4).map(slug=><a key={slug} href={gamePath(slug)}><span className="accessed-game-icon" aria-hidden="true">{GAME_LIBRARY[slug].symbol}</span><span><strong>{GAME_LIBRARY[slug].label}</strong></span><b aria-hidden="true">→</b></a>)}</div></section>}<aside className="pwa-callout"><img src="/branding/icon-192.png" alt=""/><div><strong>Your clubhouse, one tap away.</strong><p>Install the free web app. Same account. More room to play.</p></div><InstallClubhouse/></aside><section id="game-library" className="game-library" aria-labelledby="library-title">
      <header className="library-heading"><div><p className="gaming-eyebrow">PICK YOUR NEXT ADVENTURE</p><h2 id="library-title">The game room<span>.</span></h2></div><label className="library-search"><span aria-hidden="true">⌕</span><span className="sr-only">Search games</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search your next favorite…" /></label></header>
      <div className="library-toolbar"><div className="library-filters" role="group" aria-label="Filter games">{LIBRARY_FILTERS.map(item => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item === 'Favorites' ? `♡ Favorites${favorites.length ? ` (${favorites.length})` : ''}` : item}</button>)}</div><span className="library-count" role="status">{shown.length} {shown.length === 1 ? 'game' : 'games'}</span></div>
      <div className="neon-game-grid">{shown.map(g => { const info = GAME_LIBRARY[g.slug]; return <article key={g.slug} className={`neon-game-card game-${info.color}`}>
        <a className={`game-card-art art-${info.art}`} href={gamePath(g.slug)} aria-label={`Play ${info.label}`}><div className="game-art-grid"/>{info.art === 'cards' && <div className="library-card-fan" aria-hidden="true"><CardArtwork card="KS" deck={SHARED_DECKS[g.slug === 'spades' ? 2 : 1]}/><CardArtwork card="QH" deck={SHARED_DECKS[g.slug === 'spades' ? 2 : 1]}/><CardArtwork card="AS" deck={SHARED_DECKS[g.slug === 'spades' ? 2 : 1]}/></div>}<div className="game-art-object" aria-hidden="true"><span>{info.symbol}</span><span>{info.art === 'cards' ? 'A' : info.art === 'poker' ? 'K' : info.symbol}</span><span>{info.art === 'cards' ? info.symbol : info.art === 'dice' ? '⚂' : info.symbol}</span></div><span className="game-category">{info.category}</span></a>
        <button className="game-favorite" aria-pressed={favorites.includes(g.slug)} aria-label={`${favorites.includes(g.slug) ? 'Remove' : 'Add'} ${info.label} ${favorites.includes(g.slug) ? 'from' : 'to'} favorites`} onClick={() => favorite(g.slug)}>{favorites.includes(g.slug) ? '♥' : '♡'}</button>
        <div className="game-card-copy"><p className="game-mode"><span className="status-dot"/>{info.mode}</p><h3><a href={gamePath(g.slug)}>{info.label}</a></h3><FacebookShare path={gamePath(g.slug)} label={`Share ${info.label} on Facebook`}/><p className="game-description">{g.tagline}</p><a href={gamePath(g.slug)} className="game-play-link">Play now <span aria-hidden="true">→</span></a></div>
      </article>; })}</div>
      {!shown.length && <div className="library-empty"><h3>{filter === 'Favorites' && !favorites.length ? 'Make room for your favorites.' : 'No games found.'}</h3><p>{filter === 'Favorites' && !favorites.length ? 'Tap the heart on any game to keep it close. Favorites are saved on this device.' : 'Try another search or explore the full game room.'}</p><button className="secondary-button" onClick={() => { setFilter('All games'); setQuery(''); }}>Show all games</button></div>}
      <p className="library-device-note">Favorites and recently opened games stay on this device. Your private account saves verified progress, rewards and collections across games.</p>
    </section>
    <section className="club-feature-row" aria-label="More from the clubhouse"><div className="collectible-feature"><div><p className="gaming-eyebrow">MORE THAN A WIN</p><h2>Play it.<br/>Earn it. Own your style.</h2><p>Turn game points into CH Cash to unlock decks, dice and table designs.</p><Link to="/store" className="secondary-button">Explore the store →</Link></div><div className="feature-card-stack" aria-hidden="true"><img src="/collectible-art/hh-93.webp" alt="" loading="lazy"/><img src="/collectible-art/hh-65.webp" alt="" loading="lazy"/></div></div><div className="friends-feature"><span className="friends-symbol" aria-hidden="true">♧</span><p className="gaming-eyebrow">GOOD GAMES. GREAT COMPANY.</p><h2>Bring a friend.<br/>Make a rival.</h2><p>Find a table, share an invitation and make your next match a little more personal.</p><Link to="/friends" className="secondary-button">Your friends &amp; invitations →</Link></div></section>
    <FreeToPlayDemo/><section className="clubhouse-support"><div><h2>Latest Clubhouse update</h2><p>{CURRENT_CLUBHOUSE_RELEASE.summary}</p></div><Link to="/updates" hash={CURRENT_CLUBHOUSE_RELEASE.id} className="secondary-button">Read the update</Link></section><section className="clubhouse-support"><div><h2>Projects from Card Guru III Games</h2><p>Explore an original trading card duel and the studio’s upcoming original-games hub.</p><div className="clubhouse-home-links"><Link to="/projects" hash="echoes-of-eternity">Echoes of Eternity</Link><Link to="/projects" hash="gamehub">Card Guru III Games Gamehub</Link></div></div><Link to="/projects" className="secondary-button">See both projects</Link></section><section className="clubhouse-support"><div><p className="gaming-eyebrow">FREE TO PLAY. MADE WITH PERSONALITY.</p><h2>Welcome to Richard’s corner of the gaming world.</h2><p>Original ideas by Richard Cayea. Built with AI-assisted coding and art. Presented by Cayea Digital’s Card Guru III Games.</p></div><Link to="/about" className="secondary-button">About &amp; player guide →</Link></section>
  </main></>;
}
