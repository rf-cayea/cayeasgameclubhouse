# Shared account connection — 2026-11-15

Production Site: https://cayeasgameclubhouse.site
Supabase project: spjxaghfxomgafgbrnkr

The deployed Site injects the correct project URL and a working publishable key. Auth health and public settings return 200. Email/password is enabled, signup is enabled, and email confirmation is required. A request with deliberately invalid diagnostic credentials returned the expected `invalid_credentials` response with the live Site's CORS origin accepted. Existing account rows have matching profile and wallet rows. The new-user trigger initializes those records. These checks verify connectivity, not successful registration, confirmation delivery or a user's credentials.

One Supabase identity owns the shared Clubhouse profile, friends, rewards, collections, game progress and separate Poker Gold balance. Sites D1 is the gameplay/economy store; Supabase verifies the member and imports legacy wallet data once. Do not reset or merge wallets to troubleshoot sign-in.

Still to verify in Supabase Dashboard:

- Authentication > URL Configuration: Site URL must be the current Site origin above. Keep previous legitimate redirect entries and include the exact current `/auth/confirm` and `/auth/reset` URLs.
- Authentication > Email / SMTP: inspect actual email delivery configuration and limits; production signup confirmation must reach new players. Configure a user-owned SMTP service if the built-in mail service cannot send to those players. Do not disable email verification as a workaround.
- Reproduce the user's exact signup and sign-in errors, then confirm a member reaches profile, collections and Poker with the same identity. No real user credentials are present in this repository.

No auth dashboard settings were changed in this release. Browser automatic approval review blocked administrator authentication through ChatGPT and then rejected initiating GitHub sign-in. Backend configuration remains pending authorized administrator access. Public guest practice and the Poker name fix are independently testable.
