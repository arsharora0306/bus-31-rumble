# AAA upgrade work log

## Phase 0 — baseline work in progress

The application uses React screens and Zustand for navigation. FightScreen drives a 120 Hz fixed-step Game instance and publishes UI snapshots approximately every 32 ms. React Three Fiber updates model transforms and camera position using useFrame. FighterModel retargets bundled FBX quaternion tracks onto GLB skeletons. ArenaScene generates the ring, crowd instances, canvas texture, lights, impact geometry and optional Bloom/Vignette. Phone input travels through PeerJS data channels. The Worker validates passcodes and signs session cookies.

### Determinism fix

CPU decisions, Survival opponent selection and modifiers previously depended on Math.random. They now consume a match-owned seeded PRNG. The constructor accepts an explicit seed for recording and replay. Existing default call sites remain valid. This changes random decision sequences while preserving attack startup, recovery, hit detection and the fixed simulation step.

Validation uses tests/determinism.mjs over 18,000 ticks, repeated with identical and different seeds, including CPU actions and round transitions.

### Certificate investigation

The reported iPhone warning occurred in the ChatGPT application before game entry. Sites reported successful publication and public access. The execution environment's HTTP proxy rejected its CONNECT request with 403, preventing independent inspection of the certificate chain. The issuer text in the screenshot alone cannot establish interception or a server configuration error. PeerJS begins after game entry in Party Mode, so the screenshot does not establish a PeerJS or TURN failure. Real Safari certificate-chain inspection remains required. No TLS bypass or unverified certificate workaround has been introduced.

### Baseline and limitations

The prior production build transformed approximately 1,095 modules. The largest emitted JavaScript chunk was approximately 375 KB uncompressed, with the main application approximately 276 KB. These are bundle measurements, not device performance results. Arena frame time, first interactive load time, GPU memory and sustained phone FPS have not been measured because the managed browser preview relay failed. No 60 FPS claim is verified.

Remaining audit concerns include asset provenance, missing adaptive quality, per-frame allocations in rendering, instantaneous strike resolution without explicit active windows, and lack of real-device Party reconnection coverage.

## Delivery status

Phase 0 is partial. Phases 1–7 remain pending. No visual overhaul, new training mode, replay, remapping, compression or full accessibility verification is claimed by this commit. The production Site has not been updated with this work.

## Phase 0 instrumentation and adaptive rendering

Backtick toggles the arena diagnostics overlay. It samples rendered frame intervals, previous-frame draw calls and triangle count, allocated renderer textures, actual fixed-step ticks per wall-clock second, and local keyboard/touch scheduling delay to the next R3F frame. The latency number excludes network transport, physical touch scanning, GPU submission and display scanout.

The overlay offers Auto, High, Medium and Low quality. Auto starts at Medium and uses four-second p90 frame-time windows. Two slow windows lower quality; four fast windows raise quality. Hysteresis limits oscillation. Low uses 0.75 DPR, Medium 1, High 1.35. Postprocessing is enabled only in High on eligible devices. Hidden-tab and extreme-gap samples are excluded. Quality never feeds into simulation.

Build and 18,000-tick determinism checks pass after instrumentation. Measured device baseline remains pending. Instrumentation enables those measurements but does not establish a target-device FPS result. Input latency currently covers keyboard and local touch scheduling only.

Phases 1–7 remain incomplete. These changes are committed locally and are not yet published.

## Phase 1 — shared move data and move list

Extracted all eight existing strikes to src/engine/frameData.ts without changing their values. Fighter Select now exposes a move list showing inputs, startup, recovery and nominal hit/block advantage in 120 Hz ticks. The table explicitly describes first-contact timing without cancels. This is shared roster data; fighter-specific timing is not claimed.

Validation: production TypeScript/Vite build and deterministic replay pass. Training hitboxes, explicit multi-tick active windows, counter-hits and remaining phase requirements are still pending.

## Phase 1 — playable training room

Added a Training entry beside the existing four mode cards. Training uses the same fixed-step combat and exposes idle, standing guard and crouching guard dummy settings, reset positions, nonlethal contact, automatic health/Rage restoration at neutral, input history, current move phase/tick, shared move data and collision-range outlines.

Outlines display the engine's current reach/depth tests. They do not claim skeletal hitboxes or multi-tick active contact. Training changes are confined to training mode. Match timing and move data for the original four modes remain unchanged.

