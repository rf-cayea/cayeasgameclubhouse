import { applyMove } from './rummy-engine';
import { RANKS, SUITS, JOKERS, VARIANTS, bestArrangement, isSet, type Card, type Move, type State, type Variant } from './rummy';

export type TutorialMove = Move | { t: 'check-set'; cards: Card[] } | { t: 'check-deadwood'; cards: Card[] } | { t: 'count-deadwood'; points: number };

interface TutorialStep {
  title: string;
  prompt: string;
  hint: string;
  move: TutorialMove;
  reply?: Move;
  pointChoices?: number[];
}

export interface RummyLesson {
  name: string;
  start: State;
  steps: TutorialStep[];
  takeaway: string;
}

function practiceState(
  variant: Variant,
  hand: Card[],
  discard: Card[],
  stockTop?: Card,
  overrides: Partial<Pick<State, 'opening' | 'phase' | 'jokers' | 'melds' | 'rummyClaim'>> = {},
): State {
  const pack = [...SUITS].flatMap(suit => [...RANKS].map(rank => rank + suit));
  if (overrides.jokers) pack.push(...JOKERS);
  const remaining = pack.filter(card => !hand.includes(card) && !discard.includes(card) &&
    card !== stockTop && !overrides.melds?.some(meld => meld.cards.some(entry => entry.c === card)));
  const partnerHand = remaining.splice(0, variant === 'gin' ? 10 : 5);
  if (stockTop) remaining.push(stockTop);
  return {
    variant, players: [{id:'learner',name:'You',bot:false},{id:'coach',name:'Practice partner',bot:true}],
    target: VARIANTS[variant].target, gameNo: 1, round: 1, dealer: 1, turn: 0,
    phase: 'draw', opening: null, hands: [hand, partnerHand], deck: remaining, discard,
    melds: [], laid: [0, 0], drewDiscard: null, mustUse: null, scores: [0, 0],
    roundResult: null, winner: null, log: [], ...overrides,
  };
}

const classic: RummyLesson = {
  name: 'Draw, meld and go out',
  start: practiceState('classic', ['3H','4H','5H','7C','7D','7S','QS'], ['2C'], '6H'),
  steps: [
    {title:'Draw to start your turn',prompt:'Take one card from the face-down stock.',hint:'Tap Draw from stock. The 2 of clubs on the discard pile won’t help this hand.',move:{t:'draw',from:'stock'}},
    {title:'Build a run',prompt:'Select the 4, 5, and 6 of hearts, then press Meld selected. Consecutive cards in the same suit make a run.',hint:'Pick those three hearts. Save the 3 of hearts for the next move.',move:{t:'meld',cards:['4H','5H','6H']}},
    {title:'Add to a meld',prompt:'Select the 3 of hearts, then choose Add to meld under the run on the table. This is called laying off.',hint:'The 3 of hearts fits immediately before the 4 of hearts.',move:{t:'layoff',card:'3H',meld:0}},
    {title:'Build a set',prompt:'Select all three 7s and press Meld selected. Cards with the same rank make a set.',hint:'The 7 of clubs, 7 of diamonds and 7 of spades belong together.',move:{t:'meld',cards:['7C','7D','7S']}},
    {title:'Go out',prompt:'Select your Queen and press Discard selected. An empty hand ends the round.',hint:'The Queen of spades is the last card in your hand.',move:{t:'discard',card:'QS'}},
  ],
  takeaway:'In Classic Rummy, going out scores the cards left in your opponents’ hands. The match target is 100 points. Aces can be low or high in a run, but a run can’t wrap from King through Ace to 2.',
};

