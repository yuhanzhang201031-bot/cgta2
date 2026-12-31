# Steel Horizon

A browser-based 3D combined-arms combat game: jets, tanks, anti-tank missile carriers, a laser air-defence vehicle, frigates, destroyers, cruisers and battleships fighting on four large maps. It plays offline against AI, or online in rooms on a small authoritative Node server. The interface is available in English, Simplified Chinese and Japanese.

All code is original. Every model, texture and sound is generated procedurally at runtime, so there are no third-party art or audio assets to license. The runtime libraries are three.js (MIT) and ws (MIT), both bundled locally; the game loads nothing from a CDN.

## November 2026 update

The 2026-11-07 update implemented the handoff brief: all tanks rebuilt, F-22 two-dimensional nozzles, map fixes and
audits, a GPU leak fix on map change, a central missile catalogue with a penetration benchmark, mixed-nationality
aircraft loadouts and six special skin themes. `REBUILD_REPORT.md` records what was done and how it was verified,
with evidence; `asset-audit.json` lists every tank, ship, aircraft and map with its implementation and verification
state; `CHANGELOG.md` lists the changes and the new test tools.

## Quick start

You need Node.js 18 or newer (developed on Node 22).

```bash
npm install
npm run build      # typecheck, then build the client (dist/client) and the server (dist/server)
npm start          # serves the game and multiplayer on http://localhost:8080
```

Open http://localhost:8080 in Chrome, Edge, Firefox or Safari. A browser with WebGL 2 is required.

### Development mode

```bash
npm run dev:server   # multiplayer server with auto-reload on :8080
npm run dev          # Vite dev server on :5173; it proxies /ws and /api to :8080
```

Offline practice and the tutorial run entirely in the browser, so `npm run dev` alone is enough for them.

### Environment variables (server)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | HTTP and WebSocket port |
| `HOST` | `0.0.0.0` | Bind address |
| `STATIC_DIR` | `dist/client` | Folder served as the web client |
| `MAX_ROOMS` | `40` | Room limit for the server |
| `WS_DEFLATE_LEVEL` | `1` | Compression level for WebSocket messages (1 fastest to 9 smallest); `0` sends them uncompressed |

Endpoints: `/` (the game), `/ws` (WebSocket), `/health` (JSON status) and `/api/rooms` (public room list).

## Deploying to the internet

Nothing has been deployed. Pick one of these routes when you want a public server. The production server is a single Node process that serves both the static client and the WebSocket endpoint, so one host is enough.

**Any VPS (Ubuntu example)**

```bash
# on the server
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
git clone <your repo> steel-horizon && cd steel-horizon
npm ci && npm run build
PORT=8080 node dist/server/server.mjs      # use pm2 or a systemd unit to keep it running
```

Put it behind HTTPS so browsers allow `wss://`. Here is a Caddy example, which gets a certificate automatically:

```
game.example.com {
  reverse_proxy localhost:8080
}
```

With nginx, proxy `/` to `http://127.0.0.1:8080` and add these lines to the location block: `proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_read_timeout 120s;`.

**Docker (Render, Fly.io, Railway, Cloud Run and similar)**

```bash
docker build -t steel-horizon .
docker run -p 8080:8080 steel-horizon
```

On a platform service, point it at this repository's `Dockerfile` and expose port 8080. Each platform's WebSocket support must be enabled; Render, Fly.io and Railway allow it by default. Keep a single instance, because rooms live in that process's memory.

**Static client with a separate game server.** The client can be hosted anywhere static, such as GitHub Pages or Netlify (upload `dist/client`). Players then enter the game server's address (`wss://game.example.com`) in the *Server* field of the *Play online* screen.

Invites: a link such as `https://game.example.com/?room=ABCDE` opens the game and joins room ABCDE directly.

## How to play

From the main menu:

- **Play online:** connects to the server, lists public rooms, joins by five-letter code, or creates a room. In a new room you choose the map, mode (Air, Ground, Naval, Combined Arms), objective (Team Deathmatch or Capture Points), AI difficulty, team size, time of day (as the map, dawn, midday, dusk or a moonlit night), time limit and public visibility. AI bots fill empty slots.
- **Offline practice:** the same match rules running inside your browser. No server is needed.
- **Tutorial:** guided practice for tanks, aircraft or ships against easy AI.
- **Hangar:** browse all vehicles in 3D and pick your vehicle and loadout for each class. The respawn screen uses these picks.
- **Settings:** language, graphics presets (Low, Medium, High, Ultra) and individual options including effects quality, controls, camera and audio (master, engines, weapons, ambience and interface volumes).
- **Language:** the picker in the main menu, the settings screen and the in-battle menu switches between English, 简体中文 and 日本語 immediately, without restarting. The first visit follows the browser language; a manual choice is remembered.

### Ships

| Ship | Class | Notes |
|---|---|---|
| Iowa, Yamato | Battleship | Original ships |
| Bismarck, Richelieu, King George V, South Dakota | Battleship | Historical gun fits; any modern missile or CIWS added in the air-defence editor is labelled a fictional modernization loadout |
| HMS Vanguard, Littorio class | Battleship | Vanguard: eight 15-inch in four twin turrets, 5.25-inch dual-purpose; Littorio: nine 381 mm in triples, 152 mm and 90 mm mounts |
| Montana class, H-39 | Battleship | **Unbuilt designs** (tagged in the hangar, on the respawn screen and in the info header): Montana with twelve 16-inch guns in four triples, H-39 with eight 406 mm in four twins |
| Kirov | Battlecruiser | AK-130, P-700 Granit, S-300F Fort, torpedoes |
| Type 055 | Cruiser | |
| Arleigh Burke, Atago, Type 45 | Destroyer | Atago: Mk 45, SM-2, Type 90 SSM, torpedoes |
| FREMM | Frigate | 76 mm Super Rapid, Aster 15/30, Exocet, MU90 torpedoes |

Each ship has its own speed, turning, armour, hit points and weapon layout. Turret arcs are real: Richelieu's forward quad turrets cannot fire astern.

All ten battleships have rebuilt models: hull lines with flare, sheer and a raked stem; teak planking; armoured conning towers, layered bridges, raked funnels with caps, tripod or tower masts with directors and radars; main turrets with a barbette and individual barrels on their own trunnions; secondary and AA mounts on tubs; railings, ladders, boats, cranes, catapults, anchors and chains. Each barrel recoils on its own when it fires, turrets train and elevate within their limits, directors follow the guns, screws turn with speed, and shell hits leave scorched holes on the hull.

Iowa, Bismarck and Yamato have their own deck lines (sheer tables). Bismarck's and Yamato's freeboard comes from published hull depths: Bismarck 5.7 m amidships rising to 8.6 m at the stem, Yamato 8.57 m amidships with its wave-shaped deck dipping at No. 1 turret (see CHANGELOG for sources and which heights are estimates). Richelieu's long forecastle steps down to a lower quarterdeck (the step's height is an estimate), King George V has a rounded cruiser stern, and Yamato, South Dakota and Littorio have bulbous bows. The other deck lines (South Dakota, Vanguard, Littorio, Montana, H-39, King George V apart from its flat forecastle) are still the generic one.

Directors and radars turn without passing through anything (checked on all 16 ships at 48 bearings by `dev/sweepaudit-run.ts`):

