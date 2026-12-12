# Entry, selection and animation pipeline

## Flow
PASSCODE_GATE → ORIENTATION_CHECK → VIDEO_PRESS_ENTER → MODE_SELECT → CHAR_SELECT_P1 → CHAR_SELECT_P2 → VERSUS → MATCH_3D → POST_MATCH.

The two-second versus screen is retained from the existing game. The explicit FIGHT button appears after both slots lock. Re-pick clears both locks. Controller links use a gate before mounting the controller.

The gate has no video element or 3D canvas. Its server endpoint checks the passcode using HMAC verification and retains signed HttpOnly sessions. Session storage records a convenience marker; server cookies remain authoritative. Failure tracking is per server isolate and client address. A globally consistent production lockout requires shared durable storage.

## Video
The only discovered start video was web/public/landing-bg.mp4. No newer upload was present. The poster is a still from that user video, saved to web/public/images/fighters/groupphoto.jpg. The video unmounts and releases its source before mode selection. Enter, Space, tap and Skip advance. Browser autoplay audio restrictions apply.

## Drop-in animation folder
/workspace/sites/bus-31-chitkara-rumble/web/public/models/animations/

Keep original Mixamo .fbx filenames. The Vite plugin discovers files for dev and build, encodes spaces in URLs, and reloads dev on file add/change/remove. It ignores mesh_for_mixamo_*.fbx.

Slots classify idle, movement, dash, guard, light/heavy, special, light/heavy reaction, knockdown and get-up. Missing clips fall back to existing animations or procedural fighters. Selection among multiple files in a slot uses alphabetical filename order. Unsupported skeletons can fail retargeting, preserving fallback.

## Connected tool outcomes
Blender Bridge returned subscription_required. Figma returned UNAUTHORIZED with OAuth required. Game Studio and R3F skills guided implementation. ElevenLabs generated an announcer take, but downloading the result returned 403; that recording is not shipped. Existing CC0 samples were transcoded into the new audio folder and keep Web Audio fallback. No API key was added to client variables.

## Remaining gaps
Full remote arena-to-arena online matchmaking and code-only joining are not implemented. Party QR control and copied player invites continue to use seat tokens. No new Mixamo clips beyond the six existing files were available. Float joystick packets are rejected; the current protocol uses discrete keys. Full visual review and physical-phone pairing remain unverified.
