// Loaded only inside the pinned local art bench.
import {buildJet} from '../../newjets/buildJet.js';
import {SPECS as modern} from '../../newjets/specs.js';
import {SPECS as archive} from '../../coldwar/specs.js';
import {lipRows,noseGearDoor} from '../../coldwar/kit.js';
export function fixture(id){
  const data=modern.find(s=>s.id===id);
  if(data)return {base:buildJet(data),config:data.gear};
  const raw=archive.find(s=>s.id===id);
  if(!raw)throw RangeError(id);
  // This set bakes a static cover into its paint batch. Preserve it on
  // the left. Build the right backdrop without it, never edit a shared mesh.
  const skin={...raw,intakes:lipRows(raw)},cover=[];
  noseGearDoor(skin,cover);
  const base=buildJet(skin);
  const original=buildJet({...skin,extras:[...(skin.extras??[]),...cover]});
  return {base,original,config:skin.gear};
}
