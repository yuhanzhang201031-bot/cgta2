# Changelog

## V168 · Ignition · 2026-12-20

- Replaced both intro soundtracks with an original 7.5-second stereo cue. The main hit lands at 5.2 seconds with the title.
- Removed the sound switch. If audible autoplay is blocked, a tap starts the film. Menu entry still waits for playback to finish.

## V168: AI bombers raid the airfields

- Both computer teams now fly airfield strikes: one bomber per team at a time, the first about 90 s in and the next 90-140 s after the last one is shot down or has bombed. It carries dogfight missiles and bombs, climbs to about 3.9 km (above the 3.3 km reach of the airfield laser air defence), flies at the other side's airfield and drops its whole stick in one pass when the predicted fall (the same calculation as the player's drop box) lands in the target box, then heads home. Weaker pilots aim worse: up to about 450 m off on Easy, 220 m on Normal.
- When an enemy bomber comes within 10 km of your airfield: "Warning: an enemy bomber is heading for our airfield. Intercept it!" Allied raids are announced too.
- Airfield laser sites no longer track falling bombs (conventional or nuclear gravity bombs); they still engage aircraft and missiles, including the nuclear cruise missile.
- scripts/striketest.ts runs AI-only matches on every map: matches end by airfield strike in 6-12 minutes or run to the time limit.

## V167: Airfield strike, bomb drop box and the nuclear option

- New objective in Air vs CPU: put the enemy airfield (runway, apron and hangars, outlined in red on the ground) out of action. Two conventional bombing runs do it (bombs within 4 s of each other count as one run), or one nuclear burst over it. That ends the match: "Your team destroyed the enemy airfield". The status line under the score shows both airfields' runs and whether the nuclear strike is unlocked.
- Bomb drop box: with a bomb selected, the predicted fall is drawn as a dotted arc ending in a box on the ground, with the time to impact and the distance; it turns green over the enemy airfield. For a nuclear weapon it also marks the burst point and the 1.2 km blast ring.
- Nuclear weapons (game rules): a nuclear gravity bomb (free fall) and a nuclear cruise missile, for the T-4 and the H-6N only, one per sortie, on the centreline station. They can only be flown while your team leads by at least 25% of the starting victory points; otherwise the aircraft deploys without it. Losing the aircraft with the weapon still aboard drops your team to 40% of its points. The weapon air-bursts about 400 m up; everything within 1.2 km takes the blast, your own side included, and missiles in flight are destroyed. Armoured ground vehicles are sealed against it and take only 30%. The burst has a white flash, a cooling fireball, a shock ring, a base surge and a mushroom cloud that climbs about 3.5 km and drifts off; sound and shake arrive at the speed of sound.
- Only local games use these rules; online rooms are unchanged.

## V166: Swing wings stay on, and a station-by-station armory

- Fixed the B-1B (and B-1A) and Tu-22M3 swing wings flying off the airframe. Their outer wing data was written in absolute coordinates but read as panel-relative, so at low speed the panels were already swept 50-60 degrees and grew 3-4 m too long, then turned another 30-45 degrees at speed until they stuck out behind the tail. The panels now pivot at the glove: B-1 15 to 67.5 degrees, Tu-22M3 20 to 65 degrees. The other 38 Air vs CPU airframes were rendered from four sides with gear up and down and have no detached parts.
- The armory is now set station by station. Open a pylon pair, a centreline station or a bay section and pick its store from the stores that fit; each store hangs exactly where you put it on the 3D model. One-tap Air superiority, Ground attack and Anti-ship presets fill every station for the aircraft (the aircraft's own nation's stores first), next to the factory presets and three saved slots. Up to 6 store types and 48 rounds of one store per loadout.
- New weapon types: unguided rocket pods (LAU-61 Hydra 70, B-8M1 S-8; two rockets per trigger pull), unguided bombs (Mk 82 on twin racks, Mk 84, FAB-500), land-attack cruise missiles (AGM-158B JASSM-ER, Kh-101, KD-20) and the Kh-22. Rockets and iron bombs never lock or steer. Anti-ship missiles can now go in bomber-size bays (the bay size check still keeps them out of fighter bays).
- The 22 added Air vs CPU airframes (J-35, F-16A/B/D, F-15A/C/E, Su-27/27UB/30SM/33, J-11B, J-15, Meteor F8, Mirage IIIC, T-4, H-6K, H-6N, Tu-22M3, B-1B, B-2, B-21) now carry their own weapons instead of the F-16C's hidden load. Each has its own stations, bays, payload capacity and guidance limits (bombers have no air-to-air fire control; the Meteor has no radar), presets, and the armory button on the selection screen. The local game checks the loadout against that airframe; the network server ignores it, so online rooms are unchanged.
## V165 · Manual falling leaf and idle exhaust · 2026-12-20

- Removed the one-touch falling-leaf pose and its solo battle shortcut. The flight practice maneuver still responds to the pilot's controls.
- Powered jets now show a red liner and short dry exhaust at rest. Braking no longer extinguishes the plume. Afterburning types retain their own ignition timing and shock cells.
- At full throttle, hold Shift or use the practice afterburner control to see the effect. Flight dynamics are unchanged.

## V165 · Exhaust and intro · 2026-12-20

- Merged the 47-profile exhaust branch with the full roster and added ten airframe-specific settings. The new shader replaces the legacy cone during flight. High effects also enable heat distortion in practice.
- Matched nozzle origins on the extra aircraft and kept non-afterburning types clear of shock diamonds. Flight mechanics and ship models are unchanged.
- Normal launches play the 7.5-second intro, with the Steve Horizon wordmark and menu entry after playback. Direct mode links and room invitations remain available.

## V165 full integration · 2026-12-20

## Twin Strait 200 km: a streamed map

- New map of 204.8 x 204.8 km with real terrain, about 470,000 buildings, roads, woods and seven airfields. It is read tile by tile from a separate data folder (`maps/map200/`, see DEPLOY.md) and offered only where that folder is installed. The four generated maps are unchanged.
- Ground, water, scenery, minimap, bots, collisions and the multiplayer server all work from the same tiles. Checks are in `scripts/big/`.

## V165: Heron fairings and Ternlight bow

- The fictional Heron transport has two tapered lower fairings and four smoother transitions from the wing to its upper housings. Its four propellers and the aircraft roster are unchanged.
- The Ternlight rescue boat has a low six-pane deck skylight and five segmented bow pads on each side in its close-up model. Its distant model is unchanged.

## V164: Keep your view when changing practice maps

- In unarmed flight practice, changing maps keeps your supported camera mode and manual look angle. The shareable practice address now follows the aircraft that actually finished loading. Refresh restores the selected map and aircraft at a fresh parked start, not the previous flight.
- Four windswept pines now break up the grassy shoulder of the Pacific coastal road, with bent crowns and a lower-detail version. No road, collision, or multiplayer rules changed.

## V163: A visitor pass you can resume

- Leave the fictional Metro port visitor centre and pick up your visit in the same browser tab. The pass keeps your spot, check-in stamps, and last ferry timetable. In-progress restarts ask for confirmation; other activities and settings are untouched. Browser storage restrictions can limit persistence.
- The alpine coastal backdrop beneath the eastern twin peaks now has a sculpted cirque: darker beds of rock cut through the snow, with a moraine rim and a deeper snow pocket. The scenery stays outside the playable boundary. No spawn, road, flight, collision or multiplayer rules changed.

## V162: A clearer offline mission shelf

- Find existing offline missions by activity: All (9), Vs CPU (1), Flight activities (4), and On the ground (4). The shelf remembers your choice for this session. Returning from the district exploration restores its card and keyboard focus instead of dropping you at the main menu.
- Three wind-shaped planted beds line the fictional Metro port's public boardwalk: salt grass, ground cover and coastal stone edges change as you walk from the quay toward the Sunprint Yard. The existing path and interactions are unchanged. Near details adapt to the graphics preset.
- The existing playable F-14D has rounded twin-fin root fairings, a muted original tail marking with a small 014 stencil, and a simplified marking at distance. This is a cosmetic update to the offline roster entry, not a new aircraft or a change in flight behavior.

## V161: A ferry lounge for the Metro port

- Walk from the existing fictional Metro port visitor station into a new ferry lounge. A sawtooth skylight lights the wave-tile wall and two benches. Read three model-boat departure cards and return on foot. This is one room added to the station, not a separate building or a new mission.
- The concrete bases of the port incline railings now show offset casting seams, rain stains, patch repairs and a darker foot. The travel surface, road collision and outer railing profile are unchanged.

## V160: A steadier offline air camera

- In local air matches, switching camera or using recenter ends the old look drag; the flight-control finger stays engaged. A new drag can look around normally.
- The rotate-device overlay no longer blocks the formal offline air match in portrait. Exit restores the ordinary orientation behavior for other modes. The 40 selectable aircraft, physics, CPU rules, network roster, and both optimized sightseeing islands are unchanged.

## V159: Lighter Two-Island sea routes

- Both offline sightseeing islands now construct only the chosen aircraft at entry, then reuse previously seen ones. Water-only tiles beneath the opaque sea are not generated. Shoreline geometry and the nine visual choices are unchanged.
- At 500 game km this removes 40 of 49 startup terrain tiles; in a software WebGL replay draw calls fell from 41 to 24. This is not a hardware FPS measurement. The main graphics preset does not yet control the islands viewport.

## V158: Forty choices in formal offline air matches

- Offline Missions → Air vs CPU now offers 40 individually inspectable, selectable aircraft, up from 18. The 22 additions carry their own visible exterior into the local player's scene. They are existing art newly integrated into this mode; all 22 share an existing arcade flight slot and the existing match rules. The network roster, public-room availability and CPU opponents are unchanged. The nine-plane Two-Island tour remains separate.
- At the fictional Metro port, the quay walking route now has a folding visitor map showing the player and activity points. The Pacific wharf has inset drainage seams in its existing surface; this does not change collision geometry or add draw calls.
- The Manta trainer has its own cockpit panel for first-person flight. No new weapon, sensor or real aircraft simulation is included.

## V157: Your canopy, a solid Pacific deck, and two playable museum airframes

