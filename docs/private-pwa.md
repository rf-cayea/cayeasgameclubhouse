# Cayea’s Game Clubhouse 0.2.0

The owner-private PWA preserves all 13 browser games and supplied Clubhouse, Card Guru III Games and Cayea Digital branding. Supabase is configured for member identity; the server verifies its bearer before selecting a D1 account. Existing verified member wallets import once. Sites remains the separate owner-only access boundary. Preview test credits are isolated from real member accounts.

All cosmetics and unlocks use earned game points or Clubhouse Cash. Real-money checkout, payment collection and paid-cosmetic plans are absent. Commercial playback is a skippable house-ad demo.

## Desktop packages

Downloads provides a Windows x64 NSIS installer and Linux amd64 Debian package, version 0.2.0. They install a native online launcher, icon and desktop integration. Edge, Chrome or Chromium provides the app window; the default browser is the fallback. Internet and private sign-in are required. Windows includes a per-user uninstaller and optional desktop shortcut. The Windows preview is unsigned and has not been executed on a Windows device. Linux package metadata, payload, launcher version and browser invocation are validated locally. macOS, Android and iOS use the installable PWA.

Build reproducibly with `CLUBHOUSE_NATIVE_TOOLCHAIN` pointing at an extracted official Debian toolchain containing `nsis`, `nsis-common`, MinGW x64 GCC, runtime, headers and binutils, then run `npm run build:native` and `npm run media:manifest`. Compiled packages are release assets, not committed build directories. Their byte sizes and SHA-256 checksums are recorded in the source manifest and Downloads UI.

## Graphics and audio

The Experience panel controls HD/original artwork or compressed Balanced images, adaptive/reduced motion, shared effects volume and on-demand music. HD effects render at 2–3 pixels per CSS pixel; vector game pieces stay scalable. Artwork fidelity is preserved; no invented image detail is claimed. Hero particles stop outside the viewport and reduced-motion settings suppress decorative animation. Cards gain subtle hover lighting and the hub has entrance transitions. Card/dice/tile effects include filtered transient audio and soft dynamics control.

Original artwork and desktop installers are in the private Site’s R2 binding. Releases accept only manifest-listed assets with exact byte counts and SHA-256 hashes. Uploads require a server-only release credential as well as Site access; account APIs and the service token are never exposed to browser code.

## Verification

All 1,433 automated tests pass, including Supabase identity precedence, invalid bearer rejection, guest behavior, wallet isolation, reward/collection/store behavior, PWA cache boundaries and private media checksum/access controls. Production build includes TypeScript and Worker asset/route validation. Local browser QA covers graphics/motion/volume controls, commercial/style previews, game discovery, actual play and phone navigation. The PWA caches only a generic offline screen and branding, never authenticated pages or account data.

The remaining Supabase dashboard step is adding this Site’s exact `/auth/confirm` and `/auth/reset` redirects while preserving the original deployment’s redirects. This setting is unavailable through the connected tools and requires a dashboard sign-in.
