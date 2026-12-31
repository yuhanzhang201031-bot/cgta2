/** Exterior-only historical silhouettes. All coordinates are stylised game art units. */
import type {AirSpec} from './models_air';
import {st} from './airkit';

const t4:AirSpec={
 L:39,insignia:'rus',pitot:.72,lowVis:true,hp:[],
 // Long pointed forebody, a compact raised windscreen, a clean cylindrical
 // spine and a shallower tail. Stations are artist's scene coordinates.
 body:st([[0,.022,.027,.028,1.9,-.05],[.039,.24,.22,.25,2.15,-.05],
  [.09,.48,.48,.43,2.12,-.035],[.145,.72,.66,.60,2.21,-.03],
  [.205,.87,.78,.69,2.42,0],[.25,.99,.97,.79,2.38,.08],
  [.33,1.14,1.10,.88,2.34,.12],[.45,1.31,1.15,.93,2.31,.17],
  [.58,1.37,1.14,.96,2.35,.20],[.72,1.31,1.08,.89,2.31,.23],
  [.87,1.05,.84,.70,2.30,.24],[.96,.72,.51,.49,2.2,.23],[1,.32,.23,.22,2.1,.23]]),
 intakes:[],
 lex:{x0:.78,x1:2.33,le0:14.40,le1:17.9,c0:20.25,c1:15.7,y0:-.04,y1:-.11,tc:.084},
 wings:[{x0:1.55,x1:10.88,le0:16.18,le1:29.46,c0:18.6,c1:1.28,y0:-.10,y1:-.065,tc:.055,tcTip:.046,
    kinks:[[.34,21.02,12.97],[.70,26.55,6.03]],elevon:[[.23,.63,.82],[.63,.985,.82]]}],
 canard:{x0:.73,x1:3.28,le0:10.0,le1:12.54,c0:3.0,c1:.90,y0:.66,y1:.70,tc:.064},
 fins:[{x:0,y:.96,le0:27.2,le1:32.8,c0:9.44,c1:2.19,h:5.24,cant:0,tc:.088,rud:[.15,.93,.68]}],
 // The builder mirrors each positive art station. Two stations = four visible
 // outlets. Providing positive and negative ones produced overlapping centre meshes.
 noz:[.63,1.89].map(x=>({x,y:-1.17,zf:38.00,r:.54,len:.40,kind:'round' as const})),
 canopy:{zf0:7.94,zf1:11.18,w:.67,h:.36,bows:[.34,.67],seats:2,side:true},
 gear:{nose:{zf:11.6,r:.47,twin:true},main:{x:2.25,zf:24.15,r:.50,tandem:true,mode:'back'}}
};
const t4_museum:AirSpec={...t4,pitot:0,
 body:t4.body.map(p=>({...p,y:(p.y??0)-1.73*Math.max(0,1-p.f/.205)**1.10})),
 canopy:{...t4.canopy,h:.46}
};

function h6(late:boolean):AirSpec {
 return {
 L:34,insignia:'chn',pitot:0,lowVis:true,hp:[],
 body:st([[0,.02,.035,.05],[.08,late?.83:.91,.82,.83],[.15,1.15,.99,1.14],[.29,1.37,1.34,1.33],[.47,1.43,1.46,late?1.13:1.42],[.64,1.33,1.41,late?1.08:1.35],[.79,1.04,1.06,.93],[.92,.56,.61,.48],[1,.13,.19,.14]]),
 intakes:[{rows:[[.375,2.08,.05,1.05,.96,.90],[.51,2.15,.04,1.17,1.03,.95],[.68,2.10,.01,.78,.77,.71]],fan:.48}],
 wings:[{x0:1.75,x1:13.1,le0:11.8,le1:20.34,c0:10.1,c1:1.95,y0:.10,y1:.37,tc:.092,ail:[.68,.95,.75],flap:[.2,.66,.69]}],
 stab:{x0:.60,x1:5.3,le0:25.6,le1:30.85,c0:6.4,c1:1.16,y0:.73,y1:.89,tc:.075},
 fins:[{x:0,y:.74,le0:23.9,le1:29.06,c0:8.8,c1:2.16,h:5.15,cant:0,rud:[.20,.95,.68]}],
 noz:[{x:2.10,y:.01,zf:23.10,r:.64,len:.38,kind:'round'}],
 canopy:{zf0:3.7,zf1:6.96,w:1.04,h:.38,bows:[.47,.78],seats:2,side:true},
 ...(late?{probe:[.28,.75,1.95] as [number,number,number]}:{}),
 gear:{nose:{zf:6.70,r:.34,twin:true},main:{x:4.24,zf:17.9,r:.50,tandem:true,mode:'back'}}
 };
}
const tu22m:AirSpec={
 L:38,insignia:'rus',pitot:.36,lowVis:true,hp:[],
 body:st([[0,.032,.032,.042],[.09,.60,.60,.54],[.18,1.10,1.11,.99],[.31,1.39,1.36,1.18],[.52,1.53,1.58,1.40],[.73,1.40,1.41,1.39],[.92,1.37,1.20,1.17],[1,1.46,.80,.84]]),
 intakes:[{rows:[[.43,1.52,-.01,.70,.84,.69,4],[.57,1.75,-.06,.94,.94,.84,4],[.87,1.32,-.09,.84,.86,.75,2.8]],rake:.38,fan:.36}],
 wings:[
  {x0:1.37,x1:4.4,le0:13.5,le1:17.8,c0:12.8,c1:6.7,y0:.35,y1:.35,tc:.063},
  // outer swing panel in the panel frame (x from the pivot, setback at 20 degrees); 65 degrees at speed
  {x0:0,x1:12.7,le0:0,le1:4.62,c0:5.6,c1:1.64,y0:.35,y1:.39,tc:.058,
   ail:[.67,.96,.72],flap:[.12,.62,.71],swing:{px:4.4,pz:20.3,min:.35,max:1.13}}
 ],
 stab:{x0:1.02,x1:5.5,le0:27.9,le1:33.0,c0:8.3,c1:1.5,y0:.80,y1:.85,tc:.067},
 fins:[{x:0,y:1.1,le0:24.9,le1:31.55,c0:11.5,c1:2.35,h:6.15,cant:0,rud:[.14,.92,.73]}],
 noz:[{x:.90,y:-.09,zf:38.0,r:.67,len:.52,kind:'round'}],
 canopy:{zf0:4.8,zf1:8.48,w:1.01,h:.44,bows:[.45,.71],seats:2,side:true},
 gear:{nose:{zf:8.2,r:.39,twin:true},main:{x:2.7,zf:20.8,r:.50,tandem:true,mode:'back'}}
};
export const heavyEast:Record<string,AirSpec>={t4,t4_museum,h6k:h6(false),h6n:h6(true),tu22m};
