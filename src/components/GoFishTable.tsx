import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CardArtwork } from './CardArtwork';
import { FISH_SUITS, fishRank, fishRankName, fishSuitName, type FishRequest } from '@/lib/go-fish';
import { fishNoticeKey } from '@/lib/go-fish-presentation';
import { playGameCue } from '@/lib/game-cues';
import type { SpadesDeck } from '@/lib/spades-cosmetics';
import type { FishRoom } from '../../server/go-fish-rooms';

type FishMove = { op: 'ask'; rank: string } | { op: 'give'; cards: string[] } | { op: 'go-fish' | 'draw' };
const illustration = '/go-fish-bite.avif';

function BookScore({ name, books, detail }: { name: string; books: string[]; detail?: string }) {
  return <section className="fish-book-score">
    <h2>{name} <strong>{books.length}</strong></h2>
    {detail && <small>{detail}</small>}
    {books.length ? <ul aria-label={`${name} by rank and suit`}>
      {books.map(rank => <li key={rank} aria-label={`Book of ${fishRankName(rank)}, clubs, diamonds, hearts and spades`}>
        <b>{rank}</b>
        {FISH_SUITS.map(suit => <span key={suit.code} aria-hidden="true" data-red={suit.code === 'D' || suit.code === 'H'}>{suit.mark}</span>)}
      </li>)}
    </ul> : <small>No books yet</small>}
  </section>;
}