const ginHand = ['AH','2H','7C','7D','7S','9S','TS','JS','4C','5D'];
const ginKnock: RummyLesson = {
  name:'Take the upcard and knock',
  start:practiceState('gin',ginHand,['3H'],undefined,{opening:'first'}),
  steps:[
    {title:'Take the opening upcard',prompt:'Take the 3 of hearts from the discard pile to finish your Ace–2–3 run.',hint:'Tap the face-up 3 of hearts. At the start of Gin, take the upcard or pass before a stock draw.',move:{t:'draw',from:'discard'}},
    {title:'Knock with low deadwood',prompt:'Keep your melds in your hand. Select the 5 of diamonds and press Knock. The unmatched 4 of clubs leaves 4 deadwood points.',hint:'Knock ends the round by discarding your selected card. You need 10 or fewer deadwood points after it leaves your hand.',move:{t:'discard',card:'5D',knock:true}},
  ],
  takeaway:'After a knock, the opponent may add cards to your melds to reduce their deadwood. If they tie or beat your deadwood, they score an undercut.',
};

const ginFinish: RummyLesson = {
  name:'Go Gin',
  start:practiceState('gin',[...ginHand.slice(0,8),'7H','5C'],['KD'],'3H',{opening:'first'}),
  steps:[
    {title:'Pass on the opening upcard',prompt:'The King doesn’t help this hand. Press Pass upcard. Your practice partner will pass too.',hint:'When both players pass, the first player draws from the stock.',move:{t:'pass'},reply:{t:'pass'}},
    {title:'Draw from the stock',prompt:'Draw one card. The card you draw here completes your heart run.',hint:'Tap Draw from stock, the face-down pile.',move:{t:'draw',from:'stock'}},
    {title:'Go Gin with ten melded cards',prompt:'Choose a discard that leaves zero deadwood, then press Go Gin.',hint:'Discard the 5 of clubs. The remaining cards form a heart run, four 7s, and a spade run.',move:{t:'discard',card:'5C',knock:true}},
  ],
  takeaway:'Gin means no unmatched cards after your discard. It earns a 25-point bonus plus the opponent’s deadwood, and they can’t lay off on your melds.',
};

const ginDeadwood: RummyLesson = {
  name: 'Find and count deadwood',
  start: practiceState('gin', ['7C','4C','2H','JS','KD','AH','7D','TS','9S','3H','7S'], ['5D'], undefined, { phase: 'play' }),
  steps: [
    {
      title: 'Find the unmatched cards',
      prompt: 'Deadwood is any card left over after you make your best sets and runs. Tap the two unmatched cards, then press Check deadwood.',
      hint: 'The heart run, spade run, and three 7s are melds. Tap the 4 of clubs and King of diamonds.',
      move: { t: 'check-deadwood', cards: ['4C','KD'] },
    },
    {
      title: 'Count the deadwood points',
      prompt: 'The 4 of clubs is worth 4 and the King of diamonds is worth 10. How many deadwood points is that?',
      hint: 'Add 4 and 10. Face cards count as 10, aces count as 1, and numbered cards use their printed value.',
      move: { t: 'count-deadwood', points: 14 },
      pointChoices: [4, 10, 14],
    },
    {
      title: 'Reduce deadwood and knock',
      prompt: 'Select the King of diamonds as your discard. That leaves 4 deadwood points, so you can press Knock.',
      hint: 'Knocking requires 10 or fewer deadwood points after you discard.',
      move: { t: 'discard', card: 'KD', knock: true },
    },
  ],
  takeaway: 'Only unmatched cards count as deadwood. An unmatched Joker counts as 15 in Joker Mode. Lower deadwood makes it easier to knock, but your opponent can still undercut you.',
};

const bigGin: RummyLesson = {
  name: 'Declare Big Gin',
  start: practiceState('gin', ['AH','2H','3H','4H','7C','7D','7S','9S','TS','JS'], ['KD'], '7H'),
  steps: [
    {
      title: 'Draw to complete all 11 cards',
      prompt: 'Draw from the stock. The 7 of hearts gives you a fourth 7, and every card now fits in a meld.',
      hint: 'Tap Draw from stock. Look for two runs and a set of four.',
      move: { t: 'draw', from: 'stock' },
    },
    {
      title: 'Declare Big Gin without discarding',
      prompt: 'Your heart run, four 7s, and spade run use all 11 cards. Press Declare Big Gin to end the round with every card in your hand.',
      hint: 'Leave all 11 cards in your hand and press Declare Big Gin.',
      move: { t: 'big-gin' },
    },
  ],
  takeaway: 'Big Gin scores a 31-point bonus plus your opponent’s deadwood. As with Gin, your opponent can’t lay off on your melds.',
};

