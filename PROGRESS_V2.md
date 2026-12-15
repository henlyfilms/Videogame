# Marion v2 · feat/marion-hq-mystery-v2
Latest implementation SHA a872c36
- [x] 1 Dual builds, server and audio
- [x] 2 Live Christmas HQ and arcade
- [x] 3 Movement, equipment, meetings and fruit
- [x] 4 Vertical maps and collision
- [x] 5 Sandbox, parity, production QA
Base AGENTS.md reviewed. Preserve RoomHost room codes, bot settings and reconnect grace.
Next: No pending implementation steps. See HANDOFF_V2.md for run commands and verification scope.
Phase 1 passed 513 tests, tsc, both builds, private-module scan and offline 18-track QA. Shared src/audio/mode.ts.
Office data contract src/office/model.ts. World in XZ, north at negative Z.
Phase 2 passed tsc, 525 tests, build, scripts/qa/lodge.mjs and targeted reshoot. Live scans are local on demand, use transcripts with optional read-only title indexes, 96 recent tails, three sessions per provider per page.
Phase 3 passed tsc, 538 tests, production build, scripts/qa/v2-game.mjs after correcting Freeplay light. Movement in core/elevation.ts and core/map.ts, equipment in render3d/equipment.ts.
Deck contract core/map.ts, authoring coordinates condensed by maps/builder.ts to 84% per axis. Maps test 35s minimum for smaller footprints, 66 targeted tests pass.
Phase 4 passed tsc, 544 tests, build and 36 compact Playwright deck screenshots. Verified E climb on all views, hatch and chute, bot round trips. Visual QA scripts use CHROMIUM_PATH.
Phase 5 production checks passed HQ + both sandbox toolbars, 7 loadouts, meeting, 83 doorway sweeps per view, public 4 clients with upper actions, Docker health. 544 tests and E2E 12/12. Late fixes passed focused tests, final dual builds and the public browser replay.
Live loopback test scripts/qa/live.mjs uses an isolated home with fixture logs and optional indexes. Both production builds exclude private data. Public client and container server exclude the watcher module.
Local visual QA used software Chromium. Physical devices, live user transcripts, external chat targets and a deployed domain were outside these checks.
