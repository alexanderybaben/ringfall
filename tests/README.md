# Ringfall Test Utilities

- `tests/integration/match-flow.mjs`: joins two clients and drives a short match flow.
- `tests/load/room-burst.mjs`: synthetic load burst with configurable client count.

These scripts expect the game server running at `ws://localhost:8080` unless `WS_URL` is set.
