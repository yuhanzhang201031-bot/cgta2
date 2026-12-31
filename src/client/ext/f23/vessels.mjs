import { palette, sides, shade, sample } from './surface.mjs'
import { hull, bridge, panel, crown, badge, topTrim, roundel } from './hulls.mjs'

const common = {
  keel:0x512d37, red:0xc65239, boot:0x222e36, deep:0x243946, shadow:0x4c636d,
  light:0xdae5e4, lip:0x91a9b6, ice:0xfff4d8, glass:0x20506a, gold:0xffb943,
  hull:0x94aabe, deck:0x85594a, roof:0x556a72
}

export function gorshkov(b) {
  const p=palette({...common,hull:0x97b1bd,deck:0x6b7c83,roof:0x486372,red:0xe86b40})
  const {box,loft,disc,far}=b, y=4.45
  const cuts=[[-50,4.62,y],[-48,5.38,y],[-38,5.98,y],[-27,6.3,y],
    [0,6.48,y],[19,6.17,y],[31,5.23,4.83],[39,3.78,5.33],[45,2.11,5.92],[50,.14,6.55]]
  hull(b,p,cuts,1,24.5,2.42,2.1)
  // One smooth, folded shoulder connects the low stern to the forward crown.
  loft([[y,0,-5,11.4,52],[y+1.12,0,-5,10.56,51],[y+3.88,0,-6.3,9.22,47.5]],
    1.2,[p.lip,p.hull,p.roof])
  loft([[y,0,-22.4,11.07,17],[y+4.74,0,-22.65,9.6,15.6]],.91,[p.hull,p.roof])
  box(0,y+4.74,-22.65,9.85,.28,15.93,p.light,.94)
  bridge(b,p,0,y+3.88,11.4,9.35,2.7,9.21)
  // Sculpted central prism, pearl inset, collar and small finial.
  const a=y+3.88
  loft([[a,0,3,7.64,9.94],[a+3.55,0,2.29,6.19,7.68],
    [a+7.77,0,1.52,4.06,5.14],[a+8.18,0,1.38,4.2,5.44],
    [a+12.23,0,.35,2.38,3.05]],1.16,[p.hull,p.light,p.deep,p.hull,p.lip])
  if(!far){
    // Pearl-edged dark crown on the raked prism.
    loft([[a+5.27,0,2.01,5.49,6.79],[a+5.58,0,1.94,5.46,6.73],
          [a+5.72,0,1.91,5.38,6.63]],1.11,[p.lip,p.light,p.lip])
    for (const s of sides) {
      b.rod([s*2.11,a+8.19,1.4],[s*1.22,a+12.23,.47],.068,p.lip,5)
      b.rod([s*2.62,a+5.76,2],[s*2.06,a+7.77,1.52],.058,p.lip,5)
      b.rod([s*3.46,a+1.8,1.6],[s*3.14,a+3.52,1.28],.065,p.lip,4)
    }
  }
  box(0,a+12.23,.35,2.55,.37,3.27,p.deep,.76)
  disc(0,a+12.6,.35,.91,p.ice,1.09,far?6:12,.49)
  crown(b,p,0,a+13.69,.35,3.09)
  loft([[a,0,-9.34,6.62,8.77],[a+4,0,-10.42,5.12,7.11],[a+5.14,0,-10.93,4.84,6.93]],
    .86,[p.hull,p.deep,p.shadow])
  if(far) return
  roundel(b,p,-40.06,y,4.5)
  box(0,y+.46,-30.9,6.53,3.85,.231,p.shadow,.1)
  for(let i=0;i<10;i++) box(0,y+.64+i*.34,-31.04,6.22,.29,.14,p.lip)
  box(0,y+5.03,-22.43,8.81,.13,14.72,p.roof,.94)
  topTrim(b,p,0,y+5.16,-23,4.1,5.82)
  topTrim(b,p,0,a+5.14,-11,3.23,5.44)
  for (const s of sides){
    const xx=5.36*s
    box(xx,y+1.41,-6.74,.23,1.74,10.89,p.shadow)
    box(xx+s*.08,y+3.04,-6.74,.43,.15,11.27,p.light)
    for (let j=0;j<4;j++) box(xx+s*.14,y+1.53,-11.23+j*2.99,.09,1.49,.13,p.lip)
    panel(b,p,xx+s*.09,y+1.61,-4.84,s,3,1.23)
    badge(b,p,s*5.51,y+2.11,-10.32,s)
    for(const z of [4,7,9.63,12.26]) box(s*5.03,y+2.72,z,.17,.41,1.84,p.glass)
    panel(b,p,s*5.33,y+1.46,-21,s,4,1.56)
    box(4.94*s,y+4.27,-21,.12,.23,9.1,p.red)
    b.decal([s*5.233,y+3.35,-24.3],[0,0,-1.02*s],[0,.95,0],p.ice).wing()
    // A pair of coloured blocks inset into the forward deck.
    for(const z of [23,26.2,29.4,32.6,35.8]){
      const [,w,h]=sample(cuts,z)
      box(s*w*.7,h+.075,z,.21,.097,1.48,p.ice)
    }
  }
  for(const z of [25,32,40]) {
    const [,w,h]=sample(cuts,z)
    topTrim(b,p,0,h+.068,z,w*.7,2.13)
  }
  for(const s of sides) {
    // Broad false seam on the sloping face of the stack.
    b.quad([s*3.16,a+.87,-11.8],[s*3.16,a+.87,-7.44],
           [s*2.85,a+2.6,-8.1],[s*2.85,a+2.6,-12.46],p.shadow)
    for(let j=0;j<4;j++){
      let y0=.95+j*.395
      let x0=3.36-.18*y0,z0=-11.69-.3*y0
      b.rod([s*x0,a+y0,z0],[s*x0,a+y0,z0+3.91],.071,p.lip,4)
    }
    b.box(s*4.81,y+3.78,8.45,.15,.185,11.51,p.light)
  }
  disc(0,a+8.23,1.38,2.27,p.lip,.235,10)
  for(const s of sides) disc(s*2.87,a+3.86,12.11,.46,p.ice,.36,10,.39)
}

