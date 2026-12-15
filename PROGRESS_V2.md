# Marion v2 · feat/marion-hq-mystery-v2
Latest implementation SHA 301e7cc (before this checkpoint)
- [x] 1 Dual builds, server and audio
- [x] 2 Live Christmas HQ and arcade
- [x] 3 Movement, equipment, meetings and fruit
- [x] 4 Vertical maps and collision
- [~] 5 Sandbox, parity, production QA
Base AGENTS.md reviewed. Preserve RoomHost room codes, bot settings and reconnect grace.
Next: Check final container isolation, gates and production interactions.
Phase 1 passed 513 tests, tsc, both builds, private-module scan and offline 18-track QA. Shared src/audio/mode.ts.
Office data contract src/office/model.ts. World in XZ, north at negative Z.
Phase 2 passed tsc, 525 tests, build, scripts/qa/lodge.mjs and targeted reshoot. Live scans are local on demand, use transcript files (no SQLite), 96 recent tails, three sessions per provider per page.
Phase 3 passed tsc, 538 tests, production build, scripts/qa/v2-game.mjs after correcting Freeplay light. Movement in core/elevation.ts and core/map.ts, equipment in render3d/equipment.ts.
Deck contract core/map.ts, authoring coordinates condensed by maps/builder.ts to 84% per axis. Maps test 35s minimum for smaller footprints, 66 targeted tests pass.
Phase 4 passed tsc, 544 tests, build and 36 compact Playwright deck screenshots. Verified E climb on all views, hatch and chute, bot round trips. Visual QA scripts use CHROMIUM_PATH.
