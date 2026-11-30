# Clubhouse 2.4 repository synchronization

Live site: https://cayeasgameclubhouse.site

This repository sync includes the reusable source from Sites release 77, source commit `b640357d73bfc48bd12747e27b200abcca521e66`, including recipient-only Go Fish notices, poker-deck reward crates and game-specific points. The existing copyright notice and GitHub CI workflow are retained. Deployment credentials and member-specific administrative gift scripts are excluded from the public repository.

`clubhouse-2.4` and the default `clubhouse-ready-to-run` branch are synchronized to the same release commit. The `archive/poker-dice`, `clubhouse2.0` and `clubhouse2.0-neon-web` branches are retained for historical source and future Card Guru III Games work.

## Validation and known follow-up

The active economy-store test fixtures no longer preload retired poker-dice balances. Retirement conversion still has its own explicit test. Store equip-response fixtures now include all required point balances. Go Fish tests cover recipient-only notices, verified rewards, hidden cards, crate opening and repeat-claim protection.

All 230 focused tests passed across seven suites, and the production Sites build passed, including TypeScript checking and Worker asset validation.

The complete test run recorded 1,981 passing and 194 failing tests out of 2,175. Remaining failures include older price expectations, shared-currency assertions, retired-game tests, membership/authentication fixtures, mission selection expectations and browser-service mocks. They are not suppressed or skipped by this sync. Full CI remains enabled so these follow-up failures remain visible. See the workflow result for the published commit.
