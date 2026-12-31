// Offline arcade rules (V165 client/deck/arcade.ts RoundRules, client/deck/roomDeck.ts RoomDeck, the encounter
// opening). In V165 they reach straight into the Match through optional fields:
//   localArcade.press(e, a)     -> an action the rule handles instead of the game          [bridge: here]
//   localArcadeEvent(ev)        -> sees every event                                        [bridge: here]
//   localOpening.noteDeployment -> a human spawned                                         [bridge: here]
//   localArcade.grace(e)        -> spawn-shield end kept when the player fires (weapons)   [needs a core hook]
//   localArcade.passive(e, i)   -> which ship AD group runs on automatic (air defence)     [needs a core hook]
//   localOpening.holdStep(dt)   -> pauses AI and capture during the opening (match step)   [needs a core hook]
// The first three run in the bridge with this interface. The last three act inside core systems; they need the
// core's rule-module hooks (PLAN.md 5.9), which are not written, so they stay unported.
import type { Entity } from '../../engine-core/src/sim/entity.ts';
import type { GameEvent } from '../../engine-core/src/sim/events.ts';
import type { SimState } from '../../engine-core/src/sim/state.ts';
import type { ActName } from './commands.ts';

export interface ArcadeRules {
  /** handle an action instead of the core; return true when consumed */
  press?(s: SimState, e: Entity, a: ActName): boolean;
  /** every core event, in order, before clients get it */
  onEvent?(s: SimState, ev: GameEvent): void;
  /** a human player's vehicle spawned */
  onDeploy?(s: SimState, pid: number, e: Entity): void;
}
