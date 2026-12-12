# AA FIGHTERS

An original React and Three.js browser fighter with a cinematic entrance, live 3D fighter select, and four modes. The supplied landing clip is encoded as a continuous forward-and-reverse MP4. Use **Load MP4** to try another clip locally without uploading it.

## Run locally

```sh
npm ci
npm run dev
npm run build
```

The development and preview servers include the passcode endpoint. The default passcode is `arsh#122`. Set `GAME_PASSWORD` in `.env` to override it. Set a random `GAME_SESSION_KEY` in production. The passcode is checked server-side and never sent in the game bundle.

## Modes and controls

- **VS CPU** is a three-opponent gauntlet with Rookie, Pro, and Champion AI.
- **Local 1v1** is a best-of-three fight on a shared device.
- **Party Mode** opens a QR code for each phone. Launch from HTTPS for motion permissions. The first QR controls gold and the second controls crimson. **Enable flick** requires permission on compatible phones. **Fullscreen** requests landscape orientation where the platform allows it.
- **Rage Rush** carries surviving health forward, restores up to 24 health between challengers, and grants a random modifier after each win.

| Input | Movement | Light | Heavy | Guard | Special |
| --- | --- | --- | --- | --- | --- |
| P1 keyboard | WASD | F | G | H | R |
| P2 keyboard | Arrows | J | K | L | U |
| Standard gamepad | Stick / D-pad | Bottom face | Left face | Top / L1 / L2 | Right / R1 / R2 |
| Touch or QR phone | D-pad | Light | Heavy | Guard | Rage Special |

Up jumps, down crouches, and tapping a horizontal direction twice dashes. Down + Heavy sweeps, and down + Guard blocks lows. Land two light hits and chain Heavy to spin. At 40 Rage, use Special for Burst, forward + Special for Shockwave, or up + Special for Launcher. At full Rage or below 30% HP with the low-health activation still available, use Special for Rage Overdrive.

Rounds last 60 seconds. Remaining HP determines Power Judgment, with Rage as the tiebreaker. An exact tie enters sudden death. Power Cores appear at 40 and 20 seconds remaining. Knock a rival into the core to detonate it and refill Rage.

Party Mode uses PeerJS signaling and peer-to-peer data channels. On networks that require relaying, configure an appropriately scoped TURN service using the optional `VITE_TURN_*` settings. Phone vibration and orientation locking depend on browser support. The phone uses acoustic impact feedback when an audio context can be unlocked.

## Assets and sound

Default fighters use the existing self-contained GLB and FBX assets. Fighter Select accepts a local GLB for either seat, with a procedural fighter if model loading fails. The ring is generated in Three.js.

The bundled CC0 [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds) came from the [Godot mirror at commit 999dd168](https://github.com/Boyquotes/kenney-impact-sounds-for-godot/tree/999dd1684873f8b020a3aa5b26e713da21688924). See `web/public/sounds/LICENSE.txt`. Audio layers those recordings with Web Audio, uses original synthesized announcer clips and crowd audio, and keeps procedural effects available if samples fail to load.

## Hosting

For Sites, run `npm run build` and `node scripts/build-sites.mjs`. Package `.openai/hosting.json` and `dist/server/index.js`. The Worker serves the landing video with byte-range support, validates the passcode, and serves protected fighter assets from the existing pinned GitHub source. Configure the same two `GAME_*` variables as Sites secrets.

For Vercel, use the bundled `api/access.js` function and configure the same server environment variables. A static-only host without the passcode endpoint cannot run the entrance flow.

Animation drop folder: web/public/models/animations/. See docs/SCREEN-FLOW.md for discovery rules, screen flow and current limits.