const rummy500: RummyLesson = {
  name:'Pick up a stack and score it',
  start:practiceState('r500',['4H','5H','9C','9D','2D'],['6H','KC','9S'],undefined,{
    melds:[{cards:['KH','KS','KD'].map(c=>({c,by:1}))}],
  }),
  steps:[
    {title:'Take more than the top discard',prompt:'Tap the 6 of hearts at the bottom of the discard pile. You’ll take it and both cards above it.',hint:'Start with the 6 of hearts. You can take that card because it fits a run with the 4 and 5 in your hand.',move:{t:'draw',from:'discard',index:0}},
    {title:'Use the card you picked',prompt:'Meld the 4, 5, and 6 of hearts. You must use the 6 you picked before ending your turn.',hint:'Select the three hearts and press Meld selected. The extra cards you picked up can stay in your hand.',move:{t:'meld',cards:['4H','5H','6H']}},
    {title:'Score the extra cards',prompt:'Meld your three 9s to add to your score.',hint:'Select the 9 of clubs, diamonds and spades.',move:{t:'meld',cards:['9C','9D','9S']}},
    {title:'Add to an opponent’s set',prompt:'Select the King of clubs and add it to the Kings on the table. You score for the card you add.',hint:'Pick the King and choose Add to meld under the Kings.',move:{t:'layoff',card:'KC',meld:0}},
    {title:'Finish the round',prompt:'Discard the 2 of diamonds to go out and see the score.',hint:'Select the 2, then press Discard selected.',move:{t:'discard',card:'2D'}},
  ],
  takeaway:'In Rummy 500, each player scores the cards they put on the table, minus the value of cards still in their hand. The match target is 500 points.',
};

function callRummy(variant: 'classic' | 'r500'): RummyLesson {
  return {
    name:'Call Rummy on a discard',
    start:practiceState(variant,['AC','9C','KD'],['7H'],undefined,{
      melds:[{cards:['4H','5H','6H'].map(c=>({c,by:1}))}],
      rummyClaim:{card:'7H',discarder:1,declined:[]},
    }),
    steps:[{
      title:'Spot a discard that fits',
      prompt:'Your opponent discarded the 7 of hearts. Call Rummy under the heart run before anyone draws to add that card to the meld.',
      hint:'The 7 of hearts extends the 4–5–6 run. Press Call Rummy under that meld.',
      move:{t:'rummy',meld:0},
    }],
    takeaway:'A Rummy call uses the top discard on an existing meld. You make the call before the next draw, then play continues.',
  };
}

function jokerLesson(variant: Variant): RummyLesson {
  const gin = variant === 'gin';
  return {
    name:'Try Joker Mode',
    start:practiceState(variant,gin ? ['5C','7C','AH','2H','3H','9S','TS','JS','7D','4D'] : ['5C','7C','KH'],['QD'],'X1',{jokers:true}),
    steps:[
      {title:'Draw a wild card',prompt:'Draw from the stock to pick up a Joker.',hint:'Tap Draw from stock.',move:{t:'draw',from:'stock'}},
      gin
        ? {title:'Use the Joker in your hand',prompt:'The Joker fills in for the 6 of clubs. Select the 7 of diamonds and knock with only the 4 of diamonds left unmatched.',hint:'Keep the Joker with the 5 and 7 of clubs. Discard the 7 of diamonds using Knock.',move:{t:'discard',card:'7D',knock:true}}
        : {title:'Fill the gap in a run',prompt:'Meld the 5 of clubs, Joker, and 7 of clubs. The Joker fills in for the missing 6.',hint:'Select both clubs and the Joker, then press Meld selected.',move:{t:'meld',cards:['5C','7C','X1']}},
    ],
    takeaway:'Jokers can fill missing spots in sets or runs. An unmatched Joker is worth 15 points. You can practice Joker Mode here before unlocking it for matches.',
  };
}

