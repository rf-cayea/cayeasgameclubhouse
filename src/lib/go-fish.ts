import { PLAYING_CARDS_WITH_JOKERS } from './playing-decks';

export interface FishRequest { asker: number; rank: string; phase: 'answer' | 'draw' }
export interface FishState {
  hands: string[][];
  stock: string[];
  books: string[][];
  turn: number;
  winner: number | null;
  finished: boolean;
  message: string;
  request?: FishRequest;
}

export const fishRank = (card: string) => card.slice(0, -1);
const rankNames: Record<string, string> = { A: 'Aces', K: 'Kings', Q: 'Queens', J: 'Jacks', T: 'Tens', '10': 'Tens', '6': 'Sixes' };
export const fishRankName = (rank: string) => rankNames[rank] ?? `${rank}s`;
export const FISH_SUITS = [
  { code: 'C', name: 'clubs', mark: '♣' }, { code: 'D', name: 'diamonds', mark: '♦' },
  { code: 'H', name: 'hearts', mark: '♥' }, { code: 'S', name: 'spades', mark: '♠' },
] as const;
export const fishSuitName = (card: string) => FISH_SUITS.find(suit => suit.code === card.at(-1))?.name ?? '';

function collectBooks(state: FishState) {
  for (let seat = 0; seat < 2; seat++) {
    const hand = state.hands[seat];
    for (const rank of new Set(hand.map(fishRank))) {
      if (hand.filter(card => fishRank(card) === rank).length !== 4) continue;
      state.hands[seat] = state.hands[seat].filter(card => fishRank(card) !== rank);
      state.books[seat].push(rank);
    }
  }
  if (state.books[0].length + state.books[1].length === 13) {
    state.finished = true;
    state.winner = state.books[0].length > state.books[1].length ? 0 : 1;
  }
}

function finishRequest(state: FishState, seat: number, again: boolean) {
  delete state.request;
  collectBooks(state);
  state.turn = again ? seat : 1 - seat;
  if (state.finished || state.hands[state.turn].length) return;
  const card = state.stock.pop();
  if (card) state.hands[state.turn].push(card);
  else state.turn = 1 - state.turn;
}

export function newFish(random = Math.random): FishState {
  const stock = PLAYING_CARDS_WITH_JOKERS.filter(card => !card.startsWith('X'));
  for (let i = stock.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [stock[i], stock[j]] = [stock[j], stock[i]];
  }
  const state: FishState = {
    hands: [stock.splice(0, 7), stock.splice(0, 7)], stock,
    books: [[], []], turn: 0, winner: null, finished: false,
    message: 'Choose a rank in your hand and ask your opponent for it.',
  };
  collectBooks(state);
  return state;
}

export function fishRequest(input: FishState, seat: number, rank: string): FishState {
  if (input.finished || input.request || input.turn !== seat || !input.hands[seat]?.some(card => fishRank(card) === rank)) {
    throw new Error('Ask for a rank in your hand on your turn.');
  }
  return {
    ...input, request: { asker: seat, rank, phase: 'answer' },
    message: `Player ${seat + 1} asked for ${fishRankName(rank)}.`,
  };
}

export function fishAnswer(input: FishState, seat: number, cards: readonly string[] | null): FishState {
  const request = input.request;
  if (input.finished || request?.phase !== 'answer' || seat !== 1 - request.asker) {
    throw new Error('Wait until the other player asks you for a rank.');
  }
  const matches = input.hands[seat].filter(card => fishRank(card) === request.rank);
  if (!cards) {
    if (matches.length) throw new Error('Select and give all cards of the requested rank.');
    return { ...input, request: { ...request, phase: 'draw' }, message: `Player ${seat + 1} said “Go Fish!”` };
  }
  const selected = new Set(cards);
  if (!matches.length || selected.size !== cards.length || selected.size !== matches.length || matches.some(card => !selected.has(card))) {
    throw new Error('Select and give all cards of the requested rank.');
  }
  const state = structuredClone(input);
  state.hands[seat] = state.hands[seat].filter(card => !selected.has(card));
  state.hands[request.asker].push(...matches);
  state.message = `Player ${request.asker + 1} received ${matches.length} of the requested rank and can ask again.`;
  finishRequest(state, request.asker, true);
  return state;
}

export function fishDraw(input: FishState, seat: number): FishState {
  const request = input.request;
  if (input.finished || request?.phase !== 'draw' || seat !== request.asker) {
    throw new Error('Draw from the pond after your opponent says Go Fish.');
  }
  const state = structuredClone(input), card = state.stock.pop();
  if (card) state.hands[seat].push(card);
  const again = Boolean(card && fishRank(card) === request.rank);
  state.message = !card ? 'The pond is empty. Pass the turn.' : again
    ? `Player ${seat + 1} drew the requested rank and can ask again.`
    : `Player ${seat + 1} drew from the pond and passed the turn.`;
  finishRequest(state, seat, again);
  return state;
}

/** Legacy computer-only matches resolve the exchange in one command. */
export function fishAsk(input: FishState, seat: number, rank: string): FishState {
  const requested = fishRequest(input, seat, rank);
  const matches = input.hands[1 - seat].filter(card => fishRank(card) === rank);
  const answered = fishAnswer(requested, 1 - seat, matches.length ? matches : null);
  return matches.length ? answered : fishDraw(answered, seat);
}
