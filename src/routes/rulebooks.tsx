import { createFileRoute } from '@tanstack/react-router';
import { HubNav } from '@/components/HubNav';
import { RULEBOOKS, rulebookPath } from '@/lib/rulebooks';
import '@/styles/rulebooks.css';

export const Route = createFileRoute('/rulebooks')({
  head: () => ({
    meta: [
      { title: 'Printable Rulebooks | Cayea’s Game Clubhouse' },
      { name: 'description', content: 'Download PDF rulebooks for the Clubhouse card, dice, board and table games. Print a copy and play away from the screen.' },
    ],
  }),
  component: RulebooksPage,
});

const categories = [...new Set(RULEBOOKS.map(book => book.category))];

function RulebooksPage() {
  return <>
    <HubNav/>
    <main className="rulebooks-page">
      <header>
        <h1>Printable rulebooks</h1>
        <p>Grab your cards, dice, tiles, or cues. Each PDF lists what you need, how to set up, how to take a turn, and how to win.</p>
        <p>Download or print a copy before playing.</p>
      </header>
      {categories.map(category => <section key={category} aria-label={category}>
        <h2>{category}</h2>
        <ul>
          {RULEBOOKS.filter(book => book.category === category).map(book => <li key={book.slug}>
            <a href={rulebookPath(book.slug)} download className="btn-ghost-gold" aria-label={`Download ${book.title} rulebook PDF`}>
              <span>{book.title}</span><small>Download PDF</small>
            </a>
          </li>)}
        </ul>
      </section>)}
    </main>
  </>;
}
