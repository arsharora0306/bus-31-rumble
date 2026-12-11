# AA FIGHTERS baseline audit

## Architecture
React handles screens and HUD; Zustand publishes presentation snapshots. The deterministic Game advances in fixed 1/120 second steps. R3F useFrame handles cameras and characters independently. Input merges keyboard, gamepad, touch and authenticated QR seat messages. Worker passcode validation uses signed HttpOnly cookies. PeerJS has optional TURN configuration.

## Rendering
The renderer uses ACES tone mapping, generated canvas mat, eight-sided ring, instanced crowd, direct lights, emissive cores and High-tier Bloom/Vignette. GLB models use retargeted FBX clips with procedural fallback. High DPR 1.35, Medium 1 and Low 0.75 are selected with measured four-second frame-time windows.

## Measured build baseline
Previous verified main bundle approximately 276 KB raw, largest chunk approximately 375 KB raw. Production compilation succeeded. These are emitted file sizes, not download-to-interactive measurements.

## Unmeasured metrics
No target laptop or physical phone is connected for sustained arena frame-time, thermal or input-to-display measurements. The overlay measures local scheduling only. The managed preview relay previously timed out. Baseline FPS and load time remain unverified.

## Certificate evidence
The screenshot showed a certificate warning inside the ChatGPT application before the game opened. No certificate chain was available. The environment proxy denied CONNECT with 403. Sites deployment succeeded. PeerJS initializes after game entry, so changing TURN cannot be justified as a fix for that screenshot. Independent Safari chain inspection is still required. TLS validation remains enabled.

## Assets
See LICENSES.md for bundled recordings, fonts, user assets and provenance gaps. Existing model rights and generated announcer voice redistribution terms need confirmation. Compression must preserve fallback loading and asset licensing notices.

## Known technical limitations
Attacks originally used a single instant contact check. AI previously used unseeded randomness, now fixed. No skeletal collision is claimed. Browser/device orientation locking and vibration vary by platform. No verified sustained 60 FPS result exists.
