# Ringfall.io MVP

Top-down browser battle arena prototype built with:
- Client: TypeScript + Vite + PixiJS
- Server: Node.js + WebSocket (`ws`)
- Shared: TypeScript gameplay/protocol package

## Implemented MVP Systems
- Room code join/create and lobby state.
- Host-gated match start (`minPlayers=2`, `maxPlayers=4`).
- Authoritative server simulation at 30 Hz with snapshot updates.
- Top-down movement, dash/stamina, obstacle collision.
- Hitscan combat with knife, pistol, SMG, shotgun, sniper.
- Shield -> HP damage pipeline, elimination, spectator cycling.
- Consumable heals with interrupt-on-hit and 50% consume penalty.
- Chest interaction/open timing, rarity loot rolls, item pickup.
- Shrinking ring stages with sudden death multiplier.
- Winner event, end screen timing, lobby reset.
- HUD, minimap, event feed, and fullscreen toggle on the client.
- Test hooks: `window.render_game_to_text()` and `window.advanceTime(ms)`.

## Monorepo Layout
- `/Users/heatherybaben/Desktop/Ringfall/client`
- `/Users/heatherybaben/Desktop/Ringfall/server`
- `/Users/heatherybaben/Desktop/Ringfall/shared`
- `/Users/heatherybaben/Desktop/Ringfall/tests`

## Commands
- `npm install`
- `npm run dev` (runs server + client)
- `npm run build`
- `npm run test`
- `npm run test:integration` (requires server running)
- `npm run test:load` (requires server running)

## Run On GitHub

### 1) Push this project to a GitHub repo
```bash
git init
git add .
git commit -m "Initial Ringfall MVP"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2) GitHub Actions CI
This repo includes `/Users/heatherybaben/Desktop/Ringfall/.github/workflows/ci.yml`.
On every push/PR to `main`, it runs:
- `npm ci`
- `npm run build`
- `npm test`

### 3) Host the client on GitHub Pages
This repo includes `/Users/heatherybaben/Desktop/Ringfall/.github/workflows/deploy-pages.yml`.

Required setup:
1. In GitHub repo settings, enable Pages and choose **GitHub Actions** as source.
2. Add repository secret `PUBLIC_WS_URL` with your public websocket server URL, for example: `wss://ringfall-server.example.com`.
3. Push to `main` (or trigger workflow manually).

Your site URL will be:
`https://<your-username>.github.io/<your-repo>/`

### 4) Host the authoritative server (required)
GitHub Pages is static-only, so the Node.js websocket server must run elsewhere.

You can deploy `/Users/heatherybaben/Desktop/Ringfall/server` using Docker (`/Users/heatherybaben/Desktop/Ringfall/server/Dockerfile`) to services like Render, Fly.io, Railway, or a VPS.

Once deployed:
1. Copy your `wss://...` endpoint.
2. Update GitHub secret `PUBLIC_WS_URL`.
3. Redeploy Pages workflow.

## Notes
- Assets are currently shape-based placeholders; see `/Users/heatherybaben/Desktop/Ringfall/assets/README.md`.
- No persistence/database is included in MVP.
