# Asset and dependency provenance

## Existing fighter models, animations, portraits and landing video

GLB models under web/public/models, FBX clips under web/public/anims, and portraits under web/public/portraits originated in the supplied project. The landing MP4 was supplied by the user and processed into a forward/reverse loop. Independent authorship and redistribution license evidence for these existing assets has not been supplied. Their presence is not a license verification. No new third-party character assets were introduced in this phase.

## Impact recordings

Kenney Impact Sounds, CC0 1.0 Universal.
Source https://kenney.nl/assets/impact-sounds
Downloaded mirror https://github.com/Boyquotes/kenney-impact-sounds-for-godot/tree/999dd1684873f8b020a3aa5b26e713da21688924
Bundled license web/public/sounds/LICENSE.txt.
The copied samples provide menu, lock, light, heavy, guard, special, KO, bell, step and rope cues.

## Announcer and procedural sound

Announcer recordings were synthesized using FFmpeg's Flite filter in the preceding implementation. Voice model redistribution terms still require verification before describing the entire audio bundle as fully cleared. Web Audio impact and crowd synthesis is project-authored code.

## Typography

Barlow Condensed and JetBrains Mono are bundled through their @fontsource packages under the SIL Open Font License. Package license files are included in the installed package distributions.

## Runtime dependencies

React, Vite, TypeScript, Tailwind CSS, Framer Motion, Zustand, Three.js, React Three Fiber, Drei, React Three Postprocessing, PeerJS and qrcode.react are open-source dependencies. Their exact versions are recorded in package-lock.json. Retain the individual package license notices when redistributing.

## Original modular stadium truss
Author: AA FIGHTERS project implementation. Source: scripts/build-arena.mjs. Original generated geometry and PBR material parameters; no external model used. Runtime asset web/public/models/arena/stadium-truss.glb.

## Audio routing copies
web/public/audio/ui and web/public/audio/combat contain MP3 transcodes of the existing Kenney CC0 recordings documented above.

## ElevenLabs announcer generation
An original announcer take was generated using the connected ElevenLabs account, voice Ryan — Event VOG / Announcer, model eleven_v4. Flow SPqjeXBPTtOIOhe1KFzg, generation RKSJ7SobLq2KPYsFQgwB. The generation completed, but its signed download returned HTTP 403 from this environment. It is not bundled or claimed as shipped audio. Usage rights follow the connected ElevenLabs account terms.

## Intro poster
web/public/images/fighters/groupphoto.jpg is a still extracted from the user-supplied landing video. It is a fallback image, not a newly supplied group photograph.

## Full Cloud-generated championship stadium
Asset public/models/arena/stadium.glb (canonical directory web/public/models/arena).
Author: AA FIGHTERS project. Source: scripts/build_stadium_glb.mjs. Original geometry, original AA branding and material parameters. The supplied reference informed spatial layout only. Text uses Three.js bundled Helvetiker bold typeface, whose upstream license notice is preserved with Three.js.

## Draco browser decoders
Assets web/public/draco. Source: Three.js examples/jsm/libs/draco/gltf from the installed Three.js distribution. Draco is Apache-2.0 licensed; the decoder README/license supplied by that distribution is retained.

## Root asset import, December 12
The user identified the repository-root fighter models, portraits, Mixamo files and intro video as their game assets and requested their reuse. Exactly 40 files were imported from arsharora0306/bus-31-rumble at commit 83090844b5aefc3aed89d7addc18768c7b28f0fd. scripts/root-asset-source.json records every original filename and destination. Their original project provenance applies. The mesh_for_mixamo FBX is retained as an input file and excluded by the runtime manifest scanner.

## Editorial typography
Anton — Vernon Adams; SIL Open Font License, self-hosted via @fontsource/anton. Source https://fonts.google.com/specimen/Anton
Space Grotesk — Florian Karsten; SIL Open Font License, self-hosted via @fontsource/space-grotesk. Source https://fonts.google.com/specimen/Space+Grotesk
