import { createFileRoute } from '@tanstack/react-router';
import { RetiredPokerDiceGame } from '@/components/RetiredPokerDiceGame';
import { POKER_DICE_RETIREMENT } from '@/lib/clubhouse-updates';

export const Route = createFileRoute('/games/crown-chance')({
  head: () => ({ meta: [
    { title: 'Crown & Chance is no longer available | Cayea’s Game Clubhouse' },
    { name: 'description', content: POKER_DICE_RETIREMENT },
  ] }),
  component: () => <RetiredPokerDiceGame name="Crown & Chance"/>,
});
