// E8 — hand-drawn, non-interactive fuselage graphics. Local coordinates ±1.
// Side-aware glyphs always read left-to-right. National colours are approximate.
const chalk = '#f1efdb', ink = '#1c2631', navy = '#1e395e', red = '#b93630';
const gold = '#e3b84d', lake = '#2c5385', snow = '#f5f3df';
export function badge(c, kind, side) {
  const circle = (r, hue) => {
    c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.fillStyle=hue; c.fill();
  };
  const path = (d, hue, width) => {
    if(width) { c.strokeStyle=hue; c.lineWidth=width; c.stroke(new Path2D(d)); }
    else { c.fillStyle=hue; c.fill(new Path2D(d)); }
  };
  switch (kind) {
    case 'outline': case 'de':
      for(let i=0;i<4;i++){
        if(kind==='outline'){
          path('M-.39 -1 H-.19 V-.19 H-1 V-.39 H-.39Z',chalk);
        }else{
          path('M-1 -.5 Q-.48 -.23 0 -.27 L0 .27 Q-.48 .23 -1 .5Z',snow);
          path('M-.90 -.363 Q-.48 -.166 0 -.173 L0 .173 Q-.48 .166 -.90 .363Z','#161e23');
        }
        c.rotate(Math.PI/2);
      }
      break;
    case 'prototype': case 'test':
      circle(1,gold); circle(kind==='prototype'?.77:.915,navy);
      circle(kind==='prototype'?.494:.474,chalk);
      circle(kind==='prototype'?.221:.34,'#9c3e32'); break;
    case 'p':
      c.strokeStyle=gold; c.lineWidth=.13; c.beginPath(); c.arc(0,0,.925,0,Math.PI*2); c.stroke();
      c.scale(side,1); path('M-.23 .61V-.57H.1C.52 -.58 .52 .09 .1 .09H-.23',gold,.16); break;
    case 'two': case 'nine':
      c.scale(side*.87,1); c.lineJoin='round'; c.lineCap='square';
      const d=kind==='two'?'M-.58 -.55Q-.42 -1.04 .22 -.85 Q.89 -.61 .26 -.04 L-.56 .83 H.58':
        'M-.56 .65Q.52 1.45 .52 -.43 C.52 -1.06 -.55 -1.06 -.55 -.4 C-.55 .24 .42 .14 .52 -.16';
      path(d,kind==='two'?chalk:ink,.46); path(d,kind==='two'?red:chalk,.31); break;
    case 'sun': case 'sunrim':
      circle(1,chalk); circle(kind==='sun'?.915:.883,'#b02730'); break;
    case 'raf': case 'raf2':
      circle(1,navy); if(kind==='raf') circle(.668,chalk);
      circle(kind==='raf'?.337:.47,red); break;
    case 'marine': case 'fr': case 'it':
      if(kind!=='it')circle(1,gold); circle(kind==='it'?1:.95,red);
      circle(.649,chalk); circle(.326,kind==='it'?'#337353':lake);
      if(kind==='marine')path('M0 -.65V.63 M-.32 -.25H.32 M-.54 .28Q0 .94 .54 .28',ink,.075);
      break;
    case 'se':
      circle(1,'#e7c043'); circle(.923,'#234b80');
      for(const [x,y] of [[-.357,-.23],[.357,-.23],[0,.365]]){
        c.save(); c.translate(x,y);
        path('M-.22 .154 L-.302 -.176 L-.147 -.069 L0 -.23 L.147 -.069 L.302 -.176 L.22 .154Z','#f2cc48');
        path('M-.22 .23 H.22','#f2cc48',.064); c.restore();
      }
      break;
    case 'br':
      for(let i=0;i<5;i++){
        path('M0 -1L.224 -.306L0 .04Z','#debf4e');
        path('M0 -1L-.224 -.306L0 .04Z','#28704e'); c.rotate(Math.PI*.4);
      }
      circle(.292,snow);circle(.234,navy);break;
    case 'cz':
      circle(1, '#243f70'); circle(.964, chalk);
      c.beginPath(); c.arc(0,0,.964,0,Math.PI); c.fillStyle=red; c.fill();
      c.beginPath(); c.moveTo(0,0); c.arc(0,0,.99,Math.PI*2/3,Math.PI*4/3); c.fillStyle='#243f70'; c.fill();break;
    case 'nz':
      circle(1,navy);circle(.67,chalk);
      path('M-.69 .281L-.392 -.145C-.29 -.49 .332 -.48 .433 -.126 Q.485 .12 .28 .21L.26 .38H.07L.162 .31L.129 .24H.013L-.025 .413H-.218L-.112 .339L-.106 .195Q-.254 .117 -.23 -.054Z',red);
      break;
  }
}
