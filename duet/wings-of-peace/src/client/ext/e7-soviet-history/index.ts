import * as T from 'three';
import {exhibits, type Id} from './catalog';
import {Batch,skin} from './surface';
import {paint} from './paint';
import {finish} from './exterior';
export {exhibits};
export type {Id};
/** Browser-only, static exhibition art. Returned instance owns its geometry and materials. */
export function createSovietStudy(id:Id,compact=false) {
  const s=exhibits.find(v=>v.id===id);
  if(!s)throw new RangeError('Unknown E7 exhibit');
  const scale=compact?.5:1;
  const skins=[paint(s,'fuselage',scale),paint(s,'wing',scale),paint(s,'tail',scale),paint(s,'fin',scale)];
  if(s.wings.length>1) skins.push(paint(s,'upper',scale));
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.578,metalness:.108,side:T.DoubleSide});
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.387,metalness:.438,side:T.DoubleSide});
  const windowGlass=new T.MeshPhysicalMaterial({vertexColors:true,transparent:true,opacity:.62,metalness:.081,
    roughness:.16,clearcoat:.71,clearcoatRoughness:.215,side:T.DoubleSide,depthWrite:false});
  const root=new T.LOD();
  root.name='e7-soviet-history/'+s.id;
  function build(hi:boolean){
    const group=new T.Group();group.name=hi?'near':'far';
    skin(group,s!,hi,skins);
    const lacquer=new Batch(),alloy=new Batch(),glass=new Batch();
    finish({s:s!,hi,paint:lacquer,alloy,glass});
    lacquer.mesh(group,surface,'painted detail');alloy.mesh(group,metal,'metal trim');
    glass.mesh(group,windowGlass,'glazing');
    return group;
  }
  const near=build(true),far=build(false);
  root.addLevel(near,0);root.addLevel(far,s.length*4.7,.1);far.visible=false;
  return {root,near,far,dispose(){
    root.removeFromParent();
    root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    for(const skin of skins){
      const map=skin.map;
      if(map) {
        map.dispose();
        if(map.image instanceof HTMLCanvasElement)map.image.width=map.image.height=1;
      }
      skin.dispose();
    }
    surface.dispose();metal.dispose();windowGlass.dispose();
  }};
}

