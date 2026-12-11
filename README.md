# AA FIGHTES

A single-arena 1v1 fighter. Pick two fighters, then play against the CPU or a local opponent. The first fighter to win two 60-second rounds wins the match.

## Run locally

```sh
npm ci
npm run dev
npm run build
```

## Controls

| Input | Movement | Light | Heavy | Guard | Special |
| --- | --- | --- | --- | --- | --- |
| P1 keyboard | WASD | F | G | H | J |
| P2 keyboard | Arrows | U | I | O | P |
| Gamepad | Left stick or D-pad | Bottom face | Left face | Top face / L1 / L2 | Right face / R1 / R2 |
| Mobile | Touch D-pad | Light | Heavy | Guard | Special |

Against the CPU, either keyboard layout controls P1. In local 1v1, the first two gamepads map to P1 and P2. Touch controls address P1 and can be toggled in the fight. Start on a gamepad begins the match or advances the result screen.

At 40 special meter, press Special for a close-range Burst, forward or down plus Special for a ranged Shockwave, or up plus Special for a Launcher. Land hits or block to build meter. Attacks buffer for 140 ms so you can press the next move before recovery ends.

## Sites

The Sites Worker uses the existing shared password gate for every game route and asset. Set `GAME_PASSWORD` and `GAME_SESSION_KEY` through Sites secrets. The browser receives a signed, 12-hour session cookie after entry. The worker serves the Vite bundle and proxies existing fighter art and animations from the pinned asset revision. The old `/host` and `/play` URLs now open the same game.

```sh
npm run build
node scripts/build-sites.mjs
```

Package `.openai/hosting.json` and `dist/server/index.js` for Sites deployment.