- Local players with a hinged canopy can press O or tap the canopy button in flight practice and the usual flight view. Parking no longer silently opens the player's canopy. The Kestrel and Heron have visible rim seals; the fictional Heron cabin now shows its own speed, altitude and attitude panel. Fixed windshields do not offer the button.
- The stationary carrier in the normal Pacific map has a solid upper deck that matches its visible outline. The sea outside and below it stays water. This is passive game-world contact, not a moving or serviced carrier; the existing separate carrier shortcut remains.
- The J-5 and F-4C museum exteriors are now flyable on the 131 km and 500 km Two-Island Sea Route. Select them on the map and use the usual controls to go to the other island. Both routes have nine selectable aircraft, up from seven. The separate checkpoint contest still has five and the offline air-versus-AI roster remains 18; these are not two new combat models or a public multiplayer service.
- Rejoined two desert bridge caps and one alpine cap; the optional desert parking challenge allows reversing from the bridge without an invisible start-line stop. Added near-view rubber detail to Slate track shoes without changing geometry, driving rules or remote levels of detail.

## V156: Inspect the aircraft you selected

- From the formal offline air pregame selector, inspect the current aircraft exterior in the existing preview. Rotate, zoom, reset and return without losing the selection. This adds neither planes nor weapon features. Direct air-duel navigation on a browser without WebGL 2 shows roster names instead of implying a playable 3D scene.
- The Metro port visitor center has a miniature island relief on its existing route table; the original pedestrian route and collisions are preserved. The practice bay west shore uses wet gravel, shell sand and sparse grass at medium/high quality without extra geometry or changes to the low tier.
- In the fictional Kestrel T‑1 practice only, foreground hitches no longer slow the visible wheel deployment independently of elapsed game time. Takeoff, landing, off-strip stopping and input release retain their prior game rules.

## V155: A walk to the Sunprint Yard

- The Metro port boardwalk now continues across a small footbridge into a fictional cyanotype art yard. Walk between the frame, rinse tray and drying line, then return to the bridge to collect the seaweed artwork. Keyboard and touch use the same progression. The current tab retains the art step when leaving and re-entering the harbor; repeating it does not clear the two older boardwalk entries. The visitor station and crane views remain separate.
- On the playable J-20, 24 shallow metallic rim accents replace the generic round canopy beads. The near exterior uses one fewer mesh and 324 fewer triangles; the distant model is unchanged. No aircraft were added; no flight or combat rules changed.

## V154: Optional local three-round air series

- The first formal offline air battle now offers the existing single match or a series of up to three rounds. Each completed ordinary local match produces one result. First to two wins ends it early; draws use a round, and equal wins after three results is a drawn series. Previous aircraft selection and match options carry to the next explicit start. Replay resets the series score; leaving returns to Offline Missions. No server, new combat rule, or new aircraft.
- Unarmed flight practice leaves an aircraft safely stopped beside the runway without dispatching the service cart there. Taxi back to the selected strip to resume the existing inspection. No flight-performance changes.
- The two Alpine Coast runway shoulders have irregular wet/silt margins on medium/high; markings and collision are unchanged. In the Metro harbor promenade, 170 existing board faces use new scale-appropriate weathered wood grain with no extra drawing batches; the old walk and both stops are unchanged.

## V153: Air battle from Offline Missions; smoother flight practice

- The title screen now opens with Offline Missions as the main first button and keyboard focus, not the tutorial. An explicit first card in Offline Missions opens the existing local team air battle with map, difficulty, team size and time controls before the normal aircraft/deployment screen. Direct link: #offline-missions/air-duel. Battles opened from this card return to Offline Missions; old main-menu battle setup, practice and gate racing remain separately accessible. Added Chinese, English and Japanese copy, keyboard focus and a portrait menu shortcut.
- Foreground frame hitches in flight practice used to discard simulated time. Bounded substeps now retain the motion of a 200 ms frame; hiding the page pauses practice and does not replay the time on return.
- This is an entry point and simulation-time fix, not a new arsenal: no aircraft models added, no network service or equipment changes.

## V152: East Cut parking return

- The offline Desert mission now offers a second, manually driven loop. Align the unarmed survey crawler with the far ground mark, stop completely and confirm, then reverse into the home bay. The result shows both offsets in game metres. Switch between the original two geology stops and the parking challenge without losing either run during the visit.
- Park from chase or overhead view using keyboard or touch. Both world-space bays follow the terrain. Reject moving, out-of-order and off-target confirmations; restart and exit keep their previous meanings. No timer or new simulated vehicle performance.
- Eleven desert rosettes in four roadside clusters add close-up leaves and stalks, using one near draw and none at distance. The new plants are scenic only. No collision changes, aircraft changes, additional network vehicle, or new real-world equipment in this release.

## V151: Caliper S-7 on the two island routes

- A seventh selectable airframe, the original unarmed Caliper S-7 survey jet, joins both the 131 km and 500 km offline island maps. Its sweeping ivory/teal wings, glazed observation nose, coral markings and high tail are new geometry, not a livery on an existing airframe. It can be hand-flown or selected for a guided tour, and is the fifth choice for the local two-round gate rally. Switch in flight without restarting or losing your race score.
- Both routes gain fine cross-pattern wavelets in the sea shader. Highlights break up differently under daylight and late sun. This does not change terrain, weather selection, flight speed, aircraft handling, timing or scoring.
- The mission count stays at eight, with six museum exhibits. The S-7 is a playable local airframe, not an exhibit, network aircraft, or new multiplayer mode. No real-world performance or combat systems are simulated by this update.

## V150: Two islands, two lights

- Both 131 km and 500 km island flights now offer a mid-flight daylight / late sun selector. Clouds have shaded pockets and sun-facing edges; at low angles the sea reflects a silver or amber path with broken wave crests. Distant haze and the light on the islands change with the sky. Reduced motion holds cloud and water animation still without pausing the flight.
- The fictional Heron trainer gets new close-range observation windows with inset glass, seals, sills and painted reflections. The far model, other aircraft and flight behaviour remain unchanged. The Heron is in the trainer selection, not a seventh aircraft on the island routes.
- Includes a three-size scene-controller test for both routes: change light before and during manual flight without resetting the pilot or camera. Replay the original 1×/4× trips and two-round games; their scores, arrival times and distances match V149. Offline missions and exhibit counts stay at 8 and 6; there are no additions to public multiplayer, vehicles or combat.

## V149: Along the quay

- Inside the existing East Asia Port City offline mission, an original pedestrian boardwalk offers two distinct close-up 3D landmarks: a brass wind chime and a shell relief. Walk up and log each one using keyboard or touch. Both records complete the walk; it supports restarting and returning to the harbour. Journal progress can be retained within the current browser tab when session storage is available. The visitor station and crane views remain separate.
- The H-2 Tidepool C course gets tapered shore edges, a damp bank, a stepped wooden lookout and two-tier rails. These are visual changes only; both hand-flown H-2 courses are unchanged.
- The three-language mission menu, version notes and portable instructions now describe the boardwalk. No change to online rooms, vehicle rosters, double-island competition, or the V147 canyon driving task.

## V148: Tidepool watch

- Lark H-2 Hover Cruise now offers a second manually flown route: leave Pad A, hover at Tidepool C for three continuous seconds, then return to A for a gentle landing. The player can switch back to the original A-to-B route. The shore lookout and distant rocky tide pool are built for this course, separate from Two Islands.
- Three separate rocky tidal pools now appear at close range along the southwest bay on the main Pacific Islands map. They share one near-scene draw batch and do not change ground collision. This is a different location from the H-2 course.
- The official mission entry and portable instructions explain both routes. No changes to the overall offline mission count, public multiplayer, vehicle rosters, Double Island competition, or V147 canyon inspection.

## V147: Canyon east bank roadcut inspection

- New direct Offline Missions entry: visit the fictional canyon bridge east approach in Desert Frontier. Drive the unarmed tracked trainer, stop at both observation sites and record them. The survey has an end state, replay and a return to the mission menu.
- Five groups of layered sandstone and loose fragments on the east shoulder share a single new nearby render batch. They are not physics objects; the drivable road surface is unchanged.
- A rolled rain cover with folded hems, two straps and buckles adds a single close-up batch to the existing Slate trainer exterior. Its distant model and driving controls stay the same.
- The existing island tours and Gate Rally, Lark H-2 mission, historical exhibits and main rosters are unchanged.

## V146: Two Islands northern aircraft and Lark H-2 hover mission

- Choose MiG-31BM or F-15EX in free sightseeing or the unarmed Gate Rally on both Two Islands map sizes. The existing Su-30, J-20, Salt Bay Tern and Ocean Arclight remain in sightseeing; Su-30 and J-20 remain in Gate Rally. Aircraft selection changes the visible model and chase view, not speed, scoring or the main vehicle roster.
- Offline Missions → Lark H-2 Hover Cruise: hold a steady hover above Pad A for three seconds, then land on Pad B. Keyboard and touch are supported. The original helicopter free practice remains available separately.
- Both maps, speed/time controls and trip log are unchanged, as are the existing offline missions and museum. No new ships, weapons, battle mechanics, networking or real aircraft performance figures.

## V145: Two Islands unarmed Gate Rally

- Offline Missions → Two Islands → 131 km or 500 km → Gate Rally starts optional offline competition against a visible computer aircraft. Choose the Su-30 or J-20 exterior. Race for five gate points per round, two rounds total, with neither side scoring on a simultaneous arrival. The board shows both scores and declares a win, loss or draw. Advance to round two, replay the entire match or return to sightseeing.
- The two new exteriors use the same arcade scenery flight controls and speed, not real aircraft performance. The competition has no weapons. Both exteriors are also selectable in free viewing; V144’s original two aircraft remain in free viewing. Returning restores the original tour position, aircraft, viewing speed and trip log.
- This optional mode does not replace the two existing tours, other offline missions, carrier approach, visitor centre or museum. No changes to the main aircraft roster, multiplayer, combat or terrain.

## V144: illustrated Two Islands route chooser and scenery aircraft

- Offline Missions → Two Islands now presents the 131 km and 500 km maps as illustrated cards. The first card still takes default focus; the game only loads the chosen landscape. Both maps retain their existing island routes and offline trip log, with a larger view of the scenery.
- Each map now has two selectable unarmed fictional aircraft in its bottom bar: Salt Bay Tern and Ocean Arclight. The 131 km map starts with Tern; the 500 km map starts with Arclight. Each aircraft has its own exterior, visual bank and chase framing. You can switch without resetting the same crossing; time scale, scenery speed and controls are unchanged.
- This is a change to the separate scenery flights only. No aircraft have been added to the battle or online rosters. Original maps, Metro visitor centre, carrier practice and museum remain available.