Validation: tests/training.mjs verifies nonlethal contact, frozen round timer, history, dummy guard and reset. The 18,000-tick deterministic replay and production build also pass. Physical-device and visual verification remain pending. This increment does not complete the later overhaul phases.

## Combat depth revision

Intentional mechanical changes: 3–8 simulation-tick active windows now allow later contact after a startup whiff. Existing startup and total recovery values remain unchanged. Each swing still connects at most once. Counter-hits grant 20% extra damage and 100 ms extra stun. Blocking drains guard by move weight, with 21 points/second neutral regeneration; depleted guard permits damage and adds 250 ms stun. Consecutive combo damage scales down by 12% per prior hit to a 45% floor. HUD displays total combo damage, counter and guard-break feedback.

Tests cover delayed active contact, single-hit enforcement, counter damage, guard break and frame-data constraints. Existing deterministic and training tests pass. These mechanics require playtesting and are not presented as competitively balanced.

Still unfinished: throws/breaks, fighter-specific archetype frame data, full AI adaptation, skeletal collision, animation IK/facial layers, new licensed PBR characters, replay and stadium expansion, full settings/remapping, multibus audio, mesh/texture compression and real-device testing.

## HUD damage readability

Added a delayed health-loss trail. The trail holds for 320 ms before easing to current HP and resets immediately when health is restored. This is presentation state and cannot affect simulation. Existing health and accessibility values continue to report actual health.

## Pasted screen-flow and asset-pipeline request
Implemented separate gate, mobile orientation bypass, press-enter video page, sequential P1/P2 selection, re-pick and explicit FIGHT launch, explicit post-match presentation state, horizontal ten-fighter roster and six-character Party codes. The existing versus clash is retained as an intermediate state. Replaced the default passcode with arsh#122 and changed failure lockout to five attempts and 15 seconds; server HttpOnly gating remains in place.

Added Vite Mixamo manifest scanning and runtime retargeting selection. Added original generated stadium truss GLB, tiered stand geometry, entrance structures and tracking face-fill lights. Added static MP3 routing for existing licensed audio; ElevenLabs-generated take could not be downloaded. See docs/SCREEN-FLOW.md for actual tool errors and remaining gaps. No complete online matchmaking, Blender export, Figma token import or real-device verification is claimed.

## Cloud stadium generation and camera revision
Generated the complete original championship stadium using pure Node/Three.js GLTFExporter. public is a repository symlink to the configured Vite public directory public, so both requested and canonical asset paths refer to the same file. The exported 6,323,000-byte GLB uses 12 merged material meshes with a raised blue octagon, low-opacity chain-link strands, apron panels, stairs, table/chairs, hardwood plank marks, red carpet, blue seats, concrete tiers, LED ribbon, steel truss, 24 emissive spotlight fixtures, original text emblem and six named spawn/camera nodes.

Runtime loads the stadium and keeps native R3F geometry as fallback. Presentation shifts fighters, lights, cores and effects up 1.1 m without changing simulation positions or combat timing. C/button cycles named cameras with smooth framing and existing impact response. Camera distance can exceed the named marker when needed to keep both fighters in view.

Added local Draco decoders, GLTFLoader decoder registration and useGLTF decoder path, anisotropy 8, exposure 1.15, and sharper tiered DPR up to 2.5. These increase GPU cost and require real-device measurement. All ten existing GLBs were checked for skin/joint data. Real-device rendering and retargeting still require visual verification.

SoundEngine.ts is the public entrypoint for the existing free Web Audio synthesis, bundled CC0 sample layering and local announcer fallback. No ElevenLabs network service or API key is used at runtime.

Typography now uses Barlow Condensed for controls and strong solid obsidian broadcast panels, metallic borders and chamfered corners. Added a Mode Hub controls drawer. Full arena-to-arena online multiplayer remains unfinished; Party QR control is preserved.

Validation: stadium binary/header, six transforms, merged mesh count, ten skinned models and decoder files passed. Production build and deterministic/combat/training/gate/manifest/Party schema suites passed. No physical-phone or sustained 60 FPS result is claimed.

