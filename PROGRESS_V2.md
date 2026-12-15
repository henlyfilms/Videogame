# Marion v2 · feat/marion-hq-mystery-v2
See the Mac app workflow and release manifest for the exact implementation SHA.
- [x] 1 Dual builds, server and audio
- [x] 2 Live Christmas HQ and arcade
- [x] 3 Movement, equipment, meetings and fruit
- [x] 4 Vertical maps and collision
- [x] 5 Sandbox, parity, production QA
Base AGENTS.md reviewed. Preserve RoomHost room codes, bot settings and reconnect grace.
See HANDOFF_V2.md for run commands, release artifacts and verification scope.
Phase 1 passed 513 tests, tsc, both builds, private-module scan and offline 18-track QA. Shared src/audio/mode.ts.
Office data contract src/office/model.ts. World in XZ, north at negative Z.
Phase 2 passed tsc, 525 tests, build, scripts/qa/lodge.mjs and targeted reshoot. Live scans are local on demand, use transcripts with optional read-only title indexes, 96 recent tails, six sessions per provider per page.
Phase 3 passed tsc, 538 tests, production build, scripts/qa/v2-game.mjs after correcting Freeplay light. Movement in core/elevation.ts and core/map.ts, equipment in render3d/equipment.ts.
Deck contract core/map.ts, authoring coordinates condensed by maps/builder.ts to 84% per axis. Maps test 35s minimum for smaller footprints, 66 targeted tests pass.
Phase 4 passed tsc, 544 tests, build and 36 compact Playwright deck screenshots. Verified E climb on all views, hatch and chute, bot round trips. Visual QA scripts use CHROMIUM_PATH.
Phase 5 production checks passed HQ + both sandbox toolbars, 7 loadouts, meeting, 83 doorway sweeps per view, public 4 clients with upper actions, Docker health. 544 tests and E2E 12/12. Late fixes passed focused tests, final dual builds and the public browser replay.
Live loopback test scripts/qa/live.mjs uses an isolated home with fixture logs and optional indexes. Both production builds exclude private data. Public client and container server exclude the watcher module.
Local visual QA used software Chromium. Physical devices, live user transcripts, external chat targets and a deployed domain were outside these checks.

## Mac release audit · December 15, 2026

- Merged default through aeab511. Preserved local agent and MCP features and kept the public host isolated.
- Fixed Gemini event summaries, provider name and effort parsing, review/stub filtering, activity order and seating. Verified live metadata on this Mac and checked a fixture with 100 automated reviews.
- Reworked the lodge panels, button feedback, tag layout, 2D scenery, update popover and cabinet fitting. Both sandbox toggles now stay inside the mounted app.
- Added wall-clipped haze lighting, directional collapse and impact effects, camera-aligned aiming, separate dual controls, deck visibility checks and clear emergency arrivals. Free cosmetics include all three new fruits. Removed obsolete shop and earnings UI.
- Packaged a loopback server with native shell 1.1.0. Verified TypeScript, 580 root tests, eight updater tests, HQ and public builds, and real browser and Electron flows.
- The publication target is `claude/tender-davinci-w8ctcn`. [Mac app runs](https://github.com/henlyfilms/Videogame/actions/workflows/mac-app.yml) map the commit to the [release](https://github.com/henlyfilms/Videogame/releases/latest).
- A reconnect can recover the results screen. Delayed closure of an older socket cannot detach the new session.
