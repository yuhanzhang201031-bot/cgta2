# Steel Horizon: handoff brief implementation report

Date: 2026-11-07. Everything below was measured or observed in this session; where something was not done or not
tested, it says so. Evidence paths are relative to the delivery folder (`evidence/...`). The per-asset audit with
every state and check is `asset-audit.json`; it marks an asset's verification passed only when every check
passed, so assets with an open check (for example no silhouette comparison against references) are partial.

## Improvements after delivery (from 2026-11-08)

Continuous improvement passes, each committed as a runnable checkpoint after the headless regression set
(`dev/regress.sh`, now 20 suites) passed: `c87c4f7` and `7bcea29` (pass 1), `b982429` (passes 3 and 4), `f87ee41`
(pass 5), `84b278d` (pass 6), `4bb931d` and `e7904b9` (pass 7), `2ddbeb2` (pass 8, time of day), `211ef37` (pass 9, sun and sky light balance), `e0139a1` (pass 10, ground close up), `1eb6fa9` (pass 11, horizon and clouds), `ea6b423` (pass 12, client clock at low frame rates), `0f9b71e` (pass 13, tree foliage), `5543991` (pass 14, bot route finding), `1c2a515` (pass 15, ships: spawns, routes, sea capture), `f49be0b` (pass 16, sea points at equal distance for both fleets), `2936eed` (pass 17, air capture), `798d84c` (pass 18, bot jet energy), `c27f459` (pass 19, laser air defence), `d390ac2` (pass 21, Bismarck and Yamato freeboard, ship damage control), `d07c1c0` (pass 22, Richelieu, KGV, bulbous bows), `4b23444` (pass 23, shader warm-up, GPU leftovers per battle), `529e80f` (pass 24, aircraft heights), `322b48d` (pass 25, heat haze without a second scene pass), `5974906` (pass 26, online connection kept through page stalls), `bad85c7` (pass 27, roads on the terrain's folds, Alpine west portal), `72b8f25` (faster road fold cutting), `fdb315a` (pass 28, sound measured and rebalanced, own tank machine gun audible), `d6e4734` (pass 29, J-20 length, speed brakes on the F-4E, Mirage 2000 and MiG-31), `4db1572` (pass 30, compressed network traffic and client files), `7516af3` (pass 31, wing areas), `38715d3` (pass 32, night), `ca30a61` (pass 33, wing areas from second sources). The full list is in CHANGELOG.md. Items from the tables below that these passes changed:

| Item in this report | Now |
| --- | --- |
| Aircraft 3.9-6.2% longer than listed (13 types) | All 18 drawn at their listed length (per-airframe length scale; `evidence/pass3/dims-after.json`). |
| Merkava Mk 4 6.8% under its target height | Turret roof at 2.66 m (was 2.48 m). |
| South Dakota 5.1% longer than its hull data | The stern crane boom hung 6 m past the stern; stowed forward, the ship measures +2.0% like the rest. |
| KD-88 and GBU-12 did no damage in the mixed-loadout test | The map's laser air-defence sites were shooting them down. With the sites cleared from the test range both hit (`scripts/missilebench.ts` strike scenarios: 100%). |
| Ships: audited, not rebuilt | Iowa hull rebuilt on a sheer table with its superstructure re-seated; Bismarck and Yamato deck lines and freeboard set from published hull depths (Bismarck 5.7 m amidships instead of 9.5 m, Yamato 8.57 m with its wave-shaped deck, flared and bulbous bow), superstructure lowered with them; Richelieu's forecastle stepping down to its quarterdeck, KGV's cruiser stern and the bulbous bows of South Dakota and Littorio added from the class articles; Burke Flight IIA aft end rearranged; KGV given its flat forecastle; firing cut-outs on every ship (0 barrels through structure on all 16). The other hulls are unchanged. |
| Performance | Draw calls -54% (tank), -26% (ship), -20% (jet) and triangles -51% / -14% / -11% against the 2026-11-07 build on identical camera pans (`dev/perfbench.ts`, see CHANGELOG). Shaders are prepared on the spawn screen: tank, jet and ship test battles compile none after spawning (longest frame 1.7 s / 2.4 s / 0.44 s before, 43 / 30 / 53 ms after). The jet heat haze no longer makes three.js draw the opaque scene a second time: 1,397 draw calls per frame before, 711-751 after in an F-16 in afterburner on High (`dev/hazecheck.ts`). Still measured only on software WebGL. |
| Sound never measured (README: "Audio was never heard") | Recorded and measured in tank, jet and ship scenes (`dev/audiocheck.ts`, pass 28). The jet played at -7.6 LUFS with its compressor 4.6 dB down all the time and its own cannon and warnings buried; now -16.1 LUFS, cannon 7.9 dB above everything else, warnings +3.4 to +3.8 dB. Our own tank machine gun was silent (now +6.4 dB); the Iowa's main battery rises 8.1 dB over the battle (was 0.7-4.0). Not listened to by ear. |
| Aircraft heights measured, not compared (table below) | All 18 within 3% of a published height: 15 were 3-14% off; shorter fins on five types, a higher stance on ten, taller two-seat fins on the J-16 (see "Aircraft heights" below). |
| Generic nose pitot on every aircraft (F-22 included) | Nose probes follow the type: no boom on the F-22, F-35, F-15, F/A-18E/F, Typhoon, Rafale, Su-57, J-20 and F-4E; a short angle-of-attack probe on the F-14; the boom stays on the F-16, Gripen, Mirage 2000, Flankers, Su-34, MiG-31 and J-10C (the J-10C not checked against a source). |
| Superstructure hits tested against one box per ship | 16 to 39 boxes per ship measured from the drawn model, plus the main gun houses (`scripts/superhit.ts`). |
| (new) | Grid of lines over open sea seen from altitude fixed (reflection clip bias). Jets have an air brake (Z held, or S held at idle). Rooms can be set to dawn, midday or dusk. Sun and sky light rebalanced: the desert no longer looks white or blue-grey from the air, and shadows read (`evidence/pass9/`). Grass tufts and finer terrain detail close to the camera. No hard line where the sea meets the sky. Ground bots plan routes round buildings, water and steep ground: on Metro one side's tanks used to wedge against town walls 0.6 km from spawn and no point was captured in 4 minutes; now both sides get a median 3.3 to 3.7 km out and 3 of 4 points are taken (`scripts/navtest.ts`, `evidence/improvements/bots/`). Ships could spawn past the map edge and never move; fixed, and bot ships route through deep water and make for the sea point, which no ship reached before; sea points moved so both fleets have the same distance by sea (they were up to 1.8 km nearer Red), and in 15-minute bot battles ships reach the point on 3 of 4 maps and take it on 2 (`scripts/shipbots.ts`, `evidence/improvements/ships/`). In air capture, bot jets now work the zones: in 15-minute bot battles zones changed hands 46 to 59 times per map (0 to 2 before) and crashes fell from 11-23% to 1-5% of losses (`scripts/aircap.ts`, `evidence/improvements/air/`). The capture zones' walls of light had never drawn (a camera layer was not rendered); they do now, and zones not in play are no longer marked. Bot jets keep their energy in a dogfight: median speed in 10-minute bot air battles rose from 106-111 to 145-173 m/s, and time under twice stall speed fell from about half to 11-16% (`scripts/airfight.ts`). Bot jets stay out of the enemy base's laser air defence: lasers took 7% of bot jet losses instead of 23% over three seeds. Bot ships repair a knocked-out engine or turret drive; one used to sit dead in the water for 879 s of a 15-minute battle. |

### Aircraft heights (pass 24)

Overall height with the gear down (fin tip above the ground), measured on the drawn models with `dev/dims-run.ts`
against a published figure. Stance is the height of the airframe's origin above the ground on its gear; before this
pass every type used 1.9 m. Fin heights are the fin's own span from its root. Lengths in the table's sources were not
used; the J-20's page gives 21.2 m against the game's 20.4 m, which was left for a later pass (pass 29 draws it at
21.2 m).

| Aircraft | Listed height m (source) | Before m | After m | Change |
| --- | --- | --- | --- | --- |
| f22 | 5.09 (flugzeuginfo.net, F-22 page) | 4.93 (-3.1%) | 5.09 (+0.0%) | stance 1.9 → 2.06 m |
| f35a | 4.38 (388th Fighter Wing F-35A fact sheet (388fw.acc.af.mil)) | 4.78 (+9.1%) | 4.37 (-0.2%) | fins 2.40 → 1.97 m |
| f15ex | 5.69 (en.wikipedia.org, "Boeing F-15EX Eagle II" (the box may come from F-15SA documents)) | 5.36 (-5.8%) | 5.69 (+0.0%) | stance 2.23 m |
| f16c | 5.09 (flugzeuginfo.net, F-16C Block 50) | 4.94 (-2.9%) | 4.94 (-2.9%) | none (within 3%) |
| fa18e | 4.88 (flugzeuginfo.net, F/A-18E/F page) | 5.15 (+5.5%) | 4.88 (+0.0%) | fins 2.90 → 2.61 m |
| f14d | 4.88 (flugzeuginfo.net, F-14A data) | 5.35 (+9.6%) | 4.88 (+0.0%) | fins 3.10 → 2.63 m |
| typhoon | 5.28 (flugzeuginfo.net, EF2000 page) | 5.28 (+0.0%) | 5.28 (+0.0%) | none |
| rafale | 5.34 (flugzeuginfo.net, Rafale C data) | 5.06 (-5.2%) | 5.34 (+0.0%) | stance 2.18 m |
| gripen | 4.50 (flugzeuginfo.net, JAS 39A/B data) | 4.94 (+9.8%) | 4.50 (+0.0%) | fin 2.60 → 2.16 m |
| m2000 | 5.20 (flugzeuginfo.net, Mirage 2000C data) | 5.26 (+1.2%) | 5.26 (+1.2%) | none (within 3%) |
| su57 | 4.6 (migflug.com, from the Rosoboronexport sheet) | 4.38 (-4.8%) | 4.60 (+0.0%) | stance 2.12 m |
| su35 | 5.9 (en.wikipedia.org, "Sukhoi Su-35") | 5.61 (-4.9%) | 5.90 (+0.0%) | stance 2.19 m |
| mig31 | 6.10 (flugzeuginfo.net (en.wikipedia.org gives 6.456 m)) | 5.88 (-3.6%) | 6.10 (+0.0%) | stance 2.12 m |
| j20 | 4.69 (en.wikipedia.org, "Chengdu J-20") | 4.48 (-4.5%) | 4.69 (+0.0%) | stance 2.11 m |
| j16 | 6.36 (en.wikipedia.org, "Shenyang J-16"; Su-30MK 6.35 m on flugzeuginfo.net) | 5.61 (-11.8%) | 6.36 (+0.0%) | stance 2.19 m, fins 3.60 → 4.06 m |
| j10c | 5.7 (en.wikipedia.org, "Chengdu J-10" (J-10 in general)) | 5.36 (-6.0%) | 5.70 (+0.0%) | stance 2.24 m |
| su34 | 6.09 (en.wikipedia.org, "Sukhoi Su-34") | 5.61 (-7.9%) | 6.09 (+0.0%) | stance 2.38 m |
| f4e | 5.03 (flugzeuginfo.net, F-4E data) | 5.71 (+13.5%) | 5.03 (+0.0%) | fin 3.30 → 2.62 m |

A type that stood lower than its listed height had stubby gear in the side views, so its stance was raised; one that
stood higher got shorter fins, since a lower stance would have shortened gear that was already short. The J-16's
extra height over the Su-35 goes into the fins: the two-seat Flankers are listed 0.44 m taller than the single-seat
Su-27 (5.92 m, Su-27SK, en.wikipedia.org "Sukhoi Su-27") on the same gear. No three-view drawing was opened, so the
split between fins and stance is a judgement, not a measurement. All 18 models have 0 floating parts with the gear
up and down (`dev/jetaudit-run.ts`), and the retracted legs stay inside the airframe in side and top views.
Evidence: `evidence/improvements/aircraft/heights/`.

### Network traffic (pass 30)

The server sent every update as plain JSON text and the client's files uncompressed. Measured on this machine with
headless clients against the production server bundle, 12 v 12 combined battles on Pacific Island, 40 s each:

| Measure | Before | After |
| --- | --- | --- |
| Update traffic per player, one player and 23 bots (`scripts/netbytes.ts`) | 118 KB/s | 27 KB/s (28% of 96 KB/s of updates) |
| Update traffic per player, 12 players and 12 bots | 97 KB/s | 14 KB/s |
| Time between updates, 95th percentile (all runs) | 52-55 ms | 53-57 ms |
| Server CPU to turn updates into text, per player per second (30 s recorded, 12 players) | 0.9 ms | 0.1 ms |
| Server CPU to compress, per player per second (level 1) | none | 2.6 ms |
| First visit download, browser accepting brotli (`scripts/staticbytes.ts`) | 1.63 MB | 0.41 MB (0.51 MB gzip) |

Level 6 compression would send 23.3% of the bytes instead of 29.5% for twice the CPU (5.4 ms per player per second);
level 1 is the default and `WS_DEFLATE_LEVEL` changes it (`0` turns compression off). The update sizes vary between
runs because the bots do (78 to 118 KB/s of updates); players standing still compress better, so the 12-player
figure is lower. Whole-server CPU readings (12 to 20% of one core in every run, before and after) were dominated
by the simulation and varied more between runs than the compression costs, so the compression cost was timed on
recorded updates instead. Chromium agrees to the compression (`dev/wsdeflate.ts`) and the production check loads the
compressed files. Real connections over the internet were not tested. Evidence: `evidence/improvements/network/`.

### Wing areas (pass 31)

Each model's wing area from its spec planform as drawn (`scripts/wingarea.ts`): both panels with their leading
and trailing edges carried in to the aircraft's axis, the usual reference area; for the Flankers and the F-14,
whose extensions or glove run out to the wing root, the exposed panels plus the extensions. Published areas and
their sources are in `scripts/wingarea-ref.json`.

| Aircraft | Published m² | Before m² | After m² | How refitted |
| --- | --- | --- | --- | --- |
| f22 | 78.04 | 87.2 (+11.8%) | 78.1 (+0.1%) | published sweeps: leading edge 42° (drawn 41.7°), trailing edge -17° (drawn -28.7°) |
| m2000 | 41 | 47.6 (+16.1%) | 41.0 | published sweeps: 58° (56.3°), -3.5° (-26.9°) |
| f16c | 27.9 | 30.2 (+8.2%) | 27.9 | published sweeps: 40° (38.6°), straight trailing edge (-8.1°) |
| gripen | 25.54 | 28.9 (+13.3%) | 25.5 | chords x0.883 |
| mig31 | 61.6 | 68.0 (+10.4%) | 61.6 | chords x0.906 |
| j20 | 73 | 84.6 (+15.9%) | 73.0 | chords x0.863 |
| j10c | 37 | 41.2 (+11.5%) | 37.0 | chords x0.897 |
| f4e | 49.2 | 49.2 | unchanged | |
| fa18e | 46.5 | 46.1 (-0.8%) | unchanged | |
| su35 | 62 | 62.9 (+1.4%) | unchanged | |
| f35a | 42.7 | 45.4 (+6.3%) | unchanged | |
| f15ex | 56.5 (F-15E) | 61.3 (+8.4%) | unchanged | leading edge drawn 42.6°, published 45° |
| rafale | 45.7 | 41.8 (-8.6%) | unchanged | |
| f14d | 52.5 (F-14A) | 47.8 (-9.1%) | unchanged | |
| typhoon | 50.0 | 45.1 (-9.9%) | unchanged | leading edge drawn 50.6°, published 53° |

Each refitted wing keeps the centroid of its area at the same station (`scripts/wingfit.ts`), so it stays where it
was along the fuselage; flaps, ailerons and elevons keep their fractions of the chord. Types more than 10% off, and
the F-16 whose trailing edge a source gives as straight, were refitted; the five between 6 and 10% were left, since
reference-area conventions differ between sources by that much (the J-10's article gives 37 m² with a 9.8 m span,
another source 33.1 m² with 8.78 m). No published area was found for the Su-57, J-16 and Su-34. Lengths, spans and
heights are unchanged (`dev/dims-run.ts`), all seven keep 0 floating parts with the same part counts
(`dev/jetaudit-run.ts`), and no retracted wheel shows below the airframe in the gear-up side views. The planforms
were not compared with drawings. Evidence: `evidence/improvements/aircraft/wing-areas/`.

### Wing areas, second sources (pass 33)

The reason given above for leaving five wings 6-10% off (that sources disagree by that much) was checked against a
second source for each, and it did not hold for three of them:

| Aircraft | First source m² | Second source m² | Before m² | After m² | How refitted |
| --- | --- | --- | --- | --- | --- |
| f15ex | 56.5 (F-15E) | 56.48 (F-15C, aerospaceweb.org) | 61.3 (+8.4%) | 56.5 | leading edge 45° (drawn 42.6°), trailing edge straight (drawn -3.4°) |
| typhoon | 50.0 | 51.2 (aerospaceweb.org) | 45.1 (-9.9%) | 50.0 | leading edge 53° (drawn 50.6°), trailing edge kept at -2.5° |
| f35a | 42.7 | 42.7 (Lockheed Martin F-35 Fast Facts) | 45.4 (+6.3%) | 42.7 | chords x0.94 |
| rafale | 45.7 | 46.0, "including canards?" (aerospaceweb.org) | 41.8 (-8.6%) | unchanged | |
| f14d | 52.5 (F-14A) | 52.49 (F-14A/D, aerospaceweb.org) | 47.8 (-9.1%) | unchanged | |
| su34 | 62.04 (Wikipedia) | | 60.8 (-1.9%) | unchanged | first comparison |
| j16 | 62 (Wikipedia) | | 60.2 (-2.9%) | unchanged | first comparison |

The F-15's trailing edge is taken as straight because it is described as "a modified cropped delta shape with a
leading-edge sweepback angle of 45°" (globalsecurity.org); no figure for it was found, nor for the Typhoon's, which
keeps its drawn angle. The Typhoon is fitted to the lower of its two figures. The Rafale was left because the second
source is unsure whether its figure includes the canards, and the F-14 because a swing wing's area cannot be carried
in to the axis like the others and how the published figure counts the glove is not known. No reliable published
area was found for the Su-57. Lengths, spans and heights (`dev/dims-run.ts`) and the part, floating-part and
one-sided counts of all 18 jets (`dev/jetaudit-run.ts`) are identical to the previous build; no retracted wheel
shows below the three refitted airframes. Evidence: `evidence/improvements/aircraft/wing-areas-2/`.

### Night (pass 32)

Rooms can now be set to a moonlit night. The moon stands 38° up in the south-west and lights the map as a cool white
directional light (2.6 in three's units, against the sun's 4.8 to 6.5 on the four maps) with a dim blue sky light,
seen at an exposure of 1.0 (the maps' days use 0.55 to 0.62); the sky is a dark blue dome with stars, the moon's
disc and the cloud layer, and a night colour curve takes most of the colour out of dim surfaces. Unlit effects are drawn darker, lights are added (lit windows, street lamps with pools of
light, runway edge lights, navigation lights on aircraft and ships), and fire, flashes and tracers are unchanged.

Average colour (0-255) of the ground (lower 40% of the frame) and sky (top 20%), 80 m above the tank looking away
from the sun or moon (`dev/todshot.ts`, `evidence/improvements/night/measure.py`):

| Map | Ground by day | Ground at night | Sky by day | Sky at night |
| --- | --- | --- | --- | --- |
| Pacific | (86, 127, 73) | (30, 39, 39) | (158, 195, 223) | (14, 15, 22) |
| Desert | (210, 204, 183) | (82, 86, 92) | (124, 175, 220) | (17, 17, 22) |
| Alpine | (138, 137, 131) | (24, 31, 32) | (170, 198, 219) | (16, 17, 23) |
| Metro | (67, 76, 47) | (35, 39, 42) | (114, 160, 189) | (14, 15, 22) |

The day views of the previous build measure within 2 of the new ones on every map. Two faults were found and fixed
on the way: building windows were drawn an eighth (offices) to half (houses) of their size, and the aircraft
models' one-sided details were mirrored (green wingtip light, refuelling probes, wing insignia, stick and throttle,
the Su-34's pilot seat), because the models treated +x as the right-hand side when, with the nose toward +z, it is
the left. Not done: frame-rate cost on real GPUs (glows are one draw per set of lights; the night curve is a few
instructions per pixel), a night for the hangar preview, headlights or night sights. Evidence:
`evidence/improvements/night/`.

The sections below describe the 2026-11-07 delivery as it was.

## Summary

| Area | State |
| --- | --- |
| Tanks | **Completed.** All 15 tanks rebuilt from per-variant geometry data; dimensions, muzzle, recoil, drive, camera and ground contact checked in the game. 14 of 15 within 3% of every target dimension; the Merkava Mk 4 is 6.8% under its target height. Silhouettes were not compared against reference images (none could be opened from the build container). |
| F-22 nozzles | **Completed.** Paired articulated 2D nozzles; no-exhaust, normal thrust, afterburner and vectoring captured, plus a vectoring animation. The rest of the F-22 airframe was not rebuilt. |
| Ships (16) | **Partial: audited, not rebuilt.** Dimensions, turret sweep clearance, muzzle alignment (in game), camera (Iowa and Burke) and naval simulation tests. |
| Aircraft (18) | **Partial: audited, not rebuilt** (F-22 nozzles excepted). Dimensions measured; 13 types are 3.9-6.2% longer than their listed length. Store placement rendered for every aircraft. |
| Maps (4) | **Completed for the brief's checks.** Alpine and Pacific fixed; all maps load and are visible from ground, sea and air in the client; land, sea and air traversal audited; 56/56 physics route drives arrived; a GPU leak on map change was found and fixed. |
| Missiles | **Completed.** 12 missile classes (the brief's 8 plus 4); baseline and updated penetration benchmark under identical seeds; penetration and hit rates reported separately. |
| Loadouts | **Completed.** Any aircraft can carry any nation's stores where the station, bay, capacity and guidance allow; three mixed loadouts equipped and fired in the game. |
| Skins | **Completed.** Six themes with exact vehicle lists; saved across restarts; no stat changes (checked in battle). |
| Regression | 13 headless suites, network test, two-browser online test and offline start all pass. The touch/mouse/keyboard browser check found a gun-laying regression from the tank work (elevation ignored hull tilt while driving); it was fixed and the check now passes 26 of 26 on the final build. |
| Performance | Measured only on this container's CPU with software WebGL (SwiftShader). No GPU and no target hardware (Ryzen 9 9950X / RTX 5070 Ti) was available, so no frame-rate claim is made for it. |

The brief describes a seven-day plan. It was carried out as seven stages in one working session on 2026-11-07, each
stage committed as a runnable checkpoint. No multi-day schedule was executed and none is claimed.

## Version

- Baseline: the project as received (2026-11-01 build), git checkpoint `0a4bda0`.
- Stage checkpoints: `eda94d8` tanks, `5c4ecdf` F-22 nozzles + missile benchmark harness, `7cd3d64` missile catalogue,
  `201413a` mixed loadouts, `aa3c192` loadout firing test, `4b8c121` maps + skins, `77db0b6` map-change leak fix +
  ship/aircraft audit tools, `a3fb904` gun-laying fix, test tools, report and audit (the commits after it only update this
  report's wording). Every checkpoint is in `steel-horizon-history.bundle` next to the archive
  (`git clone steel-horizon-history.bundle steel-horizon`).
- Build: `npm run build` (typecheck, Vite client build, esbuild server bundle) exited 0 (`evidence/after/delivery/build.log`).
- Startup: `npm ci --omit=dev && npm start` serves the game on port 8080 (or `PORT`). Checked on the production build
  with every request to another host blocked: the menu loaded, an offline battle started and a tank deployed, with
  zero external requests and no page errors (`evidence/after/delivery/offline-final/offlinecheck.json`, run on the
  final build).
- Test machine: Intel Xeon @ 2.10 GHz, 4 cores, 15.7 GB RAM, Linux container, headless Chromium with SwiftShader
  (software WebGL). No GPU.
- Archive: `steel-horizon-2026-11-07.zip` (source, assets, lockfile, matching `dist/` build, docs, report, audit;
  no `node_modules`, caches or credentials). Checked as delivered: extracted into an empty folder,
  `npm ci --omit=dev` installed the one runtime dependency, `npm start` served the game and the offline check passed
  (`evidence/after/delivery/archive-check/`).

## Fleet coverage

| Category | Baseline count | Fully rebuilt | Partial | Unchanged (audited) | Blocked |
| --- | --- | --- | --- | --- | --- |
| Tanks | 15 | 15 | 0 | 0 | 0 |
| Ships | 16 | 0 | 0 | 16 | 0 |
| Aircraft | 18 | 0 | 1 (F-22: nozzles rebuilt) | 17 | 0 |
| Maps | 4 | 0 | 2 (Alpine, Pacific: targeted fixes) | 2 | 0 |

Other ground vehicles in the roster (`m3a3`, `bmp2m`, `wheeled_atgm`, `laser_aa`) are not tanks and were not in scope;
the M3A3 carries the Desert Storm Line theme.

## Tanks

Baseline tank IDs (15): `m1a2`, `leo2a7`, `chally2`, `leclerc`, `t90m`, `t80bvm`, `t72b3`, `type99a`, `type96b`, `type10`,
`type90`, `k2`, `merkava4`, `ariete`, `strv122`. All 15 are rebuilt; none falls back to a generic model.

How they were rebuilt: `src/shared/tankgeo.ts` holds one record per variant (hull length and width over skirts, height,
ground clearance, glacis and rear plate profile, running gear layout, skirt type, turret plan outline as lofted
rings, armour modules, gun length and calibre, bore evacuator position, mantlet, bustle, roof fittings).
`models_tank.ts` builds the model from it, and the hitboxes, turret pivot, gun trunnion and muzzle used by the
simulation come from the same record, so the shell leaves the drawn muzzle.

Dimension basis: approximate public figures recorded in each record's `pub` and `ref` fields. They are commonly
published values and were not re-checked against a source document in this session; the only tank link in the
brief's register (US Army M1A2 maintenance photos) could not be opened from the build container.

| Tank | Hull L m (target) | Width m (target) | Height m (target) | Gun forward m (target) | Muzzle error m | Drive fwd / rev m/s | Pivot yaw rad | Camera inside hull |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| m1a2 | 7.93 (7.93) | 3.66 (3.66) | 2.44 (2.44) | 9.85 (9.83) | 0 | 9.2 / -2.53 | 0.30 | 0 of 80 frames |
| leo2a7 | 7.72 (7.72) | 3.75 (3.75) | 2.44 (2.48) | 11.03 (10.97) | 0 | 12.8 / -3.27 | 0.57 | 0 of 83 |
| chally2 | 8.33 (8.33) | 3.52 (3.52) | 2.50 (2.49) | 11.46 (11.55) | 0 | 13.4 / -5.48 | 0.41 | 0 of 98 |
| leclerc | 6.88 (6.88) | 3.71 (3.71) | 2.53 (2.53) | 9.91 (9.87) | 0 | 18.2 / -5.18 | 0.51 | 0 of 96 |
| t90m | 6.86 (6.86) | 3.78 (3.78) | 2.19 (2.23) | 9.80 (9.63) | 0 | 15.0 / -4.48 | 0.27 | 0 of 93 |
| t80bvm | 7.01 (7.01) | 3.58 (3.58) | 2.20 (2.20) | 9.65 (9.65) | 0 | 14.6 / -4.22 | 0.90 | 0 of 87 |
| t72b3 | 6.86 (6.86) | 3.59 (3.59) | 2.20 (2.19) | 9.55 (9.53) | 0 | 10.5 / -1.99 | 0.77 | 0 of 83 |
| type99a | 7.60 (7.60) | 3.50 (3.50) | 2.38 (2.37) | 10.68 (11.00) | 0 | 12.7 / -5.59 | 0.51 | 0 of 91 |
| type96b | 6.60 (6.60) | 3.37 (3.37) | 2.27 (2.30) | 9.70 (9.90) | 0 | 11.3 / -4.39 | 0.57 | 0 of 88 |
| type10 | 6.91 (6.91) | 3.24 (3.24) | 2.31 (2.30) | 9.49 (9.42) | 0 | 9.3 / -5.31 | 0.49 | 0 of 84 |
| type90 | 7.50 (7.50) | 3.40 (3.40) | 2.35 (2.34) | 9.76 (9.80) | 0 | 13.0 / -1.00 | 1.21 | 0 of 85 |
| k2 | 7.50 (7.50) | 3.60 (3.60) | 2.40 (2.40) | 10.98 (10.80) | 0 | 13.4 / -2.55 | 0.44 | 0 of 76 |
| merkava4 | 7.60 (7.60) | 3.72 (3.72) | 2.48 (2.66) | 9.08 (9.04) | 0 | 13.0 / -5.32 | 0.70 | 0 of 100 |
| ariete | 7.59 (7.59) | 3.61 (3.61) | 2.50 (2.50) | 9.72 (9.67) | 0 | 13.7 / -4.65 | 0.43 | 0 of 90 |
| strv122 | 7.72 (7.72) | 3.75 (3.75) | 2.44 (2.50) | 9.71 (9.97) | 0 | 14.0 / -1.63 | 0.78 | 0 of 82 |

Per-tank checks (`evidence/after/tankcheck.json`, `evidence/after/drive/`): muzzle error 0 for every tank; recoil runs
along the bore; road wheel count matches the variant and no wheels overlap; the track bottom sits on the ground; the
barrel never passes through the hull at any sampled traverse and elevation (smallest clearance recorded per tank);
in-game drive with forward, reverse, pivot turn, turret traverse, firing, camera and hull-above-ground sampling
(no camera frame inside a hull, hull never below ground). Route driving on every map (Challenger 2 plus the 8x8
wheeled vehicle) is listed under Maps. Before/after sheets with matching views and clay renders:
`evidence/compare/tanks/<id>.jpg` and `<id>-clay.jpg`; the baseline sheets are in `evidence/baseline/tanks/`.

Remaining tank issues: Merkava Mk 4 height 6.8% under its target; type99a and strv122 gun-forward length 2.6-2.9%
short; in the Ariete's drive the highest hull sample was 0.33 m above the ground (the audit's limit is 0.3 m;
not investigated); silhouettes not compared against reference images. Because of that last point `asset-audit.json`
marks every tank's verification as partial: 13 tanks have no other open check, the Merkava and the Ariete one more
each.

## Ships

Baseline ship IDs (16): `iowa`, `yamato`, `burke`, `type055`, `type45`, `bismarck`, `richelieu`, `kgv`, `sodak`,
`vanguard`, `littorio`, `montana`, `h39`, `kirov`, `atago`, `fremm`. All 16 keep their existing procedural models
(10 battleship layouts, 6 modern layouts, a shared lofted hull form with sheer, flare, bulbous bow and transom that
also drives the hit tests). This pass did not rebuild hulls or superstructures; it measured and tested them.

| Check | Result | Evidence |
| --- | --- | --- |
| Visible length vs hull data | +1.5% to +2.5% (stem rake and stern overhang beyond the hull length), except South Dakota +5.1% | `evidence/after/audit/dims.json` |
| Hull beam vs data (without gun mounts) | +1.3% to +2.0%, Bismarck +3.9% | same |
| Secondary barrels at stowed bearing | overhang the side on 7 battleships (e.g. Bismarck 43.3 m across the guns, hull 37.4 m) | same |
| Turning parts vs fixed structure (full traverse sweep) | 0 intersections on all 16 ships | `evidence/after/ships/sweepaudit.log` |
| Drawn muzzle vs simulated muzzle (4 bearings/elevations, in game) | see the muzzle table below | `evidence/after/ships/muzzlecheck.log` |
| Chase, elevated and sight cameras (Iowa, Burke) | camera never inside the ship; at most 8% of the aiming circle covered by own ship; turning the camera does not steer the ship | `evidence/after/ships/shipcam/` |
| Floating height in battle (Burke, 4 maps) | ship origin within ±0.3 m of the waterline | `evidence/after/maps/client/mapclient-123-before-leakfix.json` |
| Naval simulation (air defence, torpedoes, arcs, groups, AI fleet) | all checks passed | `evidence/after/regression/navaltest.log`, `newships.log`, `gunnerytest.log` |

Muzzle alignment in the game (`evidence/after/ships/muzzlecheck.log`): each ship was deployed in an offline battle and
its guns were trained to four bearings and elevations (0.6, 2.0, -2.4 and 3.0 rad off the bow); after 9 s of training
every drawn barrel was compared with the muzzle the simulation fires from. Tolerance: 0.3 m and 1 degree.

| Ship | Gun barrels measured | Worst muzzle offset m | Worst barrel axis error deg | Within tolerance |
| --- | --- | --- | --- | --- |
| iowa | 21 | 0.22 | 0.83 | yes |
| yamato | 15 | 0.24 | 0.79 | yes |
| burke | 1 | 0.07 | 0.59 | yes |
| type055 | 1 | 0.03 | 0.22 | yes |
| type45 | 1 | 0.07 | 0.78 | yes |
| bismarck | 20 | 0.15 | 0.83 | yes |
| richelieu | 17 | 0.22 | 0.87 | yes |
| kgv | 26 | 0.17 | 0.75 | yes |
| sodak | 25 | 0.21 | 0.80 | yes |
| vanguard | 24 | 0.21 | 0.89 | yes |
| littorio | 21 | 0.25 | 0.90 | yes |
| montana | 32 | 0.22 | 0.75 | yes |
| h39 | 20 | 0.21 | 0.69 | yes |
| kirov | 2 | 0.07 | 0.54 | yes |
| atago | 1 | 0.06 | 0.54 | yes |
| fremm | 1 | 0.05 | 0.77 | yes |

All 16 ships are within tolerance. The largest errors (0.2-0.25 m, 0.8-0.9 degrees) are on battleship main turrets.
The drawn and simulated turret bearings logged for those barrels are equal, so the difference lies elsewhere
(elevation or mount placement); it was not traced further.

## Aircraft and the F-22 nozzles

Baseline aircraft IDs (18): `f22`, `f35a`, `f15ex`, `f16c`, `fa18e`, `f14d`, `typhoon`, `rafale`, `gripen`, `m2000`,
`su57`, `su35`, `mig31`, `j20`, `j16`, `j10c`, `su34`, `f4e` (the strike drone is not an aircraft model in scope).
Airframes are the existing parametric models (per-type cross-sections, intakes, wings, tails, nozzles, canopy,
gear, hardpoints); only the F-22 nozzles were rebuilt.

Visible dimensions with gear down, against each aircraft's listed length and span (`evidence/after/audit/dims.json`).
Every type carries a thin 0.8 m nose pitot, which is excluded here:

| Aircraft | Length m (listed) | Diff | Span m (listed) | Diff | Height m |
| --- | --- | --- | --- | --- | --- |
| f22 | 18.96 (18.9) | +0.3% | 13.72 (13.6) | +0.9% | 4.93 |
| f35a | 16.50 (15.7) | +5.1% | 10.86 (10.7) | +1.5% | 4.78 |
| f15ex | 20.20 (19.4) | +4.1% | 13.16 (13.05) | +0.8% | 5.36 |
| f16c | 15.71 (15) | +4.7% | 10.25 (9.96) | +2.9% | 4.94 |
| fa18e | 19.04 (18.3) | +4.0% | 13.45 (13.6) | -1.1% | 5.15 |
| f14d | 19.84 (19.1) | +3.9% | 19.50 (19.5) | +0.0% | 5.35 |
| typhoon | 16.64 (15.96) | +4.3% | 11.15 (10.95) | +1.8% | 5.28 |
| rafale | 15.95 (15.27) | +4.5% | 10.85 (10.8) | +0.5% | 5.06 |
| gripen | 14.75 (14.1) | +4.6% | 8.65 (8.4) | +3.0% | 4.94 |
| m2000 | 15.07 (14.36) | +4.9% | 9.26 (9.13) | +1.4% | 5.26 |
| su57 | 21.34 (20.1) | +6.2% | 14.26 (14.1) | +1.1% | 4.38 |
| su35 | 21.90 (21.9) | +0.0% | 15.45 (15.3) | +1.0% | 5.61 |
| mig31 | 23.63 (22.7) | +4.1% | 13.62 (13.5) | +0.9% | 5.88 |
| j20 | 21.20 (20.4) | +3.9% | 13.16 (13) | +1.2% | 4.48 |
| j16 | 21.90 (21.9) | +0.0% | 15.45 (14.7) | +5.1% | 5.61 |
| j10c | 17.64 (16.9) | +4.4% | 9.56 (9.75) | -1.9% | 5.36 |
| su34 | 23.34 (23.3) | +0.2% | 15.55 (14.7) | +5.8% | 5.61 |
| f4e | 19.30 (19.2) | +0.5% | 11.85 (11.7) | +1.3% | 5.71 |

Five types match their listed length within 0.5% (F-22, Su-35, J-16, Su-34, F-4E). The other 13 are 3.9-6.2% long:
their nozzles start at the end of the listed fuselage length instead of ending there. Spans are within 3% except
J-16 (+5.1%) and Su-34 (+5.8%). Store placement for the factory presets and a mixed loadout was rendered on every
aircraft (`evidence/after/stores/`). Flight models of every jet were exercised by `airbottest`, `machtest`,
`energytest` and `airsynctest` (all passed).

### F-22 nozzle review

- Hierarchy per side (`models_air.ts`, `f22Nozzle`): `nozzle2d:<side>` group at the hinge line, containing the fixed
  shroud (two sidewalls with raked trailing edges and edge rims, fixed upper and lower decks faired into the aft
  fuselage), the recessed interior duct with dark walls, spray bars and turbine glow, and two flap groups
  (`noz:flapU`, `noz:flapL`) hinged on their forward edges with painted outer skins, heat-stained inner faces,
  edge thickness and hinge fairings. The exhaust attachment is a separate group placed just behind the flap
  trailing edges; it turns with the mean flap angle. Nothing outside the flaps moves.
- Demonstrations: `evidence/after/f22/0-clay-no-exhaust.jpg`, `1-no-exhaust.jpg`, `2-normal-thrust.jpg`,
  `3-afterburner.jpg`, `4-vector-nose-up.jpg`, `5-vector-nose-down.jpg`, a 24-frame sequence `anim-00..23.jpg` and
  `f22-vectoring.gif`; flap angles and plume state for each are in `nozzle-info.json`. Matching baseline views:
  `evidence/baseline/f22/`, side by side in `evidence/compare/f22/`.
- Dimensions: airframe without the nose pitot 18.96 m long (USAF figure quoted in the brief: 18.9 m), span 13.72 m
  (13.6 m), height with gear 4.93 m (5.1 m).
- Known deviations: the F-22 carries the generic nose pitot; the airframe was not compared against the four DVIDS
  orthographic views because they could not be opened from the build container; this is not a reconstruction of
  the real nozzle mechanism.

## Maps

| Map | Load to deploy screen (s) | Ground / sea / air views visible | Land captures reachable (share of capture area) | Route drives arrived | Sea | Air |
| --- | --- | --- | --- | --- | --- | --- |
| Pacific | 10.1 | yes / yes / yes | A 1, B 1, C 1 | 12/12 | connected, 0/720 aground | 5,258 m sky over highest peak |
| Desert | 10.3 | yes / yes / yes | A 1, B 1, C 0.98 | 12/12 | connected, 0/720 aground | 5,744 m |
| Alpine | 11.0 | yes / yes / yes | A 1, B 1, C 0.99, D 0.88 (was A 0.22, D 0) | 16/16 | connected, 0/720 aground | 4,615 m |
| Metro | 12.5 | yes / yes / yes | A 1, B 1, C 1, D 1 | 16/16 | connected, 0/720 aground | 5,544 m |

- Changes: Alpine harbour town moved from a 35-degree hillside to the valley floor, Mountain Pass capture on a
  terrace, harbour, pass and western roads graded (new road `maxGrade` option, 15-22%) with a level junction; before
  this, capture D could not be reached at all and capture A only on 22% of its area. Pacific airfields now sit on
  graded platforms with long ramps instead of steep walls.
- Spawn clearance: every ground spawn on every map passes the server's footprint test for the largest ground
  vehicle (Challenger 2); naval spawns pass for the largest ship (Montana, 281 m, draft 11.3 m) with 720 jittered
  placements and none aground; services (repair, rearm) reachable from both team spawns.
- Driving: `scripts/routedrive.ts` plans a route from each team's first ground spawn to every land capture and
  drives it with the real ground physics after a reverse and a pivot at the spawn; 56/56 arrived, 7 stuck events
  recovered by backing off (`evidence/after/maps/routedrive.log`).
- In the client: for each map a tank, a destroyer and a jet were deployed in turn, with screenshots forwards and
  backwards (`evidence/after/maps/client/<map>-<ground|naval|air>.jpg`). The tank camera sat 4.6 m above the ground
  and the tank on the ground on every map; ships sat within ±0.3 m of the waterline.
- Repeated map changes: eight battles in one page (every map twice), with garbage collection forced before each
  reading. Before the fix, GPU geometries climbed from 803 to 2,548 and textures from 41 to 100, and the menu
  afterwards still held 2,206 geometries and 96 textures. Cause: leaving a battle did not dispose the scene's
  resources, and vehicles removed during a match kept their own plume, glow, haze and track-belt materials. After
  the fix the in-battle counts vary with the units present (551-1,140 geometries, 36-43 textures) without a
  trend, and the menu after eight battles holds 116 geometries and 7 textures; JS heap 316-371 MB in battle and
  320 MB in the menu (`run-parts123-before-leakfix.log`, `run-part3-after-leakfix.log`, `mapclient-3.json`).
- Quality presets: low (0.7 render scale, no shadows, 1,500 particles, 5 km view), medium (0.85, 1024 shadows,
  3,500 particles, 8 km), high (1.0, 2048 shadows, planar water reflections, 6,000 particles, 11 km) are in
  `src/client/settings.ts` (an ultra preset also exists); measured below.

## Missile comparison

Setup (`scripts/missilebench.ts`): Pacific map, open water, defender an Arleigh Burke-class destroyer, defence area
radius 8,000 m, inner boundary 300 m from the defender's centre, launch at 8,500 m ±300 m and within ±70 degrees of
the bow, 60 seeded runs per scenario, one salvo per run, 40 Hz simulation. The same script ran unchanged against
the baseline build and the updated build. Penetration = reached the inner boundary intact / valid launches; hit =
struck the defended ship / valid launches. Every launch was valid and entered the defence area; no launch was
removed for a bug.

| Scenario and missile | Version | Valid launches | Entered defence area | Penetrated | Hit | Invalid/bug removals |
| --- | --- | --- | --- | --- | --- | --- |
| Harpoon-class, low defence | Baseline | 240 | 240 | 180 (75.0%) | 168 (70.0%) | 0 |
| same | Updated | 240 | 240 | 222 (92.5%) | 180 (75.0%) | 0 |
| Harpoon-class, medium defence | Baseline | 240 | 240 | 30 (12.5%) | 16 (6.7%) | 0 |
| same | Updated | 240 | 240 | 80 (33.3%) | 41 (17.1%) | 0 |
| Harpoon-class, high defence | Baseline | 240 | 240 | 29 (12.1%) | 21 (8.8%) | 0 |
| same | Updated | 240 | 240 | 48 (20.0%) | 35 (14.6%) | 0 |
| YJ-18 class, medium defence | Baseline | 240 | 240 | 14 (5.8%) | 12 (5.0%) | 0 |
| same | Updated | 240 | 240 | 57 (23.8%) | 17 (7.1%) | 0 |
| Air-launched AShM, medium defence | Baseline | 360 | 360 | 251 (69.7%) | 250 (69.4%) | 0 |
| same | Updated | 360 | 360 | 251 (69.7%) | 250 (69.4%) | 0 |

Change in percentage points (penetration / hit): +17.5 / +5.0, +20.8 / +10.4, +7.9 / +5.8, +17.9 / +2.1, 0 / 0.
95% Wilson intervals, the outcome of every launch, interceptor statistics and runs at 20 Hz and 80 Hz are in
`evidence/missiles/BENCHMARK.md` with every trial in `BENCHMARK-trials.csv`. One defect was found and fixed: the
baseline interceptor fuse sampled once per tick, so interceptors could pass a missile between two samples without
detonating (109 to 198 such pass-throughs per defended scenario in the baseline, 0 after the fix). A run of the updated code
with only the defect fixes and the old class aids is listed separately, so the effect of the fix and of the tuning
can be told apart.

Missile classes (`src/shared/missiles.ts`; game balance values, not claims about real weapons): short-range IR AAM,
medium-range radar AAM, long-range heavy AAM, light AShM, heavy AShM, high-speed AShM, precision air-to-ground
missile, SAM (the brief's eight), plus guided bomb, point-defence missile, ATGM and torpedo. They differ in
guidance, speed (270-900 m/s), range (3.8-12.5 km), agility, damage, countermeasure response, penetration aids
(terminal sprint, weave, jamming, sea skimming, hardening), station kinds, size and capacity cost.

## Loadouts and skins

Mixed loadouts (equipped in the armory, deployed, fired in battle and rearmed at the airfield;
`evidence/after/mixedfire/`):

| Aircraft | Loadout (origin labels) | Fired | Result |
| --- | --- | --- | --- |
| F-16C (US) | 2 PL-10 (China), 4 R-77M (Russia), 2 KD-88 (China) | PL-10, R-77M, KD-88 (salvo of 2) | each launch left the pylon and flew; ammo and drawn stores dropped; rearm restored all stores |
| Su-35S (Russia) | 2 AIM-9X (US), 4 Meteor (Europe), 2 AM39 Exocet (France) | AIM-9X, Meteor, Exocet salvo of 3 | as above; the Exocet salvo damaged the target ship (7,800 to 6,400 hp) |
| J-10C (China) | 2 IRIS-T (Europe), 2 AIM-120 (US), 2 GBU-12 (US) | IRIS-T, AIM-120, GBU-12 | as above |

In all three runs the target drone was destroyed. The KD-88 and GBU-12 launches did not register damage on the target
ship within the test's wait; this was not investigated further. The server validated each custom loadout
(station kind, bay size, payload capacity, guidance) and rejected none for its country label; the armory explains
any rejection (`evidence/after/armory/`).

Skin themes (exact compatibility; `evidence/after/skins/<theme>-<vehicle>.jpg`):

| Theme | Vehicles | Markings |
| --- | --- | --- |
| Air Force Anniversary | f16c, f15ex, j10c, typhoon | fin art, fuselage side band, nose number, wing markings |
| Display Team | gripen, m2000, rafale, typhoon | fin art, side lettering, mirrored wing art |
| Ocean Patrol | fa18e, f14d, j16, su34 | fin art, nose number |
| Naval Commemoration | burke, type055, type45, kirov, atago, fremm | bow numbers, commemorative ribbon amidships |
| Arctic Brigade | leo2a7, t90m, t80bvm, strv122, type10, k2 | turret number, hull emblem |
| Desert Storm Line | m1a2, merkava4, chally2, leclerc, ariete, type99a, m3a3 | turret number, hull marking |

Markings are projected onto each vehicle's own surfaces; every mark was checked for reading direction, upright
orientation and stretch (`themesheet.json`). In the client (`evidence/after/skins/client/themecheck.json`, 19 of 19
checks): an incompatible vehicle does not offer the theme, the choice is saved and still selected after a reload,
the battle model wears it, and hit points, speed, armour and weapons equal the vehicle's definition.

## Performance

All numbers are from this container: Intel Xeon @ 2.10 GHz, 4 cores, 15.7 GB, headless Chromium, SwiftShader
software WebGL (no GPU). They show relative load between presets and maps, not what a GPU achieves. Nothing was
measured on the target Ryzen 9 9950X / RTX 5070 Ti, and no estimate for it is given.

Per map at the medium preset, 1280x720 window (1088x612 drawn), offline practice with AI bots, 6-second samples:

| Map | View (vehicle) | Load s | Avg FPS | Avg / p95 / max frame ms | Draw calls | Triangles | JS heap MB | Units (ground/ship/air) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pacific | ground (Challenger 2) | 10.1 | 0.6 | 1567 / 1617 / 1617 | 1,037 | 739,736 | 392 | 3/8/2 |
| Pacific | sea (Burke) | 9.2 | 1.0 | 981 / 1033 / 1033 | 738 | 377,982 | 357 | 4/5/5 |
| Pacific | air (F-16C) | 11.7 | 1.1 | 950 / 1017 / 1017 | 1,016 | 462,420 | 356 | 4/4/7 |
| Desert | ground | 10.3 | 0.9 | 1100 / 1183 / 1183 | 1,057 | 482,484 | 401 | 2/9/2 |
| Desert | sea | 8.1 | 1.1 | 883 / 933 / 933 | 722 | 352,454 | 363 | 5/6/3 |
| Desert | air | 14.6 | 1.1 | 942 / 2650 / 2650 | 926 | 374,180 | 339 | 5/6/3 |
| Alpine | ground | 11.0 | 1.1 | 938 / 1233 / 1233 | 795 | 447,402 | 340 | 4/7/4 |
| Alpine | sea | 10.3 | 0.9 | 1057 / 1083 / 1083 | 910 | 408,938 | 382 | 4/8/2 |
| Alpine | air | 6.9 | 1.4 | 717 / 733 / 733 | 657 | 324,090 | 375 | 2/5/7 |
| Metro | ground | 12.5 | 0.6 | 1556 / 1617 / 1617 | 862 | 651,492 | 361 | 5/9/0 |
| Metro | sea | 6.9 | 0.8 | 1258 / 1283 / 1283 | 794 | 596,240 | 351 | 3/9/3 |
| Metro | air | 9.6 | 0.8 | 1187 / 1300 / 1300 | 954 | 565,306 | 355 | 5/4/6 |

Presets on Metro in an M1A2, 1920x1080 window, 8-second samples:

| Preset | Drawn size | Load s | Avg FPS | Avg / p95 / max frame ms | Draw calls | Triangles | Shader programs | JS heap MB | Units (ground/ship/air) | Missiles in flight |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| low | 1344x756 | 8.1 | 1.7 | 581 / 650 / 650 | 748 | 508,856 | 48 | 366 | 3/7/4 | 4 |
| medium | 1632x918 | 10.5 | 0.7 | 1347 / 2050 / 2050 | 1,030 | 725,814 | 52 | 353 | 3/10/1 | 2 |
| high | 1920x1080 | 13.2 | 0.4 | 2844 / 3067 / 3067 | 1,425 | 1,073,020 | 87 | 347 | 7/5/3 | 5 |

Every sampled frame took over 100 ms on this software renderer, so the "spike" count is not meaningful here. Load
time is from pressing Start to the deploy screen.

## Regression checks

| Check | Result | Log |
| --- | --- | --- |
| Headless: simtest, collisiontest, gunnerytest, navaltest, newships, penetrationtest, i18ncheck, machtest, airbottest, airsynctest, energytest, roadcheck, mapcheck | all exit 0; every PASS line passed | `evidence/after/regression/*.log`, `summary.txt` |
| nettest against the production server (room list, join by code, spawn, see each other, skins synced, movement, reconnect) | all passed | `evidence/after/regression/nettest.log` |
| Two real browsers online on the production build (create room, join by code, deploy, see each other move, reconnect to the same vehicle) | passed | `evidence/after/delivery/mp/mp.log` |
| Touch, mouse and keyboard controls in the client (inputcheck) | 26 of 26 passed on the final build, after fixing a gun-laying regression it found (see below) | `evidence/after/delivery/input-final/inputcheck.log` |
| Offline start of the production build with outside requests blocked | passed, 0 external requests | `evidence/after/delivery/offline-final/` |
| Live language switching (EN/ZH/JA) | not re-run in this session; i18ncheck passed (362 ids present) | |

`roadcheck` measures the road ribbons the renderer draws against the terrain (the vertex shader also drapes their
vertices on the terrain detail level drawn under them). At delivery it showed Alpine ribbons floating up to 1.79 m and
buried up to 2.99 m where they crossed sharp folds of the terrain. Since pass 27 the ribbons are cut along those folds:
every map is within 0.19 m above and 0.14 m below the ground.

Regression found and fixed at the end: the controls check showed the tank gun laying on a tracked point in only 2 of
12 attempts while driving (the original build: 10 of 12). The Stage 2 change that lays elevation from the gun
trunnion computed the elevation in world space, while the turret's elevation is relative to the hull, so any hull
pitch or roll on uneven ground left the gun off target. It is now computed in hull coordinates
(`aimTurret` in `src/shared/physics.ts`). After the fix: simtest, gunnerytest, collisiontest, penetrationtest and
navaltest pass again (`evidence/after/regression/after-aimfix/`), and the controls check passes 26 of 26 on the
rebuilt production build; the gun laid in 9 of the 10 attempts that had a visible target point. The tank drive,
map, loadout-firing, skin and two-browser tests ran before this fix; the fix changes only the elevation target when
the hull is tilted.

The controls check's "window blur releases held keys" step also failed on the original build with the same script:
it read the steering value 200 ms after pressing D, before a frame had run on this software renderer (frames take
600 ms or more). The step now waits up to 5 s for the first frame before reading; with that change it passes on
both the original and the updated build (`evidence/baseline/input/`).

## Delivery and limitations

Included: source (`src/`, `dev/`, `scripts/`), procedural assets (all models, textures and sounds are generated at
runtime; `public/` holds the static files), `package.json` and `package-lock.json`, the matching production build in
`dist/`, README, STATUS, CHANGELOG, DEPLOY, this report and `asset-audit.json`. Launch: `npm ci --omit=dev && npm start`
(production build) or `npm install && npm run build && npm start`. Not included in the archive: `node_modules`, build
caches and credentials; the git history with every stage checkpoint is delivered separately as
`steel-horizon-history.bundle`.

Completed: tank rebuild (15/15), F-22 nozzles and demonstrations, map fixes and audits, map-change leak fix, missile
catalogue and benchmark, mixed loadouts, six skin themes, build, offline start, online test.

Partial:
- Ships: audited and tested, not rebuilt (hull lines, superstructure massing and class silhouettes unchanged).
- Aircraft: audited, not rebuilt; 13 types 3.9-6.2% longer than listed; generic nose pitot on every type.
- F-22 airframe outside the nozzles unchanged and not compared against the orthographic views.
- Tank silhouettes not compared against reference images; Merkava Mk 4 height 6.8% low.

Blocked: silhouette comparison against references. The build container's network policy refused all seven links
in the brief's reference register (DVIDS, USAF and US Army hosts; proxy CONNECT 403,
`evidence/after/delivery/reference-access.txt`), so no reference image or page was opened. Nothing in the code
blocked any item.

Untested: frame rates on any GPU or on the target hardware; mobile devices (touch was emulated in desktop Chromium);
live language switching in this session.

Known defects:
- The KD-88 and GBU-12 in the mixed-loadout test did not register damage on the target ship.
- South Dakota is 5.1% longer than its hull data.
