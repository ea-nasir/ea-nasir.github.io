# Olsen • private source repository

Keep the rules, homepage, winners and CNAME in the separate GitHub Pages repository. This repository owns the game, shared engine, tests, diagrams and Cloudflare Worker. Generated public/ files are ignored here.

## Development

Use Node.js 24 LTS. In PowerShell, run npm.cmd ci after cloning. Use npm.cmd run dev to build and serve the local game and local Worker at http://127.0.0.1:8787/olsen/online/. Use separate normal and private windows for two players. In local development the home, rules and winners links open the live site. Stop with Ctrl+C.

## Release

1. Run npm.cmd run check and npm.cmd test. Commit the source changes here.
2. If the server or shared game engine changed, run npm.cmd run deploy. If prompted for authentication use npm.cmd run login. Deploy uses wrangler.json. Keep dev.json local.
3. For frontend or shared engine changes, always run npm.cmd run build after local testing. This rebuilds both game pages using https://olsen-rooms.jesperbergendorff.workers.dev by default. To override it, supply npm.cmd run build -- https://olsen-rooms.your-subdomain.workers.dev.
4. Copy the public/olsen/online/ and public/olsen/spil/ folders to matching paths under olsen/ in Pages. Keep the small redirect in olsen/spil/online/index.html so old QR codes retain the room code. Review and push the Pages commit separately. Preserve other files.
5. Check https://jesperbergendorff.dk/olsen/online/ on two devices. Create, join, approve and play a turn.

## Verification

- npm run check checks the TypeScript engine and server.
- npm test runs the existing 15 engine checks plus complete 2–6 player server simulations, checking private views, host privileges, stale moves and room locking.
- npm run test:sockets in another terminal while the dev server is running connects six WebSocket clients to the local Worker. The tests use a fresh room.
- npx wrangler deploy --dry-run checks the backend bundle without publishing.

## Design and operational limits

- src/engine.ts implements the rules. Seed zero uses Web Crypto for online shuffles. Nonzero seeds provide repeatable tests. src/board.js renders both modes. The offline game has no server dependency.
- server/room.ts handles admission, private views and legal commands without Cloudflare imports. server/worker.ts handles WebSockets, storage and expiry. The server persists one snapshot per accepted action, then sends a separate view per seat. It handles each move synchronously inside one room. No client chooses another player's identity or submits arbitrary game state.
- The eight-character room code is an invitation. The host approves players before starting. Share privately. People with the code may see lobby names before approval. A lobby admits six total including pending players. Removed guests can request entry again. New players cannot join once play starts.
- An individual random seat key stays in browser storage and travels in the encrypted WebSocket handshake. Never log handshake headers or share browser storage. Keep the Pages origin trusted. The frontend works without personal accounts. Changing browser, deleting storage or closing a private session loses the seat. Use one tab per player. Anyone with access to that browser can use its seat.
- The host deals first. After starting, the host is an ordinary player. Anyone still in the game can advance from the score screen. A disconnected player remains seated. There is no bot or forced skip. Play waits when that seat must act. A host who leaves before start must return or the group must create another room.
- A room expires after six hours without an accepted command. Opening a connection does not extend it. Expired keys are cleared from the browser on a later visit after 24 hours. Winners are not posted. Storage deletion is logical, subject to provider retention.
- Origin filtering and request limits reduce abuse. They do not authenticate arbitrary clients or guarantee availability. Local rate limits allow 12 creates and 90 connection attempts per IP per minute at a Cloudflare location, plus 48 commands per socket per 10 seconds. Free-tier limits can interrupt service. This is a private casual game, not a hardened public matchmaking service.
- QR rendering uses qrcode-generator 1.4.4 by Kazuhiko Arase, bundled at build time under the MIT license. No third-party browser requests are required.

State-machines.html and diagrams/ document the underlying local game. Online play automatically advances handoffs, keeps each person's own cards on screen, and uses an explicit Olsen button.
