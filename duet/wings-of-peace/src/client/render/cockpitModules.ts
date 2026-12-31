/** Loading entry of the real-type cockpit (interior, instrument panel, HUD and their flight data).
 * flightPanel.ts imports this file on demand (loadCockpit), so none of it is in the main program the
 * page has to download and parse before the first screen. Everything the panel needs from these
 * modules goes through here: a module that the cockpit adds later only needs an export here. */
export {galleryCabin} from './galleryCabin';
export {Avionics} from './avionics';
