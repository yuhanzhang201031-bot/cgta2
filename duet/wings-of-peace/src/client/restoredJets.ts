// The historic airframes GPT restored (ext/newjets/studies.js). Ids that the Cold War set already owns keep that
// version, which has its own engine data and cockpit; everything else is added to the roster.
import {studies as all} from './ext/newjets/studies.js';
import {SPECS as COLD_WAR} from './ext/coldwar/specs.js';
const taken=new Set<string>((COLD_WAR as {id:string}[]).map(s=>s.id));
export const studies=all.filter(s=>!taken.has(s.id));
