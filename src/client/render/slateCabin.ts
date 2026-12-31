/** Fictional unarmed depot crawler, road-only view. No sensors or vehicle simulation. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// All points are in seat space, +Z ahead. Avoid a flat full-screen image:
// frame, hard rubber surround, console and instrument are separate depth planes.
export class SlateCabin {
  readonly root=new T.Group();
  private dial=new T.Group();
  private face:T.CanvasTexture;
  private owned:T.BufferGeometry[]=[];
  private mats:T.Material[]=[];
  constructor(){
    this.root.name='Slate | depot observation cab';this.root.visible=false;
    const parts:T.BufferGeometry[]=[];
    const dye=(g:T.BufferGeometry,c:number)=>{
      const v=g.attributes.position.count,col=new T.Color(c),a=new Float32Array(v*3);
      for(let i=0;i<v;i++)col.toArray(a,i*3);
      g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
    };
    const plate=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>dye(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
    const beam=(a:number[],b:number[],w:number,d:number,c:number)=>{
      const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
      dye(new T.BoxGeometry(w,v.length(),d).applyQuaternion(q).translate(...start.addScaledVector(v,.5).toArray()),c);
    };
    const paint=0x70847f, rubber=0x283435, edge=0xadb2a0, bronze=0xb8945a;
    plate(0,-.64,1.33,2.15,.49,.33,paint);
    plate(0,-.377,1.34,2.19,.064,.37,rubber);
    plate(0,-.339,1.37,2.17,.018,.28,0x77817a);
    plate(0,.57,.87,2.18,.095,.22,paint);
    plate(0,.513,.86,2.18,.022,.17,rubber);
    for(const side of [-1,1]){
      const x=side*1.02;
      beam([x,-.36,1.49],[x*.9,.55,.87],.083,.105,paint);
      beam([x*.947,-.36,1.46],[x*.848,.54,.84],.024,.07,rubber);
      beam([x*1.02,-.36,1.51],[x*.92,.54,.89],.015,.042,edge);
      plate(x*1.017,-.48,.53,.095,.24,1.66,paint);
      beam([x*1.013,-.353,-.29],[x*1.013,-.353,1.44],.040,.040,rubber);
      // Two fixed handholds, with space between the rods and the fascia.
      plate(x*.565,-.404,1.11,.19,.022,.02,bronze);
      for(const j of [-1,1])plate(x*.565+j*.085,-.414,1.142,.018,.035,.075,bronze);
      // Recessed ventilation louvers and fasteners: no moving controls.
      for(let i=0;i<9;i++)plate(x*.51+side*i*.029,-.491,1.16,.013,.070,.012,rubber);
    }
    // Fixed frame batches, plus the printed plate and live travel indicator.
    const g=mergeGeometries(parts)!;for(const p of parts)p.dispose();this.owned.push(g);
    const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.12});this.mats.push(shell);
    this.root.add(new T.Mesh(g,shell));
    const cv=document.createElement('canvas');cv.width=1024;cv.height=384;
    const ctx=cv.getContext('2d')!;this.face=new T.CanvasTexture(cv);this.face.colorSpace=T.SRGBColorSpace;
    const grad=ctx.createLinearGradient(0,0,0,384);grad.addColorStop(0,'#384a4c');grad.addColorStop(1,'#182829');
    ctx.fillStyle=grad;ctx.fillRect(0,0,1024,384);
    let rand=75072;const rng=()=>((rand=(Math.imul(rand,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<14800;i++){
      ctx.fillStyle=rng()>.48?'rgba(235,232,210,.075)':'rgba(0,20,22,.12)';ctx.fillRect(rng()*1024,rng()*384,1+rng()*2,1);
    }
    ctx.strokeStyle='#75847a';ctx.lineWidth=5;ctx.strokeRect(7,7,1010,370);
    for(const x of [23,1001])for(const y of [24,360]){
      ctx.fillStyle='#b4b9a9';ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#455150';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-4,y+3);ctx.lineTo(x+4,y-3);ctx.stroke();
    }
    // This is a normalized travel meter, deliberately not a real instrument.
    const cx=323,cy=236;ctx.fillStyle='#132223';ctx.beginPath();ctx.arc(cx,cy,119,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle='#84938b';ctx.lineWidth=4;ctx.stroke();
    for(let i=0;i<21;i++){
      const a=-Math.PI*(.82-i*.064),r=i%5===0?86:96;
      ctx.beginPath();ctx.moveTo(cx+Math.sin(a)*r,cy-Math.cos(a)*r);ctx.lineTo(cx+Math.sin(a)*105,cy-Math.cos(a)*105);
      ctx.strokeStyle=i>=17?'#e9ae71':'#d4dbbc';ctx.lineWidth=i%5===0?5:2;ctx.stroke();
    }
    ctx.fillStyle='#dddcca';ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.fillText('TRAVEL',cx,cy+61);
    ctx.fillStyle='#adc2ad';ctx.textAlign='left';ctx.font='bold 22px sans-serif';ctx.fillText('DEPOT SERVICE',530,139);
    ctx.fillStyle='#e5dfc9';ctx.font='bold 65px sans-serif';ctx.fillText('SLATE / 04',516,219);
    ctx.fillStyle='#a4b2aa';ctx.font='22px monospace';ctx.fillText('FIELD CRAWLER',527,261);
    ctx.fillStyle='#e0ab60';ctx.fillRect(529,280,181,4);
    const pw=.74,ph=.2775,py=-.503,pz=1.151;
    const mat=new T.MeshBasicMaterial({map:this.face,toneMapped:false});this.mats.push(mat);
    const pg=new T.PlaneGeometry(pw,ph);this.owned.push(pg);const panel=new T.Mesh(pg,mat);
    panel.rotation.y=Math.PI;panel.position.set(0,py,pz);this.root.add(panel);
    this.dial.position.set((.5-cx/1024)*pw,py+(.5-cy/384)*ph,pz-.004);
    const pointer=new T.BoxGeometry(.0045,.066,.004).translate(0,.031,0);
    const hub=new T.CylinderGeometry(.008,.008,.008,10).rotateX(Math.PI/2);
    const pen=new T.MeshBasicMaterial({color:0xf9a550,toneMapped:false});this.owned.push(pointer,hub);this.mats.push(pen);
    this.dial.add(new T.Mesh(pointer,pen),new T.Mesh(hub,pen));this.root.add(this.dial);
  }
  seat(cam:T.PerspectiveCamera,x:number,floor:number,z:number,heading:number,look:number,pitch:number,speed:number){
    // A fixed eye follows the hull. No steering, stepping or camera-orbit integration.
    const si=Math.sin(heading),co=Math.cos(heading),eyeX=x+si*.69,eyeY=floor+1.57,eyeZ=z+co*.69;
    this.root.position.set(eyeX,eyeY,eyeZ);this.root.rotation.y=heading;
    const a=heading+look,p=-.125-pitch;
    cam.position.set(eyeX,eyeY,eyeZ);cam.lookAt(eyeX+Math.sin(a)*Math.cos(p),eyeY+Math.sin(p),eyeZ+Math.cos(a)*Math.cos(p));
    this.dial.rotation.z=-Math.PI*(.82-Math.min(1,Math.abs(speed)/14)*1.28);
  }
  dispose(){this.root.removeFromParent();for(const g of this.owned)g.dispose();for(const m of this.mats)m.dispose();this.face.dispose();}
}