// An uneven port overhang and a curved lip are built into this outline.
// Rows contain the z key, left and right extents, and deck elevation.
const flight=[[-51,-8,8,7],[-49,-10,10.8,7],[-39,-10.8,11.48,7],[-31,-10.8,12.18,7],
  [-19,-11.74,13.42,7],[-8,-11.74,14.4,7],[4,-11.74,14.83,7],[15,-11.74,14.83,7],
  [20,-10.72,13.28,7],[26,-9.54,8.56,7],[31,-8.68,7.11,7.08],[36,-8.41,6.88,7.42],
  [41,-8.13,6.55,8.05],[46,-7.62,6.03,9.01],[50,-7.08,5.6,10.17]]
function overhang(b,p) {
  const {quad,far,box}=b
  for(let i=1;i<flight.length;i++){
    const [a,l,r,y]=flight[i-1], [z,L,R,h]=flight[i]
    quad([l,y,a],[L,h,z],[R,h,z],[r,y,a],shade(p.deck,!far&&i%2?.977:1))
    quad([l+.64,y-.98,a],[L+.64,h-.98,z],[R-.64,h-.98,z],[r-.64,y-.98,a],p.deep)
    for(const s of sides){
      const u=s<0?l:r, v=s<0?L:R
      const side=(o,d,oo,dd,c)=>quad([u-s*o,y-d,a],[v-s*o,h-d,z],[v-s*oo,h-dd,z],[u-s*oo,y-dd,a],c)
      side(0,0,0,.45,p.light)
      side(0,.45,.64,.98,p.shadow)
      if(far) continue
      side(.38,-.023,.54,-.023,p.ice)
      side(.64,-.023,.72,-.023,p.gold)
      side(-.01,.19,-.01,.37,p.deep)
      if(z<26 && a>-49) {
        for(let q=a+1;q<z;q+=2.24) {
          const [,left,right,height]=sample(flight,q)
          const edge=s<0?left:right
          box(edge-s*.69,height-1.11,q,1.67,.337,1.96,p.lip,.15)
          box(edge-s*.11,height-.77,q,.43,.357,1.41,p.ice,.11)
        }
      }
    }
  }
  for(const [z,l,r,h] of [flight[0],flight.at(-1)]){
    quad([l,h,z],[r,h,z],[r-.64,h-.98,z],[l+.64,h-.98,z],p.lip)
  }
}
export function kuznetsov(b) {
  const p=palette({...common,hull:0x899fae,deck:0x485865,roof:0x84584a})
  const {box,disc,loft,far,decal}=b
  hull(b,p,[[-49,6.5,6.36],[-44,8.27,6.39],[-26,9.85,6.41],[18,9.85,6.41],
    [28,8.68,6.32],[35,7.25,6.59],[41,5.83,7.23],[46,3.68,8.31],[49.6,.32,9.29]],2,30.43,3.83,2.84,true)
  overhang(b,p)
  const x=-8.26
  // Offset stacked island with two stepped glazing belts.
  loft([[7,x,-2.16,6.18,25.23],[10.11,x,-2.04,5.19,23.34]],.82,[p.hull,p.roof])
  bridge(b,p,x,10.1,3.75,5.81,1.84,9.8,1)
  bridge(b,p,x,10.1,-8.01,5.24,1.13,7.71)
  loft([[10.1,x,-2.85,4.41,9.55],[14.15,x,-3.17,3.92,7.19],
    [15.33,x,-3.43,3.91,6.78]],.57,[p.hull,p.deep,p.shadow])
  loft([[13.05,x,1.38,3.27,4.4],[17.79,x,.68,2.05,2.51],[19.48,x,.48,1.22,1.47]],.52,[p.light,p.lip])
  box(x,17.46,.61,3.39,.41,3.81,p.deep,.58)
  disc(x,19.48,.48,.754,p.ice,.88,far?6:12,.48)
  crown(b,p,x,20.36,.48,2.21)
  crown(b,p,x,15.32,-5,3.29)
  if (far) {
    box(-.73,7.04,-9, .35,.044,64,p.ice)
    return
  }
  topTrim(b,p,x,15.33,-2.91,2.75,3.5)
  for(const s of sides){
    for (const z of [-8,-3,3.06]) panel(b,p,x+s*2.97,8.23,z,s,3.68,1.21)
    for(const z of [-11.26,7.58]) badge(b,p,x+s*3.13,8.715,z,s)
    for(const z of [-11,-8,-6,4,6]) disc(x+s*1.33,z<0?12.41:13.17,z,.5,p.ice,.7,10,.29)
    for(let z=-24;z<17;z+=6.34) {
      const i=s*9.94
      box(i,3.33,z,.32,1.67,5.53,p.shadow,.099)
      box(i+s*.23,3.32,z,.59,.23,5.65,p.lip)
      for(let j=-1;j<=1;j++) box(i+s*.21,3.81,z+1.73*j,.32,.76,1.38,p.hull,.105)
      badge(b,p,i+s*.5,4.11,z,s)
    }
    for (const z of [-36,-28,22]) {
      const [,l,r]=sample(flight,z)
      const u=(s<0?l:r)-s*1.51
      box(u,4.64,z,3.29,1.28,5.65,p.hull,.73)
      box(u,5.92,z,3.34,.17,5.73,p.deep,.73)
    }
  }
  // Decorative strokes only. Deliberately fictional art, no functional deck layout.
  function ribbon(a,d,x1,x2,w,c,h=.046) {
    const y=sample(flight,a)[3]+h,yy=sample(flight,d)[3]+h
    b.quad([x1-w/2,y,a],[x1+w/2,y,a],[x2+w/2,yy,d],[x2-w/2,yy,d],c)
  }
  for(let i=1;i<flight.length;i++) {
    const a=flight[i-1][0], d=flight[i][0]
    for (const u of [-4.38,2.91]) ribbon(a,d,u,u,.162,p.ice)
    if(a===15) ribbon(15,18.61,-.71,-.71,.115,p.gold)
    else if(a===20) ribbon(25.39,26,-.71,-.71,.115,p.gold)
    else ribbon(a,d,-.71,-.71,.115,p.gold)
    if(i>=10) ribbon(a,d,-.43,-.43,.083,p.gold)
  }
  for(let z=-47;z<17;z+=3.23) ribbon(z,z+1.67,-.45,-.45,.14,p.ice)
  // Tiny alternating tie-down dots across the open portion of the painted surface.
  for(let z=-44;z<=17;z+=2.17){
    const [,l,r]=sample(flight,z)
    for(let u=l+1.97;u<r-1.15;u+=2.27){
      if(u< -4.8 && z> -16) continue
      b.quad([u-.061,7.029,z-.06],[u+.061,7.029,z-.06],[u+.061,7.029,z+.06],[u-.061,7.029,z+.06],p.lip)
    }
  }
  const paint=decal([0,7.071,0],[1,0,0],[0,0,1],p.ice)
  for (const q of [-1.9,1.9]) paint.stroke(.14+q,-49,9.41+q,16,.235)
  for(let j=0;j<4;j++) {
    const z=-45+j*1.3
    for(const s of sides) paint.stroke(-.74+s*.72,z,-.74+s*3.18,z+.58,.41,p.ice)
  }
  for(let z=-40;z<17;z+=2.83) {
    const [,l,r]=sample(flight,z)
    paint.stroke(r-1.47,z,r-.72,z,.16,p.gold)
    if(z<-18) paint.stroke(l+.63,z,l+1.48,z,.16,p.gold)
  }
  for(const [u,v] of [[-7.32,-26],[6.57,-34],[7.1,21.15]]) {
    box(u,7.012,v,3.52,.025,7.49,p.shadow,.43)
    box(u,7.039,v,3.28,.015,7.22,p.lip,.4)
    box(u,7.056,v,3.13,.012,7.03,p.deck,.38)
  }
  decal([-.68,7.092,22],[-2.86,0,0],[0,0,4.42],p.ice).digits(2)
  decal([-.68,7.091,-32],[2.84,0,0],[0,0,3.52],p.ice).wing()
}

