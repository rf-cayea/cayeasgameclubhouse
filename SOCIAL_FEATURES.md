# Clubhouse social and mobile experience

The app now uses a mobile shortcut dock, department sheets, compact reward actions, paginated collections, a day selector for login rewards and focused lounge views. All existing earned-currency purchase and server reward checks remain authoritative. Classic Hearts and Crazy 8’s add three free visual table themes and keep owned decks/table surfaces in a separate appearance sheet.

## Invitations and presence

Direct friend invitations support every online game: Rummy+, Spades, Poker+, Crazy 8’s, Hearts, Quintsee, Farkle, Crown & Court, Crown & Chance, Dominoes, Backgammon and Carrom. Host a waiting online table, then choose Invite to Play on an accepted friend’s card. The recipient chooses Accept & Play; normal seat, ready, unlock and game checks still apply. Full, started, blocked and expired invitations are not accepted. Old invitation records remain in the legacy table; new invitations use the additive `social_direct_invites` table.

Active status is visible only to accepted friends. A visible app sends a heartbeat every 20 seconds; status expires after roughly a minute. Players can hide their status through the notification settings. This reports activity in either the web app or PWA, not a guarantee that a person can immediately answer.

## Mentions and notifications

Type `@gamertag` in lounge chat or Clubhouse posts. Suggestions begin after two characters. The server verifies a persisted message belongs to its author before matching up to five tags. Blocked players and self-mentions do not produce alerts. Inbox records are deduplicated per source message and recipient and visible only to the recipient.

PWA notifications are opt-in from the notification bell. Supported push endpoints are validated against known browser push providers. `VAPID_PUBLIC_KEY` and secret `VAPID_PRIVATE_JWK` are stored in Sites runtime configuration, never in source. The service worker receives a content-free Web Push and shows a generic reminder without message text or gamer names on a lock screen. Tapping opens the signed-in inbox. Expired push subscriptions are removed; signing out detaches this device's subscription. Physical-device delivery still requires the player to grant notification permission and a supported browser/device. No live player was sent a test notification during implementation.

## Graphics and audio

Rewards use original SVG carved chest artwork, lid movement, particles and confirmed-receipt reveals. Card boosters use foil-tear effects, staggered card reveals and rarity lighting. The opening and reveal sounds are original Web Audio synthesis, with shared volume/effects settings plus local mute controls. Shared move cues use short card, dice, tile and checker foley rather than musical beeps. Backgammon and the other shared game headers expose the Music control; Faith 3 now includes it. Music starts only when chosen. HD keeps vector boards sharp and uses original-resolution artwork where available; Balanced and Reduced Motion suppress heavier effects. No new game rules, real-money purchases or Facebook activation were introduced.

## Spare item fragments
Owned designs expose an explicit fragment-to-Cash quote in the fragment Store and reward crate collection. The server prices each fragment at half one third of the item's Store Cash price, rounded down, minimum 1 Cash. Full Store purchases and owned bundles allow all held fragments to be exchanged; other ownership reserves the three fragments used for the unlock. Conversion retains ownership and equipment and does not inflate lifetime earnings. Ledger deltas consume shared fragments across game pools, with wallet revision guards and request UUID receipts preventing replay or concurrent overspending.

The separately audited November 17 Cayea87 gift adds one dice, rummy, backgammon and carrom crate and one booster of each rarity. Its fixed recipient and receipt are independent of the November 16 gift; it grants no Cash and cannot be requested with arbitrary parameters.

## Share and invite
Each game header opens a compact share window with a real sample gameplay screenshot, a public game link, copy, native device sharing (when available), Facebook, WhatsApp, Telegram, email and SMS. The Friends page offers the same flow for inviting new players to the Clubhouse. Existing friends can be selected for a direct invitation to a waiting table; signed-in friendship, ownership and capacity remain checked by the existing social API. A player must explicitly choose a table invitation to put a room code into an external link. Public game shares strip auth/query/hash data.

Crawler HTML includes game-specific Open Graph and Twitter images. The fourteen JPEG previews come from guest practice games and do not capture players' live hands or chats. They are checksum-approved release assets in R2, served publicly under `/sharing/`, and retained in source at `public/sharing/`. Upload only their prefix with the existing owner asset release script; Facebook login remains separate.
