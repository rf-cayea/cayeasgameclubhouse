import { HubNav } from '@/components/HubNav';
import { CLUBHOUSE_RELEASES } from '@/lib/clubhouse-updates';
import { createFileRoute, Link, useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';
import '@/styles/clubhouse-editorial.css';

export const Route = createFileRoute('/updates')({
  head: () => ({ meta: [
    { title: 'Clubhouse Updates | Cayea’s Game Clubhouse' },
    { name: 'description', content: 'Read the latest release notes and major changes to Cayea’s Game Clubhouse.' },
  ] }),
  component: ClubhouseUpdates,
});

const releaseDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function ClubhouseUpdates() {
  const hash = useLocation({ select: location => location.hash });
  useEffect(() => {
    const entry = document.getElementById(hash.replace(/^#/, ''));
    if (entry instanceof HTMLDetailsElement) {
      entry.open = true;
      entry.scrollIntoView({ block: 'start' });
    }
  }, [hash]);

  return <><HubNav /><main className="clubhouse-editorial">
    <header className="clubhouse-editorial-hero">
      <h1>Clubhouse Updates</h1>
      <p>See what changed in each major release. Open an entry for the full change log.</p>
      <Link to="/projects" className="secondary-button">Explore Card Guru III Games projects</Link>
    </header>
    <section className="clubhouse-release-list" aria-label="Release notes">
      {CLUBHOUSE_RELEASES.map((release, index) => <details key={release.id} id={release.id} open={index === 0 || undefined}>
        <summary>
          <span>
            {(release.version || release.date) && <span className="clubhouse-release-meta">
              {release.version && <strong>{release.version}</strong>}
              {release.date && <time dateTime={release.date}>{releaseDate.format(new Date(release.date))}</time>}
            </span>}
            <span className="clubhouse-release-title">{release.title}</span>
            <span className="clubhouse-release-summary">{release.summary}</span>
          </span>
        </summary>
        <div className="clubhouse-release-body">
          <ul>{release.changes.map(change => <li key={change}>{change}</li>)}</ul>
          <Link to="/updates" hash={release.id}>Link to this update</Link>
        </div>
      </details>)}
    </section>
  </main></>;
}