export function slava(b) {
  const p=palette({...common,hull:0x9caeba,deck:0xad5b40,roof:0x8b4936,lip:0x8197a0})
  const {disc,loft,box,rod,decal,far}=b, y=4.37
  const cuts=[[-50,3.62,3.37],[-48,4.71,3.37],[-40,5.46,3.37],[-32,5.83,3.37],[-31,5.87,y],
    [-20,6.16,y],[13,6.16,y],[24,5.91,y],[33,5.06,4.91],[41,3.48,5.38],[47,1.68,5.7],[50,.2,5.93]]
  hull(b,p,cuts,3,27.4,2.55,1.97)
  // A string of offset terraces, a wide bridge and a raked, openwork crest.
  box(0,y,-2.81,9.71,1.75,52.11,p.hull,.84)
  box(0,y+1.75,-2.81,10.11,.23,52.5,p.roof,.89)
  const t=y+1.98
  bridge(b,p,0,t,10.21,8.73,3.23,10.4,1)
  bridge(b,p,0,t+4.36,8.31,6.73,1.63,6.7)
  loft([[t+4.29,0,5.31,5.2,6.7],[t+8.66,0,4.49,4.56,4.67],
    [t+10.19,0,4.06,3.48,3.91]],.81,[p.hull,p.light,p.roof])
  function crest(x,z,foot,rise,w) {
    const end=foot+rise
    for(const s of sides) {
      rod([x+s*w,foot,z],[x+s*.375,end,z-1.52],.228,p.lip,5)
      if(!far){
        rod([x+s*w,foot,z],[x-s*.76,end-1.72,z-1.22],.102,p.light,4)
        rod([x+s*w*.88,foot,z-2.11],[x+s*.375,end,z-1.52],.145,p.lip,5)
      }
    }
    box(x,end-.38,z-1.52,2.69,.42,2.27,p.deep,.34)
    disc(x,end+.04,z-1.52,.84,p.light,1.09,far?5:10,.55)
    crown(b,p,x,end+1.13,z-1.52,2.48)
  }
  crest(0,4.94,t+9.65,5.82,1.62)
  // Black-rimmed twin funnels sit side by side.
  box(0,t,-4.19,8.21,3.61,10.34,p.hull,.94)
  for (const s of sides){
    const x=s*1.99
    loft([[t+3.6,x,-4.29,3.39,7.28],[t+7.8,x,-5.47,3.2,6.92],
      [t+8.63,x,-5.72,3.2,6.92],[t+9.82,x,-6.01,3.25,6.93]],1.45,
      [p.hull,p.red,p.deep,p.shadow])
    if(!far) {
      box(x,t+9.82,-6,2.46,.085,6.18,p.boot,1.08)
      panel(b,p,s*4.11,t+.61,-4,s,6.23,2.51)
    }
    // Solid copper-inlaid cheek with an unbroken swept top.
    loft([[y+.14,5.05*s,18.27,1.67,16.77],[y+2.42,4.91*s,16.31,1.63,13.41]],
      .38,[p.lip,p.roof])
    if(!far) {
      box(s*5.73,y+1.65,17.41,.18,.23,12.27,p.ice)
      for(let j=-1;j<=1;j++) badge(b,p,s*4.97,y+.94,-20+j*4.16,s)
    }
  }
  box(0,t,-17.17,7.26,3.32,11.72,p.hull,.76)
  box(0,t+3.32,-17.17,7.59,.33,11.98,p.roof,.86)
  loft([[t+3.65,0,-15.83,4.58,6.12],[t+6.32,0,-16.53,3.27,4.64]],.65,[p.light,p.roof])
  crest(0,-15.68,t+6.11,4.68,1.49)
  if(far) return
  roundel(b,p,-40.69,3.37,4.23)
  for(const s of sides) {
    for(const v of [-21.36,-12.75]) panel(b,p,s*3.65,t+.57,v,s,2.18,1.94)
    for(let k=0;k<8;k++) box(s*4.88,y+.87,k*2-8,.12,.36,1.24,p.glass)
    for(const v of [-20,-8.15,6.46]) {
      const h=v>0?t+4.4:t+(v===-20?3.65:3.61)
      disc(s*2.9,h,v,.74,p.lip,.16,12)
      disc(s*2.9,h+.16,v,.65,p.light,.74,12,.46)
    }
    for(const z of [28,31,34,37,40,43,46]) {
      const [,w,h]=sample(cuts,z)
      box(s*w*.74,h+.09,z,.14,.06,1.87,p.ice)
    }
  }
  // Raised copper borders and slate eyebrows frame the long side panels.
  for(const s of sides) {
    box(s*4.937,y+1.524,-1.11,.21,.17,15.8,p.lip)
    for(let j=-1;j<=1;j++) box(s*4.959,y+.917,-.53+j*4,.11,1.46,.091,p.lip)
    box(s*3.71,t+2.96,-17.14,.24,.163,10.68,p.light)
    for(let j=0;j<3;j++) box(s*3.695,t+2.34,-19.1+j*1.87,.153,.42,1.32,p.glass)
  }
  // The lower face of the forward spire rests on a tapered pedestal.
  loft([[t,0,4.55,5.67,3.29],[t+4.36,0,4.75,4.65,3.16]],.56,[p.hull])
  topTrim(b,p,0,t,19.7,4.57,3.04)
  for(const z of [28.8,33.18,39.21]){
    const [,w,h]=sample(cuts,z)
    topTrim(b,p,0,h+.057,z,w*.76,2.18)
  }
  decal([0,t+.024,-25.93],[2.13,0,0],[0,0,2.71],p.ice).wing()
}

