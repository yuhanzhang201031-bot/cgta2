import { Paint, type Surface, pt, tau, edge, brass, ink, ivory, slate, rubber, vermilion } from './paint';

/** Painted inset, light return, pane and independent gasket. Mesh stays opaque for batching. */
export function pane(p:Paint,f:Surface,u:number,v:number,w:number,h:number,d:number,index:number,wiper=false) {
  const c=[0x80adba,0x6c98ae,0x87a9b0,0x7799a9][index%4];
  p.patch(f,u-.057,v-.07,w+.114,h+.14,d,slate,ivory);
  p.patch(f,u,v,w,h,d+.017,ink);
  p.patch(f,u+.06,v+.064,w-.12,h-.128,d+.031,0x183442,c);
  p.patch(f,u+.06,v+h*.72,w-.12,.047,d+.044,0x9bbcc5);
  p.line(f,u+w*.19,v+h*.53,u+w*.34,v+h*.84,.049,d+.045,0x8cb4c5);
  if(wiper){
    p.line(f,u+w*.69,v+.044,u+w*.42,v+h*.6,.039,d+.063,ink);
    p.line(f,u+w*.38,v+h*.36,u+w*.45,v+h*.86,.045,d+.065,ink);
    p.disk(f,u+w*.69,v+.065,.057,d+.072,brass,0,6);
  }
}
export function port(p:Paint,f:Surface,u:number,v:number,r:number,d:number) {
  p.disk(f,u,v,r,d,edge,.79*r,12,slate);
  p.disk(f,u,v,.79*r,d,ink);
  p.disk(f,u,v,.61*r,d+.019,0x658994,0,10,0x345265);
}
export function door(p:Paint,f:Surface,u:number,y:number,d:number,tone=ivory) {
  p.patch(f,u-.643,y,1.286,2.33,d,slate,edge);
  p.patch(f,u-.563,y+.09,1.126,2.165,d+.022,ink);
  p.patch(f,u-.513,y+.15,1.026,2.05,d+.041,0x9daaa5,tone);
  port(p,f,u,y+1.65,.292,d+.065);
  for(const a of [.49,1.92])p.patch(f,u-.628,y+a,.18,.10,d+.078,brass);
  p.line(f,u+.16,y+1.03,u+.43,y+1.03,.081,d+.078,slate);
  for(let j=0;j<3;j++)p.patch(f,u-.34,y+.36+j*.145,.68,.05,d+.068,slate);
}
export function vent(p:Paint,f:Surface,u:number,y:number,w:number,h:number,d:number,n=7){
  p.patch(f,u,y,w,h,d,ink,slate);
  for(let i=0;i<n;i++){
    const a=y+(i+.43)*h/n;
    p.quad(f(u+.057,a,d+.072),f(u+w-.057,a,d+.072),
           f(u+w-.057,a+h*.52/n,d+.014),f(u+.057,a+h*.52/n,d+.014),edge,slate);
  }
}
export function ring(p:Paint,f:Surface,u:number,v:number,d:number) {
  const point=(i:number,r:number,h:number)=>f(u+r*Math.cos(i*tau/20),v+r*Math.sin(i*tau/20),d+h);
  const bands=[[.30,.025],[.30,.13],[.345,.19],[.43,.19],[.474,.13],[.474,.025]];
  for(let j=0;j<bands.length-1;j++){
    const [a,h]=bands[j], [b,t]=bands[j+1];
    for(let i=0;i<20;i++){
      p.quad(point(i,a,h),point(i,b,t),point(i+1,b,t),point(i+1,a,h),i%5===2?ivory:vermilion);
    }
  }
  for(const s of [-1,1])p.patch(f,u+.29*s-.039,v-.38,.078,.76,d,slate);
}
export function moor(p:Paint,x:number,y:number,z:number){
  p.block(x,y-.04,z,.95,.18,1.96,slate,.14,0x63777a);
  for(const side of [-1,1]){
    const a=z+.47*side;
    p.tube(pt(x,y+.14,a),pt(x,y+.68,a),.236,rubber,8);
    p.tube(pt(x,y+.68,a),pt(x,y+.80,a),.32,slate,8,.32,true);
    p.tube(pt(x,y+.49,a),pt(x,y+.57,a),.241,brass,8);
  }
  for(let i=0;i<2;i++){
    const r=.48+i*.13,v=(j:number)=>pt(x+Math.cos(j*tau/14)*r,y+.085,z-1.86+Math.sin(j*tau/14)*r);
    for(let j=0;j<14;j++)p.tube(v(j),v(j+1),.068,i?0xbf9766:0xd2b182,4);
  }
}
export function raft(p:Paint,x:number,y:number,z:number){
  for(const i of [-1,1])p.block(x,y,z+i*.66,1.45,.315,.16,slate);
  const v=(t:number)=>pt(x,y+.78,z+t);
  p.tube(v(-.94),v(.94),.57,ivory,12);
  for(const s of [-1,1]){
    p.tube(v(.94*s),v(1.17*s),.57,edge,12,.4,true);
    p.tube(v(.6*s),v(.714*s),.589,ink,12);
    p.tube(v(.14*s),v(.21*s),.581,vermilion,12);
  }
}
export function hatch(p:Paint,x:number,y:number,z:number,w:number,l:number,c:number){
  p.block(x,y-.12,z,w,.38,l,slate,.14);
  p.block(x,y+.25,z,w+.10,.15,l+.1,rubber,.18);
  p.block(x,y+.4,z,w-.11,.16,l-.11,c,.18,edge);
  for(const s of [-1,1]){
    for(const t of [-1,1])p.block(x+s*(w/2-.26),y+.555,z+t*l*.32,.46,.084,.19,brass);
    p.block(x+s*w*.23,y+.551,z,.111,.067,l-.62,0x7c8c8c);
  }
}
