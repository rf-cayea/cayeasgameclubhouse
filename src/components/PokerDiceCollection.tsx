import type { PokerDiceSet } from '@/lib/poker-dice-sets';
import { PokerDieFace } from './PokerDice';
import '@/styles/poker-dice.css';

export function PokerSetArtwork({design}: {design:PokerDiceSet}) {
  return <div className="poker-master-art" role="img" aria-label={`${design.name} poker dice, ranks 9, 10, jack, queen, king and ace`}>
    {[5,4,3,2,1,6].map(value => <PokerDieFace key={value} value={value} design={design}/>)}
  </div>;
}