## V143: Two Islands trip log and pace display

- Offline Missions → Two Islands: record a crossing in either direction on the existing 131 km or 500 km scenery map. The viewing panel separates in-game speed from the 1×/2×/4× time scale. Accumulated mileage and active game and screen times are shown for this crossing; pause pauses both clocks. On arrival, view the crossing summary and start again or fly the reverse direction. It is a local sightseeing log, not a battle score.
- Exterior art only: refine the MiG-31BM canopy edging in the existing unarmed solo practice model and the stern deck markings on the existing FREMM. No new vehicles, changes to aircraft speed, game physics or online rules.
- The original offline missions including the V142 visitor centre, both map selections, the carrier landing practice and museum all remain available.

## V142: Breakwater Visitor Centre

- In the existing Metro quay overlook, choose Walk into visitor centre. Follow the fictional site's route model and crane window, then go back outside to hand in the visitor card. There are two stops and a replay option. Keyboard and touch are supported. Returning restores the original quay view and its crane controls.
- The visitor walk has its own small walkable area. Its doorway and furniture are solid only in that area; it does not change the actual Metro road, traffic, terrain, or battle world.
- Ground practice's Quick Guide returns keyboard focus to the right place when opened or dismissed. One Metro pocket-park entrance has new plants, and the existing unarmed J-20 practice model has darker rear-belly panel art. These are accessibility and exterior-art changes, not vehicle or weapon changes.
- The two separate 131 km and 500 km scenery flights, other offline tasks and museum remain available. No roster or online rules changed.

## V141: Two Islands · 131 km and 500 km scenery choices

- The existing Offline Missions → Two Islands card offers two separate maps. The original 131.072 km map is the default selection; choose 500 km for a new circular ocean route with two islands. It has manual flight and guided travel at 1×, 2× or 4×. Map sizes are diameters, not straight-line flight distances.
- The web version loads only the chosen landscape. The portable edition bundles both without needing the network. The selected view still runs in the original isolated scene and returns to the mission card.
- Existing game maps, carrier and other offline routes, museum, models and online play are unchanged. Neither Two Islands landscape includes combat.

## V140: Two Islands offline scenery flight (2026-12-19, UTC+09:00)

- Offline Missions → Two Islands opens a separate unarmed scene in the game, and in the portable edition. Start at either island and steer manually, or let the route guide follow the coastline. The circular area is 131.072 game kilometres across; this is scenery practice, not an air combat map.
- The existing four game maps, four original offline routes, Pacific carrier practice, offline warm-up settings and museum entries are unchanged. This version does not add a separate 500 km map, online roster, aircraft or equipment logic.
- Closing the scene returns the player to the mission card. The integrated view is an internal menu action, not a standalone web route.

## V139: calmer offline openings · Pacific deck route · aircraft inspection

- Offline games with bots can use no warm-up, 15 seconds (default), or 30 seconds. The countdown starts after first deployment. NPC activity and scoring wait, then the existing NPC arrival intervals resume. This does not change weapon behavior or online matches.
- Offline Missions now has a Pacific carrier landing practice shortcut for the existing unarmed J-15. Regular Pacific matches keep their original decorative carrier and maps. The four earlier offline missions and museum remain available.
- Flight Practice has a close orbit camera for inspection. Drag to look around the aircraft and toggle again to return to the previous view. The option is for single-player practice.
- Artwork only: the J-16 training canopy has a neutral tint; the Slate trainer's separate tread links have more varied wear; the Type 055 model's static aft shutters have clearer seams; the East Asian Port causeway has a continuous visual rail at its mainland ramp.
- Offline package still uses one HTML entry plus local museum pages. No new online roster, equipment logic, physics specifications or 100 km map.

## V138: J-15 exterior finish · civilian boat wakes

- The existing J-15 in Flight Practice has a slimmer, shaded join and small fastener strokes on the upper and lower wing skin. Find the jet in the carrier aircraft group. The artwork does not move, alter the flight model, or create a new aircraft slot.
- The three existing unarmed workboats retain their wake shapes. Their foam now fades across shallows at the shore instead of drawing on dry land. This is a visual change; shoreline height, collisions, handling and vehicle selection are unchanged.
- Expanded notes on the main menu explain these two changes. Existing aircraft, four offline mission routes and the six museum pages are preserved.

## V137: playable aircraft exterior art · desert roadside

- J-20: the existing solo runway aircraft has a smoke-grey canopy and a narrow light rim on its opening frame. The far view keeps the same tint; not a new aircraft or a change to its flight behavior.
- F-14D: the rear seat and headrest now fit beneath the existing canopy. Front cockpit view, gear and flight controls are unchanged.
- Su-35S: improved exterior glass tone and a thinner curved windshield border in the existing model, including the distant view.
- Desert Frontier: one western road segment gains layered sandstone shoulders, rock fragments, shaded ledges and dry plants. World contact, roads and collisions are unchanged; the art is not a new driving route.
- Pacific: medium and higher graphics add weathered basalt shelves and mineral flecks along the southeast cape. The low setting and driving surface are unchanged.
- Tide Run, depot district, Tideglass, Metro quay overlook and the six viewing-only museum pages stay available in the portable edition. No change to the online roster, physics, combat or networking.

## V136: Tide Run · desert caprock skyline

- Offline missions → Tide Run: choose the unarmed Kestrel T-1 or Tern T-2, steer through six gates using keys or touch, and compare split times and aircraft-specific offline records. A missed gate restores a short approach without stopping the timer; pause freezes it. This arcade mode is not a flight-performance simulation.
- Desert Frontier: three distant rock formations reshape the northern skyline. They are outside the playable boundary; terrain contact, roads, bridges and the other maps are unchanged.
- The separate museum catalogue points to the existing Me 262 and F-4C exhibits plus four new exhibits: J-5, MiG-15bis, six-view F-104C and the Royal Yacht Britannia. The four model pages load only when opened. Exhibits are not playable aircraft or ships.
- Depot district, Tideglass, quay overlook, Slate driver view and Kestrel liveries remain available. No networking, room or combat updates.

## V135: driver view · steadier walking · aircraft finish

- In unarmed ground practice, enter Slate and choose Cab (or press X) for an independent driver view. Switch back to orbit from the same button. The view is reset on exit, replay, a map or a loss of focus. This is not a replica military sight.
- A held walk command can recover a bounded portion of a brief frame stall in free walk and the depot district. Blocked doors and walls stay solid; transport, timers and timed drill behavior are unchanged.
- Heron transport has a distinct service belly panel, seams and 32 rivet heads. Kestrel T-1 has five additional paint schemes visible in the airframe study; they do not change the aircraft geometry or controls.
- The air archive contains an independent, rotatable F-4C exterior exhibit, in addition to Me 262. Both also work offline and neither is a playable aircraft. The three V134 offline missions are unchanged. No changes to room joining, networking, flight behavior or combat.

## V134: three-floor tower walk · dock crane · Metro commuter

- Offline missions now lists three separate destinations. The original depot district and legacy training remain intact. Tideglass is a fictional public tower with three playable floors (F01, F25, F50), two lift rides, and a three-stop walk; the other floors are facade art.
- A separate Metro port visit animates the suspended gear on one of the four existing cranes. Watch from the quay, crossing or wide view, and pause or resume its movement. The distant view and low quality use static art. This is not a damage simulation.
- The blue-capped pedestrian in Metro has a sculpted face, cap, and coat collar at medium and higher detail. Other pedestrians and traffic paths are unchanged. No new flyable aircraft, weapons, multiplayer or room behavior in this release.

## V133: harbor arrival · alpine skyline · aviation exhibit

- The main-menu harbor opens with a skippable moving camera. Reduced-motion users get a still view; menu controls remain immediately available. Repeated scenery now shares draw calls.
- The Alpine skyline has sculpted peaks and saddles. Cloud opacity now fades near the camera plane to avoid a sudden opaque cut while crossing a cloud.
- Tern T-2 trainer: contact surfaces and rims of all three landing wheels have been redrawn. The rear seat clears the revised canopy. These are exterior art changes, not changes to flight behavior.
- Metro waterfront: a civilian sedan now has open wheel arches, shaped glass and a clearer silhouette. The elevated road now has shaped edges, joints and more convincing details. Original traffic routing and collision geometry are unchanged.
- The history gallery now includes an original, rotatable Me 262 model. This is a museum exhibit, **not** an additional flyable aircraft. The same exhibit is included in the offline ZIP.
- The three-building depot district remains playable from Offline missions → Depot district or #offline-missions/district. No additional enterable building, online roster, weapon or match behavior is claimed in this revision.

## V132: depot district · offline mission

- Main menu → Offline missions → Depot district. Walk or drive the unarmed tracked trainer into three fictional halls. Push a coloured foam shutter, find the floor marker and stop for half a second to register each assignment. Three stamps open the mission summary; replay or return to the main menu.
- Each hall has a distinct furnished interior, exterior silhouette, assignment and multilingual floor plan. Side and back walls stay solid, while the orbit camera shortens at a wall. The maps pause input and movement. The earlier Free Relay and timed routes keep their original layouts.
- This release covers all three buildings in this district, not every building in the game. Multiplayer and real weapon systems are unchanged.

## V131: single-player trainer controls and cockpit art

- Kestrel T-1: heading remains visible next to the horizon. The right panel shows both height (needle + number) and the fixed training course, without hiding the first panel's live control readouts. Tail paint and its visual trail follow the visible shell in solo practice.
- Horizon H-3: four front fan discs show motion more clearly. Heron transport: revised aft panel geometry and panel lines. Each fictional trainer keeps its own treatment.
- Unarmed solo practice: Q/E steering stays active during manual poses; camera drags respect event distance across different frame rates. Cloud-bank shading and trainer audio transitions are smoother, including interrupted and hidden tabs.
- Scope: these changes are for local single-player practice. No new multiplayer craft, networking, weapon systems or real aircraft performance claims.

## 2026-12-16: V24 railway crossing and environment wear

