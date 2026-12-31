/** Five fictional play styles, independent of countries and historic equipment.
 * The flag sets a palette. Each playable avatar gets two exclusive painted
 * tokens. Shape, paints and names vary; points are shared within each team. */
import type {Label, Grade} from './catalog';
type Pair=readonly[number,number];
export type Job={key:string; label:Label; bias:number; grade:Grade; surf:Pair; sky:Pair; shade:number};
const job=(key:string,label:Label,bias:number,grade:Grade,surf:Pair,sky:Pair,shade:number):Job=>({key,label,bias,grade,surf,sky,shade});
export const JOBS=[
 job('peak',['蓄势','Burst','蓄力'],.60,'L',[31,12],[21,12],0),
 job('lead',['先锋','Vanguard','先鋒'],.68,'M',[24,9],[12,8],1),
 job('guard',['护航','Anchor','護衛'],.30,'M',[17,6],[18,9],2),
 job('swift',['迅捷','Swift','迅速'],.50,'S',[8,3],[6,4],3),
 job('steady',['巡游','Cruise','巡回'],.43,'S',[10,4],[8,6],4),
] as const;
type Signature={job:Job; badge:string; titles:readonly [Label,Label]; crest:number};
const all:Record<string,Signature>=Object.create(null);
function pair(id:string,i:number,n:number,badge:string,a:Label,b:Label){ all[id]={job:JOBS[i],badge,titles:[a,b],crest:n}; }
pair('sh_tico',0,0,'RN',['赤冕','Corona','紅冠'],['星环','Circlet','星環']);
pair('yamato',0,1,'SA',['绯樱','Sakura','緋桜'],['白雪','Snow','白雪']);
pair('montana',0,2,'PK',['峰火','Summit','峰火'],['云杉','Spruce','雲杉']);
pair('kirov',0,3,'AU',['极昼','Daystar','白夜'],['寒星','Polaris','寒星']);
pair('sh_vesper',0,4,'DV',['暮潮','Dusk','暮潮'],['夜幕','Vesper','夜帳']);
pair('type055',1,0,'HY',['虹跃','Prism','虹躍'],['江月','Selene','江月']);
pair('iowa',1,1,'GR',['金穗','Harvest','金穂'],['绿野','Prairie','緑野']);
pair('sh_sejong',1,2,'MR',['晨曦','Aurora','朝日'],['玉霭','Jade','玉霞']);
pair('richelieu',1,3,'LY',['金鸢','Iris','金鳶'],['溪蓝','Rill','渓流']);
pair('atago',1,4,'AK',['红枫','Maple','紅葉'],['云鹤','Crane','雲鶴']);
pair('burke',2,0,'WS',['西风','Zephyr','西風'],['蓝礁','Reef','青礁']);
pair('type45',2,1,'TF',['潮汐','Billow','潮汐'],['港雾','Harbor','港霧']);
pair('sh_sachsen',2,2,'LS',['赤叶','Russet','赤葉'],['寒松','Fir','寒松']);
pair('kgv',2,3,'CQ',['金狮','Lion','金獅'],['王冠','Crown','王冠']);
pair('sh_auriga',2,4,'GE',['金羽','Plume','金羽'],['北辰','North','北辰']);
pair('fremm',3,0,'AZ',['琥珀','Amber','琥珀'],['靛蓝','Indigo','藍']);
pair('sodak',3,1,'RD',['霞谷','Valley','霞谷'],['烟岚','Mist','靄']);
pair('sh_petrel',3,2,'SW',['飞燕','Swift','飛燕'],['雨翼','Drizzle','雨翼']);
pair('sh_sundog',3,3,'PR',['幻日','Parhelia','幻日'],['幻彩','Irides','幻彩']);
pair('littorio',3,4,'VG',['火橙','Orange','火橙'],['海湾','Cove','入江']);
pair('bismarck',4,0,'BB',['赤岩','Crag','赤岩'],['碧海','Azure','碧海']);
pair('vanguard',4,1,'CL',['朱帆','Sail','朱帆'],['白帆','Spinnaker','白帆']);
pair('h39',4,2,'HT',['晨辉','Sunrise','朝光'],['雾林','Grove','霧林']);
pair('sh_headland',4,3,'SR',['夕照','Sunset','夕映'],['银沙','Silver','銀砂']);
pair('sh_solace',4,4,'LN',['流金','Gold','流金'],['静水','Still','静水']);
export const signature=(id:string):Signature=>all[id]??all.iowa;
