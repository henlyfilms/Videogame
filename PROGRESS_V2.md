# Marion v2 · feat/marion-hq-mystery-v2
Latest implementation SHA 22c0ae8 (before this checkpoint)
- [x] 1 Dual builds, server and audio
- [x] 2 Live Christmas HQ and arcade
- [~] 3 Movement, equipment, meetings and fruit
- [ ] 4 Vertical maps and collision
- [ ] 5 Sandbox, parity, production QA
Base AGENTS.md reviewed. Preserve RoomHost room codes, bot settings and reconnect grace.
Next: Lock movement and gear contracts, then finish fruit skins.
Phase 1 passed 513 tests, tsc, both builds, private-module scan and offline 18-track QA. Shared src/audio/mode.ts.
Office data contract src/office/model.ts. World in XZ, north at negative Z.
Phase 2 passed tsc, 525 tests, build, scripts/qa/lodge.mjs and targeted reshoot. Live scans are local on demand, use transcript files (no SQLite), 96 recent tails, three sessions per provider per page.
