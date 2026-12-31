# Naval map design notes

Coordinates: x east, z north, metres; map is +-5120. Naval play happens on the sea side of each map. Teams spawn
at opposite ends (blue west, red east) ~8-9 km apart. Each map gets three sea objectives: one near each team's
side with cover, one central contested area, so naval mode has a front line instead of one circle. Every layout
keeps a large open-water area for long-range gun duels and at least one 450 m+ / 15 m+ deep route between every
spawn, service area and objective (checked by scripts/navmaptest.ts on the per-draft nav grid).

Common vocabulary (deliberately placed, not scattered):
- lateral buoys (IALA A: red to port, green to starboard entering harbour) along channel edges, cardinal marks
  at shoals, isolated-danger beacons on rocks, a lighthouse on each prominent headland / outer island;
- anchored ships only in anchorages (a named area, lined up to the tide), moored ships only at berths;
- offshore structures in a field with a purpose (oil field off the desert refinery, wind farm off the alpine
  coast, sea fort and LNG berth off the city);
- ambient traffic: 2-5 small vessels per map on fixed loops (ferry, fishing boats, tug, pilot boat), visual only.

## Pacific Island: tropical archipelago
- Harbor Bay (south coast, x 0): breakwaters enclose the bay, 500 m entrance facing south with red/green
  entrance lights, lighthouse on the east breakwater head; quay cranes, fuel tanks, warehouses, fishing boats
  inside; a freighter at the outer berth. Land objective A unchanged.
- Coral Keys (south-west): low sandy islands with palms and a reef lagoon (6-8 m, small ships only, cardinal
  marks). Deep "Keys Passage" between the keys and the main island is the blue inshore flanking route.
  Objective E "Coral Keys".
- Twin Peaks (south-east): two high basalt islets with cliffs and sea stacks, lighthouse on the outer one;
  landmark visible across the map. "Peaks Passage" inshore is the red flanking route. Objective F "Twin Peaks".
- Southern Strait (centre south): open water for gun duels between the two island groups. Objective D moved
  slightly so both passages and the open water meet at it.
- North shore: a wreck on the reef off North Beach and an anchored schooner; the long route around the island is
  a slow flanking route.
- Spawns in deep water outside the island groups, facing the strait.

## Desert Frontier: oil coast
- Cape Sirocco (west of centre): a cliffed headland pushed out to sea with a lighthouse (landmark); Dune Bay
  beach west of it. Objective E "Cape Sirocco" off the cape (coastal fight using the cape for cover).
- Salt Shoals (far west): sandbanks 5-7 m deep, small ships only, cardinal marks; big ships pass outside.
- Offshore Oil Field (centre): four platforms with flare stacks plus a loading buoy; cover in open water.
  Objective D "Oil Field".
- Port of the refinery (east of centre): breakwater, container quay with gantry cranes, tanker jetty reaching
  out with a moored tanker, tank farm; anchored tankers waiting in the roads. Objective F "Port Approaches".
- Mesa Islets (east): flat-topped cliff islands with a channel to the coast: red flank cover.

## Alpine Coast: skerries and fjord
- Fjord widened to >=480 m at >=15 m and deepened, lighthouses on both entrance headlands, fish farms along the
  west shore inside, ferry on a loop to the harbour. The fjord bridge gets a 420 m navigation span between its
  towers (bridge piers outside the span are obstacles).
- The Skerries (west): a field of low granite islets with channels 450 m+ between groups; beacon towers on
  rocks, lighthouse on the outermost. Objective F "Skerries".
- Holm Island (east): high forested island with cliffs; Holm Sound (~600 m) between it and the mainland,
  fishing hamlet and jetty on the island, lighthouse on its south cape. Objective G "Holm Sound".
- Wind farm (south centre): 3 x 3 turbines 550 m apart in open water. Objective E "Fjord Mouth" stays central,
  moved to the fjord entrance.

## Coastal Metropolis: city harbour
- Container Port: breakwater, quay with gantry cranes and a moored container ship, tugs; port objective B on
  land unchanged.
- Outer Anchorage (south-west of the port): freighters and tankers at anchor in two rows - cover in open
  water. Objective F "Outer Anchorage".
- Fort Island (south): the small island becomes a sea fort with a lighthouse (landmark).
- Bridge Strait: the bridge to the airfield island gets a 520 m navigation span between towers; the strait is the
  route from the south sea to the red side. Objective G "Bridge Strait".
- Harbor Channel (E) stays central between the port, Fort Island and the anchorage.
- LNG terminal / gas platform offshore east of Fort Island.
