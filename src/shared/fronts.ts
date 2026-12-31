// What a period battle fields, as vehicle definitions: one list for the menus, the model warm-up and the checks.
import { airFrontIds, isAirFront } from './airfront';
import { KURSK, kurskSide, type FrontOpts } from './kursk';
import { VEHICLES, type VehicleDef } from './vehicles';

/** Every vehicle of a front, or only those one team may use. */
export const frontRoster = (o: FrontOpts, team?: number): VehicleDef[] =>
  isAirFront(o.front) ? airFrontIds(o, team).map((id) => VEHICLES[id]).filter((v): v is VehicleDef => !!v)
    : team === undefined ? KURSK : kurskSide(o, team);
