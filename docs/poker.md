# Cayea’s Classic Cards Poker+

Poker is available at `/games/poker`. Classic five-card straight poker, Five-card Draw and 7-card Stud are included. The `poker-community` store SKU unlocks both Texas Hold’em and Omaha. `poker-jokers` independently unlocks two fully wild jokers, with five of a kind ranked highest. Every participant must own any table-specific mode unlock.

All stakes are free virtual Poker Gold. There are no purchases of Gold, redemption, real prizes, conversion, trading or cash-outs. A verified member receives 100,000 Gold once when their poker account is first initialized. Guests get unsaved computer practice stacks. Online Gold tables require membership.

Gold buy-ins are 1,000 / 5,000 / 10,000 / 25,000. Fixed-limit bets and blinds scale with the selected buy-in. Up to six players can sit. Computer tables support Easy, Normal and Hard. Online tables contain only real player seats, support public discovery and private codes, and begin after everyone readies up. Inactive online seats check or fold after 45 seconds.

Buy-ins are reserved atomically when players sit down. Remaining Gold returns after the match. Computer games wait for the human, including during the draw; online seats retain a visible 45-second action clock. A leaving player checks or folds until the current hand finishes, then their remaining stack returns. A lobby exit immediately returns the reserved buy-in. A member may reserve only one active table at a time.

Matches last five or twelve hands, or end when fewer than two stacks with Gold remain. Staying to complete a match of at least five hands earns one crate per participating member. Computer crates contain 300–550 Gold; online crates contain 700–1,000 Gold. Each also gives a shared 52-card deck fragment. Three fragments unlock the same deck in all compatible games. Early departures receive no crate. Shared fragments combine with the existing card-deck reward and fragment store.

The browser receives its own hole cards and visible Stud cards only. Live opponents' hole cards reveal at showdown; folded hole cards remain private. Draw order and undealt cards are never sent. Shuffles and rewards use server-side cryptographic randomness. The server validates all bets, draw selections, store entitlements and cosmetics. Omaha evaluates exactly two hole cards and three board cards. Side pots, short all-ins, split pots and clockwise odd chips are handled by the pure game engine.

Persistence uses Sites D1, while Supabase verifies the shared member identity. `poker_accounts` stores Gold, table reservations, statistics and unopened crates; `poker_rooms` stores authoritative hands; `poker_requests` stores unique command receipts. Atomic revision guards cover every affected account and room, plus the Clubhouse wallet when a shared fragment is awarded. Retried commands retain their UUID. Neither another tab nor a retried request can reserve a second buy-in or repeat a crate grant.

Validation: `npm run typecheck`, `npm test`, `npm run build`. Focused tests live in `tests/poker.test.ts` and `tests/poker-rooms.test.ts`.

## Compact phone controls

The setup now uses a single Farkle-style card. Game, opponent, difficulty, player count, buy-in and match length appear with Start; shared cosmetics, rules, tables and rewards open in dialogs. Active play occupies one viewport, with the opponents, pot/community board, hand and actions kept visible. The page footer is suppressed during play.

Five-card Draw has a separate HOLD/HELD button below every card. Holds can be chosen during the first betting round and remain selected while other players act. The draw button replaces only non-held cards, from zero to all five, once; then a separate final betting round begins. When the six-player table exhausts its stock, prior discards are shuffled server-side, excluding the drawing player’s current discards. Existing saved draw rooms recover their discard pile without resetting balances.

The hand-stage strip distinguishes Classic’s single round, Draw’s two betting rounds and exchange, Stud’s five streets, and Hold’em/Omaha’s preflop/flop/turn/river. Stud identifies face-up and face-down cards; Omaha explicitly requires two hole cards and three board cards.

## Stable computer identity

The room roster is the source for seat names. Loading a saved room reconciles cached hand names by its fixed seat number, without moving cards, stacks or buy-ins. Computer names avoid the human name and each other (case-insensitive, Unicode-normalized), including legacy tables with collisions. Computer labels include a fixed CPU seat in turns, history, inspection and results. Dealer rotation does not rename players. A structured last move stores the acting seat separately from the next turn; the compact table shows both explicitly. Six-seat Draw also uses a single opponent row on short phones so HOLD controls remain visible.
