# Facebook activation — Cayea’s Game Clubhouse

Implemented: optional Facebook login and linking, Facebook sharing on game cards, earned achievement cards and the player profile, and opt-in Facebook friend discovery with existing Clubhouse friend requests and blocks.

## Required configuration

1. Create or select the Clubhouse’s Meta developer app. Configure Facebook Login for the web, with email permission. Add the Supabase OAuth callback shown in Supabase Authentication → Sign In / Providers → Facebook. For the currently configured project this is `https://spjxaghfxomgafgbrnkr.supabase.co/auth/v1/callback`; confirm against your dashboard.
2. Enter the Meta App ID and App Secret **only in Supabase’s Facebook provider settings**. Never put the App Secret in frontend code or share it in chat. Enable the provider.
3. Preserve current Supabase Site URL and redirects. Add the exact redirect `https://cayeasgameclubhouse.site/auth/facebook`. Enable manual identity linking if existing email members should connect Facebook to their current account. This app calls `linkIdentity` for signed-in players who have not linked Facebook.
4. Set the public App ID as the Sites runtime variable `FACEBOOK_APP_ID` and redeploy. This upgrades the sharing fallback to Meta’s documented Share Dialog. Without it, the Facebook sharer composer remains available.
5. Configure Meta’s website domain, privacy-policy URL and data-deletion instructions URL. Both privacy and removal instructions are at `https://cayeasgameclubhouse.site/privacy`. Review this feature-specific policy for your business and add your approved business contact details before submitting to Meta.
6. Request the `user_friends` permission and complete the requirements shown by Meta for public use of this app, including review/business verification where required. Login requests email only. The Connect Facebook & allow friends button separately requests `email,user_friends` with rerequest consent. Test first with allowed app roles, then enable public use in Meta.

## Verification after activation

- New Facebook member: sign in, finish callback, confirm profile and wallet work.
- Existing email member: sign in by email first, connect Facebook from Profile, confirm same Clubhouse account ID and wallet.
- Cancel or deny permission: callback explains the result and keeps email sign-in available.
- Two Facebook friends using the same Meta app: both connect, grant friends permission and click Find Facebook friends. Refresh to discover each other, send a normal Clubhouse friend request and accept it.
- Block either direction: discovery must omit the blocked player.
- Stop discovery removes the matching record; it does not remove existing Clubhouse friendships or unlink a login. Revoke Meta access separately in Facebook’s Apps and Websites settings.
- Expired Facebook token: reconnect to obtain a fresh provider token. Supabase does not refresh Facebook provider tokens for the app.
- Sharing opens the Facebook composer; the player decides whether to post. The app does not auto-post, detect completed shares or award currency for sharing.

## Data handling

Graph v27.0 `/me`, `/me/permissions` and `/me/friends` use a bearer token sent in a same-origin POST body to the server. The server verifies the Clubhouse session with Supabase and compares Graph `/me` with that account’s trusted linked Facebook identity before matching. D1 stores only the opted-in member ID, Facebook app-scoped ID and timestamp. It does not store provider tokens, Facebook names, photos or returned friend lists. Supabase’s normal browser session may include the OAuth provider token. Friend discovery displays up to the first 100 Facebook friends returned and clearly labels that bound. Only existing opted-in player cards are returned, excluding blocked or flagged profiles. The database migration is additive.

Sources: https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook ; https://supabase.com/docs/guides/auth/auth-identity-linking ; https://developers.facebook.com/docs/graph-api/reference/user/friends/ ; https://developers.facebook.com/documentation/sharing/reference/share-dialog