function setLesson(variant: Variant, size: 3 | 4): RummyLesson {
  const gin = variant === 'gin';
  const cards = size === 3 ? ['7C', '7D', '7S'] : ['QC', 'QD', 'QH', 'QS'];
  const kind = size === 3 ? 'Three' : 'Four';
  const rank = size === 3 ? '7s' : 'Queens';
  const hand = gin
    ? ['7C', '4H', 'QC', '7D', 'QD', '5H', 'QH', '2C', '7S', 'QS', '6H']
    : [cards[0]!, '4H', ...cards.slice(1, 3), '9H', ...cards.slice(3)];
  const steps: TutorialStep[] = [{
    title: kind + ' of a kind',
    prompt: `Select all ${size} ${rank}, then press ${gin ? 'Check set' : 'Meld selected'}. A set uses the same rank in different suits.`,
    hint: size === 3 ? 'Choose the 7 of clubs, diamonds, and spades.' : 'Choose the Queen of clubs, diamonds, hearts, and spades.',
    move: { t: gin ? 'check-set' : 'meld', cards },
  }];
  if (gin) steps.push({
    title: 'Keep the set and go Gin',
    prompt: 'Your set stays in your hand. Select the unmatched 2 of clubs, then press Go Gin.',
    hint: 'The 7s, Queens, and 4–5–6 of hearts are all melds. Only the 2 of clubs is left over.',
    move: { t: 'discard', card: '2C', knock: true },
  });
  const takeaway = gin
    ? 'In Gin Rummy, sets of three or four stay in your hand and don’t count toward deadwood.'
    : size === 3
      ? 'Three cards of the same rank in different suits make a set. You can add the missing suit later.'
      : 'Four cards of the same rank make a complete set. One card from each suit belongs in it.';
  return {
    name: `${kind} of a kind`,
    start: practiceState(variant, hand, ['JD'], undefined, { phase: 'play' }),
    steps,
    takeaway,
  };
}

export const RUMMY_TUTORIALS: Record<Variant, RummyLesson[]> = {
  classic:[classic, setLesson('classic', 3), setLesson('classic', 4), callRummy('classic'), jokerLesson('classic')],
  gin:[ginDeadwood, ginKnock, ginFinish, bigGin, setLesson('gin', 3), setLesson('gin', 4), jokerLesson('gin')],
  r500:[rummy500, setLesson('r500', 3), setLesson('r500', 4), callRummy('r500'), jokerLesson('r500')],
};

export function playTutorialStep(state: State, step: TutorialStep, move: TutorialMove): State | null {
  const expected = step.move;
  if (expected.t === 'check-deadwood' || move.t === 'check-deadwood') {
    if (expected.t !== 'check-deadwood' || move.t !== 'check-deadwood' || state.variant !== 'gin') return null;
    const loose = bestArrangement(state.hands[0]!, 'gin').deadwood;
    return loose.length === move.cards.length && loose.every(card => move.cards.includes(card)) ? state : null;
  }
  if (expected.t === 'count-deadwood' || move.t === 'count-deadwood') {
    if (expected.t !== 'count-deadwood' || move.t !== 'count-deadwood' || state.variant !== 'gin') return null;
    return move.points === bestArrangement(state.hands[0]!, 'gin').dw ? state : null;
  }
  if (expected.t === 'check-set' || move.t === 'check-set') {
    if (expected.t !== 'check-set' || move.t !== 'check-set' || state.variant !== 'gin' || state.phase !== 'play') return null;
    return move.cards.length === expected.cards.length && isSet(move.cards) &&
      expected.cards.every(card => move.cards.includes(card) && state.hands[0]!.includes(card)) ? state : null;
  }
  if (expected.t === 'meld' && move.t === 'meld') {
    if (move.cards.length !== expected.cards.length || !expected.cards.every(card => move.cards.includes(card))) return null;
  } else if (JSON.stringify(move) !== JSON.stringify(expected)) return null;
  const next = applyMove(state, 0, move);
  if (next && step.reply) return applyMove(next, 1, step.reply);
  return next;
}
