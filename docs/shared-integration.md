# Cayea Digital shared integration

Shared private repository: https://github.com/rf-cayea/CGIII-games-shared-repository-

Reviewed-for-transfer baseline commit (not a production release): `cbabc99096029a990ecb1fe6f53dc6e6ed92c60e`.

The shared source contains the common reward catalog, server-only signing module, image protection reference and catalog tests. Access is controlled by the GitHub account and application installation. Do not put tokens or player data in this repository or in browser code.

This project remains independently deployed. This reference does not change runtime dependencies or activate cross-site rewards. Keep the existing local implementation until compatibility tests and deployment checks pass. Coordinate future shared changes using pinned commits; preserve player balances, canonical item IDs and earned-only reward semantics. Never use account linking to issue rewards.