## Root asset import and editorial presentation
Fetched GitHub main commit 83090844b5aefc3aed89d7addc18768c7b28f0fd and copied all 40 root assets to public models/fighters, models/animations, images/fighters and video. Preserved original Mixamo filenames and excluded mesh_for_mixamo inputs from animation classification. Dikshant retains the diku portrait mapping. Intro now uses the exact imported introvideo.MP4 at /video/introvideo.mp4.

Fighter loading uses local Draco and real textured GLBs, with 120 ms animation crossfades. Removed the in-canvas Html loading placeholder after headless QA reproduced React removeChild exceptions during scene transitions. Loading now leaves the avatar absent briefly rather than rendering a box mannequin.

Rebuilt the stadium with light woven-color canvas, charcoal trim, natural wood, low-opacity front rail and mesh, and bright hemisphere/daylight fill. Updated the UI to self-hosted Anton and Space Grotesk with warm bone, carbon, acid lime and vermilion, hard borders and shadows. Applied spring roster entrances.

Headless Chromium with SwiftShader completed gate → intro → mode → sequential selection → arena. Recorded Arsh with 7 skinned meshes, 39,173 vertices and 11 clips; Rudra with 8 skinned meshes, 23,367 vertices and 11 clips. Screenshots were reviewed. These are software-renderer correctness checks, not target-device performance measurements. The initial run exposed transition errors that were corrected before the passing rerun.

Sites serves imported assets through same-origin authenticated Worker requests to the pinned GitHub root source, forwarding video Range requests. This avoids embedding 42 MB of fighter GLBs in the Worker script. Local Vite and static distributions serve the copied files directly. Existing original generated arena stays bundled.

## Broadcast frame and repository finisher
Moved all active assets to a real public directory and removed duplicate/obsolete assets, dead mannequin code, the unused audio wrapper and superseded font dependency. Canonical portraits now use .jpg. README and docs/CLEANUP.md describe actual features and current Online Room limits.

Fighter facing now uses smoothed atan2 toward the opponent. Added a hanging original scoreboard, indoor roof and overhead light cones. Broadcast camera marker is (0,2.95,6.9), with framing-distance protection. The nearest cage strands/rail are transparent for unobstructed bodies. Contact shadows use a soft alpha falloff. Lighting uses exposure 1.1.

The HUD floats over the edge-to-edge arena in slanted obsidian panels with lime/orange health. Audio controls move away from the top HUD during fights. Results provide rematch, change fighters and main menu. As requested in the latest flow brief, Rage Rush now ends after three wins while retaining carryover and modifiers.

SoundEngine supports first-gesture cached optional ElevenLabs filenames and immediate procedural cues. The existing generated announcer could not be downloaded; a targeted Cloud host grant was not approved. No downloaded audio was fabricated or mislabeled.

Headless browser evidence and final validation results are recorded separately from physical-device performance. No sustained target-hardware FPS or phone-network result is asserted.

### Final verification — 2026-12-12
`npm run build` (including tsc --noEmit) passed. Stadium, all ten rigged fighter assets, deterministic replay (18,000 ticks), combat-depth, training, access gate, animation manifest and Party protocol checks passed. Chromium production-preview smoke passed gate → intro → CPU select → arena with no uncaught page errors: Arsh 7 skinned meshes / 39,173 vertices, Rudra 8 / 23,367; each had 11 animation clips. Software-rendered browser results do not establish real-device 60 fps. Real iOS/Android pairing, certificate diagnosis and sustained device performance remain unverified. ElevenLabs file-host access was not approved; optional sample hooks and local/synth audio remain functional.

## Full-screen console broadcast refresh
Replaced fighter-select forms with edge-to-edge dark WebGL, sequential portrait selection and floating stats. Removed select dropdowns and GLB upload controls from this screen. Camera follows the active player; hero framing corrected after screenshot inspection. Match uses charcoal exponential fog, shaded seating and floating obsidian HUD. Broadcast marker raised to (0,3.15,6.6); front camera-side cage remains invisible. Combat simulation is unchanged. Desktop touch-toggle hidden on fine-pointer devices. TypeScript/Vite build and stadium, deterministic replay, combat, training, gate, manifest and Party protocol checks passed. Production-preview Chromium screenshots in docs/screenshots show real Arsh/Rudra models, no select elements, full-viewport select canvas and no uncaught page errors. Headless software rendering is not a device-performance measurement. Sites slug renamed aafights, title AAFIGHTS.
