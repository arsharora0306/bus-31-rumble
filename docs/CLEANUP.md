# Canonical repository cleanup

The canonical asset root is now a real public/ directory. The former public symlink and web/ wrapper were replaced.

## Removed duplicates and obsolete paths
- public/models/*.glb: ten duplicate root-level fighter GLBs; playable files live in models/fighters.
- public/portraits/: ten duplicate portrait files; canonical portraits live in images/fighters as JPG.
- public/anims/: six duplicate FBX files; originals are in models/animations.
- public/landing-bg.mp4: obsolete processed landing clip; intro uses video/introvideo.mp4.
- public/models/animations/mesh_for_mixamo_72940d11f8.fbx: raw export input excluded from gameplay.
- public/models/arena/stadium-truss.glb: obsolete standalone truss, superseded by stadium.glb.
- scripts/build-arena.mjs: obsolete truss-only generator.
- scripts/import-root-assets.py: completed one-time migration script.
- src/audio/AudioManager.ts: implementation consolidated into SoundEngine.ts.
- src/scenes/FighterModel.tsx primitive Fallback function: unused mannequin implementation removed.
- public/sounds/menu.ogg, lock.ogg, light.ogg, heavy.ogg, guard.ogg and ko.ogg: unused duplicates of active public/audio MP3s.
- @fontsource/barlow-condensed: superseded by the requested self-hosted typography.

All eleven canonical portraits use .jpg filenames. Their JPEG bytes were preserved. diku.jpg still maps to dikshant.glb.

The meaningful regression tests remain. Their roles cover combat, deterministic replay, training, protocol schema, asset structure and browser smoke testing.

## GitHub main migration
The cleaned snapshot is committed on top of the existing GitHub main history. Raw root assets are removed from the new tree. Their earlier pinned commit remains available for the authenticated Sites asset proxy.

## Audio limitation
The ElevenLabs generation completed previously, but the Cloud network allowlist blocks its file host. A narrow host-grant request was not approved. No settings changed. The requested optional filenames are supported, with bundled audio and synthesis retained.
