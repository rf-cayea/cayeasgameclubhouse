export const CLUBHOUSE_DESCRIPTION = 'Free card, dice, board and puzzle games from Card Guru III Games. Play solo or online with friends, and earn CH Cash, free in-game currency.';
export const RETIRED_POKER_DICE_GAMES = { 'crown-court': 'Crown & Court', 'crown-chance': 'Crown & Chance' } as const;

export function isRetiredPokerDiceGame(game: unknown): game is keyof typeof RETIRED_POKER_DICE_GAMES {
  return typeof game === 'string' && Object.hasOwn(RETIRED_POKER_DICE_GAMES, game);
}

export const POKER_DICE_RETIREMENT = 'This Clubhouse update retires Crown & Court and Crown & Chance as Card Guru III Games prepares a new Gamehub.';
export const GAMEHUB_ANNOUNCEMENT = 'The Gamehub is coming soon and will feature only original games.';

// Add each major public release at the top. Keep older entries available by anchor.
export const CLUBHOUSE_RELEASES = [
  {
    id: 'clubhouse-2-4',
    version: 'Clubhouse 2.4',
    date: '2026-11-30',
    title: 'Studio projects and Clubhouse updates',
    summary: 'Explore two Card Guru III Games projects, read release notes, and reach Clubhouse Support at its new address.',
    changes: [
      'Card Guru III Games now has a project page for Echoes of Eternity and its upcoming original-games Gamehub.',
      'Clubhouse Updates collects major releases in one place. Each entry has a shareable link and an expandable change log.',
      'Support tickets go to support@cayeasgameclubhouse.site. Clubhouse-branded email templates cover confirmations, bug reports, and player reports.',
    ],
  },
  {
    id: 'multiplayer-and-go-fish',
    version: null,
    date: '2026-11-29',
    title: 'Multiplayer rankings, profile artwork, and Go Fish',
    summary: 'See how players rank, choose new profile artwork, and follow card requests during Go Fish.',
    changes: [
      'Online multiplayer leaderboards show up to 50 players with their chosen avatars, emblems, or custom profile images.',
      'New profile artwork includes free choices and collectible options.',
      'Go Fish highlights the requested rank and asks players to select the cards they give or press Go Fish.',
    ],
  },
  {
    id: 'poker-dice-retirement',
    version: null,
    date: null,
    title: 'Crown & Court and Crown & Chance retired',
    summary: 'The Clubhouse retired its Poker Dice games and made replacement rewards available to eligible players.',
    changes: [
      'Crown & Court and Crown & Chance are no longer playable in the Clubhouse.',
      'Eligible players can choose replacement fragments in Rewards. Remaining Poker Dice points convert to CH Cash.',
      'The upcoming Card Guru III Games Gamehub will focus on original games.',
    ],
  },
] as const;

export const CURRENT_CLUBHOUSE_RELEASE = CLUBHOUSE_RELEASES[0];

export function isRetiredPokerDiceApi(path: string) {
  return /^\/api\/(?:crown-court|crown-chance|matchmaking\/crown-court|matchmaking\/crown-chance)(?:\/|$)/.test(path);
}
