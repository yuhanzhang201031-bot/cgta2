/* Wings of Peace · F10. Original display sculptures. Classic script for offline previews.
 * Local coordinates are arbitrary art units. +Y up, +Z toward the nose.
 * No game module, network, animation or simulation dependency.
 */
const WingsF10 = (() => {
  'use strict'
  const catalog = [
    ['f10-x32', 'X-32', '宽三角翼', '32', '#b2c2c9','#f1f0e7','#415567','#ed6328','#406b7b'],
    ['f10-x35', 'X-35', '长翼试验外形', '35','#899fae','#d2dde2','#243e60','#45bed8','#604834'],
    ['f10-yak141', '雅克-141', '双尾梁', '41','#aec8d4','#e2e3d5','#325575','#e04934','#2e526b'],
    ['f10-su75', '苏-75', '折面与 V 尾', '75','#627581','#aebfc2','#263748','#ace399','#274256']
  ].map(([id,name,caption,code,base,pale,ink,accent,tint]) =>
    Object.freeze({ id,name,caption,code,base,pale,ink,accent,tint }))
  Object.freeze(catalog)
  const get = id => {
    const item = catalog.find(e => e.id === id)
    if (!item) throw new RangeError('F10 · unknown art ID ' + id)
    return item
  }
  const mix = (a,b,t) => a+(b-a)*t
  const sub = (a,b) => a.map((x,i) => x-b[i])
  const add = (a,b) => a.map((x,i) => x+b[i])
  const dot = (a,b) => a.reduce((s,n,i) => s+n*b[i],0)
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x]
  const unit = a => { const m = Math.hypot(...a) || 1; return a.map(x => x/m) }
  const power = (a,p) => Math.sign(a)*Math.pow(Math.abs(a),p)
  const rgb = s => [1,3,5].map(i => parseInt(s.slice(i,i+2),16)/255)
  // Texture patches have padding on every side. UV origin is at the canvas top.
  const charts = [[0,0,2048,768],[0,768,1024,640],[1024,768,1024,640],
                  [0,1408,768,640],[768,1408,768,640],[1536,1408,512,384],[1536,1792,512,256]]
  function uv(slot,u,v) {
    if (slot < 0) return [-1,-1]
    const [x,y,w,h] = charts[slot]
    return [(x+12+(w-24)*u)/2048,(y+12+(h-24)*v)/2048]
  }
  function build(id, lod='near') {
    const a = get(id)
    if (!['near','far'].includes(lod)) throw new RangeError('F10 · unsupported LOD')
    const near = lod === 'near'
    const {base,pale,ink,accent,tint} = a
    const white='#ffffff', black='#101927', alloy='#4a5c6b'
    const drawings = new Map()
    function batch(kind) {
      if (!drawings.has(kind)) drawings.set(kind,{kind,positions:[],normals:[],colors:[],uv:[],indices:[]})
      return drawings.get(kind)
    }
    // Smooth each closed section, but leave end faces independent.
    function sweep(rings, centers, color, kind='paint', caps=[color,color]) {
      const b = batch(kind)
      const first = b.positions.length/3
      const count = rings[0].length
      const local = [], normals = []
      function vertex(p,tex,c) {
        local.push(p); normals.push([0,0,0]); b.uv.push(...tex); b.colors.push(...rgb(c))
      }
      function face(i,j,k,out) {
        let n = cross(sub(local[j],local[i]),sub(local[k],local[i]))
        if (Math.hypot(...n)<1e-9) return
        if (dot(n,out)<0) { [k,j]=[j,k]; n=n.map(x=>-x) }
        n = unit(n)
        for (const idx of [i,j,k]) { normals[idx]=add(normals[idx],n); b.indices.push(first+idx) }
      }
      rings.forEach(r=>r.forEach(([p,t,c])=>vertex(p,t,c||color)))
      for (let i=1;i<rings.length;i++) {
        for (let j=0;j<count-1;j++) {
          const p=(i-1)*count+j, q=p+count
          const out=add(sub(local[p],centers[i-1]),sub(local[q+1],centers[i]))
          face(p,q,q+1,out); face(p,q+1,p+1,out)
        }
      }
      rings.forEach((r,i) => {
        const p=i*count, q=p+count-1
        if (Math.hypot(...sub(local[p],local[q]))<1e-6) normals[p]=normals[q]=add(normals[p],normals[q])
      })
      for (const end of [0,1]) {
        const i = end ? rings.length-1 : 0, k=local.length
        const out = sub(centers[i],centers[i+(end?-1:1)])
        vertex(centers[i],[-1,-1],caps[end])
        for (const [p] of rings[i]) vertex(p,[-1,-1],caps[end])
        for(let j=0;j<count-1;j++) face(k,k+j+1,k+j+2,out)
      }
      local.forEach(([x,y,t],i) => {
        b.positions.push(.2*x,.2*y,1-.2*t)
        const n=unit(normals[i]); b.normals.push(n[0],n[1],-n[2])
      })
      // The longitudinal axis above changes handedness.
      const nFaces = b.indices.length
      for(let i=nFaces-3;i>=0 && b.indices[i]>=first;i-=3) {
        const j=b.indices[i+1]; b.indices[i+1]=b.indices[i+2]; b.indices[i+2]=j
      }
    }
    // Each row gives an artistic outline in the local drawing space.
    function shell(rows,color,opts={}) {
      const {p=.83,kind='paint',art=false,steps=near?24:8,caps=[color,color],side=1,lean=0}=opts
      const centers=[]
      const rings=rows.map(([t,w,top,low,offset=0])=>{
        const mid=(top+low)/2
        centers.push([offset*side,mid,t])
        return Array.from({length:steps+1},(_,i)=>{
          const u=i/steps, theta=2*Math.PI*(u-.5)
          const dy=power(Math.cos(theta),p)*(top-low)/2
          const dx=w*power(Math.sin(theta),p)
          return [[(offset+dx)*side,mid+dy,t+lean*dy],art==='side'?uv(6,(t-rows[0][0])/(rows.at(-1)[0]-rows[0][0]),u):art?uv(0,t/10,u):[-1,-1]]
        })
      })
      sweep(rings,centers,color,kind,caps)
    }
    // Solid foils with softly bevelled edges. Different axis pairs allow outward-canted fins.
    function foil(side,rows,slot,reverse=false) {
      const fin = slot===3||slot===4
      const shape = near ? [[0,0],[.018,.53],[.09,.87],[.38,1],[.78,.72],[.979,.34],[1,0],
                              [.979,-.32],[.6,-.69],[.12,-.75],[.018,-.48],[0,0]]
                         : [[0,0],[.35,1],[1,0],[.35,-.75],[0,0]]
      // A UV break at the trailing edge keeps the far face lettering upright.
      const split=shape.findIndex(([v])=>v===1)+1
      shape.splice(split,0,[1,0])
      const centers=[]
      const last=rows.at(-1)
      const length=+Math.hypot(last[0]-rows[0][0],last[1]-rows[0][1])
      const rings=rows.map(([x,y,front,back,width])=>{
        const u=Math.hypot(x-rows[0][0],y-rows[0][1])/length
        centers.push([side*x,y,(front+back)/2])
        return shape.map(([v,k],idx)=>{
          const pt=[side*(x+(fin?k*width:0)), y+(fin?0:k*width),mix(front,back,v)]
          const patch=idx<split?slot:(fin?7-slot:5)
          return [pt,uv(patch,Math.min(1,u),reverse?1-v:v)]
        })
      })
      sweep(rings,centers,white,'paint',[base,slot===5?ink:accent])
    }
    function canopy(rows,band) {
      const baseRows=rows.map(([t,w,hi,lo])=>[t,w*1.09,lo+.105+(hi-lo)*.39,lo-.085])
      if (near) shell(baseRows,ink,{p:.74})
      shell(rows,tint,{p:.94,kind:'glass',steps:near?28:8})
      if(!near) return
      // Graphic arch over the glass and a narrow metallic surround.
      for (let i=1;i<rows.length-1;i++) {
        if(i!==band && i!==rows.length-2) continue
        const [t,w,hi,lo]=rows[i]
        shell([[-.034,1.01],[0,1.025],[.034,1.01]].map(([d,s])=>[t+d,w*s,hi+.013,lo-.01]),i===band?ink:base)
      }
    }
    // Flat dark end faces and a bright bevel. All openings are sealed.
    function trim(rows,options={}) {
      shell(rows,white,{...options,art:'side',caps:[black,black]})
      if (!near) return
      const [t,w,h,l,x=0]=rows[0]
      const m=(h+l)/2
      shell([[t-.021,w*.91,m+(h-m)*.88,m+(l-m)*.88,x],[t+.026,w*.92,m+(h-m)*.89,m+(l-m)*.89,x]],
        '#243343',{...options,caps:['#223344',black]})
      shell([[t-.029,w*.83,m+(h-m)*.76,m+(l-m)*.76,x],[t+.015,w*.84,m+(h-m)*.76,m+(l-m)*.76,x]],
        black,{...options,caps:['#101b26',black]})
    }
    function medallion(t,y,r) {
      shell([[t-.4,r*1.03,y+r,y-r],[t-.08,r,y+r*.97,y-r*.97],[t,r*.9,y+r*.87,y-r*.87]],
        alloy,{kind:'metal',p:1,caps:[alloy,black]})
      if (near) shell([[t-.015,r*.77,y+r*.74,y-r*.74],[t+.008,r*.77,y+r*.74,y-r*.74]],
        '#263441',{kind:'metal',p:1,caps:[black,'#253143']})
    }
    // Four independent drawings. None refer to an existing game model.
    if (id==='f10-x32') {
      shell([[0,.022,.14,.1],[.31,.32,.29,.012],[.9,.54,.48,-.14],[1.65,.72,.62,-.29],
        [2.38,.92,.65,-.5],[3.7,1.08,.74,-.82],[5.1,1.13,.7,-.91],[6.4,1.03,.65,-.8],
        [7.8,.94,.53,-.66],[8.65,.79,.43,-.56],[9.39,.58,.31,-.51],[9.77,.48,.3,-.48]],
        white,{art:true,p:.78})
      trim([[1.17,.8,.025,-.94],[1.27,.87,.085,-1.025],[1.82,.97,.16,-1.04],[3.75,1.05,.22,-.95],
            [5.28,.91,.16,-.8]],{p:.65,lean:-.34})
      canopy([[1.32,.075,.49,.4],[1.75,.31,.79,.45],[2.4,.45,1.035,.46],
              [2.92,.44,1.075,.49],[3.68,.32,.94,.59],[4.31,.09,.73,.63]],2)
      for (const d of [-1,1]) {
        foil(d,[[.27,.162,1.608,9.02,.239],[.87,.191,2.4,9.11,.212],[1.25,.202,2.876,9.17,.191],[2.39,.21,4.33,9.22,.159],
          [4.9,.1,7.58,9.04,.067],[5.21,.085,7.99,8.85,.039]],d>0?1:2)
        foil(d,[[1.02,.295,6.03,9.57,.138],[1.21,.67,6.49,9.71,.118],
          [1.97,2.105,8.22,9.49,.053],[2,2.17,8.46,9.31,.027]],d>0?3:4)
        if(near) shell([[5.11,.048,.32,.18,1],[6.84,.23,.5,.048,1.022],[8.95,.17,.31,-.081,1.08],
          [9.54,.041,.22,.071,1.09]],base,{side:d,steps:12})
      }
      medallion(9.99,-.102,.459)
    }
    if (id==='f10-x35') {
      shell([[0,.03,.03,-.023],[.48,.31,.26,-.124],[1.16,.51,.48,-.207],[2.15,.69,.635,-.316],
        [3.13,.85,.63,-.51],[4.18,.98,.68,-.66],[5.49,1.06,.651,-.661],[6.85,.89,.55,-.58],
        [7.96,.762,.49,-.566],[9.14,.56,.416,-.505],[9.66,.52,.394,-.482]],white,{art:true,p:.76})
      canopy([[1.15,.065,.431,.385],[1.59,.292,.747,.405],[2.19,.405,.991,.449],
              [2.67,.406,1.038,.46],[3.36,.29,.866,.481],[3.91,.05,.68,.55]],2)
      for(const d of [-1,1]){
        trim([[2.88,.328,.38,-.459,.79],[3.02,.382,.41,-.479,.821],[4.21,.429,.445,-.5,.941],
          [5.95,.46,.39,-.442,.93],[7.39,.361,.321,-.36,.82],[8.24,.13,.18,-.2,.694]],
          {side:d,p:.56,lean:-.54,steps:near?16:8})
        foil(d,[[.49,.11,2.18,8.35,.245],[1.33,.14,3.56,8.03,.182],[1.881,.152,4.02,7.89,.155],
          [4.385,.098,6.06,7.458,.063],[4.63,.105,6.303,7.248,.029]],d>0?1:2)
        foil(d,[[.509,-.047,7.22,9.641,.128],[1.09,-.026,7.59,9.92,.112],
                [2.63,.072,8.928,9.54,.046]],5)
        foil(d,[[.77,.222,6.58,9.36,.118],[.945,.61,6.93,9.54,.085],
                [1.47,1.98,8.075,9.15,.047],[1.51,2.04,8.26,8.98,.024]],d>0?3:4)
        if(near) shell([[5.6,.048,.38,.18,.81],[7.77,.221,.437,-.138,.838],[9.53,.049,.072,-.105,.868]],
          base,{side:d,steps:12})
      }
      medallion(9.99,-.042,.505)
    }
    if (id==='f10-yak141') {
      shell([[0,.019,-.062,-.105],[.71,.229,.163,-.203],[1.59,.423,.352,-.317],
        [2.32,.483,.48,-.393],[2.95,.539,.692,-.426],[3.33,.555,.801,-.467],
        [4.36,.624,.826,-.572],[5.34,.675,.683,-.603],[6.44,.617,.467,-.563],
        [7.34,.51,.323,-.448],[7.68,.442,.279,-.41]],white,{art:true,p:.83})
      canopy([[1.26,.039,.28,.22],[1.687,.239,.545,.272],[2.08,.322,.763,.31],
        [2.41,.324,.807,.33],[2.865,.274,.778,.436],[3.31,.074,.781,.681]],2)
      for(const d of [-1,1]){
        trim([[2.976,.249,.368,-.374,.638],[3.178,.275,.414,-.408,.67],
          [4.28,.312,.477,-.462,.749],[5.595,.278,.376,-.463,.783],
          [6.58,.234,.206,-.339,.849],[7.54,.183,.142,-.285,.887],
          [9.17,.135,.131,-.179,.919],[9.92,.045,.012,-.134,.957]],
          {side:d,p:.54,steps:near?16:8,lean:-.52})
        foil(d,[[.391,.273,3.045,7.202,.142],[1.02,.299,4.096,7.172,.107],
          [1.719,.284,4.63,7.114,.092],[3.18,.059,5.835,6.998,.045],[3.427,.004,6.016,6.914,.029]],
          d>0?1:2)
        foil(d,[[.835,-.085,7.615,9.849,.089],[1.21,-.119,8.1,9.805,.073],
          [2.445,-.22,9.053,9.541,.031]],5)
        foil(d,[[.898,.001,6.785,9.745,.114],[.947,.496,7.332,9.79,.084],
          [1.023,1.963,8.485,9.603,.038],[1.026,2.018,8.542,9.548,.027]],d>0?3:4)
        if (near) {
          foil(d,[[.899,-.172,7.681,9.415,.046],[.975,-.634,8.273,9.212,.034]],5)
          shell([[3.525,.041,.499,.373,.612],[4.352,.129,.579,.278,.717],
            [5.766,.105,.396,.242,.74],[6.622,.021,.267,.213,.79]],pale,{side:d,steps:10})
        }
      }
      medallion(7.951,-.073,.426)
    }
    if (id==='f10-su75') {
      shell([[0,.018,-.048,-.092],[.641,.311,.101,-.191],[1.54,.556,.292,-.272],
        [2.569,.732,.406,-.385],[3.693,.9,.478,-.424],[4.725,1.147,.498,-.584],
        [5.937,1.205,.438,-.641],[7.194,.941,.377,-.613],[8.191,.668,.35,-.562],
        [9.363,.53,.297,-.491],[9.75,.455,.292,-.481]],white,{art:true,p:.84,steps:near?12:8})
      trim([[2.076,.609,-.168,-.633],[2.315,.746,-.121,-.717],[3.86,.893,.019,-.797],
            [6.18,.956,.1,-.679],[7.869,.559,.21,-.495]],{p:.91,steps:8,lean:-.62})
      canopy([[1.507,.065,.303,.237],[2.085,.283,.581,.211],[2.665,.365,.761,.236],
              [3.182,.352,.787,.295],[3.858,.253,.679,.361],[4.862,.039,.48,.408]],2)
      for(const d of [-1,1]){
        foil(d,[[.378,-.045,1.286,9.073,.175],[.849,.02,2.62,9.43,.203],
          [1.41,.071,3.872,9.222,.158],[3.968,.011,6.69,8.461,.079],[4.368,-.04,7.12,8.103,.026]],d>0?1:2)
        foil(d,[[1.093,.094,6.572,9.614,.113],[1.491,.509,7.138,9.753,.096],
          [2.271,1.416,8.179,9.611,.041],[2.374,1.545,8.397,9.455,.026]],d>0?3:4)
        if (near) shell([[4.991,.081,.23,.1,.92],[6.954,.33,.346,-.18,1.007],
          [8.457,.239,.241,-.182,1.096],[9.748,.076,.084,-.082,1.181]],
          ink,{side:d,steps:8,p:.73})
      }
      medallion(9.991,-.092,.46)
    }
    const parts=[...drawings.values()].map(b=>({
      kind:b.kind,positions:new Float32Array(b.positions),normals:new Float32Array(b.normals),
      colors:new Float32Array(b.colors),uv:new Float32Array(b.uv),indices:new Uint16Array(b.indices)
    }))
    const triangles=parts.reduce((s,b)=>s+b.indices.length/3,0)
    return {id,lod,parts,triangles}
  }

  // Vector liveries are painted once per level. No external fonts or bitmaps.
  function paint(id,lod='near',surface) {
    const {base,pale,ink,accent,code}=get(id)
    const near=lod==='near', size=near?2048:512
    const tex=surface || document.createElement('canvas')
    tex.width=tex.height=size
    const c=tex.getContext('2d',{alpha:false})
    c.scale(size/2048,size/2048)
    const fill=(f,x,y,w,h)=>{ c.fillStyle=f; c.fillRect(x,y,w,h) }
    function path(f,xy,w=0) {
      c.beginPath()
      for(let i=0;i<xy.length;i+=2)c[i===0?'moveTo':'lineTo'](xy[i],xy[i+1])
      if (w) { c.strokeStyle=f; c.lineWidth=w; c.stroke() }
      else { c.closePath(); c.fillStyle=f; c.fill() }
    }
    // Draw numerals using joined strokes to keep the lettering identical offline.
    function digits(x,y,s,color) {
      const glyphs={
        1:[2,15,12,6,12,46,3,46,22,46],2:[2,16,2,9,7,4,22,4,26,8,26,17,2,39,2,46,28,46],
        3:[1,5,27,5,27,11,15,23,22,23,27,28,27,39,21,46,5,46,0,40],
        4:[22,47,22,5,17,5,1,29,1,33,29,33],5:[28,5,3,5,3,22,21,22,27,28,27,40,21,46,6,46,1,40],
        7:[0,5,27,5,27,10,8,47]
      }
      c.save(); c.translate(x,y); c.scale(s,s); c.transform(1,0,-.095,1,0,0)
      for (const n of code) { path(color,glyphs[n],5.8); c.translate(39,0) }
      c.restore()
    }
    function emblem(x,y,s,f) {
      c.save(); c.translate(x,y); c.scale(s,s)
      path(f,[-61,-15,-6,-5,7,-17,25,-16,36,-23,32,-10,14,-3,-5,19,-17,17,-11,7])
      path(f,[-49,-1,-14,4,-20,11])
      c.restore()
    }
    function seam(points,w=2) {
      if(!near)return
      c.save(); c.translate(0,2); path('#ffffff4d',points,w)
      c.translate(0,-2); path('#182a3c62',points,w)
      c.restore()
    }
    function plate(x,y,w,h) {
      seam([x+6,y,x+w-6,y,x+w,y+6,x+w,y+h-6,x+w-6,y+h,x+6,y+h,x,y+h-6,x,y+6,x+6,y],1.6)
    }
    const yak=code==='41', su=code==='75', deep=code==='35'
    charts.forEach(([x,y,w,h],slot)=>{
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
      c.scale(w/1000,h/600)
      fill(base,0,0,1000,600)
      if(slot===0){
        const body=c.createLinearGradient(0,0,0,600)
        for(const [n,col] of [[0,pale],[.21,base],[.32,base],[.48,su?base:pale],[.5,su?base:pale],[.68,base],[.79,base],[1,pale]])body.addColorStop(n,col)
        fill(body,0,0,1000,600)
        if(yak) {
          path(ink,[0,122,265,149,399,189,596,164,679,261,534,275,435,234,305,258,130,228])
          path(ink,[361,406,574,334,623,266,752,301,821,455,545,398,398,467])
          path('#6a8fa8',[267,220,324,280,522,306,520,358,237,408,119,306])
        } else if (su) {
          path(ink,[143,254,456,162,426,217,636,192,560,299,902,347,809,439,576,409,473,331,339,316])
          path(pale,[406,412,591,290,674,271,625,325,801,348,556,414,522,382])
          path('#899fa8',[574,169,731,145,961,209,862,314,792,270,706,314,618,248])
        } else {
          fill(ink,118,271,deep?692:545,58)
          path(ink,[120,274,356,205,521,201,653,276,861,300,360,335,226,334])
          fill(accent,405,297,deep?405:265,6)
          for(const d of [-1,1]){
            c.save();c.translate(0,300);c.scale(1,d)
            path(ink,[135,60,381,112,613,111,865,61,682,118,363,135,249,107])
            path(accent,[149,81,391,132,651,129,845,78,660,143,391,144])
            c.restore()
          }
        }
        const nose=yak?113:su?134:99
        fill(yak?'#24484c':su?'#3b4d5b':deep?'#5b7387':'#7f96a3',0,0,nose,600)
        fill(ink,nose-4,0,3,600)
        fill(pale,nose,0,2,600)
        if(near){
          for (const cut of [139,304,399,527,648,747,873,924]) seam([cut,0,cut,214,cut+12,245,cut+12,355,cut,386,cut,600],1.25)
          for(const d of [-1,1]){
            c.save();c.translate(0,300);c.scale(1,d)
            for(const line of [32,82,167,206]) seam([99,line,292,line+4,392,line,915,line],1.5)
            for(let k=0;k<5;k++)plate(355+k*102,42,k===1?81:69,24)
            plate(241,94,45,32);plate(491,103,64,47)
            for(let i=0;i<6;i++)fill(ink,445+i*6,55,2,13)
            fill('#faad49',217,91,17,6);fill(ink,217,99,11,3)
            for (let i=0;i<5;i++)fill('#17273988',247,101+i*4,i%2?17:28,1.2)
            c.restore()
          }
          digits(159,423,.72,ink)
          c.save();c.translate(211,177);c.rotate(Math.PI);digits(0,0,.72,ink);c.restore()
        }
      } else if(slot===3||slot===4) {
        fill(ink,0,0,1000,600)
        path(base,[0,0,202,0,397,600,0,600])
        path(yak?'#61859e':su?'#536774':'#91aabb',[120,0,183,0,394,600,238,600])
        if(su||yak)path(base,[532,0,797,0,689,231,550,192,676,57])
        if(near) {
          seam([35,448,693,448,790,522,950,522],3)
          seam([110,93,933,93],2)
          for(let i=0;i<4;i++)fill(pale,339+i*17,149,6,41)
          fill(accent,339,202,58,8)
          for(let k=0;k<5;k++)fill('#FFFFFF8a',362,427+k*9,98-k*7,3)
        }
        path(accent,[724,0,827,0,1000,380,1000,600,960,600])
        fill(accent,930,0,70,600)
        fill(pale,902,0,14,600)
        c.transform(0,1,-1,.315,585,300)
        if(slot===4)c.scale(-1,1)
        if(near){ digits(-107,-83,3.24,pale); emblem(0,139,1.11,pale) }
      } else if(slot===6) {
        fill(su?ink:base,0,0,1000,600)
        path(su?base:ink,[0,367,180,368,460,418,1000,426,1000,442,420,431,176,391,0,391])
        fill('#08192938',0,0,35,600)
        if(near) {
          for(const k of [72,289,603,802]) seam([k,0,k,337,k+21,375,k+21,600],3)
          seam([2,498,595,498,645,479,990,479],3)
          plate(151,399,81,58)
          for(let i=0;i<5;i++) fill(su?pale:ink,168+i*10,414,3,23)
          fill(accent,63,410,67,10)
          fill(pale,63,425,32,4)
          fill('#17263777',63,435,32,4)
        }
      } else {
        const tail=slot===5
        if(yak||su){
          path(ink,su?[0,20,537,0,364,277,563,250,853,610,630,610,435,472,0,544]:
            [0,140,287,136,457,269,743,255,1000,386,1000,600,631,600,487,467,312,470,152,347,0,372])
          path(yak?'#7497ab':pale,slot===1?
            [0,0,659,0,484,146,606,231,570,284,317,202,218,281,0,150]:
            [0,224,441,0,798,0,725,203,543,141,472,181,681,312,488,442,248,271,0,315])
          path(base,[421,62,681,41,704,94,553,164,580,225,385,158])
        } else {
          path(pale,[0,0,1000,0,1000,67,502,57,362,86,0,66])
          path(ink,[290,0,456,0,856,338,1000,322,1000,600,893,600])
          path(accent,[391,0,421,0,929,434,1000,446,1000,509,907,463])
          path('#ffffff42',[0,8,269,33,524,547,0,562])
        }
        const ao=c.createLinearGradient(0,0,422,0)
        ao.addColorStop(0,'#0d26385f');ao.addColorStop(1,'#12243300')
        fill(ao,0,0,1000,600)
        fill(ink,0,565,1000,35)
        fill(pale,0,558,1000,7)
        fill(ink,895,0,105,600)
        fill(pale,915,0,12,600)
        fill(accent,951,0,49,600)
        if(near){
          for (const k of [197,421,583,773,891]) seam([k,0,k,454,k+21,482,k+21,600])
          for (const k of [56,113,409,455,529]) seam([0,k,212,k,245,k-17,603,k-17,638,k,1000,k])
          for(let i=0;i<3;i++)plate(275+i*65,316,51,49)
          fill('#121e3419',0,453,1000,78)
          for(let i=0;i<13;i++)fill('#1827389a',599+i*18,471,4,3)
          if(!tail) {
            if(slot===1) {
              c.transform(0,1,1,yak?-.62:su?-.59:deep?-.4:-.64,629,257)
              digits(-72,-50,2.22,ink);digits(-76,-54,2.22,pale)
            } else {
              c.transform(0,1,-1,.54,630,267)
              emblem(3,4,2,ink);emblem(0,0,2,pale)
            }
          }
        }
      }
      c.restore()
    })
    return tex
  }

  // Optional Three.js adapter. No renderer, scene or game state is created here.
  function makeThree(THREE,id,lod='near') {
    const source=build(id,lod), root=new THREE.Group()
    root.name=id+'-'+lod
    const atlas=new THREE.CanvasTexture(paint(id,lod))
    atlas.flipY=false
    atlas.colorSpace=THREE.SRGBColorSpace
    const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
    const owned=[]
    for (const part of source.parts) {
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.BufferAttribute(part.positions,3))
      g.setAttribute('normal',new THREE.BufferAttribute(part.normals,3))
      g.setAttribute('color',new THREE.BufferAttribute(part.colors.map(linear),3))
      g.setAttribute('uv',new THREE.BufferAttribute(part.uv,2))
      const solid=[], patterned=[]
      for(let i=0;i<part.indices.length;i+=3) {
        const list=part.uv[part.indices[i]*2]<0?solid:patterned
        list.push(part.indices[i],part.indices[i+1],part.indices[i+2])
      }
      g.setIndex(solid.concat(patterned))
      const mat = new THREE.MeshStandardMaterial({
        vertexColors:true, roughness:part.kind==='glass'?.14:part.kind==='metal'?.34:.57,
        metalness:part.kind==='glass'?.28:part.kind==='metal'?.53:.1
      })
      const mats=[mat]
      g.addGroup(0,solid.length,0)
      if(patterned.length) {
        const decal=mat.clone(); decal.map=atlas
        mats.push(decal); g.addGroup(solid.length,patterned.length,1)
      }
      const mesh=new THREE.Mesh(g,mats)
      mesh.name=root.name+'-'+part.kind
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
      owned.push(g,...mats)
    }
    let disposed=false
    return {root, triangles:source.triangles, dispose(){
      if(disposed)return
      disposed=true; root.removeFromParent()
      for (const item of owned) item.dispose()
      atlas.dispose()
    }}
  }
  return Object.freeze({catalog,build,paint,makeThree})
})()
if(typeof module!=='undefined' && module.exports) module.exports=WingsF10
else if(!globalThis.WingsF10) globalThis.WingsF10=WingsF10
