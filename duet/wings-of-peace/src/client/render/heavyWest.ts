/** Stylized exterior gallery models. Values are game art coordinates,
 * not full-scale drawings; no external equipment, systems or armament. */
import type {AirSpec} from './models_air';
import {st} from './airkit';

function lancer(prototype:boolean): AirSpec {
 const L=prototype?42:45, shifts=prototype?0:1.6;
 const nac=(x:number): NonNullable<AirSpec['pods']>[number]=>prototype?[
   [.332,x,-.685,.47,.30,.23],[.363,x,-.705,.85,.43,.40],[.409,x,-.738,1.16,.48,.62,3.6],
   [.50,x,-.80,1.15,.51,.69,3.45],[.62,x,-.77,1.13,.54,.68,3.1],[.731,x,-.675,1.02,.54,.49,2.9],
   [.776,x,-.603,.972,.49,.45,3.25],[.80,x,-.58,.95,.47,.49,3.5]
 ]:[
   [.31,x,-.68,.39,.26,.24],[.38,x,-.73,.84,.50,.55],[.48,x,-.76,1.16,.60,.74],
   [.66,x,-.74,1.13,.56,.70],[.76,x,-.66,1.01,.55,.56,3.1],[.80,x,-.58,.95,.47,.49,3.5]
 ];
 return {L,insignia:'usa',pitot:0,lowVis:!prototype,hp:[],
  body:st(prototype?[
   [0,.022,.028,.027,2,-.25],[.032,.227,.17,.16,2,-.225],[.067,.50,.40,.34,2.1,-.145],
   [.105,.72,.62,.44,2.2,-.038],[.146,.90,.80,.56,2.4,.061],[.190,1.03,1.03,.70,2.55,.12],
   [.245,1.25,1.13,.85,2.6,.16],[.34,1.54,.98,.99,2.9,.10],[.44,1.70,.80,.99,3.1,.035],
   [.57,1.68,.76,.89,2.93,.005],[.68,1.44,.70,.76,2.75,.025],[.787,1.14,.62,.58,2.54,.11],
   [.867,.79,.52,.39,2.3,.15],[.935,.52,.34,.23,2.15,.16],[1,.045,.062,.050,2.1,.15]
  ]:[[0,.022,.026,.022,2,-.10],[.055,.31,.22,.21,2,-.06],[.12,.72,.54,.48,2.2],[.19,1.01,.70,.68,2.4],
   [.28,1.33,.82,.83,2.8],[.39,1.69,.86,.96,3.2],[.54,1.72,.8,.91,3],[.69,1.42,.69,.74,2.8],
   [.81,1.06,.49,.53,2.6],[.92,.58,.31,.34,2.3],[1,.04,.07,.05,2.1]]),
  pods:[nac(2.65)],intakes:[],
  // Two mirrored pairs replace see-through ends on the former hollow pods.
  noz:[2.19,3.11].map(x=>({x,y:-.58,zf:L*.80,r:.39,len:prototype?.74:.65,kind:'round' as const})),
  lex:prototype?{x0:.68,x1:5.16,le0:10.41,le1:13.90,c0:18.40,c1:10.67,y0:.08,y1:.108,tc:.049,
    kinks:[[.33,11.44,16.87],[.71,12.47,14.18]]}:
    {x0:.84,x1:5.1,le0:12.1+shifts,le1:17.9+shifts,c0:14.3,c1:6.4,y0:.09,y1:-.08,tc:.06,kinks:[[.45,14.5+shifts,12.8]]},
  // Outer swing panel in the builder's panel frame: x from the pivot, leading edge as setback at the 15 degree
  // minimum sweep; the pivot turns it to 67.5 degrees at speed. Pivot seated at the glove leading edge.
  wings:[{x0:0,x1:16.5,le0:0,le1:4.42,c0:6,c1:prototype?2.26:2.2,y0:.00,y1:prototype?.27:.20,tc:.043,ail:[.57,.98,.63],flap:[.06,.58,.68],swing:{px:4.35,pz:prototype?15.6:21.1,min:.26,max:1.18}}],
  fins:[prototype?{x:0,y:.42,le0:32.10,le1:38.15,c0:8.01,c1:1.89,h:4.76,cant:0,tc:.067,rud:[.12,.9,.7]}:
    {x:0,y:.4,le0:29+shifts,le1:35.45+shifts,c0:7.5,c1:2,h:6.2,cant:0,tc:.047,rud:[.12,.9,.7]}],
  stab:prototype?{x0:.71,x1:6.9,le0:33.68,le1:37.07,c0:5.75,c1:2.06,y0:.54,y1:.40,tc:.045,pivot:.44}:
    {x0:1.10,x1:7.25,le0:31.1+shifts,le1:36.7+shifts,c0:6.6,c1:2.1,y0:.13,y1:-.08,tc:.034,pivot:.44},
  canopy:{zf0:prototype?4.58:5.1,zf1:prototype?9.05:10,w:.78,h:prototype?.45:.48,bows:prototype?[.41,.68]:[.4,.63,.81],seats:1,side:true},
  gear:{nose:{zf:9.85+shifts,r:.43,twin:true},main:{x:2.39,zf:22.9+shifts,r:.57,tandem:true,mode:'back'}}
 };
}

