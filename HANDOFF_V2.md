# Marion HQ and Marion Mystery v2

The branch `feat/marion-hq-mystery-v2` starts at `264fffa` on `origin/claude/optimistic-carson-j24o57`. Use Node 24 for the same local environment as the verification run. Run commands from the repository root.

## Run the local office

```sh
npm ci
VITE_APP_MODE=hq npm run build
SERVER_MODE=hq npm run start:server
```

Open [the lodge](http://127.0.0.1:8787/), [HQ Sandbox](http://127.0.0.1:8787/?sandbox=hq), [Mystery](http://127.0.0.1:8787/?mystery) or [Mystery Sandbox](http://127.0.0.1:8787/?sandbox=mystery). Stop the server before switching modes.

- The Christmas lodge starts in 3D. Switch to 2D in the header or press V to walk. Select a desk for the monitor and configurable Marion Agent chat link. Try the tree, pool table, windows, hot tub and CRT game library.
- The loopback watcher follows Claude, Codex and Gemini transcripts only while someone is connected. It uses incremental reads, a 96-file limit, a 30-line display and optional read-only title indexes. A session rests after 90 seconds and disappears after 24 hours. The HQ sandbox uses fixtures.
- Mystery has four smaller maps with upper galleries, room ceilings and atmospheric effects. Use E at a connector, Space to jump or clear a rail, and F for the flashlight. The Manor chute and Express hatch are one-way. Bots can travel between floors.
- Match settings include four murderer and three sheriff loadouts. The emergency pedestal shows its cooldown and a three-second siren precedes meetings. Banana, Kiwi, Pineapple and the rest of the wardrobe equip for free. The shared audio control cycles through All On, Music Off and All Muted.
- Mystery Sandbox runs local practice. Change maps, floors, views, modes, roles, gear, fog and cooldowns. Reset moving or stationary targets, inspect collision bounds and physics, or call a meeting in Classic or Lights Out.

## Run public multiplayer

```sh
npm ci
VITE_APP_MODE=public-mystery npm run build
SERVER_MODE=public-mystery ALLOWED_ORIGINS=https://game.example.com npm run start:server
```

Replace the example with the HTTPS origin served by your reverse proxy. Omit ALLOWED_ORIGINS for same-host testing. The public root serves Mystery. Forward WebSocket upgrades at `/mystery` and use `/healthz` for health checks. See [hosting](docs/mystery/HOSTING.md) for Docker and proxy setup. Rooms live in one process and end on restart.

## Verification

- TypeScript, 544 Vitest tests, both production builds and 12/12 end-to-end checks passed. The E2E run used desktop and emulated iPhone clients. Targeted checks covered subsequent control, character and watcher fixes.
- The offline audio probe rendered 18 tracks and checked transitions. The live socket probe used an isolated temporary home with three providers, incremental writes and optional index fixtures.
- Playwright covered office arrivals, lounge activities, walking, floor plan, inspector, audio and CRT modes. It captured 36 map views and exercised 83 doorways in each of three views, table jumps, balcony landings, stairs, ladders, hatches and chutes. Fixed-step collision probes used local practice placement. The sandbox checks covered all seven loadouts and the meeting transition.
- Four browsers joined a production public room, moved, jumped, climbed and exchanged game actions upstairs. Both HTTP and WebSocket watcher requests were rejected. Public client and server bundle checks and the Docker health probe passed.

QA scripts live under [scripts/qa](scripts/qa). Browser scripts accept CHROMIUM_PATH for an installed Chromium executable. Use BASE to target the running local server.

## Boundaries

Provider indexes vary by version. Missing, unsupported or locked metadata falls back to transcript information. Project links use the project basename. The watcher was checked against fixtures, without inspecting personal transcript content. The upper levels are galleries around the main rooms. Collision uses compact geometric bounds, including for stylized and curved objects. Browser QA used software WebGL. Physical phones, external chat destinations and live DNS/TLS were outside this local verification.
