/** Entirely fictional research craft. Speed, depth and charge use arcade
 * coordinates only. These records are never sent through a match or a socket. */
export const EXPLORERS=[
 {id:'oh_orbit', code:'OR–01', names:['浮光号','Glimmer','浮光号'], role:['均衡型','All-rounder','標準型'],
  caption:['金色球窗和两条白色浮筒。转向平稳，适合第一次潜航。','A broad golden viewport and white pontoons. Easy to steer on a first dive.','金色の球窓と白いフロート。初めての航海にも向いています。'],
  hull:0xf0a73b, trim:0xffe7a1, color:'#ffbe55',speed:63,vertical:43,boost:1.0,radius:29,charge:98},
 {id:'oh_ray',code:'MR–08',names:['飞鳐号','Manta','マンタ号'],role:['轻快型','Sprinter','速度型'],
  caption:['扁平翼身和青绿色条纹。前进最快，接近舱体时要早点松开方向键。','Flat wings and teal trim. Fast in open water. Ease off early at the capsules.','平らな翼と青緑の塗装。速いので手前から減速しましょう。'],
  hull:0x47cbd0,trim:0xadf7ef,color:'#6ce3d8',speed:85,vertical:48,boost:1.15,radius:24,charge:76},
 {id:'oh_arch',code:'AT–12',names:['白鲸号','Beluga','シロイルカ号'],role:['长航型','Endurance','航続型'],
  caption:['双层观景舱、橙色吊架，续航最久，回收范围也最大。','A double gallery and an orange arch. The longest charge and the widest pickup circle.','二層の展望室と橙色のフレーム。長時間の潜航と広い回収範囲が特徴です。'],
  hull:0xe8eee8,trim:0xf17038,color:'#ff8e63',speed:49,vertical:37,boost:.86,radius:37,charge:136}
] as const;
export type Explorer=typeof EXPLORERS[number];
export const explorerById=(id:string)=>EXPLORERS.find(x=>x.id===id);
export type Words=readonly [string,string,string];
export type Point={x:number,y:number};
export type Drift={x:number,y:number,r:number,dx:number,dy:number};
export type Route={id:string,title:Words,bio:Words,tone:number,length:number,budget:number,
  water:number,pods:Point[],flow:Drift[],rings:Point[],ship:string};
export const ROUTES:Route[]=[
 {id:'shimmer',title:['灯塔湾','Beacon Bay','灯台湾'],bio:['平静海湾，练习下潜和回收。','Sheltered water for a first dive.','波の静かな入門海域。'],tone:0,length:820,budget:47,water:220,ship:'sh_auriga',
  pods:[{x:175,y:63},{x:388,y:147},{x:612,y:102}],
  flow:[],rings:[{x:297,y:38},{x:540,y:175},{x:725,y:50}]},
 {id:'canyon',title:['翡翠峡谷','Jade Canyon','翡翠の谷'],bio:['穿过海流，找回漂移的舱体。','Cross the currents to collect drifting pods.','海流を抜けて漂流ポッドを回収。'],tone:1,length:1190,budget:68,water:278,ship:'sh_headland',
  pods:[{x:153,y:117},{x:398,y:49},{x:687,y:187},{x:987,y:115}],
  flow:[{x:287,y:105,r:68,dx:-22,dy:22},{x:588,y:143,r:96,dx:-26,dy:-13},{x:892,y:142,r:103,dx:-19,dy:19}],
  rings:[{x:279,y:172},{x:512,y:43},{x:805,y:145},{x:1080,y:126}]},
 {id:'aurora',title:['极夜海沟','Polar Trench','極夜の海溝'],bio:['海沟更深。上浮补电，带回所有舱体。','A deeper route. Surface to recharge on the way.','深い海溝。海面で充電して戻りましょう。'],tone:2,length:1550,budget:88,water:344,ship:'sh_auriga',
  pods:[{x:211,y:190},{x:463,y:248},{x:737,y:69},{x:983,y:204},{x:1311,y:264}],
  flow:[{x:330,y:192,r:91,dx:-13,dy:-24},{x:644,y:111,r:89,dx:-33,dy:8},{x:885,y:190,r:82,dx:12,dy:23},{x:1196,y:252,r:102,dx:-23,dy:-18}],
  rings:[{x:317,y:229},{x:581,y:148},{x:910,y:47},{x:1163,y:129},{x:1440,y:157}]}
];