function tailless(raider:boolean): AirSpec {
 const L=raider?20:26, x1=raider?18.7:24.9;
 return {L,insignia:'usa',pitot:0,lowVis:true,hp:[],
  body:st(raider?[[0,.02,.035,.028,2],[.08,.55,.21,.13,2],[.2,1.30,.58,.31,2.8],[.35,2.65,.70,.45,3],
   [.52,3.31,.67,.40,3.1],[.67,3.74,.52,.32,3],[.81,2.62,.29,.22,2.9],[.94,1.3,.13,.10,2.6],[1,.025,.022,.025,2]]:
   [[0,.022,.028,.027,2],[.075,.73,.20,.19,2.3],[.19,1.61,.65,.45,2.7],[.32,2.72,.89,.48,3.2],
   [.45,3.97,.79,.52,3.35],[.64,4.43,.66,.43,3.2],[.79,3.28,.3,.23,2.9],[.93,1.13,.11,.11,2.6],[1,.022,.027,.023,2]]),
  intakes:[],noz:[],fins:[],
  wings:raider?[{x0:.82,x1,le0:1.8,le1:13.8,c0:17.8,c1:.79,y0:.04,y1:.21,tc:.044,tcTip:.016,
    kinks:[[.2,4,13.2],[.46,7.1,10.25],[.72,10.15,5.2]],elevon:[[.12,.45,.79],[.46,.70,.76],[.72,.97,.73]]}]:
    [{x0:1.03,x1,le0:2.27,le1:18.7,c0:23.4,c1:.8,y0:0,y1:.31,tc:.051,tcTip:.017,
      kinks:[[.16,4.4,17.4],[.25,6.22,18.02],[.36,8.51,13.13],[.47,10.03,12.38],[.57,11.8,8.4],[.68,13.6,7.5],[.78,15.15,4.05]],elevon:[[.12,.34,.81],[.36,.57,.78],[.59,.76,.76],[.80,.98,.71]]}],
  canopy:{zf0:raider?2.7:3.7,zf1:raider?6.15:7.25,w:raider?.62:.86,h:raider?.29:.43,bows:raider?[.42,.68]:[.32,.63,.81],seats:1,side:true,frameless:true},
  gear:{nose:{zf:raider?5.1:6.3,r:.37,twin:true},main:{x:raider?3.44:4.18,zf:raider?11.3:15.3,r:.55,tandem:!raider,mode:'back'}}
 };
}

export const heavyWest:Record<string,AirSpec>={b1a:lancer(true),b1b:lancer(false),b2:tailless(false),b21:tailless(true)};
