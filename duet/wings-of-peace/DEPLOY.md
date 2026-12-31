# Deploying Steel Horizon

One container serves the web client, `/ws` (multiplayer WebSocket) and `/health`. The game code is unchanged; only deployment files were added.

## Files

| File | Purpose |
|---|---|
| `Dockerfile` | Production image: runs as the unprivileged `node` user and has a Docker `HEALTHCHECK` on `/health`. |
| `deploy/docker-compose.yml` | The game plus Caddy, for one VPS: HTTPS and `wss://` with automatic certificates, HTTP to HTTPS redirect, zstd/gzip compression. |
| `deploy/Caddyfile` | Reverse proxy config. WebSocket upgrades pass through automatically. |
| `deploy/setup-vps.sh` | One-time setup on Ubuntu/Debian: installs Docker if missing, starts the stack, waits for `https://DOMAIN/health`. |
| `render.yaml` | Optional Render Blueprint (free plan, Singapore). |
| `steel-horizon-deploy.tar.gz` | Source plus these files, ready to upload to a server. |

## Recommended: Hong Kong VPS

Mainland players reach Hong Kong with low latency, and a server outside the mainland needs no ICP filing.

1. Create a small Ubuntu 22.04/24.04 server in Hong Kong (for example Tencent Cloud Lighthouse or Alibaba Cloud Simple Application Server; 2 vCPU and 2 GB RAM is plenty for several rooms).
2. In the cloud firewall, open TCP 80, TCP 443 and UDP 443.
3. Pick a hostname. Either point a domain's A record at the server IP, or use the free `sslip.io` name for the IP: `203.0.113.7` becomes `203-0-113-7.sslip.io`.
4. Upload `steel-horizon-deploy.tar.gz` (or `git clone`) and run:

```bash
mkdir steel-horizon && tar xzf steel-horizon-deploy.tar.gz -C steel-horizon && cd steel-horizon
sudo DOMAIN=203-0-113-7.sslip.io sh deploy/setup-vps.sh
```

It prints `Ready: https://DOMAIN/` when the game answers over HTTPS. Updates: upload the new source and run `sudo DOMAIN=... docker compose -f deploy/docker-compose.yml up -d --build`.

Keep one game container: rooms live in that process's memory.

## Other hosts

- **Mainland China region:** lowest latency, but serving a site on ports 80/443 needs ICP filing (备案) first, which requires a mainland identity or company and usually takes weeks.
- **Render free plan (Singapore):** no card needed; connect a GitHub repo and it uses `render.yaml`. The service sleeps after 15 idle minutes and takes about a minute to wake. How reliably `onrender.com` loads from mainland China was not checked.
- **Static hosts (Vercel, Netlify, GitHub Pages):** they cannot run the WebSocket server, so only offline play works there unless the client points at a separate game server. `vercel.app` addresses are known to be unreliable from mainland China.

## Checks that were run (2026-10-06, in a Linux container)

- The image builds and starts as the `node` user; Docker reports it `healthy`.
- Through Caddy on HTTPS: `/health` answers, HTTP redirects to HTTPS, and the three.js bundle is served gzip-compressed (about 570 KB down to 155 KB).
- `npm run test:net` over `wss://` through Caddy: room create, public list, join by code, both players see each other move, reconnect into the same player.
- Two headless Chromium clients over `https://` through Caddy: one creates a room, the other joins from the public list, each sees the other's tank, and the second reconnects into the same vehicle.

Not yet checked: a real public URL, play across the internet, mainland China access, and real phones.

## Optional split frontend and multiplayer server

Use a trusted HTTPS/WSS endpoint. With a static-only front end, set `VITE_PUBLIC_MULTIPLAYER_WS=wss://game.example.com/ws` at client build time to change the default (manual Lobby Server still overrides it). A Node same-origin build does not need this setting. The existing static Steel Horizon site does not attempt /ws when neither address nor configured default is present. The file package still disables network access. Resume tickets are isolated by endpoint; old unscoped tickets are no longer sent, so existing browser sessions must join again once after this update.


## The 200 km map (optional data)

`Twin Strait 200 km` reads its terrain and aerial pictures from a folder of about 16,000 plain files, `maps/map200/`,
which is not part of the source. The game works without it: the map is then not offered.

- **Game server:** put the folder at `maps/map200/` in the project root (next to `dist/`), or set `MAPS_DIR` to the folder
  that holds `map200/`. The server serves it at `/maps/` and reads the ground from it for its own matches. Docker: mount it,
  `docker run -v /path/to/maps:/app/maps -p 8080:8080 ...`.
- **Static host only (solo play):** upload `map200/` as `maps/map200/` beside `index.html`.
- **Tiles on another host:** set `window.SH_MAPS = 'https://files.example.com/maps'` in `index.html` before the game's script,
  or open the page with `?maps=https://files.example.com/maps`. That host must send `Access-Control-Allow-Origin`. A game
  server still needs its own copy on disk (only `land/`, `h5/`, `h6/`, `base.bin` and `manifest.json`, about 0.5 GB).
- The single-file offline edition opens from disk and cannot read the tiles, so it does not offer this map.
- Checks: `MAPS_DIR=/path/to/maps npx tsx scripts/big/tilecheck.ts`, `layoutcheck.ts`, `matchcheck.ts`, `streamcheck.mts`.
- Credits that must stay visible with the data are in its `manifest.json` and shown when the map is picked.
