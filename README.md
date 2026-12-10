# BUS NO. 31 · Chitkara Rumble

A browser party brawler for two players and a live crowd. The host screen runs the match and phones send inputs over PeerJS data channels. The Vite build contains the entire application and its assets.

## Run and build

```sh
npm install
node scripts/fetch-assets.mjs
npm run dev
npm run build
```

Open `/host` and choose **Route Tour** or a single event. Use **Solo / Local Test Mode** to play against the CPU. Enable **Two local players** for a shared keyboard. Phones show controls for the current event.

| Event | Controls and scoring |
|---|---|
| Bus Ring Brawl / Bus Roof Sumo | Move, hit, tap guard to parry, or hold guard to block until it breaks. Hyper becomes a Super at 95%. In Roof Sumo, push rivals off the roof. |
| Highway Sprint | Change lanes across vehicle roofs, collect coins and nitro, roll through barriers, and use your fighter’s power to trip the rival. Distance plus coins determines the winner at 45 seconds. |
| Face-Off Blitz | Swap portrait tiles to lock rows. Race to finish the 3×3 board in 30 seconds. If time expires, the player with more correct tiles wins. |
| Shoot & Hide | Seekers fire short-range neon tags automatically aimed at the hider. Props block tags. Hiders can move in stealth or deploy their selected loadout. Roles swap after the first heat. Five tags win a heat for the seeker. Survive the clock to win as hider. Split heats are decided by tags and then time remaining on a successful capture. Equal scores draw. |

Player 1 uses WASD and F/G/H for the three action buttons. Player 2 uses arrows and J/K/L. In Highway Sprint, use left/right to change lanes, H/L to roll and G/K for a signature power. Face-Off Blitz uses touch or mouse input. Shoot & Hide is a standalone custom-room event.

## Deploy and play

Deploy this repository as a Vite project on Vercel. The build output is `dist`, and the rewrite rules serve the host and controller routes when opened directly. The room codes and QR links use the deployed HTTPS origin.

1. Open `/host` on the arena display.
2. Scan the player QR codes from two phones or enter the room code on `/play`. A third phone will join as a spectator. Use the spectator QR code to join the crowd directly.
3. Start the match on the arena display. Keep that tab open to retain match state. A disconnected player can reload the controller to reclaim their reserved seat, which is held for one minute.

PeerJS Cloud provides signaling and default ICE servers. Connectivity depends on the devices, network policy, and availability of STUN/TURN services. For stricter Wi-Fi or mobile networks, use a managed TURN service with a TLS/TCP endpoint such as `turns:relay.example.com:443?transport=tcp`. The optional Vite variables are in `.env.example`. Builds expose all `VITE_*` values to browser users, so use credentials intended for browser distribution. Restricted environments also need to allow HTTPS/WSS access to `0.peerjs.com` and the applicable ICE routes.

The asset root is `web/public`. Keep models, animations, and portraits in its `models`, `anims`, and `portraits` directories. The app loads these from root-relative URLs.

The optional HDRIs and asphalt textures are CC0. The asset script fetches them from [Poly Haven](https://polyhaven.com/license). Lighting and asphalt fall back to procedural materials if the downloads are unavailable.
