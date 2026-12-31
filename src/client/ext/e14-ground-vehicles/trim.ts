import {Shell, Plate,both,cream,gold,ice,ink,red,rim,rubber,satin,steel} from './surface';

// Rims, tyre shoulders and tread share one profile on either side.
export function wheel(g:Shell,s:number,x:number,z:number,r:number,width:number,y=r){
 const f=g.side(s,x,y,z);
 const p:[number,number][]=g.mid?
  [[-width,0],[-width,r*.89],[-.91*width,r],[-.16*width,r],[0,r*.91],[0,r*.72],
   [-.014,r*.635],[.003,r*.622],[.005,r*.56],[-.033,r*.51],[-.032,0]]:
  [[-width,0],[-width,r],[0,r],[0,r*.56],[0,0]];
 const profile=p.map(([i,r]):[number,number]=>[s*(x+i),r]);
 const tones=g.mid?[rubber,0x141e23,rubber,0x303b43,rubber,0x303b43,satin,rim,steel,satin]:[rubber,rubber,rubber,satin];
 g.lathe(y,z,s>0?profile:profile.reverse(),s>0?tones:tones.reverse());
 if(!g.mid)return;
 f.disk(0,0,r*.273,steel,.001);
 f.disk(0,0,r*.19,rim,.004);
 if(!g.near)return;
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,c=Math.cos(a),b=Math.sin(a);
  f.disk(c*r*.432,b*r*.432,.074*r,ink,-.025,8);
  f.disk(c*r*.26,b*r*.26,.04*r,ink,.008,6);
  f.disk(c*r*.26,b*r*.26,.029*r,rim,.010,6);
  f.line(c*r*.794,b*r*.794,c*r*.87,b*r*.87,.026*r,0x394246,.006);
 }
 f.disk(0,0,r*.123,0x626f74,.011,10);
 f.disk(0,0,r*.075,ink,.014,8);
}
export function lamp(p:Plate,x:number,y:number,w:number,h:number,tail=false){
 p.rect(x,y,w,h,ink,.005,.038);
 p.rect(x,y,w*.9,h*.78,tail?red:ice,.01,.025);
 if(!p.shell.mid)return;
 p.rect(x,y-h*.21,w*.84,h*.19,tail?0x8c242a:satin,.014);
 p.rect(x+w*.34,y+.005,w*.147,h*.51,gold,.017);
 if(p.shell.near){
  p.disk(x-w*.24,y+.01,h*.24,tail?0xff6852:0xfefaf0,.018);
  p.disk(x-w*.24,y+.01,h*.158,tail?red:ice,.021);
  for(let i=-1;i<4;i++)p.rect(x+i*w*.066,y,w*.018,h*.61,tail?0x942b30:satin,.02);
 }
}
export function plate(p:Plate,number:string,y:number,size=.42){
 const h=size*.31;
 p.rect(0,y,size+.04,h+.032,ink,.014,.02);p.rect(0,y,size,h,cream,.018,.012);
 if(p.shell.near)p.label(number,0,y,h*.61,ink,.022);
}
export function grille(p:Plate,x:number,y:number,w:number,h:number,n:number){
 p.rect(x,y,w,h,ink,.005,.042);
 if(!p.shell.mid)return;
 if(!p.shell.near)n=Math.min(n,3);
 for(let i=0;i<n;i++)p.rect(x,y+h*((i+.5)/n-.5),w*.916,h*.38/n,i===n-1?satin:steel,.012);
}
export function roofFan(p:Plate,x:number,y:number,r:number){
 if(!p.shell.mid)return;
 p.disk(x,y,r,steel,.006,24);
 p.disk(x,y,r*.9,ink,.009,24);
 if(!p.shell.near)return;
 for(let n=0;n<11;n++){
  const a=n*Math.PI*2/11;
  const at=(b:number,k:number)=>[x+Math.cos(a+b)*r*k,y+Math.sin(a+b)*r*k];
  p.poly([at(0,.1),at(.12,.78),at(.3,.82),at(.48,.7),at(.22,.11)],0x445864,.013);
 }
 p.disk(x,y,r*.19,rim,.016);
 for(let i=-3;i<=3;i++){
  const len=Math.sqrt(.8-(i*.235)**2)*2*r;
  p.rect(x,y+i*.235*r,len,.012,satin,.02);
 }
}
export function chevrons(p:Plate,x:number,y:number,w:number,h:number,count:number){
 p.rect(x,y,w,h,gold,.004);
 if(!p.shell.mid)return;
 const a=w/(count+.36);
 for(let j=0;j<count;j++){
  const u=x-w/2+a*j;
  p.poly([[u,y-h/2],[u+.46*a,y-h/2],[u+.87*a,y+h/2],[u+.41*a,y+h/2]],ink,.008);
 }
}
export function emblem(p:Plate,x:number,y:number,k:number,c:number,t:number,d=.007){
 for(const s of both){
  p.poly([[x-k*.02,y],[x-k*.47,y+s*k*.38],[x+k*.47,y+s*k*.09],
   [x+k*.19,y+s*k*.028]],s>0?c:t,d);
 }
}
export function cabinet(g:Shell,x:number,y:number,z:number,w:number,h:number,d:number){
 g.box(x,y,z,w,h,d,steel,.053);
 const p=g.side(Math.sign(x),Math.abs(x)+w/2,y,z);
 p.rect(0,0,d*.94,h*.85,satin);
 p.rect(0,h*.23,d*.28,.066,ink,.007);
 if(g.near)for(const s of both)for(const t of both)p.disk(s*.42*d,t*.33*h,.018,steel,.009,6);
}
export function mirror(g:Shell,s:number,x:number,y:number,z:number){
 if(!g.mid)return;
 g.bar([x*s,y+.43,z-.21],[(x+.205)*s,y+.38,z+.03],.043,ink);
 g.bar([(x+.205)*s,y+.38,z+.03],[(x+.205)*s,y-.22,z+.06],.037,ink);
 g.box(s*(x+.205),y,z+.04,.212,.467,.122,ink,.042);
 const p=g.end(-1,z-.021,y,s*(x+.205));
 p.rect(0,0,.159,.406,satin,.006,.029);
 if(g.near)p.rect(0,-.085,.18,.014,ink,.01);
}

