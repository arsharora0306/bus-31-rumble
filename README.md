# AA FIGHTERS

AA FIGHTERS is a 3D stadium fighting game that runs in a web browser. Pick from ten custom friend avatars, fight inside an octagonal championship arena, or connect two smartphones as wireless controllers.

Combat runs at a fixed 120 simulation ticks per second. Cameras, animation and effects render independently, so visual quality settings can adapt without changing the match rules.

## Play modes

- **VS CPU** — a three-opponent gauntlet with Rookie, Pro and Boss difficulty.
- **Local 1v1** — two players on the same device, best of three rounds.
- **Training** — practice against an idle or guarding dummy, inspect frame data, input history and collision ranges.
- **Rage Rush** — three challengers with health carryover and combat modifiers.
- **Party Mode** — two phones control the fighters while a laptop displays the match.

Full arena-to-arena Online Room play is still in development. Current online connectivity supports QR phone controllers and tokenized player invitations.

## Start locally

Use Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. The default game passcode is `arsh#122`. Set `GAME_PASSWORD` in a local environment file to change it. Quote values containing a hash character.

```dotenv
GAME_PASSWORD="arsh#122"
GAME_SESSION_KEY="a-long-random-server-secret"
```

Production hosting requires the server access endpoint and a secret session key. The password is verified server-side, with signed HttpOnly session cookies.

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | WASD | Arrow keys |
| Light | F | J |
| Heavy | G | K |
| Guard | H | L |
| Special / Rage | R | U |
| Dash | Double-tap left or right | Double-tap left or right |
| Jump / crouch | W / S | Up / Down |
| Camera | C | Shared camera |
| Diagnostics | Backtick | Shared overlay |

Down + Heavy sweeps. Down + Guard blocks lows. Light → Light → Heavy creates a spinning finisher. At 40 meter, directional specials become available. Full Rage or low health unlocks Rage Overdrive.

Rounds last 60 seconds. Remaining health decides Power Judgment, Rage breaks health ties, and an exact tie enters sudden death.

### Pair phone controllers

1. Open Party Mode on the arena display.
2. Scan the QR code for your player.
3. Enter the game passcode on the phone.
4. Lock P1, then P2, and press FIGHT on the arena display.
5. Turn the phone sideways and use its movement pad and attack buttons.

Motion gestures and vibration depend on browser support. Restrictive networks may need the optional browser-safe TURN settings in `.env.example`.

## Presentation and sound

The game loads real skinned GLB fighters and retargets Mixamo FBX animations. The indoor stadium includes a light canvas mat, shaded seating, steel trusses, scoreboard and broadcast camera angles. The UI uses self-hosted Anton, Syne, Space Grotesk and JetBrains Mono.

`src/audio/SoundEngine.ts` combines immediate Web Audio synthesis with cached local recordings. It checks for optional ElevenLabs clips in `public/audio/ui/` and `public/audio/announcer/`, then uses bundled licensed samples or synthesis. The generated ElevenLabs take has not been bundled because its download was blocked. No voice-service API key is required in the browser.

## Project layout

```text
src/
  audio/             Sound synthesis, sample cache and phone haptics
  components/ui/     Gate, menus, selection, HUD and training tools
  controller/        PeerJS phone transport and mobile controller
  engine/            Fixed-step combat, AI, input, frame data and diagnostics
  scenes/            Stadium, cameras and animated fighter rendering
public/
  models/fighters/   Ten playable GLB models
  models/animations/ Original Mixamo FBX filenames
  models/arena/      Generated stadium.glb
  images/fighters/  JPG portraits and intro poster
  video/             introvideo.mp4
  audio/             UI, combat and optional announcer MP3 files
  sounds/            Licensed recordings and local announcer fallbacks
  draco/             Local geometry decoders and license
worker/              Sites routing and passcode validation
api/                 Vercel access endpoint
scripts/             Stadium generation and Sites packaging
tests/               Combat, protocol, asset and browser checks
```

Drop new Mixamo files into `public/models/animations/` with their original filenames. Vite classifies them at startup, rebuilds the manifest on file changes, and preserves existing fallback clips.

## Build and verify

```sh
npm run build
node tests/determinism.mjs
node tests/combat-depth.mjs
node tests/training.mjs
node tests/access.mjs
node tests/animation-manifest.mjs
node tests/party-protocol.mjs
node tests/root-assets.mjs
node tests/stadium.mjs
```

For the headless browser check, start Vite first, then run `npm run test:editorial`. It uses Chromium at `/usr/bin/chromium` and captures selection/arena screenshots. Set `GAME_TEST_URL` to test a different local server.

For Sites, run `node scripts/build-sites.mjs` after building. The Worker serves pinned game assets through authenticated same-origin routes. See `LICENSES.md` for asset provenance and `PROGRESS.md` for remaining work.

Real iPhone/Android pairing and sustained performance on target devices still require hands-on testing.
