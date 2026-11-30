import { createFileRoute } from '@tanstack/react-router';
import { RetiredPokerDiceGame } from '@/components/RetiredPokerDiceGame';
import { POKER_DICE_RETIREMENT } from '@/lib/clubhouse-updates';

export const Route = createFileRoute('/games/crown-court')({
  head: () => ({ meta: [
    { title: 'Crown & Court is no longer available | Cayea’s Game Clubhouse' },
    { name: 'description', content: POKER_DICE_RETIREMENT },
  ] }),
  component: () => <RetiredPokerDiceGame name="Crown & Court"/>,
});