function FishAnswer({ matches, deck, busy, give, goFish }: {
  matches: string[]; deck: SpadesDeck; busy: boolean; give: (cards: string[]) => void; goFish: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  if (!matches.length) return <div className="fish-respond">
    <p>You don’t have that rank. Tell your opponent to draw from the pond.</p>
    <button type="button" className="btn-gold fish-pond-button" disabled={busy} onClick={goFish}>Go Fish!</button>
  </div>;
  return <div className="fish-respond">
    <p>{matches.length === 1 ? 'Select the matching card to give.' : `Select all ${matches.length} matching cards to give.`}</p>
    <div className="fish-match-cards" role="group" aria-label="Matching cards to give">
      {matches.map(card => <button key={card} type="button" aria-pressed={selected.includes(card)} disabled={busy}
        aria-label={`Select ${fishRank(card)} of ${fishSuitName(card)} to give`}
        onClick={() => setSelected(previous => previous.includes(card) ? previous.filter(value => value !== card) : [...previous, card])}>
        <CardArtwork card={card} deck={deck}/>
        <span>{fishSuitName(card)}</span>
      </button>)}
    </div>
    <button type="button" className="btn-gold" disabled={busy || selected.length !== matches.length}
      onClick={() => give(selected)}>Give {matches.length === 1 ? 'card' : `${matches.length} cards`}</button>
  </div>;
}

function RequestBanner({ request, seat, opponent, children }: {
  request: FishRequest; seat: number; opponent: string; children?: ReactNode;
}) {
  const mine = request.asker === seat;
  const title = request.phase === 'draw' ? (mine ? 'Go Fish!' : 'Waiting for a draw')
    : mine ? 'Request sent' : `${opponent} asks for`;
  return <section className="fish-request" data-incoming={!mine && request.phase === 'answer'} aria-label="Current Go Fish request">
    <div className="fish-request-copy" role="status" aria-atomic="true">
      <span>{title}</span>
      <strong>{fishRankName(request.rank)}</strong>
    </div>
    {children}
  </section>;
}

export function GoFishTable({ room, deck, busy, points, move }: {
  room: FishRoom; deck: SpadesDeck; busy: boolean; points: number; move: (move: FishMove) => Promise<boolean>;
}) {
  const { state, seat } = room, otherSeat = 1 - seat, myHand = state.hands[seat];
  const opponent = room.computer ? 'Computer' : `Player ${otherSeat + 1}`;
  const myTurn = !state.finished && !state.request && state.turn === seat;
  const [askRank, setAskRank] = useState('');
  const lastNotice = useRef<string | null>(null);
  const noticeKey = fishNoticeKey(room.code, room.revision, state, seat);
  const [celebration, setCelebration] = useState<number | null>(null);
  useEffect(() => {
    if (celebration === null) return;
    const timer = window.setTimeout(() => setCelebration(null), 1900);
    return () => window.clearTimeout(timer);
  }, [celebration]);

  useEffect(() => {
    if (!noticeKey || lastNotice.current === noticeKey) return;
    lastNotice.current = noticeKey;
    playGameCue('fish');
    setCelebration(Date.now());
  }, [noticeKey]);

  async function goFish(op: 'go-fish' | 'draw') {
    setCelebration(null);
    await move({ op });
  }

  const request = state.request;
  const ranks = [...new Set(myHand.map(fishRank))];
  return <>
    <div className="fish-scoreboard">
      <BookScore name="Your books" books={state.books[seat]}/>
      <BookScore name={`${opponent}’s books`} detail={`${state.hands[otherSeat].length} cards in hand`} books={state.books[otherSeat]}/>
    </div>
    {request && !state.finished ? <RequestBanner key={room.revision} request={request} seat={seat} opponent={opponent}>
      {request.phase === 'answer' ? request.asker === seat ? <p>Waiting for {opponent.toLowerCase()} to answer.</p>
        : <FishAnswer matches={myHand.filter(card => fishRank(card) === request.rank)} deck={deck} busy={busy}
            give={cards => void move({ op: 'give', cards })} goFish={() => void goFish('go-fish')}/>
        : request.asker === seat ? <div className="fish-respond">
          <p>{opponent} said “Go Fish!” {state.stock.length ? 'Draw one card from the pond.' : 'The pond is empty. Pass the turn.'}</p>
          <button type="button" className="btn-gold fish-pond-button" disabled={busy} onClick={() => void goFish('draw')}>
            {state.stock.length ? 'Go Fish!' : 'Pass the turn'}
          </button>
        </div> : <p>{opponent} can draw from the pond now.</p>}
    </RequestBanner> : <p className="fish-turn-status" role="status">
      {state.finished ? state.winner === null ? state.message : state.winner === seat ? 'You win!' : `${opponent} wins.`
        : myTurn ? 'Your turn. Choose a rank in your hand.' : `${opponent} is choosing a rank…`}
    </p>}
    <div className="fish-table-meta"><span>{state.stock.length} cards in the pond</span><span>{points} Go Fish points</span>
      <span>{room.computer ? 'Computer game' : `Room ${room.code}`}</span></div>
    {!request && !state.finished && !state.message.startsWith('Choose a rank') && <p className="fish-last-move">
      {state.message.replaceAll(`Player ${seat + 1}`, 'You').replaceAll(`Player ${otherSeat + 1}`, opponent)}
    </p>}
    {!state.finished && <section className="fish-hand" aria-label="Your Go Fish hand">
      <h2>Your hand <span>{myHand.length} cards</span></h2>
      <div className="fish-ranks">{ranks.map(rank => {
        const cards = myHand.filter(card => fishRank(card) === rank);
        const faces = <span className="fish-faces">{cards.map(card => <CardArtwork key={card} card={card} deck={deck}/>)}</span>;
        return myTurn ? <button type="button" key={rank} className="fish-rank" disabled={busy} aria-pressed={askRank === rank}
          onClick={() => setAskRank(rank)} aria-label={`Choose ${fishRankName(rank)}, you have ${cards.length}`}>
          {faces}<strong>{rank} · {cards.length} of 4</strong>
        </button> : <div key={rank} className="fish-rank" aria-label={`${fishRankName(rank)}, ${cards.length}`}>
          {faces}<strong>{rank} · {cards.length} of 4</strong>
        </div>;
      })}</div>
      {myTurn && <button type="button" className="btn-gold fish-ask" disabled={busy || !ranks.includes(askRank)} onClick={async () => {
        if (await move({ op: 'ask', rank: askRank })) setAskRank('');
      }}>{ranks.includes(askRank) ? `Ask ${opponent} for ${fishRankName(askRank)}` : 'Choose a rank to ask for'}</button>}
    </section>}
    {celebration !== null && <div key={celebration} className="fish-celebration" aria-hidden="true">
      <div className="fish-celebration-card"><img src={illustration} alt="" width={672} height={448}/><strong>Go Fish!</strong></div>
    </div>}
  </>;
}