- Coast City solo scene: a three-car civilian train periodically closes one road crossing. Pedestrians and street cars stop and resume; the player can wait or take a different road.
- Buildings in the existing damaged state show visible open upper storeys, diagonal broken cladding, slab edges and debris. Added some fallen branches and static ground abrasion nearby.
- Train checks: 28,800 deterministic CPU steps in four settings. Facade/debris geometry and road samples checked separately. Browser fallback opens, but full WebGL2 match/device not verified. No map size or combat-rule changes.

## 2026-12-16: V23 naval, land and street detail

- Sundog: make the aft service gantry meet the deck and refine the work cabin, framing, cable and glazing.
- Fix flickering rear reflector faces across 15 tank models; add fixed tracks, worn lane paint and settled dust to four road surface textures.
- Keep facade damage marks within setbacks; adjust ambient pedestrian foot and arm motion and stops.
- No changes to combat rules, collision or multiplayer state. CPU model/texture comparisons and geometry checks are separate from a full WebGL2 battle.

## 2026-12-16: V22 environment and vehicle presentation

- Layered lower cloud banks and upper streaks; softer direct lighting in overcast conditions.
- Refined moving near-view tank tread modeling (presentation only).
- Aircraft panel shows condition of wings, controls and engine plus overall integrity, from existing game-state data.
- J / K: two solo chase-view exhibition animations. Keyboard only; no effect on physics or multiplayer.

Checks: client build, TypeScript, cloud and aircraft state tests, browser gallery smoke test. Full 3D battle and real mobile device not verified in this environment.

## 2026-11-08 onwards: continuous improvement passes

Each pass is a runnable checkpoint in git; the headless regression set (`dev/regress.sh`) passes after each one.

### Ships
- Iowa: hull rebuilt on a per-class sheer table (low quarterdeck, rising bow) with the superstructure, conning tower,
  funnels and air-defence towers set to the new deck heights.
- Turret firing cut-outs: each mount carries the bearings where its barrels would pass through own structure and the
  minimum elevation there; server and sight both respect them. All 16 ships sweep with 0 barrels through structure.
- Arleigh Burke Flight IIA aft end: aft 64-cell Mk 41 between the aft stack and the hangar, hangar running aft to the
  flight deck; the aft CIWS and VLS slots moved to match.
- South Dakota: stern crane boom stowed forward (it hung 6 m past the stern; the ship measured 5.1% long).
- King George V: flat forecastle. The bow sheer is 1.5 m instead of 4 m (the class was built with almost no sheer
  forward so A turret could fire ahead at zero elevation), and the turrets sit on the lower deck.
- Bismarck and Yamato: freeboard from published hull depths, on per-class sheer tables like Iowa's. Both were drawn
  on the generic battleship deck (9.5-10 m everywhere, 4 m of sheer at the bow), well above their real deck lines.
  - Bismarck: a flush deck whose depth above the keel is 15 m at the midship frame, 17.91 m at the stem and 16.40 m
    at the stern (de.wikipedia.org, "Bismarck-Klasse (1940)"). Less the 9.3 m draught that is 5.7 m of freeboard
    amidships (was 9.5 m), 8.6 m at the stem (was 13.5 m) and 7.1 m at the stern. Superstructure, guns, flak and
    air-defence slots stand 3.8 m lower with the deck.
  - Yamato: 18.965 m from the keel to the upper deck at the side (ja.wikipedia.org, "大和型戦艦"), less the 10.4 m
    draught given there and on navypedia's class page (the game had 11 m): 8.57 m amidships (was 10 m). The same
    source describes the upper deck seen from the side as a wave with its lowest point at No. 1 turret, a large sheer
    from there to the bow, a strongly flared bow and a bulbous bow; all four are now drawn. The bow (10.5 m) and
    stern (6.8 m) heights and the depth of the dip (about 0.9 m) are estimates, not measured. Superstructure 1.5 m
    lower.
  - Checks: gun sweep 0 barrels through structure on both (Yamato's aft turret now keeps 0.19 rad instead of 0.16
    rad over the aft barbette house); hit boxes regenerated from the new models; drawn muzzles within tolerance in
    the game over two runs (worst 0.27 m and 0.88 degrees on Yamato, 0.21 m and 0.87 degrees on Bismarck; tolerance
    0.3 m and 1 degree; the saved log is the second run). Side views before and after:
    `evidence/improvements/ships/hulls/`.