- Each main-battery director stands where its rangefinder clears the bridge, towers, masts and AA platforms when trained abeam. On Bismarck and H-39 the foretop director now sits on the tower top, as on the real Bismarck, and the AA position (slot f1) moved to the block ahead of the tower. British directors carry a 15 ft (4.6 m) rangefinder.
- Conning towers that carry a director have a bare roof (no rangefinder hood or periscopes inside the director).
- Rails on the level a director stands on stop short of its sweep, and roof rails follow chamfered roof corners instead of overhanging them.
- Air-search radars turn on a column above the end of their mast pole (on Yamato, Bismarck and H-39, on the director's roof), so no pole or masthead light runs through a turning head. The US SK-2 dish now opens forward toward its feed and is carried ahead of its pedestal on a yoke.
- Navigation radars on the modern ships stand clear of masts, tower walls and platform rails, and Type 45's SATCOM domes moved out of the tower walls onto brackets.
- AA mounts standing on a platform or roof no longer get an extra solid column down to the deck, so the braced platform towers show their legs.

#### Gun mounts

Every main, secondary and dual-purpose battery has its own gun data (`gun` in `src/shared/vehicles.ts`): calibre, barrel length in calibres, spacing between barrels, turret radius, trunnion height and the gun-house plan. Turret houses are drawn per navy (US sloped faces with ear rangefinders, Japanese long rear overhang with a wide rangefinder, German flat faces with a hood, British and Italian shapes, the French quadruple turret with its paired guns behind a central bulkhead), barrels taper from the breech ring to the muzzle and sit in their own embrasures, and secondaries, dual-purpose mounts and light AA are visibly smaller classes of weapon. The simulation fires shells from the same muzzle positions the models draw.

All dimensions are **approximate**: they come from commonly published figures for each gun and turret (calibre and calibre length are standard values; spacing, turret radius and house size are estimated from plans and photographs), not from measured drawings.

| Ship | Main battery | Calibre / length | Barrel spacing | Secondary |
|---|---|---|---|---|
| Iowa | 3 × 3 16"/50 Mk 7 | 406 mm / 50 | 3.1 m | 5"/38 twins |
| Montana (unbuilt) | 4 × 3 16"/50 Mk 7 | 406 mm / 50 | 3.1 m | 5"/54 twins |
| South Dakota | 3 × 3 16"/45 Mk 6 | 406 mm / 45 | 2.85 m | 5"/38 twins |
| Yamato | 3 × 3 46 cm Type 94 | 460 mm / 45 | 3.05 m | 15.5 cm/60 triples |
| Bismarck | 4 × 2 38 cm SK C/34 | 380 mm / 52 | 3.6 m | 15 cm SK C/28 twins |
| H-39 (unbuilt) | 4 × 2 40.6 cm SK C/34 | 406 mm / 52 | 3.8 m | 15 cm SK C/28 twins |
| Richelieu | 2 × 4 380 mm/45 Mle 1935 | 380 mm / 45 | 1.95 m in each pair, pairs 4.9 m apart | 152 mm/55 triples |
| King George V | 2 × 4 + 1 × 2 14"/45 Mk VII | 356 mm / 45 | 2.35 m | 5.25"/50 twins |
| Vanguard | 4 × 2 15"/42 Mk I | 381 mm / 42 | 2.6 m | 5.25"/50 twins |
| Littorio | 3 × 3 381 mm/50 | 381 mm / 50 | 2.4 m | 152 mm/55 triples |
| Kirov | AK-130 twin | 130 mm / 70 | 1.0 m | |
| Arleigh Burke, Atago | Mk 45 Mod 4 | 127 mm / 62 | single | |
| Type 055 | H/PJ-38 | 130 mm / 70 | single | |
| Type 45 | 4.5" Mk 8 Mod 1 | 114 mm / 55 | single | |
| FREMM | 76 mm Super Rapid | 76 mm / 62 | single | |

The six modern warships (Arleigh Burke, Type 055, Type 45, Atago, Kirov, FREMM) were rebuilt in `src/client/render/models_modern.ts` with faceted stealth superstructures, each with its own radar arrays, masts, VLS cells, gun shields, CIWS, boats and helicopter deck.

### Aircraft

F-22, F-35A, F-15EX, F-16C, F/A-18E, F-14D, Typhoon, Rafale M, Gripen, Mirage 2000-5, Su-57, Su-35S, MiG-31BM, J-20, J-16, plus three added in this update: **J-10C** (canard delta, chin intake, quick and light), **Su-34** (side-by-side armoured two-seater, heavy bomb load, slow roll) and **F-4E Phantom II** (big two-seater, fast in a straight line with a heavy load, bleeds energy in turns). Each has its own model, handling, loadouts, skins and AI.

Jets show their compressor faces in the intakes (they spin with throttle), variable nozzles that open with afterburner, animated control surfaces, gear and canopy, and the F-14's swing wings. There are no rotors or propellers on jets.

In the 2026-10-07 second pass:

- Landing-gear legs, gear doors, weapon pylons and stabilator spindles are seated on the airframe surface actually built above or beside them (found with a ray test when the model is built), instead of on an estimate of the fuselage section that could leave them hanging in the air or buried in it. `dev/jetaudit-run.ts` finds no floating part on any of the 18 jets with the gear up or down.
- The afterburner plume uses denser, softer sprites, so from the side it reads as one continuous flame instead of a string of beads; the dry-power exhaust glow is dimmer, so it no longer looks lit when the afterburner is off.
- On High effects a heat haze trails each nozzle when the engine is at high power or in afterburner: the background seen through it ripples (two ripple layers, bent further in afterburner) and the ripples stream aft faster in afterburner. Each aircraft has its own haze material, so its shimmer follows its own engine. The haze bends a copy of the frame taken just before it is drawn (`src/client/render/haze.ts`), one framebuffer copy per frame; it no longer uses three.js transmission, which drew the whole opaque scene a second time.
- Wrecks lose their flames, heat haze and lit nozzle glow, and charring a wreck no longer adds new material copies to a cache that grew with every wreck.

### Supersonic flight

- **Why some jets could not pass Mach 1 before:** afterburner thrust was sized so that each jet would only just reach its listed top Mach at 5 km, so in practice it approached that speed asymptotically and never quite got there. Thrust also fell off with air density while transonic drag peaked, so at normal combat heights (about 1.5 km) the F-35A, F/A-18E and Su-34 levelled off around Mach 1.0 to 1.1, and any turn dropped them below Mach 1. On top of that, the server capped synced speed at 500 m/s, and acceleration was unrealistically fast (Mach 1 in about two seconds).
- **New propulsion model** (`src/shared/physics.ts`, shared by the server, offline play and bots):
  - Each jet has a static afterburner thrust-to-weight ratio (`tw` in `vehicles.ts`, scaled by `GAME_THRUST` = 1.5 for game pace) and a dry (military) thrust fraction (52 %, or 66 % for the F-22, which can supercruise).
  - Thrust varies with air density and Mach (dry and wet engines lapse differently). The afterburner replaces dry thrust instead of adding a fixed bonus.
  - Drag is calibrated per aircraft so that, with afterburner, the jet's level-flight equilibrium at 4 km is 6 % above its listed Mach. It therefore reaches its listed Mach in a finite time instead of only approaching it.
  - Induced drag in turns is about four times stronger than before (and grows further above Mach 0.85), so hard turns and climbs still bleed energy: in `scripts/energytest.ts` a 10 s maximum-rate turn from afterburner top speed at 4 km costs 17 to 37 % of the speed (7 % for the MiG-31, which is limited to 5 g), and a 10 s 30° climb from the same speed costs 8 to 16 %. Level flight also pays part of the 1 g induced drag (`LEVEL_INDUCED`), so flying slowly near the stall costs thrust as it does on a real wing.
  - Closing the throttle slows the jet down. An engine at idle still swallows air at flight speed, and its ram drag is larger than the idle thrust (`IDLE_DRAG`). Level at 500 m with the gear up, idle takes a jet from 250 m/s to 1.3 times its stall speed in 48 to 73 s (40 to 59 s with the gear down). Earlier in this update it took 136 to 239 s, because the new drag model had no drag from the idling engine and none from lift in level flight. A military-power take-off still reaches 50 m, within 340 to 760 m of runway (330 to 690 m before this change).
  - The air brake (Z held, or S kept held at idle) multiplies parasite drag by `AIR_BRAKE` (4), and the HUD shows AIR BRAKE OUT while it is out. With idle and the air brake, the same slow-down takes 24 to 36 s with the gear up and 17 to 26 s with it down, 44 to 51 % of the idle-only time (`scripts/airbraketest.ts`). It has most effect at high speed, where parasite drag dominates; near the stall, lift-dependent drag is most of the total, as on a real jet.
  - Turn rate is limited by the wing as well as the airframe: below corner speed a jet can only pull the load factor its lift allows, (speed / stall speed)² − 1 g, up to its structural limit (`gmax`). Before this, a slow jet could pull its full 9 g at take-off speed, and bots that did so after lift-off stalled into the ground.
  - The listed top speeds (`maxSpeed` = dry sea level, `abSpeed` = afterburner at 4 km) are now computed from the same model, so the vehicle data, physics, AI, the hangar card and the HUD agree. The hangar card shows the listed Mach with its speed at 4 km (for example "M1.80 · 2104 km/h" for the F-22).
  - A missile fired from a jet that is already faster than the missile's rated speed keeps its launch speed while the motor burns, instead of being slowed to the rated figure.
  - The AI strike drone has no Mach data, so it now gets its own subsonic model (thrust from its listed acceleration, drag sized for its 55 m/s top speed, a 2 g limit) instead of falling back to fighter values and reaching about 300 m/s. It holds 220 m over the highest ground below it and up to 12 s ahead, keeps its bank within about 50°, and has enough thrust to out-climb the alpine ridges.
  - Bot jets that get slow and nose-high now lower the nose toward the horizon to regain speed instead of hanging near the stall, and their terrain look-ahead samples the next 4 s of flight inside the map, so turning back at the map edge no longer hides a rising ridge.
- **Mach** is the true airspeed divided by the ISA speed of sound at the aircraft's altitude (340 m/s at sea level, 324 m/s at 4 km). The HUD shows Mach and turns amber above 1.
- **The server speed cap** now follows each jet's own afterburner top speed, so multiplayer jets are no longer clamped below Mach 1.5.
- **Engine visuals follow the real engine state:** the nozzle opens, the plume lengthens and the compressor spins with throttle; afterburner flames, shock diamonds, exhaust light and a refractive heat haze behind the nozzles (High effects, within 350 m) show only when the afterburner is actually lit. The sonic boom and the transonic condensation shell are driven by the aircraft's true Mach.
- A transonic condensation shell appears over the wing roots between about Mach 0.93 and 1.03 in the lower, moister air and is gone once the aircraft is properly supersonic.
- Sonic boom: when a supersonic aircraft's Mach cone sweeps over the camera you hear a short double crack and rumble; nothing is heard while you are still ahead of the cone, and you never hear your own boom from the cockpit.
- Sound depends on where you listen from: a muffled turbine in the cockpit, the full exhaust roar in the chase view, and other jets heard from outside with a Doppler pitch shift as they pass.
- The chase camera never dips into the ground or the sea.
- **Reaching the listed Mach takes room.** In afterburner every jet passes Mach 1 within 0.7 to 1.6 km (2 to 5 s) from Mach 0.9, or 1.5 to 2.9 km from Mach 0.75, at 1.5 km or 4 km. One map width (10 km) of straight flight at 4 km from Mach 0.9 brings it to Mach 1.19 (Su-34) to 1.59 (MiG-31BM). Its full listed Mach takes 20 to 35 km (42 to 76 s) of level flight at 4 km, or 14 to 30 km at the 6 km ceiling. The maps are about 10 km across, and a jet at Mach 1.6 needs about 6 g to turn round inside one, which costs much of its speed, so in a match the listed Mach is rarely reached. Making it reachable in one map width would need about 1.3 g of spare thrust near top speed. That would also let jets accelerate in a 30° climb, so it was not done. `scripts/machtest.ts` and `dev/machcheck.ts` fly long straight runs; the browser check moves the jet back 8 km at the map edge to do so.

### Battleship gunnery

- Every shell leaves its own barrel's muzzle along the barrel, and the barrel recoils. Big guns throw a brief flash and a cloud of cordite smoke that drifts and expands.
- Shells fly a real ballistic path with drag; at long range a heavy shell is in the air for tens of seconds. Their trails are thin streaks, not glowing balls.
- The reticle is where you want to hit. The **fall-of-shot** marker (diamond) is where the laid guns would land right now, flown through the same shell simulation the server uses, with one tick per mount and the time of flight. A reload arc shows the battery's readiness.
- Turrets traverse and elevate at their own rates within their arcs and limits; reloads are per mount.
- AP penetrates, ricochets or fails against belt and deck armour; HE bursts on contact. Splashes and water columns, hull hits, deck hits, superstructure hits and terrain or building impacts each look different, and what you see matches the damage result (a penetration, a ricochet with a deflected tracer, or a non-penetration).
- Distant guns are heard late (speed of sound) and fainter.

### Naval weapons and air defence

Weapons are grouped (main battery, secondaries, guns, anti-ship missiles, SAMs, CIWS, AA, torpedoes). Each group is a button along the bottom of the HUD showing ammunition, reload, cooldown and heat, and its state: ready, reloading, out of arc, out of range, no lock, overheated, empty. Select a group and fire it, or fire a salvo of every compatible group. Air defence runs automatically by default with a selectable priority (balanced, missiles first or aircraft first), or can be switched to manual.

**Air-defence editor** (Hangar, ship selected, *Air defence* button): each ship has fixed slots (small, medium, VLS) and a power budget. Six systems are available: Phalanx-style 20 mm, Goalkeeper-style 30 mm and Type 1130-style 30 mm CIWS guns, SeaRAM-style short-range missiles, an ESSM-style medium SAM in VLS cells and a 150 kW-class laser. Each ship also keeps its fixed period AA guns. The editor shows compatibility, statistics and presets, the 3D mounts on the ship change as you edit, and the loadout is saved per ship. The server validates every loadout before spawning, so all players see the same mounts.

In battle, pick a vehicle on the deploy screen. Aircraft can start in the air or on the runway. Tickets drop when your team loses vehicles and while the enemy holds more capture points. The match ends when a team runs out of tickets or time, and a new round starts after the results screen.

### Missile salvos and penetration

Strike missiles now come in salvos and carry penetration aids, so a well-timed salvo reliably gets part of its missiles through even a strongly defended ship, while a single missile is still usually shot down.

- **Salvos.** One trigger pull ripples a salvo out of the launcher, one round every 0.28 s. Ship anti-ship launchers carry twice their old magazine and ready rounds and fire 2 to 6 per pull (Harpoon and YJ-18 4, P-700 6). Jets carry three times their old anti-ship load and fire all of it in one pull (for example the F/A-18E carries 6 Harpoons and the Rafale 6 Exocets); air-to-ground missiles are doubled (up to 6) and fire two per pull. ATGM carriers carry more missiles, and Kornet and Spike fire pairs. The hangar lists the salvo size next to each launcher.
- **Penetration aids** (anti-ship missiles; air-to-ground missiles get weaker versions):
  - *Terminal sprint*: inside 3 km of the target (4.5 km for air-launched missiles) the missile accelerates to 1.5 times its cruise speed, even after the cruise motor has burnt out.
  - *Terminal weave*: a sideways (and slightly vertical) snaking run of about 26 m that fades out in the last few hundred metres so the missile still hits.
  - *Sea skimming*: missiles dive to about 9 m after launch, follow the terrain a second or two ahead, and stay under the defender's radar horizon until they are about 5 km out.
  - *Onboard jamming*: lowers the chance that CIWS rounds, interceptors and lasers kill the missile.
  - *Hardening*: anti-ship missiles take a little more damage before they break up.
- **What the defence can still do.** Interceptors now roll a kill chance on proximity instead of always killing (about 0.6 against a cruising anti-ship missile, half that once it weaves; interceptors against aircraft are unchanged). A CIWS mount needs 0.7 s to settle on each new target. Each missile-defence mount can guide only three interceptors at a time. Many missiles inbound at once split the ship's fire-control radars (interceptor kill chance down to 70%). A lone missile is still almost always stopped. Big salvos, several launchers firing together and fast missiles are what get through.

Measured with `scripts/penetrationtest.ts` (3 seeds per matchup, defenders with their default air-defence fit and kept afloat so every missile meets the same defence): every matchup got at least 29% of its missiles through, from 29% (YJ-18 against an Atago with two VLS SAM systems) up to 90% (40 P-700s against a Type 45), and 59% overall. 0 of 18 lone missiles got through.

### Tanks

All tanks were rebuilt with a new running gear and gun: dual dished, ribbed or spoked road wheels, toothed drive sprockets, idlers, return rollers, trailing arms and bump stops. Individual track links are animated along the real track path, including the sag of the upper run, and move with each side's speed (the tracks counter-rotate when the tank pivots). The far detail level keeps a simple belt. Gun barrels are lathe-turned with the right taper, fume extractor, thermal sleeve bands, muzzle reference sensor and an open bore. The mantlet has a bellows cover, and side skirts and mudguards were refitted to the new track height.

### Roads

Roads are draped onto the terrain on every map. Each road is a ribbon that follows the terrain surface, both on the CPU and in the vertex shader, which reads the terrain's height and level-of-detail textures so a road stays on the ground the player sees at any distance. Road ends near bridges and tunnels are pinned to the deck or portal height with a grade limit, and cut and fill banks blend the slope into the hillside. Bridges are sloped from bank to bank. Buildings left floating by road works are settled onto the ground. The Pacific coast tracks to the harbour now run along the hillside and stop at the shore, instead of crossing the bay on a causeway.

The terrain is a mesh of flat 20 m triangles, so it only bends along its grid lines and diagonals. A road ribbon is also cut along every one of those folds it crosses where the ground bends by more than 3% (`foldRibbon` in `src/shared/roadmesh.ts`), so it lies on the ground between its own vertices too; before that, a ribbon triangle spanning a sharp fold stayed straight and could sit well above or below the ground. The road into the Alpine tunnel's west portal turns onto the tunnel's line on a 24 m radius and meets the arch head-on, on a flat apron in front of the portal (it used to arrive from the side at right angles, its outer edge climbing the portal face).

`scripts/roadcheck.ts` measures every road sample against the terrain. On all four maps no road sample is more than 0.19 m above or 0.14 m below the ground (the road surface itself sits 0.1 m up). Before the fold cuts (pass 27), Alpine had 1.01% of samples more than 0.3 m above the ground, up to 1.79 m, and roads buried up to 2.99 m; earlier still, roads floated up to 11.7 m on Pacific and 116 m at the Alpine tunnel exit, and some bridge ends had 18 to 23 m steps. The fold cuts roughly double the Alpine road mesh (43,000 to 83,000 triangles) and add 2 to 13% on the other maps.

### Aiming

- The reticle in the centre is where you want to hit. The **gun marker** (circle) is where the gun will actually hit right now: the shell's real path from the muzzle, with drop and flight time, until it meets the ground, a building or a vehicle. Shells always go where the gun points, never automatically to the reticle.
- While the marker and reticle differ, a dashed line joins them and a label says why: **TURRET TRAVERSING**, **GUN ELEVATION LIMIT** (the gun cannot depress or elevate that far at this bearing, for example over the rear deck), **OUTSIDE FIRING ARC** (ships: no mount bears), **LINE OF FIRE BLOCKED** (terrain or a building is in the way) and **OUT OF RANGE**.
- Tank guns are two-axis stabilised: the barrel holds its direction while the hull pitches, rolls and turns, and the turret then traverses at its normal rate.
- Ships show a tick for every mount of the selected group that bears on the target, coloured by whether it is laid.

### Ship cameras

- **Chase view** (default): the camera looks over the ship from behind a point raised above its own superstructure, so the centre of the screen (the aim point) always passes above the masts and turrets and the horizon stays in view. Distance and height are worked out from each ship's measured length, beam and superstructure height, and from the screen shape: on a narrow screen (a phone in landscape, a 4:3 tablet) or when you look across the beam the camera backs off until the whole hull fits.
- **Elevated chase view** (V): higher and a little further back, for seeing the water round you. Switching between the two chase views glides smoothly, and opening or closing the gun sight blends position and field of view over about a third of a second instead of cutting.
- **Gun sight** (right mouse or Shift, ZOOM on touch): the sight sits just outboard of the hull on the side you are looking, at about bridge height, so your own ship is never in front of it, whichever way you aim, including dead astern.
- **The camera turns on its own.** Mouse or drag moves only the view; the ship steers only with A / D or the rudder buttons.
- **The camera stays out of the ship.** It is never placed inside the hull's length and beam below the top of the superstructure, and it never dips below the sea.
- **Selective fading:** if a mast, radar, funnel or raised barrel of your own ship still crosses the aiming circle (or the gun marker), only the pixels of that part inside the circle are dithered out (to about 18% opacity), so the target behind it stays visible. The rest of the ship is drawn normally, nothing is hidden or simplified, and fading is off in the gun sight.

### Paint schemes

Every tank, ATGM carrier and ship has at least three paint schemes besides its factory finish (tanks: desert or woodland, winter whitewash, urban digital, veteran; WWII ships: dazzle, navy blue, weathered; modern ships: splinter, low-visibility, weathered). Pick one in the hangar or on the respawn screen; the 3D preview shows it before you deploy. The choice is saved per vehicle, other players see it, and bots use them too. Schemes are cosmetic only: armour, speed, weapons and your saved loadout do not change.

## Controls

### Keyboard and mouse

| Action | All vehicles |
|---|---|
| Aim / look | Mouse (click the game to capture the pointer) |
| Primary weapon | Left mouse |
| Secondary (selected) weapon | Space |
| Cycle secondary weapon | R |
| Lock target (missiles, laser) | T |
| Camera mode | V |
| Free look | C (hold) |
| Scoreboard | Tab (hold) |
| Big map | M |
| Chat | Enter |
| Help overlay | H |
| Menu | Esc |
| Fullscreen | F11 or the menu button |

| Aircraft | |
|---|---|
| Throttle | W / S, or the mouse wheel |
| Afterburner | Shift (hold) or B (toggle), at full throttle |
| Steering | Mouse aim: the aircraft flies toward the circle |
| Roll / pitch / yaw override | A / D, Up / Down arrows, Q / E |
| Guns | Left mouse |
| Missiles and bombs | Right mouse or Space; select with 1–5 or R |
| Flares and chaff | F |
| Landing gear | G |
| Air brake | Z (hold), or keep S held once the throttle is at idle; BRAKE button on touch screens |
| Repair and rearm | Land on your runway and stop inside the blue circle |

| Ground vehicles | |
|---|---|
| Drive | W A S D |
| Gunner sight | Right mouse or Shift (hold) |
| Shell type | 1 APFSDS / AP, 2 HEAT or HESH, 3 HE |
| Fire ATGM / secondary | Space |
| Smoke | F |
| Repair (stand still) | X |
| Rearm | Stop inside a friendly supply circle |
| Laser vehicle | Hold left mouse on aircraft or missiles; watch the heat and power bars |

| Ships | |
|---|---|
| Engine telegraph | W / S (Astern, Stop, 1/4, 1/2, 3/4, Full) |
| Rudder | A / D |
| Binoculars | Right mouse or Shift (hold); speed and rudder keep working while zoomed; wheel or + / − for magnification |
| Select weapon group | 1–9, or click the group button |
| Fire selected group | Left mouse |
| Salvo (all compatible groups) | Space |
| Lock target | T |
| AP / HE | Z |
| Automatic air defence on/off | Q |
| Air-defence priority | E |
| Smoke | F |
| Damage control | X |

### Touch (phones and tablets, landscape)

There is no on-screen joystick; movement uses buttons.

- **Speed:** REV, STOP, ½ and FULL buttons (aircraft: IDLE, 50%, MIL, AB). The highlighted setting stays until you pick another.
- **Steering:** hold ◀ or ▶ to turn and release to go straight (aircraft: ▲ ▼ pitch and ⟲ ⟳ roll). Sliding a finger from ◀ to ▶ (or FIRE to ALT/SALVO) hands it over; sliding it off onto open screen releases the button. Releasing steering never changes the selected speed.
- **Nothing stays held:** every finger is tracked on its own. Held buttons are released when that finger lifts or is cancelled, when the browser loses a finger's release event (checked against the fingers still on the screen), when the page loses focus or goes to the background, when the phone rotates, and when a menu opens, you respawn, switch vehicle or leave the match. Keyboard keys and mouse buttons are released the same way, including a key let go while typing in chat.
- **Aim:** drag anywhere on the open screen with another finger. Steering, aiming, zoom and firing work at the same time, and the steering and speed buttons keep working with the scope open.
- **Ships:** tap a weapon group along the bottom, then FIRE; SALVO fires every compatible group. AUTO and the priority button control air defence. ZOOM opens binoculars and + / − change magnification.
- **Other buttons:** LOCK, SMOKE or FLARE, REPAIR, AMMO, GEAR, CAM, plus menu, scoreboard and map at the top left.
- Use the **Fullscreen** button in the main menu. The game asks you to rotate to landscape if you hold the device upright.

### Bot routes

Bot tanks, ATGM carriers and air-defence vehicles plan their drive instead of heading straight for the objective
(`src/shared/nav.ts`). The map is divided into 8 m cells; a cell is closed if a hull would touch a building or a
large boulder there, or if it is deep water or off the map, and cells close to walls cost more so routes keep to the
middle of streets. Tunnels count as passable at their floor height, and bridge decks at deck height. An A* search
finds the route, charging for climbing the way the driving model slows a tank on a grade (too steep to climb is
closed), and the route is then pulled straight wherever the line has room. A bot plans again when its objective
moves, when it strays more than 40 m from the route, after it has been stuck, and every 15 s; a match runs at most
one search per tick, and a later search to the same capture point stops when it meets an earlier route there.

Before this, bots drove straight at the objective and wedged against town buildings: on Coastal Metropolis one side's
tanks got no further than a median 630 m from their spawn and no point was captured in 4 minutes. In the same fixed-seed
battles (`scripts/navtest.ts`) the bots that lived two minutes now get a median 1.8 to 3.7 km from their spawn on
every map (before: 0.6 km for one side on Metro and Alpine), and Metro went from no points captured to three.
Searches cost 0.7 to 1.4 ms per second of play; the slowest single search in those battles took 27 ms (a long route
on Alpine early in the match, before the grid cells along it were worked out).

Bot ships use the same search on a second layer of the grid: a cell is open when the water under a hull-sized circle
round it (45 m) is at least 12 m deep, with no pier, and cells within 160 m of shallows cost more, so routes keep off
coasts. In a Capture Points naval battle every bot ship makes for the sea point while it is not held by its team (the
guns keep firing on the way) and circles inside it while capturing. Sea capture zones now have an 800 m radius
(they were 420 to 450 m, under twice the length of a battleship). Ships can no longer spawn past the map edge; the
edge now stops a ship only from going further out. On Desert, Alpine and Metro the sea point was 0.8 to 1.8 km nearer
Red's fleet by sea; it now sits where both fleets have the same distance (4.5 to 4.7 km). In fixed-seed 10-minute
naval battles bot ships spent about 2% of the time stopped, against 7 to 27% before (on Metro three ships spawned past
the edge and never moved), and no ship had reached the sea point before; in the 15-minute battles of
`scripts/shipbots.ts` (three seeds, four maps each) ships reach it in 6 to 9 and take it in 5 to 7 of the 12
battles over the last two passes; how often depends a lot on the fighting on the way, from none to all four maps on a
single seed.

### Air capture

In an Air battle with Capture Points, a zone counts aircraft flying under 600 m above the ground. A jet's tightest
turn at combat speed is over a kilometre across, so air zones are widened to at least 700 m radius (the nearest two
zones on any map are 1.57 km apart), and the rings, walls and map circles are drawn at that size. Half of each team's
bot jets work the zones while any is not held: they ignore aircraft that are not close in front of them, come down to
about 300 m on the way in, and fly straight passes through the middle at about 200 m/s, turning back for the next
pass. The other half fly cover and hunt. Bot jets low down never reverse with a split-S (rolling inverted and
pulling through drops well over a kilometre at that speed); a goal behind becomes a level turn to the side that keeps
the jet further inside the map, jets turn back from the edge one turn radius ahead of it, and a jet upside down or
nose-low near the ground rolls its wings level before pulling. In fixed-seed 15-minute bot battles
(`scripts/aircap.ts`) zones changed hands 46 to 59 times per map, against 0 to 2 before, and crashes or flying off
the map went from 11 to 23% of losses to 1 to 5%.

### Bot jets in a dogfight

Bot jets fly with the same autopilot the player's mouse aim uses, which pulls as hard as it can toward the target.
Below corner speed that only bleeds speed, and bots used to spend about half of an air battle circling at under twice
their stall speed. They now pull no harder than the load they can hold in afterburner without slowing
(`sustainedLoad` in `physics.ts`, computed from the flight model's own thrust and drag), and less than that well
below corner speed so they gain speed, unless a shot is lining up, a missile is coming, the ground or the map edge is
close, or the jet is inverted or steeply nose-up or down. In fixed-seed 10-minute bot air battles the median speed
went from 106-111 m/s to 145-173 m/s, and time under twice stall speed from about half to 11-16%, with about the
same number of losses and no more crashes (`scripts/airfight.ts`).

Each base has a fixed laser air-defence site whose beam reaches 3.3 km (slant range, so height counts); on Pacific
the two beams cover the middle of the map up to about 2.2 km high. Bot jets used to chase targets into the enemy
base's beam, and lasers took about a quarter of all bot jet losses (up to 47% on one map). Bots now leave aircraft
inside an enemy beam's reach alone, turn away within 600 m of it (or climb over it when fast and near its edge),
patrol near the middle of the map rather than over the enemy base, and in air capture take zones outside the beams
first. A jet attacking the emitter, or working a zone it covers, still goes in. Over three seeds on all four maps,
lasers took 7% of bot jet losses instead of 23%; other losses (mostly missiles and guns) fell by about a fifth,
since enemies are left alone while they climb out from their base.

## Project layout

```
src/shared/     simulation shared by server and browser
  world.ts        terrain grid, buildings, roads, bridges, tunnels, ray casts
  maps.ts         Pacific Island, Desert Frontier, Alpine Coast, Coastal Metropolis
  vehicles.ts     all vehicles, weapons, shells, missiles, armour
  physics.ts      flight, ground and ship movement models
  combat.ts       hit detection, armour, penetration, ricochet, module damage
  match.ts        authoritative match: weapons, missiles, lasers, CIWS, captures, tickets, repairs
  ai.ts           bot pilots, drivers and captains
  nav.ts          route finding for ground bots (8 m grid, A*)
  room.ts         room wrapper used by both the server and offline mode
src/server/     Node HTTP and WebSocket server
src/client/     browser client
  game.ts         local control, interpolation, cameras, aiming, effects from events
  hud.ts          HUD, minimap, markers and sights
  ui.ts           menus, hangar, server browser, settings, respawn and results
  render/         sky, terrain, water, environment, procedural models, effects
scripts/        headless tests (simulation and network)
dev/            headless-browser test drivers and a model viewer
```

### Networking model

- The server runs the match at 40 Hz and sends snapshots at 20 Hz.
- Messages are compressed (WebSocket permessage-deflate, which every browser offers). In a 12 v 12 combined battle one player's connection carried 27 KB/s, 28% of the 96 KB/s of updates (`scripts/netbytes.ts`). The built client's scripts and styles are sent as brotli or gzip copies made at build time (`scripts/precompress.mjs`): 0.41 MB on the first visit instead of 1.63 MB (`scripts/staticbytes.ts`).
- Each player's client simulates its own vehicle's movement and sends its state at 20 Hz. The server rejects impossible speeds and teleports.
- Weapons, ballistics, damage, ammunition, locks, missiles, captures, tickets and respawns are decided only by the server.
- Other vehicles are interpolated about 110 ms behind the server.
- A dropped connection reconnects automatically with a session token. Within 90 seconds you resume the same player and vehicle. The client gives a connection up after 8 s of running time with nothing from the server (a server that stopped answering was noticed after 8.4 s in `dev/stallcheck.ts`) and opens a new one straight away; time the page was blocked or throttled in a background tab does not count, so a long frame does not drop a healthy connection.

## Graphics and sound

- Animated parts: aircraft elevators, ailerons and rudders follow the controls; tank turrets and ship mounts traverse and elevate, guns recoil when they fire, radars rotate, propellers spin.
- Models: tanks have textured track belts that run with the vehicle (the inner track slows in a turn), separate road wheels on trailing arms, drive sprockets and idlers, return rollers, armoured or rubber skirts, layered hulls with glacis, sponsons, engine decks and stowage, turrets with composite or ERA armour, cupolas, sights and bustle racks, and barrels with thermal sleeves, evacuators and muzzle sensors that recoil inside a fixed mantlet. Ships have raked stems, bow flare, bulbous bows on modern hulls and cruiser sterns on WWII hulls, guard rails, portholes, plating seams, anchor chains, blast bags, rangefinder hoods, funnel caps and smoke pipes, and bedspring or reflector search radars.
- Ground: grass tufts stand on grass and forest ground near the camera (Medium and High effects), and the terrain gets finer detail close up.
- Light: the sun and the sky light are balanced so that sand, earth and grass keep their colours and shadows read; rooms can be set to dawn, midday, dusk or night. At night a moon lights the map, the sky has stars, windows and street lamps are lit, runways have edge lights, aircraft and ships show navigation lights, and fire, tracers and explosions light up the dark.
- Weathering: paint picks up mud low on hulls, dust on upper faces, rust streaks and chipped edges according to the paint scheme; running gear and metal parts get dirty with it.
- Shader warm-up: while the spawn screen is up, the game prepares the shaders of every vehicle type the battle can field, the map's own objects, missiles, shell holes and vapour cones, so the first sight of a jet, a ship or a missile no longer stalls the game while its shader compiles. Spawning early is fine; the warm-up stops where it is.
- Detail levels: tanks drop bolts, individual wheels, tools and antennas for a simpler set beyond about 120 m (Low effects), 220 m (Medium) or 380 m (High), scaled by zoom. Ships carry a detail layer (boats, cranes, catapults, rails, ladders, AA mounts, portholes, fittings) that is hidden at range; the range shrinks with the *Effects* setting (about 1.2 km on Low, 2.5 km on Medium, 4.5 km on High) and grows with the gun-sight magnification. Aircraft drop to a simple hull sooner. Shadows, reflections, particle budget and render scale also follow the preset. Low and Medium effects also thin out smoke, sparks and debris, slow distant damage smoke and drop dynamic explosion lights.
- Sound is synthesised with Web Audio. Every source is positioned: volume falls with distance, it is panned left and right relative to the camera, distant shots arrive late (speed of sound) and lose high frequencies, and big guns far away become a low rumble. Each weapon type has its own sound (calibre-dependent guns, CIWS by system, missile launches by type, torpedoes). Engines, weapons, ambience (sea and wind) and interface have separate volume sliders. Engines dip for a moment while your own gun fires, and your own big guns dip everyone else's fire, so your shots cut through; a gentle compressor and a limiter keep the mix from clipping. Audio unlocks on the first tap, click or key press and resumes when a phone returns to the page.

## Tests

```bash
npm run test:sim                      # runs AI-only battles on every map, checks for NaN and errors
npm start & npm run test:net -- ws://localhost:8080/ws    # two scripted WebSocket clients
npm run test:mp -- <shots-dir> http://localhost:8080/     # two headless browsers in one room
npx tsx scripts/navaltest.ts          # naval weapon groups, arcs, locks, air defence, loadout validation
npx tsx scripts/newships.ts           # the seven added ships: firing, missiles, torpedoes, AD, repair, respawn, AI
npx tsx scripts/i18ncheck.ts          # every used text id exists in all three languages
npx tsx dev/naval.ts <shots-dir>      # browser: AD editor, zoom while moving, desktop and phone ship controls
npx tsx dev/i18n.ts <shots-dir>       # browser: language picker, detection, live switching, CJK layout
npx tsx dev/visual.ts <shots-dir>     # browser: ship detail LOD, recoil, control surfaces, effects levels, audio
npx tsx dev/inputcheck.ts <shots-dir> # browser: held touch/mouse/keyboard controls, aiming while moving
npx tsx dev/skincheck.ts <shots-dir>  # browser: paint-scheme picker, saving, preview, scheme worn in battle
npx tsx scripts/gunnerytest.ts        # every battleship: laid guns land on a 14 km aim point, elevations inside mount limits
npx tsx dev/bbshot.ts <shots-dir> iowa   # browser: battleship close-ups at sea, a full salvo, recoil, smoke and hits on a target
npx tsx scripts/machtest.ts            # every jet in sustained level flight at 300, 2000 and 4000 m: Mach reached with and without afterburner, time to Mach 1 and to its listed Mach
ALT=4000 npx tsx dev/machcheck.ts f22 80   # browser: the real game, W + B held, level flight, reports speed, Mach, throttle and afterburner
NOAB=1 IDLE=1 ALT=500 npx tsx dev/machcheck.ts f22 25   # browser: military power, then S held to idle; times the slow-down from 250 m/s to 1.3x stall
npx tsx dev/mpjet.ts f22 http://localhost:8080/ <shots-dir>   # browser: two clients in one online room (no bots); one flies level at 4 km in afterburner across the map, the other reads that jet from its own snapshots
npx tsx dev/jetaudit-run.ts [ids]     # browser: floating and one-sided parts of every jet (gear up and down) and ship model
npx tsx dev/sweepaudit-run.ts [ids]   # browser: fixed structure inside a ship's turning directors and radars at any of 48 bearings
npx tsx scripts/airbraketest.ts        # time to slow from 250 m/s to approach speed at 500 m, idle with and without the air brake
npx tsx scripts/energytest.ts          # speed lost by representative jets in a 10 s maximum-rate turn and a 10 s 30° climb from top speed
npx tsx scripts/airsynctest.ts         # supersonic jets through the server: synced speed, Mach and afterburner match the client; missiles keep launch speed
npx tsx scripts/airbottest.ts [map]    # every jet flown by the AI from the airfield and from an air spawn: no crashes, stalls or sea strikes; drone loiters
npx tsx dev/jishot.ts <shots-dir> f22,su34   # side, top, front, rear, intake, cockpit, underside and afterburner views of a jet
npx tsx dev/airshot.ts <shots-dir> j10c,su34,f4e   # browser: hangar, runway, flight, afterburner, cockpit, Mach 1+, sonic boom, vapour
npx tsx dev/shipcam.ts <shots-dir> montana,yamato [WxH]   # browser: ship cameras (rear, side, elevated, sight fore and aft, turning, firing), blocked share of the aim area, camera-in-hull and steering checks
npx tsx dev/muzzlecheck.ts iowa,kgv   # browser: every drawn barrel's muzzle against the simulation's firing point at several bearings and elevations
npx tsx dev/sishot.ts <shots-dir> iowa,richelieu   # profile, plan and gun close-ups of a ship (dev/shipinspect.html)
npx tsx dev/fadeshot.ts <shots-dir> type45 -0.3   # own-ship fade on and off around the aiming circle
npx tsx scripts/penetrationtest.ts [--quick] [--assert]   # missile salvos against defended ships and from jets: launched, intercepted, hits and share through; lone missiles
npx tsx scripts/roadcheck.ts [--legacy]   # every road sample against the terrain: share floating over 0.3 m and 1 m, worst float and burial per map
npx tsx dev/roadshot.ts <shots-dir> road http://localhost:8080/   # browser: fixed world cameras on road ends, bridge ramps and tunnel portals
npx tsx scripts/collisiontest.ts      # tank ground contact on slopes, obstacles, vehicle-vehicle, spawns
npx tsx scripts/navtest.ts [secs]     # bot routes: spawn to every capture point on every map; bots leave their spawn in a ground battle
npx tsx scripts/shipbots.ts [secs]    # bot ships in naval capture battles (three seeds side by side; SEED=n for one): time stopped, sea routes from every naval spawn, sea point taken
npx tsx scripts/aircap.ts [secs] [maps] # bot jets in air capture battles: zones change hands, crashes under a third of losses
npx tsx scripts/airfight.ts [secs] [maps] # bot jets in air battles: time under twice stall speed, losses by cause (SEED=n for another seed)
npx tsx dev/navmap.ts metro 0 -3500 -1700 1000 600 out.ppm   # picture of the route grid and one team's routes to each capture point
npx tsx dev/stuckprobe.ts metro 300   # per bot: distance driven, distance from spawn, seconds standing still
npx tsx dev/botwatch.ts <shots-dir> metro 90   # browser: offline ground battle; how far each bot tank got, and a photo of the furthest
OWN=1 npx tsx dev/audiocheck.ts <out-dir> tank,jet,ship   # browser, Vite dev server (it hooks src/client/audio.ts): records the sound of scripted tank, jet and ship scenes; loudness, peaks, compression, own shots above the rest
npx vite --port 5199 & open http://localhost:5199/dev/models.html?ids=m1a2,iowa&skins=1   # model + skin viewer
```

The `dev/` browser tests expect the Vite dev server on http://localhost:5199/ (`npx vite --port 5199`) unless a URL is passed.

The browser tests need a Chromium binary at `/opt/pw-browsers/chromium`; edit the path in `dev/*.ts` for your machine.

## What was verified

These checks ran in a Linux container using headless Chromium with a software (SwiftShader) WebGL renderer:

- `npm run build` succeeds: the typecheck is clean, then the client and server bundles build.
- Offline practice runs with no page errors in a tank, a jet (F-22, in the air) and a destroyer: deploying, driving or flying, firing, HUD and minimap, AI opponents.
- Two browser clients on the production server: one creates a room, the other sees it in the public list and joins with the code. Both deploy, and each sees the other's tank, with the driving tank's position matching on the other client. After its socket is closed, the second client reconnects as the same player in the same vehicle.
- The scripted WebSocket test passes the same checks without a browser. Snapshots were about 1.3 KB for 9 entities.
- AI-only simulations on all four maps finish without errors. They produce kills from guns, missiles, fire and crashes, and penetrations, ricochets and non-penetrations.
- A phone-sized landscape viewport with touch emulation shows the touch controls and a phone HUD layout.

Checks for the naval, language, ship and graphics/sound update (2026-10-06):

- `scripts/navaltest.ts`: weapon groups for every ship; loadout validation rejects wrong slot sizes, unknown systems, a second laser and malformed data; each AD system intercepts missiles; automatic defence off holds fire; torpedoes hit and respect tube arcs; out-of-range feedback.
- `scripts/newships.ts` (53 checks): all seven new ships have valid default loadouts and distinct handling; every main battery hits at 7 km; Richelieu's forward turrets are blocked astern; Kirov, Atago and FREMM missiles and torpedoes hit; Kirov, FREMM and a modernised Bismarck intercept incoming missiles; damage control, sinking and respawn; bots choose every new ship and a 120 s bot battle runs.
- `dev/naval.ts` (browser): AD editor slots, compatibility, refusal reasons, 3D preview and server acceptance; one HUD button per weapon group; telegraph, rudder and magnification keep working while zoomed; number keys, R, Q and E; firing feedback. On a phone viewport for ships, tanks and jets: no joystick, no overlapping controls, 40 px touch targets, steering plus aiming plus firing at once, touch cancel and loss of focus release steering, ZOOM toggles.
- `dev/i18n.ts` (browser): a Chinese browser starts in Chinese; the menu, settings and in-battle pickers switch language live in the same match; the choice survives a reload; no raw text ids and no clipped buttons in the Japanese and Chinese menus, hangar, AD editor, respawn screen and HUD. `scripts/i18ncheck.ts`: every text id used in code exists in all three languages.
- `dev/visual.ts` (browser): ship detail group shown up close and hidden at range on Low effects; a turret recoils on firing and returns; aircraft ailerons deflect in opposite directions and rudders move with yaw; effects level changes particle density live; the audio context runs after a click with no page errors during a 12 s battle.
- Production build with two browser clients and the scripted WebSocket test passed again after these changes.

Checks for the controls, aiming, collision, model and paint-scheme update (2026-10-06, second pass):

- `dev/inputcheck.ts` (browser, phone viewport with emulated multi-touch, plus desktop): 23 checks pass. Steering and fire stop on finger lift; the speed setting survives releasing the steering; sliding a finger off a button releases it and sliding onto a neighbouring button hands over; touchcancel releases; a missing pointerup is reconciled from the live touch list; three fingers lifted one at a time each release only their own control; opening a menu, rotating the device, hiding the tab and switching vehicle all clear held input; steering works with the scope open. On desktop, window blur, releasing the mouse button outside the page, and releasing W while typing in chat all release the control.
- `dev/inputcheck.ts` aim section (browser, 12 attempts while the tank drives and turns with the view tracking a ground point): every shell passed within 1.5 mrad of range (at least 1 m) of the gun marker shown at the moment it fired, including shots fired while the turret was still traversing; measured misses 0.01 to 1.3 m at 114 to 2,600 m. Shells that skim the crest the marker sits on can land far beyond it while passing within a metre of it; the check measures the miss where the marker is. The gun laid on 7 to 11 of 12 attempts, and every shot fired with the sight reporting laid passed within 0.3 m of the point under the reticle at 250 to 570 m in the final run (within 0.9 m at 2.9 km in the run before). Nothing snaps shots to the screen centre. The "laid" tolerance is now 2 mrad (was 4) after a run showed a 12 m miss at 3.4 km while the sight reported laid.
- `dev/skincheck.ts` (browser): the hangar shows five schemes for the M1A2; picking one saves it for that vehicle only, rebuilds the 3D preview, survives a reload, is preselected on the respawn screen, and the deployed tank wears it on both the server entity and the rendered model.
- `scripts/collisiontest.ts`: about 155,000 driving steps per map on all four maps, many on slopes over 8.5 degrees and driven into 40 boulders and 40 buildings each; worst sink below terrain 0.000 m and worst overlap with obstacles 0.000 m. Vehicles rammed head-on, side-on and from behind overlap at most 0.112 m (capsule tolerance 0.30 m). 96 ground spawn points, none inside terrain, objects or vehicles. The gun respects the rear-deck depression limit.
- `scripts/nettest.ts`: paint schemes sync between players (B sees A in Winter; an invalid scheme id falls back to Factory).
- `npm run build`, `navaltest`, `newships`, `i18ncheck`, `mapcheck`, the two-client browser test, `dev/naval.ts`, `dev/i18n.ts` and `dev/visual.ts` all passed again after these changes.
- Rendered and inspected in the model viewer (`dev/models.ts`, software renderer): every ground vehicle, Bismarck and Arleigh Burke up close and at the bow, and every paint scheme on the M1A2, T-90M, Iowa and Type 45.

Checks for the battleship, jet and gunnery update (2026-10-06, third pass), same software renderer:

- `npm run build` typecheck is clean. `simtest`, `navaltest`, `newships` (bots pick Vanguard and Littorio in a 120 s naval battle), `gunnerytest` (all ten battleships, worst miss 5 m at 14 km, elevations inside limits), `collisiontest`, `mapcheck`, `nettest` and `i18ncheck` all pass.
- `dev/bbshot.ts` in offline practice with an Iowa: all nine 16-inch barrels fired as separate shots from their own muzzles (barrel ids 0-2, 10-12, 20-22), each of the nine barrels recoiled, both directors and all four screws are animated. Against a ship held 9 km away the salvo straddled it and scored three penetrations (two belt, one superstructure); the HUD reported each penetration. No page errors.
- In-game close-ups at sea of Iowa, Vanguard, Littorio, Montana and H-39 (bow, bridge, amidships, stern). This run found and fixed the ships rendering almost white: three.js applies the scene's sky-light strength to every material and ignores the per-material setting, so ship paint now scales its sky light in the shader.
- `dev/airshot.ts` with J-10C, Su-34 and F-4E: the HUD shows Mach (started at Mach 1.25 at 3 km with afterburner, they held 1.33, 1.16 and 1.35 a few seconds later; the readout turns amber above 1); no boom while the camera is ahead of a supersonic jet's Mach cone, exactly one boom when the cone passes; the condensation shell shows at Mach 1.01 at 500 m and is gone at Mach 1.28.
- Particle effects: when the particle budget is full, new effects now replace the oldest smoke instead of being dropped, and contrails use fewer, larger puffs. Before this, the vapour and some splashes could fail to appear in a busy battle.

Checks for the ship camera and ship model update (2026-10-07), same software renderer:

- `npm run build` typecheck is clean; `simtest`, `navaltest`, `newships`, `gunnerytest`, `collisiontest`, `mapcheck`, `nettest` and `i18ncheck` all pass after the changes.
- `dev/shipcam.ts` on all 16 ships at 1280×720, plus Yamato and Arleigh Burke at 844×390 (phone landscape) and Montana at 1024×768 (4:3 tablet), with the ship stationary, turning at full rudder and firing: the camera was never inside the hull or superstructure; swinging the view right round changed the heading by exactly 0 on every ship; in the gun sight, looking forward and dead astern, no ray of the aiming area hit the player's own ship on any ship (before this update the Iowa and Burke sights looking aft were completely blocked by their own superstructure and Montana's sight about half). In the chase views at most 2 of 21 rays round the reticle touched the ship (Type 45 rear view and Yamato while firing; usually 0 or 1), always at the edge of the circle where the fade applies, against 15 to 31% before.
- `dev/muzzlecheck.ts` on all 16 ships: with turrets trained and elevated to several positions, every drawn muzzle is within 0.27 m of the point the simulation fires from and within 0.93° of its direction (the residual is the gun still moving between the two readings).
- Profile, plan and gun close-ups of every ship (`dev/sishot.ts`) were inspected for floating parts, intersections and barrel attachment; see `screenshots/2026-10-07-ship-cameras/turrets-*.jpg`. Representative in-game views, before/after comparisons and phone-size views are in the same folder.
- The weapon-group bar is now a single compact row (and smaller still on screens under 560 px tall), after the camera screenshots showed it covering the stern and, on a phone-shaped window, the area just below the reticle.

Checks for the supersonic flight, jet and battleship model update (2026-10-07, second pass, final checks 2026-10-08), same software renderer:

- **Sustained level flight in the real game** (`dev/machcheck.ts`, rerun on the final build on 2026-10-08). It flies offline practice with the jet spawned in the air at about Mach 0.7 to 0.8 and placed at the test altitude. W is held for 100 % throttle and B for afterburner, and the test holds the altitude with the elevator through the mouse-aim view. Speed, Mach, throttle and afterburner are read from the game's own aircraft state, which is what the HUD shows. To fly longer than one 10 km map width, the test moves the jet back 8 km (on the client and the server, keeping speed, height and heading) whenever it nears an edge. It also resets the jet's health every 0.3 s so the AI opponents cannot end the run.

  | Jet | Altitude | Throttle | Flown for | Speed reached | Mach | Mach 1 after |
  |---|---|---|---|---|---|---|
  | F-22 | 4,000 m | 100 % + afterburner | 80 s | 616 m/s (2,218 km/h) | 1.90 | 5.2 s |
  | F-15EX | 4,000 m | 100 % + afterburner | 80 s | 646 m/s (2,327 km/h) | 1.99 | 5.8 s |
  | MiG-31BM | 4,000 m | 100 % + afterburner | 80 s | 736 m/s (2,650 km/h) | 2.27 | 6.1 s |
  | F-4E | 4,000 m | 100 % + afterburner | 80 s | 567 m/s (2,042 km/h) | 1.75 | 8.6 s |
  | J-10C | 4,000 m | 100 % + afterburner | 80 s | 560 m/s (2,016 km/h) | 1.73 | 7.2 s |
  | F-16C | 4,000 m | 100 % + afterburner | 80 s | 544 m/s (1,959 km/h) | 1.68 | 7.0 s |
  | F-16C | 4,000 m | 100 %, no afterburner | 60 s | 310 m/s (1,115 km/h) | 0.95 | not reached |
  | F-35A | 4,000 m | 100 % + afterburner | 80 s | 478 m/s (1,721 km/h) | 1.47 | 8.1 s |
  | F/A-18E | 4,000 m | 100 % + afterburner | 80 s | 454 m/s (1,635 km/h) | 1.40 | 8.9 s |
  | Su-34 | 4,000 m | 100 % + afterburner | 80 s | 425 m/s (1,531 km/h) | 1.31 | 11.4 s |
  | F-16C | 1,500 m | 100 % + afterburner | 45 s | 463 m/s (1,665 km/h) | 1.38 | 7.2 s |
  | F-35A | 1,500 m | 100 % + afterburner | 45 s | 410 m/s (1,477 km/h) | 1.23 | 8.1 s |
  | F/A-18E | 1,500 m | 100 % + afterburner | 45 s | 397 m/s (1,428 km/h) | 1.19 | 9.0 s |
  | Su-34 | 1,500 m | 100 % + afterburner | 50 s | 384 m/s (1,383 km/h) | 1.15 | 11.5 s |

  Mach is the speed divided by the ISA speed of sound at that height (324.6 m/s at 4,000 m, 334.5 m/s at 1,500 m). The slower jets were still gaining a little speed when the run ended; `scripts/machtest.ts` (the same flight model, flown headless until the speed settles) gives their equilibrium: F-22 1.91, F-15EX 2.01, MiG-31BM 2.33, F-4E 1.80, J-10C 1.75, F-16C 1.70, F-35A 1.54, F/A-18E 1.48 and Su-34 1.38 at 4 km. Every row was run on the final build on 2026-10-08, with no page errors. Throttle 100 % is the game's own throttle value (1.00) with the afterburner flag set, as the HUD shows it.
- `scripts/machtest.ts`: all 18 jets pass Mach 1 with afterburner at 300, 2,000 and 4,000 m and reach their listed Mach at 4 km. Without afterburner only the F-22 (Mach 1.00 to 1.05) and the MiG-31BM (1.01 to 1.09) pass Mach 1; every other jet stays between Mach 0.91 and 1.00.
- `scripts/energytest.ts`: from afterburner top speed at 4 km, a 10 s maximum-rate turn costs 17 to 37 % of the speed (F-22 Mach 1.91 to 1.56, F-35A 1.52 to 0.96; 7 % for the MiG-31BM, limited to 5 g), and a 10 s 30° climb costs 8 to 16 %, all with the afterburner still lit.
- **Slowing down and taking off** (headless, the game's own `stepAir`): with the throttle closed, level at 500 m, a jet now slows from 250 m/s to 1.3 times its stall speed in 48 to 73 s with the gear up and 40 to 59 s with it down. Earlier in this update the same check took 136 to 239 s; the pre-update model took 25 to 38 s. At military power with the gear down, every jet reaches 50 m within 336 to 756 m of runway (334 to 694 m before the idle and level-drag change). Holding 1.3 times stall speed with the gear down takes 18 to 30 % throttle. In the game (`NOAB=1 IDLE=1 ALT=500 dev/machcheck.ts`: 25 s at military power, then S held until the throttle reads 0, holding 500 m), the F-22 slowed from 250 to 68 m/s in 48.4 s, the Su-34 from 250 to 73 m/s in 67.4 s and the MiG-31BM from 250 to 81 m/s in 69.9 s. An earlier MiG-31BM run logged one page error whose text was not captured; the rerun, with error logging added, had none.
- **AI pilots** (`scripts/airbottest.ts` twice on each of the four maps, plus 10-minute bot matches): every jet flown by the AI from the airfield and from an air spawn survives 45 s without crashing or stalling, and the drone holds 23 to 60 m/s against its 22 m/s stall. Before the look-ahead fix, an AI Su-34 turning back at the edge of the alpine map flew into the edge ridge in 2 of 4 runs. Its look-ahead point lay off the map, where the terrain lookup reads open sea; it now samples the next 4 s of flight inside the map. Strike drones on the alpine map crashed into terrain 20 times out of 24 in the previous build and 0 times out of 79 now (four 10-minute matches).
- `scripts/airsynctest.ts` (the server's own match code with a client sending its flight state): the server keeps the client's speed to 0.00 m/s for a MiG-31BM at 745 m/s (Mach 2.30), an F-22 at 618 m/s (Mach 1.90) and an Su-34 at 429 m/s (Mach 1.32), with the supersonic and afterburner state synced. An R-77-1 fired at 772 m/s still flies at 772 m/s half a second later (rated 740 m/s).
- **Online flight on the production build** (`dev/mpjet.ts` against `node dist/server/server.mjs` on this machine): two browsers in one online air-battle room without bots. Alpha flew an F-22 level at 4,000 m with W and B held, across the map toward the far corner, until 500 m short of the edge (27.4 s of flight): 501 m/s (1,803 km/h), Mach 1.54, throttle 100 % with afterburner, Mach 1 after 7.2 s. Bravo, reading the jet from its own server snapshots, saw 500 m/s, Mach 1.54, 4,000 m and the afterburner lit, and passed Mach 1 at the same 7.2 s. Over 332 samples Bravo's copy was within 1.7 m/s of Alpha's own speed (median; 3.3 m/s at the 95th percentile). The only larger gaps were in the first 0.4 s, before Bravo had received the jet's move to the test height, which the script sets at the start. No page errors. An earlier full run gave 498 m/s, Mach 1.53 after 27.0 s, with Bravo 1 m/s behind. In every online run both browsers dropped their connection at least once and resumed the same room and jet; the cause was found and fixed in pass 26 (see *Known limitations*). A rerun on 2026-11-09 against the dev server with the pass 26 client (no bots, same flight) had no reconnects: Mach 1 after 9.8 s, Mach 1.42 at 29.4 s, with Bravo's copy within 2.8 m/s (median; 5.5 m/s at the 95th percentile). It passed Mach 1 later than the October run (9.8 s instead of 7.2 s) because it started slower: the machine was also running the regression suite, the test's first sample after the start came 4.9 s in, and by then the afterburner had only just been lit (258 m/s). From there Mach 1 took 4.9 s, in line with the offline Mach test (Mach 0.6 to 1.0 in 8 s at 4 km, `scripts/machtest.ts`). Screenshot: `screenshots/2026-10-07-jets-supersonic/26-f22-online-room-production-build-mach1.55.jpg`.
- `dev/jetaudit-run.ts`: 0 floating parts on all 18 jets, gear down and gear up. The only parts without a mirror-image partner are meant to be one-sided: cockpit controls, the national insignia on the upper left and lower right wing, the refuelling probe offset to starboard on the Rafale M and Mirage 2000-5, the IRST ball offset left of the centreline on the Su-35S, Su-57 and J-16 (not checked against a source; see CHANGELOG), and the Su-34 pilot's head-up display.
- `dev/sweepaudit-run.ts`: on all 16 ships, nothing fixed lies inside a turning director or radar at any of 48 bearings (63 places before these fixes). `dev/jetaudit-run.ts` on the ships: 0 floating parts on all 16.
- `npm run build` on the final code (2026-10-08): typecheck clean, and `dist/client/index.html` loads `assets/index-GbHnHWZd.js`, `assets/three-CLUS2-dp.js` and `assets/index-coVijvmE.css`, all present in `dist/` and served by the production server. `simtest`, `navaltest`, `newships`, `gunnerytest`, `collisiontest`, `mapcheck`, `i18ncheck` (326 text ids), `machtest`, `energytest` and `airsynctest` pass on the final code, and `nettest` passes against the production server.
- Screenshots of these runs, in-game jet views and in-game battleship close-ups are in `screenshots/2026-10-07-jets-supersonic/`.

### Roads, tanks and missiles (2026-11-01)

- `npm run build` (typecheck, client and server) passes.
- `scripts/penetrationtest.ts --assert`: all three checks pass (every matchup 29% or more through, 59% overall, 0 of 18 lone missiles through). `scripts/navaltest.ts`: all checks pass, including interceptions by Phalanx, SeaRAM, the VLS SAM and the laser.
- `scripts/simtest.ts`, `airbottest.ts`, `gunnerytest.ts`, `collisiontest.ts`, `airsynctest.ts`, `energytest.ts`, `machtest.ts`, `i18ncheck.ts`, `mapcheck.ts` and `nettest.ts` (against the production server) pass.
- `scripts/roadcheck.ts`: see *Roads*.
- Screenshots in `screenshots/2026-11-01-roads-tank-missiles/`: road ends, bridge ramps and tunnel portals on all four maps from the production build, and tank close-ups (running gear, tracks, barrel) from the model viewer.
- During the screenshot pass the new road ribbons turned out to face downward, so the renderer skipped them; this was fixed (`src/shared/roadmesh.ts`) and the road shots were retaken.

## Known limitations

- **Not deployed.** Multiplayer was tested only on one machine (localhost), not across the internet. The `Dockerfile` has not been built, because no Docker daemon was available. A production-only `npm ci --omit=dev` plus `node dist/server/server.mjs` was tested instead.
- **Real GPUs and real phones were not tested.** All screenshots came from a software renderer at low settings, which ran at only a few frames per second. Frame rates for each preset are unmeasured, and the Ultra preset (4096 shadows, planar reflections) may be heavy on mobile GPUs. On a phone, use Low or Medium.
- **Audio was measured, not heard.** `dev/audiocheck.ts` records what the game sends to the speakers in a tank, a jet and a ship scene and measures loudness, peaks, compression and how far your own shots stand above everything else, and the mix was balanced on those numbers in pass 28: the scenes now play at -16 to -19 LUFS with no clipping, and your own guns stand 6 to 16 dB above the rest (see CHANGELOG, *Sound*). No one has listened to it, so whether each weapon sounds right, and how it sounds on real speakers or headphones, is unjudged; the recordings came from headless Chromium on one machine.
- **Translations are machine-quality.** The Chinese and Japanese text was written without a native-speaker review.
- **Movement trusts the client.** The server checks speed and teleport limits but does not re-simulate movement, so a modified client could still move unusually within those limits. Damage, ammunition and scoring are server-side.
- **Arcade physics.** Flight, armour and naval gunnery are simplified and tuned for fun; they are not simulation-grade. Vehicle statistics are balanced for gameplay and are not real specifications.
- **Not Modern Warships quality.** The battleships and jets are procedural models built in code (now with far more parts, real gun mounts and animations), not artist-made meshes with baked textures. The in-game screenshots show them at their current level; they have not been compared side by side with Modern Warships and should not be assumed to match it.
- **Heat haze is approximate.** It is a sleeve behind each nozzle (High effects only, within 350 m) that bends a copy of the frame, not a physical refraction, and it was only seen on the software renderer. Its cost is one copy of the frame per frame (more only when other see-through effects are drawn between two aircraft's hazes); on real GPUs that cost is unmeasured. The bend is a fixed shift on screen scaled by distance, so the haze does not magnify what is behind it as a real lens of hot air would.
- **Jet airframes were refined, not reshaped, in this pass.** This pass fixed how gear, doors, pylons and stabilators attach and reworked the exhaust, plume and heat effects. Fuselage shapes, wings, canopies, panel lines and camouflage are those of the 2026-10-06 rebuild, apart from later measured fixes: lengths and heights to published figures, the J-20 at 21.2 m, and in passes 31 and 33 ten wings refitted to their published wing areas (`scripts/wingarea.ts`). No three-view drawing was opened for any of them. The Rafale (-8.6%) and F-14 (-9.1%) were left because what their published areas cover is unclear (canards; the swing wing's glove); the Su-57 was not compared with a published wing area.
- **Flight performance is tuned for the game.** Thrust is 1.5 times the real thrust-to-weight ratio (`GAME_THRUST`), so jets accelerate faster than real ones, and listed top speeds are rated at 4 km: lower down every jet is slower (for example the Su-34 reaches Mach 1.11 at 300 m).
- **The listed Mach is rarely reached in a match.** It takes 20 to 35 km of straight flight at 4 km and the maps are about 10 km across (see *Supersonic flight*). The in-game Mach table was measured with the jet moved back 8 km at each map edge, which a player cannot do. In a single straight pass a jet reaches Mach 1.19 to 1.59.
- **Speed-brake panels are approximate.** Twelve types open speed-brake panels (dorsal on the F-15, Su-35, J-16, Su-34 and Typhoon; above and below the F-14's tail; split petals on the F-16; side panels on the Gripen and J-10C; under the F-4E's wings, on top of the Mirage 2000's and under the MiG-31's intakes); their places follow written descriptions, but their sizes and angles were set by eye, not from drawings. The other jets show the air brake as twin rudders toeing out and the ailerons rising.
- **Online flight was checked on one machine.** One F-22 was flown supersonic in an online room on the production build, with a second browser watching (see *What was verified*). Flight over a real internet connection, with lag and packet loss, and several players' jets in the air together were not tested. Before pass 26, both browsers dropped and resumed their connection at least once in every online run. The cause was the client's own 8 s silence check: after the page had been blocked for 8 s or more, it ran before the server's replies that had arrived meanwhile were read, and closed a healthy connection (reproduced with `dev/stallcheck.ts`: 9 s and 20 s stalls each cost a reconnect; a background tab, whose timers the browser may run once a minute, would have hit the same check, which is inferred, not tested). Now only time the page was running counts, and stalls of 3 to 20 s keep the connection. One online jet run after the fix had no reconnects; that is one run, not a long session.
- **Superstructure hits use boxes.** Shells hitting a ship's superstructure are tested against 16 to 39 boxes per ship measured from its model, and main gun houses against one square box each that fits any bearing; small fittings, masts and guns are not targets.
- **Very low frame rates.** Frames longer than 0.35 s (below about 3 frames per second) are cut short, so below that the game's clock runs slower than real time on the client. On the software renderer at 4 to 6 frames per second the clock now keeps real time (`dev/clockcheck.ts`); it ran at 72% in a tank before.
- **The boom and flyby sounds were not heard.** They were checked by intercepting the audio calls, not by ear. The cockpit warnings and the jet's own engine were measured (`dev/audiocheck.ts`), not heard either.
- **Models are procedural.** They are recognisable stylised shapes built from code (now with weathering, extra fittings and a far detail level), not high-detail replicas. Their look was judged only from software-renderer screenshots. Cockpits are a simple tub (seats, a seated pilot, an instrument panel with three lit displays, side consoles, stick, throttle and a HUD combiner), not detailed instruments.
- **Lasers are a near-future approximation.** They heat up, drain power, need line of sight and stay on the target, and they lose effect in smoke, dust or rain and at long range. They cannot destroy a target instantly.
- **The environment is static.** Buildings and bridges cannot be destroyed. Rooms can be set to dawn, midday, dusk or night, but the time of day does not change during a match. Night is visual only: bots see and the HUD marks enemies as by day, and no vehicle has headlights or night sights.
- **Rooms have limits.** Each room sends every entity to every player, which is fine up to about 12 versus 12. Rooms live in one server process's memory, so a restart ends all battles. There are no accounts, progression or persistent stats.
- **AI is functional but simple.** Bots fly, drive, sail, capture, shoot and use missiles, and ground bots plan routes round buildings, water and steep ground. They do not coordinate as squads: a squad version (wedge formation behind a leader, shared targets) was tried and made no measurable difference to kills over 24 fixed-seed battles, so it was left out. Ships plan routes through deep water; jets do not plan routes (they follow terrain and buildings with a look-ahead), and in air capture they fly straight passes through a zone rather than circling inside it. In naval battles bot ships live about two and a half minutes on average but need about five to reach the sea point, because the fleets spawn 9 km apart, inside main-battery range (9.5 km); the point changed hands in about half of the 15-minute bot battles tested.
- **Remote gunfire is approximate.** Tracers from other players' automatic guns are drawn from their firing flags. Cannon and battery shots, impacts and explosions are exact server events.
- **Controls and aim were tested with emulated touch, not real fingers.** The touch checks drive Chromium's touch emulation; real phones (iOS Safari in particular), real multi-finger hardware and real orientation changes were not tested.
- **Ship camera and gun data limits.** Gun and turret dimensions are approximate (published calibres and calibre lengths; spacing and house sizes estimated). The own-ship fade could not be shown in a screenshot because in every tested view the camera already kept the ship out of the aiming circle; it is implemented and only acts at the circle's edge. The camera was checked with a software renderer and emulated screen sizes, not on real phones or tablets.
- **Missile balance was measured in a test harness, not in matches.** The penetration figures come from scripted duels on open water with fixed ranges (8 km ship to ship, 7 km from a jet at 900 m) and the defender kept afloat. In a real match the defender also manoeuvres, may set its air defence to manual, and is sunk part way through a salvo. Bots fire salvos too, so naval fights are now more lethal.
- **Missile flight is visible but simplified.** The weave and sprint are scripted manoeuvres, not a guidance simulation, and the radar horizon is a fixed 5 km for missiles below 45 m.
- **Paint schemes are cosmetic.** All schemes have identical stats; the hangar and respawn screen preview them in 3D.