- Richelieu, King George V, South Dakota and Littorio: hull features from the class articles on en.wikipedia.org.
  - Richelieu: "a long forecastle" and "a long quarterdeck" carrying the catapults and hangar. The forecastle deck now
    ends abaft the aft 152 mm turrets and the quarterdeck is a deck (2.6 m, an estimate) lower; no source opened gave
    the heights, so the forecastle keeps the generic line. The hangar, catapults, crane and VLS slot sit on the lower
    deck.
  - King George V: a rounded cruiser stern instead of the square one (the Vanguard article: Vanguard was "the only
    British battleship built with a transom stern"). The hull form has a cruiser-stern option for this.
  - South Dakota ("The hull featured a bulbous bow") and Littorio ("As built, the ships were fitted with bulbous
    bows") get the bulbous bow.
  - Gun sweep 0 barrels through structure on all four; hit boxes regenerated; muzzles within tolerance on Richelieu
    and King George V (worst 0.19 m and 0.86 degrees). `evidence/improvements/ships/hulls/hull-pass22.jpg`. The
    three-seed ship battles came out at 9 reached and 7 taken of 12 (6 and 5 after pass 21): the hull changes alter
    the fights, not the bots.

- Superstructure hits use the drawn ship: 16 to 39 boxes per ship measured from the model (deckhouses, towers,
  funnels and barbettes; masts, rails and guns left out) replace the one generic box, and the main gun houses are
  targets of their own (a penetrating hit there knocks out the turrets more often, 15% instead of 8%). A hit high in
  the superstructure now counts against the compartment below it rather than always amidships. `dev/supbox-run.ts`
  regenerates the boxes (`src/shared/shipsuper.ts`); `dev/shipsheet-run.ts ... boxes=1` overlays them;
  `scripts/superhit.ts` (in `dev/regress.sh`) checks every ship.

### Aircraft and tanks
- Every aircraft is drawn at its listed overall length: a per-airframe length scale brings the nozzle exit or tail
  trailing edge to the listed figure (13 types had measured 3.9-6.2% long).
- J-16 and Su-34 use the 14.7 m Flanker wing; pylons that hung below the skin (Mirage 2000, F-4E belly stations)
  are seated on the body.
- Merkava Mk 4 turret roof at 2.66 m (was 2.48 m).
- Nose probes per type instead of one generic pitot boom on every jet: none on the F-22, F-35, F-15, F/A-18E/F,
  Typhoon, Rafale, Su-57, J-20 and F-4E (flush or side-mounted air data; the F-4's pitot is on the fin), a short
  angle-of-attack probe on the F-14's radome tip, and the boom kept on the F-16, Gripen, Mirage 2000, Flankers,
  Su-34, MiG-31 and J-10C.
- Air brake for jets: hold Z, or keep S held once the throttle is at idle (BRAKE button on touch screens). It
  multiplies parasite drag by 4; the HUD shows AIR BRAKE OUT, and on the model twin rudders toe out and the ailerons
  rise (also seen by other players). At idle, 250 m/s to 1.3x stall at 500 m now takes 24-36 s with the brake out
  instead of 48-73 s (`scripts/airbraketest.ts`, all 18 jets). In the game (`IDLE=1 NOAB=1 ALT=500 dev/machcheck.ts f15ex`,
  S held until the throttle reads 0 and on) the F-15EX slowed from 250 to 73 m/s in 27.9 s, with AIR BRAKE OUT on the HUD.
- Speed-brake panels open on the types that have them: dorsal on the F-15, Su-35, J-16, Su-34 and Typhoon, above and
  below the F-14's tail, split petals beside the F-16's nozzle, side panels on the Gripen and J-10C (approximate
  sizes). The rest split their rudders and raise the ailerons. `dev/jetinspect.html?brk=1` shows them out.
- AI pilots closing fast on an aircraft just ahead throttle back, and use the air brake when closing very fast, instead
  of overshooting (skill above 0.35). In 240 s headless air battles on each map the bots had the brake out for 3 to 6%
  of their flying time (`scripts/botbrake.ts`).
- Aircraft heights: every type is within 3% of a published overall height (fin tip above the ground, gear down);
  15 had measured 3 to 14% off (F-4E 5.71 m against 5.03 m, J-16 5.61 m against 6.36 m). Every type stood on the
  same 1.9 m stance, which no source gave. A type that stood too low had stubby gear in the side views, so it now
  stands higher on its gear (F-22, F-15EX, Rafale, Su-57, Su-35, J-16, MiG-31, J-20, J-10C, Su-34: 2.06 to 2.38 m);
  one that stood too high gets shorter fins instead (F-35A, F/A-18E, F-14D, Gripen, F-4E), since lowering it would
  have shortened gear that was already short. The J-16 has the taller fins of the two-seat Flankers (listed 6.36 m
  against 5.92 m for the single-seat Su-27). The split between fins and stance is a judgement: no drawing was
  opened. The flight model, airfield spawns and the hangar use each type's stance. Heights, sources and side views:
  REBUILD_REPORT.md and `evidence/improvements/aircraft/heights/`; `dev/dims-run.ts` now compares heights too.
- J-20 drawn at 21.2 m long (was 20.4 m), the length en.wikipedia.org's "Chengdu J-20" page gives with its 13.01 m
  span and 4.69 m height. Every station, chord, nozzle, gear leg and hardpoint is stretched by 21.2/20.4; span and
  height stay as they were (13.16 m and 4.69 m measured). Gear down 178 parts, 0 floating.
- Speed brakes drawn on three more types, placed from written descriptions (sizes, stations and opening angles by
  eye; no drawing was opened):
  - F-4E: under each inboard wing, behind the main wheel well and beside the rear Sparrow recesses ("Underneath the
    aircraft and close to the rear Sparrow recesses are the speed brakes, installed on the wings", Heatblur F-4E
    manual, flight controls).
  - Mirage 2000: on top of each wing near the root ("An airbrake was fitted on top of each wing", airvectors.net).
  - MiG-31: under each intake duct, ahead of the main gear doors and outboard of the R-33s ("Airbrakes were fitted
    under the engine inlets and forward of the main gear doors", airvectors.net, MiG-25/31 history).
  The panels are seated by rays cast at the airframe, so they lie on the wing or duct skin whatever its thickness and
  slope; they clear the flaps, gear doors and stores when open with the gear down. With these, 12 of the 18 types
  open speed-brake panels; the F-22, F-35A, F/A-18E, Rafale, Su-57 and J-20 still show the air brake with split
  rudders and raised ailerons. `dev/jetinspect.html` takes `cam=x,y,z,lookX,lookY,lookZ[,fov]` for a single close-up.
- Wing areas: `scripts/wingarea.ts` measures each model's wing area (the panels' leading and trailing edges carried
  in to the axis; exposed panels plus the extensions for the Flankers and the F-14) and edge sweeps, against
  published figures for 15 types (`scripts/wingarea-ref.json`, with the source of each). Six were more than 10%
  large: Mirage 2000 +16.1%, J-20 +15.9%, Gripen +13.3%, F-22 +11.8%, J-10C +11.5%, MiG-31 +10.4%; the F-16 was
  +8.2% with its trailing edge swept 8° forward where its article gives a straight one. Refitted with
  `scripts/wingfit.ts`, each wing keeping the centroid of its area at the same station:
  - on published sweeps: F-22 (leading edge 42°, trailing edge -17°; it had -29°), Mirage 2000 (58°, -3.5°; it
    had -27°), F-16 (40°, straight);
  - chords scaled about the quarter chord: Gripen, MiG-31, J-20, J-10C.
  All seven are now within 0.1% of the published area. Lengths, spans and heights are unchanged, every model still
  has 0 floating parts with the same part counts, and no retracted wheel shows below the airframe in side views.
  Still 6-10% off and left as they are: F-35A +6.3%, F-15 +8.4%, F-14 -9.1%, Rafale -8.6%, Typhoon -9.9%; the
  F-15's leading edge is drawn at 42.6° against a published 45°, the Typhoon's at 50.6° against 53°.
- Wing areas, second sources (pass 33). Pass 31 left five wings 6-10% off on the grounds that sources disagree by
  that much; a second source for each says otherwise: F-15C 56.48 m² and F-14A/D 52.49 m² (aerospaceweb.org), F-35A
  42.7 m² (Lockheed Martin's F-35 Fast Facts), Typhoon 51.2 m² (aerospaceweb.org; the first source gave 50.0).
  Refitted, keeping each wing's centroid in place: the F-15 on its published 45° leading edge with the trailing
  edge straight across (it is described as "a modified cropped delta shape with a leading-edge sweepback angle of
  45°", globalsecurity.org), the Typhoon on its published 53° leading edge with the trailing edge at its drawn
  -2.5°, to 50.0 m², and the F-35A by scaling the chords. All three now match the published area. Left: the
  Rafale (-8.6%: the second source gives 46.0 m² "including canards?", so what the figure covers is unclear) and
  the F-14 (-9.1%: a swing wing's reference area cannot be carried in to the axis as the others are, and how the
  published figure treats the glove is not known). The Su-34 (62.04 m²) and J-16 (62 m²) were compared for the
  first time (Wikipedia): -1.9% and -2.9%, left as they are; no reliable figure was found for the Su-57. Lengths,
  spans and heights, part counts, floating parts and one-sided counts are identical for all 18 jets.
  Evidence: `evidence/improvements/aircraft/wing-areas-2/`.
- One-sided details were mirrored (pass 32). The aircraft models were built as if +x were the right-hand side, but
  with the nose toward +z it is the left (seen from behind in `dev/jetinspect.html`, the green wingtip light was on
  the left wing). Now: red navigation light on the left wingtip and green on the right; the Rafale M's and Mirage
  2000-5's refuelling probes on the right of the nose ("mounted on the upper right side of the nose" and "in front of
  the cockpit, offset to the right", airvectors.net); the national insignia on the upper left and lower right wing;
  the stick on the right and the throttle on the left; the Su-34's pilot, head-up display and cockpit view in the
  left seat. The IRST ball on the Su-35S, Su-57 and J-16 stays where it was (left of the centreline): milavia.net
  describes the Su-27's as "placed forward of the cockpit canopy in the centre" and no source for an offset was
  found.

### Network
- Battle updates are compressed (WebSocket permessage-deflate, offered by every browser; the server never compressed
  before). 12 v 12 combined battles on Pacific Island, 40 s each (`scripts/netbytes.ts`): with one player in the
  room its connection carried 27 KB/s, 28% of the 96 KB/s of updates, against 118 KB/s before; with 12 players each
  carried 14 KB/s against 97 KB/s before (players standing still compress better). Bots differ from run to run, so
  the updates themselves ranged from 78 to 118 KB/s. Updates still arrive every 50 ms (95th percentile 53 to 57 ms,
  52 to 55 ms before).
- The part of an update that is the same for every player is turned into text once instead of once per player.
- Level 1 compression: on 30 s of recorded updates (12 players) it costs 2.6 ms of CPU per player per second and sends
  29.5% of the bytes; level 6 sends 23.3% for 5.4 ms, level 9 22.8% for 8.2 ms. Turning updates into text cost 0.9 ms
  per player per second before and 0.1 ms now. `WS_DEFLATE_LEVEL` sets the level; `0` turns compression off.
- Static files: `npm run build` writes brotli and gzip copies of the client's scripts, styles, page and icon, and the
  server sends one when the browser accepts it (with `Vary: Accept-Encoding`). First visit: 1.63 MB before,
  0.41 MB with brotli, 0.51 MB with gzip; every decoded file equals the plain one (`scripts/staticbytes.ts`).
- Checks: `scripts/nettest.ts` also checks that the connection is compressed; `dev/wsdeflate.ts` shows Chromium
  agreeing to it; `scripts/netbytes.ts` measures traffic per player, server CPU and memory in a full room.

### Sky and light
- Night (pass 32): a fifth time of day, a moonlit night. The moon takes the sun's place 38° up in the south-west as a
  cool white light (2.6 in three's units, the sun 4.8 to 6.5) with a dim blue sky light, at an exposure of 1.0 (the
  maps' days 0.55 to 0.62); the sky is a dark blue dome
  with stars, the moon's disc and the cloud layer lit faintly near the moon, baked into the ambient light like the
  day sky. A night colour curve (three's custom tone mapping) drains most of the colour from dim surfaces and shifts
  them toward blue, as eyes do in moonlight, while bright lights keep theirs. Unlit effects are drawn darker (smoke,
  dust, spray and contrails at 15% of their daytime colour, ship wakes at 30%, the sea's own colour and foam at 15%,
  the moon's glint at 45% of the sun's), and fire, flashes, tracers and the flash lights of explosions are unchanged,
  so they stand out. Lights: lit windows in every building with windows (the panes drawn lit by day and a tenth
  more), street lamps with a pool of light on the road, runway edge lights, and navigation lights on aircraft (red
  and green wingtips, white tail light and wingtip strobes) and ships (masthead, sidelights on the bridge, stern
  light), drawn as glows that stay a few pixels across at any distance and carry through the haze further than lit
  ground. Visual only, like the other times of day. Measured on screenshots 80 m above the tank looking away from the
  moon, the ground averages (24-35, 31-39, 32-42) out of 255 on the green maps and (82, 86, 92) on the desert, the sky
  (14-17, 15-17, 22-23); the day views measure within 2 of the previous build's. Shipping containers, which use the
  industrial ribbing, are kept unlit. `dev/probe.ts` (new) starts an offline room and runs scripted camera steps.
  Evidence: `evidence/improvements/night/`.
- Rooms have a time of day: as the map (each map's own sky, the default), dawn (sun 6 degrees up in the east, cool
  mist), midday (sun 62 degrees up, clearer air) or dusk (sun 5 degrees up in the west, warm haze). With the sun below
  12 degrees the sky light takes the haze colour, clouds are lit in the sun's colour and dimmer, and the sea's
  reflected sky darkens. Visual only: laser and sensor weather stays the map's. The room list shows the choice.
  Checked in the game on the desert, Pacific and alpine maps (`dev/todshot.ts`, `scripts/todcheck.ts`).
- Sun and sky light rebalanced. The baked sky (used for ambient light and reflections) gave 70-85% of the light on
  level ground at midday and was three times bluer than red, so the desert looked white or blue-grey from the air,
  bare earth looked blue-grey, grass teal, and shadows were nearly as bright as sunlit ground. The sky light is now
  baked at half saturation and half strength (0.5, was 0.85) and the sun is 1.8 times stronger: the sky's share at
  midday is 44-53% (metro's evening sun: 65%, was 85%), its blue/red ratio 1.6-1.9 (was 2.4-3.4)
  (`dev/skymeasure.ts`, `evidence/pass9/skymeasure.txt`). Average ground colour seen from 80 m, old → new: desert
  (211, 216, 210) → (219, 212, 191), Pacific grass (90, 146, 109) → (93, 133, 81), alpine earth (152, 163, 172) →
  (150, 148, 143). Ships and jets checked side by side; midday exposure lowered to match.

### Horizon and clouds
- The edge of the world showed as a hard line, most of all where the sea met the sky seen from the air: distant
  ground and sea fade to the map's fog colour while the sky's horizon was a much whiter haze (sampled from 1,500 m
  over the Pacific map: sea at the edge (165, 196, 216), sky just above (236, 240, 243)). The lowest 5 degrees of
  the sky, and the sky below the horizon, now fade to the same fog colour, less so toward a low sun so dawn and dusk
  keep their glow.
- The cloud billboards were drawn plain white through the full ground fog and came out grey beside the sky's own
  cloud wisps; they are 1.5 times brighter by day and take the fog over 58% of their distance. At dawn and dusk they
  stay dimmer and warmer. `dev/cloudshot.ts` photographs the sky from the ground and from 1,500 m.

### Trees
- Leaf masses were icosahedra whose corners were jittered face by face, which tore each blob into loose facets, and
  their flat normals made them read as crumpled paper. Corners are now shared and jittered once, normals point out from
  each blob's centre, and the colour darkens toward the underside and varies from clump to clump; the far versions
  get the same soft normals so trees keep their look when they swap. Same triangle counts as before
  (`evidence/pass12/trees-cmp.jpg`).

### Ground close up
- Terrain detail at three scales: the single 22 m detail tile was magnified ten times or more next to a tank and its
  repeat showed from the air. A 3 m layer (with fine normal bumps) now fades in within about 100 m of the camera and a
  127 m layer breaks up the repeat; brightness is unchanged on average. Anisotropic filtering raised to the GPU's
  limit for the terrain.
- Grass tufts: thin-bladed tufts stand on grass and forest ground within 62 m of the camera (42 m on medium, none on
  low), sparser on bare earth, a few dry ones on sand; they take the ground's colour, sway in the wind, shrink away at
  the edge, keep off roads, runways, buildings, steep slopes and water, and are hidden above 90 m. Placed per 16 m
  cell from a hash, so the same ground always gets the same tufts. Cost (`scripts/grassbench.ts`): up to about 9,000
  tufts (about 100 k triangles) in one draw call; filling new cells while driving at 20 m/s takes 0.003-0.06 ms a
  frame on average (new cells are spread over frames); the slowest single frame over five runs was 2-12 ms, the
  high end on the city map, where one cell takes up to about 3 ms. `dev/grassshot.ts` photographs each
  surface with the tufts on and off.
- Roads on the ground between their vertices (`src/shared/roadmesh.ts`, `foldRibbon`). The terrain is flat 20 m
  triangles that bend only along the grid lines and diagonals; a road triangle spanning a sharp bend stayed straight.
  Every road triangle is now cut along each grid line and diagonal it crosses where the ground bends by more than 3%,
  and the new corners take the ground height. `scripts/roadcheck.ts`, worst sample per map: Alpine 1.79 m above and
  2.99 m below the ground before (1.01% of samples more than 0.3 m above), 0.19 m above and 0.14 m below after
  (none more than 0.3 m off); Pacific, Desert and Metro 0.44-0.74 m above and up to 0.83 m below before, 0.14 m above
  (the road's own 0.1 m lift) and 0.00 m below after. Road meshes: Alpine 43,074 to 83,343 triangles, Pacific +13%,
  Desert +4%, Metro +2%. The cutting first added 60-240 ms to building a map's roads (Metro 18 to 262 ms in Node);
  a quick test now skips road triangles that cross no fold line or lie on ground with no bend nearby (each ground
  cell's strongest fold is worked out once, the first time a road crosses it), which leaves 30-60 ms more than before
  the cuts, with the same mesh (same triangle counts, same `roadcheck` results).
- Alpine tunnel, west portal: the approach road ended at the portal at right angles, half of it behind the portal
  wall, its outer edge climbing the portal face. It now turns east on a 24 m radius onto the tunnel's line and enters
  the arch head-on, and the flat apron in front of the portal reaches 13 m further north so the outer edge of the bend
  stays on it (`dev/roadshot.ts` views `alpine-fold-road-a`, `alpine-west-portal-mouth`).

### Sound
Nobody had listened to the sound. `dev/audiocheck.ts` now records what the game sends to the speakers in three
scripted offline scenes (an M1A2 driving and firing its main gun and machine gun; an F-16C in afterburner firing a
cannon burst and a missile, with the radar and missile warnings sounded on purpose; an Iowa firing its main battery
and then its secondaries in a naval battle), measures them, and plays each scene a second time with the player's own
shots silenced to say how far those shots stand above everything else. Loudness is ITU-R BS.1770 (K-weighted, LUFS);
the recordings were made in headless Chromium, not heard. Before (the pass 27 code) and after, same scripts:

| Scene | Loudness, LUFS | Compressor, mean dB down (time over 3 dB) | Own shots above the rest | Warnings, rise |
| --- | --- | --- | --- | --- |
| Tank | -17.9 → -19.0 | 0.5 → 0.1 | main gun +13.6 → +15.8 dB rise; machine gun silent → +6.4 dB | - |
| Jet | -7.6 → -16.1 | 4.6 (98%) → 0.1 (0%) | cannon burst under the engine (mix -7.7, rest -7.5 LUFS) → +7.9 dB | radar +0.3 → +3.8 dB, missile +0.4 → +3.4 dB |
| Ship | -15.1 → -16.4 | 3.6 (54%) → 0.7 (5%) | main battery +4.0 → +8.1 dB rise (an earlier before-run: +0.7 dB) | - |

No sample reached full scale before or after; the limiter now works up to 8 dB for a moment on the 16-inch salvo and
in a naval battle is more than 1 dB down 17-42% of the time (it was idle; the compressor carried the load). The ship
scene is a live battle and differs from run to run, so its rows are single runs.
- The jet was 10 dB louder than the other scenes and its own cannon, missile and warnings were lost in it. Its
  engine (now 0.28 of its old level), its wind rush (0.2) and the nearest other aircraft's roar (0.5, and moved to
  the engine bus, so the *Engines* slider covers it) were each about as loud as a battle.
- Engines dip about 7 dB while our own gun fires, and for a moment after our own cannon or missile launch; our own
  naval guns also dip everyone else's weapons by 6 dB for the length of the blast.
- The master compressor was set to 5:1 from -16 dB. With the make-up gain Web Audio adds (about 8 dB for those
  settings) it lifted quiet passages and squashed loud ones: a naval battle kept it 4-5 dB down and our own main
  battery could not rise above the battle. It is now 2.5:1 from -10 dB, and the limiter starts at -4 dB (was -2).
- Guns: 20-35 mm and machine-gun reports are louder (20 mm gain 0.41 → 0.84). Naval guns have a punch around 85 Hz
  (their main layer sits below 300 Hz and the low tone below 40 Hz, which small speakers barely play), and they fade
  faster with distance (reference distance 300 m + 300 m per size step, was 500), so allied ships a few hundred
  metres away are no longer as loud as our own guns. Our own missile launches are 1.5 times louder.
- Warnings (missile, radar, torpedo, weapon denied) hold their tone before fading; they used to fall away from their
  first sample and were gone in about 10 ms, a click under the engine.
- Our own weapons have 12 voices beyond the 32-voice budget: in the old code a naval battle turned away 237-293 sounds
  in 24 s (whose, the old code does not say); after, 70-108, none of them ours.

### Rendering performance
- Trees: each tree is sorted on its own into the detailed set, the detailed shadow-casting set (only trees inside the
  sun's shadow box) or the cheap far set, instead of whole 1 km tiles. The far trees of 2 x 2 tiles share one mesh.
- Tracked vehicles: past 110 m (scaled by zoom) the sixteen-plus turning road wheels, sprockets, idlers and rollers
  are drawn from one merged static set (101 to 29 draw calls for an M1A2); the turning wheels cast no shadow.
- Ships past 2 km (scaled by zoom): one merged body plus a merged stand-in per main turret that still trains and
  elevates (an Iowa goes from 155 to 57 draw calls).
- Water reflection: skipped while no water is on screen (occlusion query), other vehicles go into it in their far
  form, and terrain wholly under water is left out.
- Measured with `dev/perfbench.ts` (high preset without MSAA, 1280x720, fixed match seed, the camera turning a full
  circle in 12 s, two alternating runs per build, means over every measured frame and every render pass):

  | Scenario | Draw calls, before → after | Triangles, before → after |
  | --- | --- | --- |
  | Tank (M1A2) | 1,350 → 623 (-54%) | 1.78 M → 0.87 M (-51%) |
  | Ship (Burke) | 1,300 → 960 (-26%) | 723 k → 620 k (-14%) |
  | Jet (F-16C) | 1,521 → 1,219 (-20%) | 1.10 M → 0.98 M (-11%) |

  "Before" is the 2026-11-07 delivery build. Frame times are not given: on this container's software renderer
  (SwiftShader) only 8 to 18 frames fit in each 12 s window and the times swing more between runs than between builds.
- Freezes in the first seconds of a battle and at the first shot or missile: three.js compiles a shader program the
  first time a material is drawn in a pass (screen, water reflection, shadow map), and the frame waits for the driver.
  While the spawn screen is up the game now prepares, at most one step every 0.1 s, the player's own lineup in its
  chosen paint, the map's own objects, every other vehicle type the mode can field, missile bodies, shell-hole decals
  and the vapour cone. Each part is stood in for by a three-point mesh with its real material, attribute layout and
  shadow flags, so the programs come out the same without uploading the models (a first version that drew the full
  models held 7,100 geometries on the GPU in battle; with the stand-ins it is 650 to 1,030, against 860 to 980 without a warm-up).
  Measured with `dev/hitchprobe.ts` (offline battle, High preset at 480 x 270 on SwiftShader, fixed match seed, the
  camera turning and the trigger pulled every 3 s for 60 s after spawning; "before" is the same build with the
  warm-up switched off, "after" spawns once it has finished):

  | Battle | Programs compiled after spawning | Longest frame |
  | --- | --- | --- |
  | Tank (M1A2) | 1 → 0 | 1,712 ms → 43 ms |
  | Jet (F-16C) | 16 → 0 | 2,375 ms → 30 ms |
  | Ship (Arleigh Burke) | 16 → 0 | 441 ms → 53 ms |

  On this software renderer the warm-up takes about 40 s and adds little to the spawn screen's own cost
  (`dev/spawnscreen.ts`, frame time over 40 s: 6.5 s against 5.6 s on the ground spawn screen, 6.6 s against 8.2 s
  on the air one; the spawn screen's first frames dominate both). Where the browser compiles shaders in parallel
  (most GPU browsers) it runs in the background. Spawning early stops it where it is.
- The exhaust heat haze is kept out of the water reflection, where it made three.js run a second refraction pass over
  the whole scene.
- Heat haze without the second scene pass (`src/client/render/haze.ts`). It was a three.js transmission material, and
  while one was on screen three.js drew every opaque object a second time into a half-resolution refraction target.
  It now samples a copy of the frame taken just before the first haze is drawn (one framebuffer copy, taken again only
  if something else was drawn between two hazes). F-16C in afterburner on High, same settings, software renderer: 1,397
  draw calls per frame before, 711 to 751 after (`dev/hazecheck.ts`, three runs); in the 60 s jet hitch run frame()
  took p50 8.3 ms and p90 12.9 ms, against 12.3 and 18.4 ms in pass 23's run. No GL errors with antialiasing on or
  off. The first version bent the view too little to see; it now uses two ripple layers and bends further in
  afterburner. The warm-up no longer needs a spare render target for the refraction pass on maps without water
  reflections, and three.js no longer keeps a refraction target per battle.
- Grass tufts: each refresh uploaded the whole instance buffer (1.1 MB); now only the tufts in use (48 to 80 KB).

### Bots
- Ground bots plan routes (`src/shared/nav.ts`): A* over an 8 m grid that closes cells where a hull would touch a
  building or large boulder, deep water and the map edge, charges for climbing as the driving model slows a tank on a
  grade, keeps to the middle of streets, and passes tunnels and bridges. Routes are pulled straight where there is
  room; bots replan when the objective moves, when they stray, after being stuck, and every 15 s. Before, bots drove
  straight at the objective and wedged against town walls.
- Stuck recovery now also notices a bot pressed against a wall at the slow approach throttle it uses when an enemy is
  in sight (it only counted at more than half throttle).
- Fixed-seed 240 s ground battles (`scripts/navtest.ts`), median distance from spawn reached by bots that lived two
  minutes, team 0 / team 1:

  | Map | Before | After | Points captured, before → after |
  | --- | --- | --- | --- |
  | Pacific | 1.75 / 2.52 km | 2.31 / 2.74 km | 2 → 2 of 3 |
  | Desert | 2.36 / 2.22 km | 2.33 / 2.50 km | 2 → 3 of 3 |
  | Alpine | 1.39 / 0.61 km | 1.82 / 2.39 km | 2 → 3 of 4 |
  | Metro | 0.63 / 1.31 km | 3.67 / 3.32 km | 0 → 3 of 4 |

  Route searches cost 0.7 to 1.4 ms per second of play; the slowest single search in a battle was 27 ms (Alpine).
- Ships: the spawn offset used when another ship is on the spawn point could put a ship past the map edge, where
  the edge rule froze it for the whole match (three ships on Metro). Offsets now need deep water under the whole hull
  and 250 m plus half a length inside the map, and the edge only stops a ship from going further out.
- Bot ships plan routes through deep water (a ship layer of the same grid: 12 m of water under a 45 m circle, no
  piers, coasts cost more) and turn toward the middle of the map before the edge instead of always to the right.
- Naval capture: every bot ship makes for the sea point while its team does not hold it (guns keep firing) and
  circles inside it while capturing; sea zones widened from 420-450 m to 800 m radius. Fixed-seed 600 s naval
  battles (before the sea points were moved, below):

  | Map | Ship time stopped, before → after | Sea point taken, before → after |
  | --- | --- | --- |
  | Pacific | 7% → 2.1% | no → yes |
  | Desert | 8% → 2.3% | no → yes |
  | Alpine | 12% → 2.4% | no → yes |
  | Metro | 27% → 2.3% | no → no |

- Sea points moved so both fleets have the same distance by sea: Desert (900, -3700) to (0, -3700), Alpine
  (400, -3300) to (0, -3300), Metro (1600, -3200) to (1200, -3300). They were 1.8, 0.8 and 1.0 km nearer Red's fleet;
  now 4.5 to 4.7 km for both. `scripts/shipbots.ts` now plays the default 15 minutes and checks the distances.
- Bot ships repair a knocked-out engine or turret drive. Damage control only answered fires and flooding, so a ship
  whose engine was hit stayed dead in the water for good: on Metro (seed 3000) a Type 055 lost its engine to a
  destroyer's shell 13 s into the battle and sat there for the remaining 879 s; it now repairs within 10 s and gets
  under way again (at three quarters speed, as for a player's repair).
- `scripts/shipbots.ts` judges three seeds together. Whether a bot ship reaches the sea point within 15 minutes
  depends on how the fighting on the way goes: on one seed the point was reached on 2-4 of 4 maps, and on others 0
  to 4, before and after this pass alike, so the old single-seed rule (reached on 3 maps, taken on 2) passed or
  failed by chance. The three seeds now run side by side (about 7.5 minutes) and the point must be reached in at least
  4 and taken in at least 2 of the 12 battles; now 6 and 5 (before the repair fix and the hull changes: 7 and 6, with
  one ship stuck all battle).
- Tried and left out: bots holding main-battery fire until 7 km (from 9.5 km). Over eight 15-minute battles the
  point changed hands in 6 instead of 4 and kills did not change; too weak a signal to change the balance.
- Tried and left out: squads of three (wedge behind a leader, preferring a squadmate's target). Over 24 fixed-seed
  300 s battles the squad side scored 50% of the kills and kept no closer together.
- Air capture: half of each team's bot jets now work the zones while any is not held. They let go of aircraft that
  are not close in front of them, come down to about 300 m on the way in, and fly straight passes through the middle
  at about 200 m/s, turning back level for the next pass. Air zones widened from at least 400 m to at least 700 m radius
  (a jet's tightest turn is over a kilometre across; the nearest two zones on any map are 1.57 km apart).
- Bot jets low down no longer reverse with a split-S (roll inverted and pull through, which drops well over a
  kilometre at combat speed): a goal behind becomes a level turn, to the side whose circle stays further inside the
  map, and jets start turning back from the edge one turn radius plus 400 m ahead of it (the MiG-31 needs about 2 km
  at 300 m/s). Upside down or nose-low near the ground, they roll the wings level before pulling. Fixed-seed
  15-minute air capture battles (`scripts/aircap.ts`):

  | Map | Zone changes, before → after | Losses to crashes or the map edge | Jet time under 600 m |
  | --- | --- | --- | --- |
  | Pacific | 2 → 46 | 13 of 92 → 2 of 86 | 18% → 36% |
  | Desert | 2 → 58 | 10 of 90 → 1 of 100 | 21% → 37% |
  | Alpine | 0 → 59 | 23 of 102 → 1 of 92 | 27% → 37% |
  | Metro | 2 → 51 | 9 of 85 → 4 of 86 | 13% → 39% |

- Jets' terrain look-ahead also counts buildings (sampled every half second over the next 4 s).
- Bot jets keep their energy in a dogfight. Below corner speed (where the wing reaches the g limit) a full pull only
  bleeds speed, and bots spent about half their flying time circling at under twice their stall speed. They now pull
  no harder than the load they can hold in afterburner without slowing (`sustainedLoad` and `pitchForLoad` in
  `physics.ts`, from the same thrust and drag as the flight model; flying that load held speed within 0.07 m/s per
  second on all 18 jets at 100, 150 and 200 m/s), and less below 80% of corner speed to gain speed, except when a
  shot is lining up, a missile is coming, the ground or the map edge is close, or the jet is inverted or steeply
  nose-up or down. Fixed-seed 10-minute air battles (Team Deathmatch, 8 bots a side):

  | Map | Median bot jet speed | Time under twice stall speed | Losses (crashes) |
  | --- | --- | --- | --- |
  | Pacific | 107 → 173 m/s | 50% → 11% | 70 (3) → 69 (1) |
  | Desert | 109 → 155 m/s | 47% → 14% | 66 (1) → 74 (2) |
  | Alpine | 106 → 145 m/s | 51% → 16% | 74 (2) → 71 (1) |
  | Metro | 111 → 170 m/s | 46% → 14% | 69 (1) → 60 (2) |

  A first version applied the cap whatever the jet's attitude; two jets that were slow and inverted or nose-high
  could then not pull back to the horizon and drifted off the map, so it now stops at steep attitudes.
- Bot jets stay out of the reach of enemy laser air defence (the fixed site at each base, and laser vehicles). Most
  of the jets lost to lasers had chased a target into the enemy base's beam, which reaches 3.3 km (on Pacific it
  covers the middle of the map up to about 2.2 km high). Bots now ignore aircraft inside an enemy beam's reach,
  turn away within 600 m of it (or climb over it when fast and close to its edge), patrol near the middle of the map
  rather than over the enemy base when there is nothing to fight, and in air capture take zones outside the beams
  first; a jet attacking the emitter, or working a zone it covers, still goes in. Fixed-seed 5-minute air battles
  (`scripts/airfight.ts`, seeds 1000, 2000 and 3000, four maps each): losses to lasers 89 of 390 (23%) → 18 of
  255 (7%). Losses to everything else (mostly missiles and guns) fell from 301 to 237, since enemies are now left
  alone while they climb out from their base, and bot jets spent 18% of their time under twice stall speed instead
  of 15% (fewer short lives).
- Tried and left out: bot ships weaving under fire (alternating legs of ±0.4 rad, 22-28 s long). In fixed-seed
  10-minute naval bot battles on the four maps it changed neither the share of shells that hit ships (32-38% before,
  33-38% with it) nor how long ships lived (mean 133-156 s before, 126-143 s with it), so it was not kept.

### Fixes
- Building windows were drawn far too small (pass 32): each facade texture holds several bays and storeys (offices 8
  by 8, apartments 4 by 4, houses 2 by 2) but one repeat was stretched over a single bay and storey, so office
  windows were 0.5 m wide and 0.45 m apart in height (a 56 m tower showed 124 rows), apartments' a quarter and
  houses' half their size. One repeat now spans the texture's bays and storeys (3 to 3.5 m bays, 3.2 m storeys, 3.6 m
  in offices), and each building starts the pattern at its own bay and storey so neighbours differ. Found when the
  windows were lit for the night setting.
- The capture zones' walls of light never drew: they sit on render layer 2 (kept out of the water reflection) and the
  view camera did not render that layer. It now does.
- Markers of zones not in play were shown: all four letters, rings and flags in Team Deathmatch, and the sea point in
  air and ground battles. Only zones in play are shown now.
- In air capture the server played the zones at 400 m or more while the rings and map circles showed the map's
  150 to 200 m; they are now drawn at the size that counts (700 m).
- The client's clock fell behind real time below 5 frames per second (frames were cut to 0.2 s), so the turret-ready
  readout lagged the server. Frames up to 0.35 s now run at full length, with the local vehicle stepped in up to 16
  pieces of at most 1/45 s. On the software renderer (low preset, 960 x 540) the clock went from 72% to 102% of wall
  time in a tank at 4 frames per second, and from 93% to 100% in a jet (`dev/clockcheck.ts`); all 27 controls checks
  pass (`dev/inputcheck.ts`).
- Open sea seen from altitude showed a grid of lines: the reflection's near plane had a clip bias of 0.3, which let
  the edge skirts of seabed terrain chunks into the reflection far away. The bias is now 0.003.
- KD-88 and GBU-12 "no damage" in the mixed-loadout test was the map's laser air-defence sites shooting them down;
  with the sites cleared from the test range both hit (scripts/missilebench.ts strike scenarios: 100%).
- About 200 WebGL errors per battle ("sampler type mismatch"): the first frame drew the water reflection before the
  sun's shadow map existed. The reflection now waits for it; 0 errors in ground, air and naval battles
  (`dev/glerrors.ts`).
- Online players dropped and reconnected after any page stall of 8 s or more (every online test run had at least one).
  The client's once-a-second check closed the connection when the last reply from the server was 8 s old, and after a
  stall that check ran before the replies that had arrived meanwhile were read. It now counts only time the page was
  running (each tick at most 2 s) and treats any message from the server as a sign of life, so a long frame or a
  background tab whose timers run once a minute no longer drops a healthy connection (`dev/stallcheck.ts`: 9 s and 20 s
  stalls each cost a reconnect before, none after). A server that stops answering is still noticed: the client now
  gives the socket up and opens a new one at once (8.4 s after the server was paused), where before it waited for the
  browser to finish closing it and still showed the connection as online 15 s later. One online F-22 run with two
  browsers (`dev/mpjet.ts`) had no reconnects.
- Our own tank's coaxial machine gun (second weapon, fired with Space) made no sound and drew no tracers on our own
  screen: only a gun in the first weapon slot had them, so other players saw and heard it and we did not. Every gun
  slot the triggers fire now has them (the same rule the client uses to tell the server what fires).
- Every machine gun and autocannon was heard as a 20 mm gun: the calibre for the sound was read from the shell's id
  (`mg`, `hmg`, `ac30`), which has no number. It is read from the round's name now (7.62, 12.7, 30 mm).
- GPU memory left behind by every battle:
  - the heat haze's refraction target. three.js gives each scene and camera one the first time a see-through material
    is drawn (half-float colour with mipmaps and a 4x multisampled buffer at half the screen resolution, roughly 30 MB
    at 1920 x 1080 by its format) and never frees it with the scene. It was freed when the battle ended; since the
    haze stopped using transmission (see *Rendering performance*) it is not made at all, and the haze's own frame copy
    (one 8-bit RGBA texture at screen size) is freed when the battle ends;
  - the shock-ring geometry and material of the effects system, when no ring was showing at the end;
  - the vapour cone of an aircraft that left the battle.
  Over four battles in a row (Low) and three (High, with the haze drawn) the renderer holds 115 geometries and 7
  textures after each one.

### Tools
- `dev/lightprobe.ts` (switches light terms off one at a time and photographs the ground), `dev/skymeasure.ts` with
  `dev/skyprobe.html` (sky light against sun light per map and time of day).
- `dev/todshot.ts` (each time of day photographed through the game; MODE/CLS/VID/OFF for ships and jets), `dev/formshot.ts` (create-room form at
  desktop and phone width), `scripts/todcheck.ts`.
- `dev/perfbench.ts` (draw calls, triangles and frame time per scenario on a fixed camera pan, with a fixed match
  seed), `dev/perfsummary.py`, `dev/shipsheet-run.ts`, `dev/gunsweep-run.ts`, `scripts/strikeprobe.ts`,
  `dev/strikebrowser.ts`, `dev/seagrid.ts`, `dev/waterline.ts`, `dev/regress.sh`.
- `scripts/navtest.ts` (routes from every ground spawn slot to every capture point; bots leave their spawn in a
  ground battle on each map), `dev/navmap.ts` (picture of the route grid and routes), `dev/stuckprobe.ts`,
  `dev/botwatch.ts` (browser: bot tanks in an offline battle, distances and a photo of one).
- `scripts/shipbots.ts` (naval capture battles: ships keep moving, sea routes exist, the sea point changes hands).
- `scripts/aircap.ts` (air capture battles: zones change hands on every map, crashes stay under a third of losses);
  `dev/regress.sh` runs it at 5 minutes per map.
- `scripts/airfight.ts` (air battles: bot jets spend at most a third of their flying time under twice stall
  speed, crashes are at most a sixth of losses and lasers at most a fifth; `SEED=n` plays another seed), in
  `dev/regress.sh`.
- `navaltest` interception checks use fixed seeds over three runs (the clock-seeded match RNG made the medium SAM
  check fail on unlucky runs).
- `dev/hitchprobe.ts` (shader programs compiled after spawning, with the pass and object that needed each, frame
  times and frames over 150 ms; `WAITWARM=1` / `NOWARM=1`), `dev/spawnscreen.ts` (spawn-screen frame cost with and
  without the warm-up), `dev/glerrors.ts` (failing draw calls with their samplers and the JS stack that issued them).
- `dev/stallcheck.ts` (blocks an online page for given lengths of time and pauses the game server; reports dropped
  connections and how quickly a silent server is noticed).
- `dev/hazecheck.ts` (a jet in afterburner on High: draw calls and frame copies per frame, GL errors, and one paused
  frame drawn with and without the heat haze).
- `dev/audiocheck.ts` (records the mix on the audio thread in tank, jet and ship scenes: peaks, clipping, loudness,
  compressor and limiter work, a meter per bus, each sound's rise over the second before, voices refused; `OWN=1`
  adds a take with our own shots silenced; writes a WAV, a JSON and a spectrogram per scene).

## 2026-11-07: handoff brief implementation

Baseline: the 2026-11-01 project as received (git checkpoint `0a4bda0`). Work followed the brief's seven stages in one
working session; each stage was committed as a runnable checkpoint. The full evidence-based report is
`REBUILD_REPORT.md`; the per-asset audit is `asset-audit.json`.

### Tanks (stage 2): all 15 rebuilt
- New per-variant geometry data (`src/shared/tankgeo.ts`) for every tank: hull length, width over skirts, height,
  ground clearance, glacis and rear plate profile, running gear (wheel count, diameter, spacing, sprocket and idler,
  return rollers, track width), skirt type, turret plan outline and lofted rings, armour modules, gun length,
  mantlet, bustle and roof fittings.
- `models_tank.ts` builds every tank from that data; the hitboxes, turret pivot, trunnion and muzzle used by the
  simulation come from the same data, so shells leave the drawn muzzle.
- Checks: dimensions against the target figures, muzzle error, barrel clearance, wheel/track contact, recoil
  along the bore, and an in-game drive (forward, reverse, pivot, turret traverse, camera, ground contact) per tank.
- Gun elevation is laid from the trunnion in hull coordinates. The first version computed it in world space,
  which left the gun off target whenever the hull was pitched or rolled; the browser controls check caught it
  (laid 2 of 12 times while driving, against 10 of 12 on the original build) and passes 26 of 26 after the fix.

### F-22 nozzles (stage 4)
- Paired two-dimensional F-22 nozzles: fixed shroud, upper and lower flaps hinged on their forward edges, dark
  recessed cavity, rim with panel thickness and a separate exhaust attachment that follows the mean flap angle.
- Plume and heat haze start behind the flaps and scale with throttle; afterburner and vectoring are animated.

### Missiles, penetration and loadouts (stage 6a/6b/6c)
- One missile catalogue (`src/shared/missiles.ts`) with 12 classes; every named missile is a class plus overrides.
- Interceptor fuse fix: the fuse now uses the swept closest approach between ticks, so interceptors no longer pass
  through a missile between two samples without detonating. Evasion credit follows the weave.
- Penetration benchmark (`scripts/missilebench.ts`, `scripts/benchreport.ts`): baseline and updated builds under the
  same seeds and setup; penetration and final hit rates reported separately with denominators.
- Custom mixed-nationality aircraft loadouts: armory screen, station rules (station kind, bay size, capacity,
  guidance), server validation, AI mixes, stores hung on the right stations, launched off the pylons and restored
  on rearm; tandem stations are spaced so paired stores do not overlap. Three mixed loadouts were equipped and
  fired in the real game.

### Maps (stage 5)
- Alpine: harbour town moved off a 35-degree hillside to the valley floor; Mountain Pass capture on a terrace;
  mountain roads graded with a new road `maxGrade` option; level junctions.
- Pacific: airfields placed on graded platforms with long ramps instead of steep walls.
- New headless map audit (`scripts/mapaudit.ts`), route driving with the real ground physics
  (`scripts/routedrive.ts`, 56/56 routes arrived) and an in-client map test (`dev/mapclient.ts`).
- Fixed a GPU resource leak: battles left their geometries and textures allocated, and vehicles removed during a
  match kept their own plume, glow, haze and track-belt materials. After eight battles the menu now holds 116
  geometries and 7 textures (it was 2,206 and 96). `dev/leakcheck.ts` finds undisposed resources by scene branch.

### Skins (stage 6d)
- Six special themes with exact vehicle lists: Air Force Anniversary, Display Team, Ocean Patrol, Naval
  Commemoration, Arctic Brigade and Desert Storm Line. Markings are projected onto each vehicle's own surfaces.
- Choices persist across restarts; skins are cosmetic only (checked against the stat tables).

### Ships and aircraft (stage 3)
- Audited, not rebuilt: visible dimensions of all 16 ships and 18 aircraft measured against their data
  (`dev/dims.ts`), turret sweep, muzzle alignment and camera checks on ships, store sheets on every aircraft.
  Deviations are recorded in `asset-audit.json`.

### Tools added
Model sheets and checks: `dev/audit.ts` + `auditshot.ts`, `dev/tankcheck.ts`, `dev/tankdrive.ts`, `dev/nozzle.ts` +
`nozzleshot.ts`, `dev/storesheet.ts` + `storeshots.ts`, `dev/themesheet.ts` + `themeshots.ts`, `dev/dims.ts` + `dims-run.ts`.
In-game tests: `dev/armorycheck.ts`, `dev/mixedfire.ts`, `dev/themecheck.ts`, `dev/mapclient.ts`, `dev/leakcheck.ts`,
`dev/offlinecheck.ts` (production build with every outside request blocked). `dev/muzzlecheck.ts` now redeploys a
lost ship and keeps it afloat during the check; `dev/inputcheck.ts` waits for a frame before reading held keys.
Headless: `scripts/missilebench.ts`, `scripts/benchreport.ts`, `scripts/mapaudit.ts`, `scripts/routedrive.ts`.
Audit: `dev/assetaudit.ts` builds `asset-audit.json` from project data and the evidence folder.
