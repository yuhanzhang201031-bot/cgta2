/**
 * Visual reference register for the dock and the draw-only ship branch.
 * Only the outline of the visible carrier mesh is fitted. No collision, physics, AI,
 * spawn, weapon, equipment or network data is imported here or changed by this file.
 * Kept separate from the simulation because several game hulls share the same parent.
 */
export interface Profile {
  length:number; beam:number; source:string; url:string; caption:string;
  basis:'official'|'approx'|'archive'|'partial'; mark?:string;
  extra?:{source:string;url:string};
  // Printed hull number position, as a fraction of the full painted surface.
  centre?:number;
}
const feet=(v:number)=>v*.3048;
export const VESSELS:Record<string,Profile>={
  sh_tico:{
    length:feet(567),beam:feet(55),source:'U.S. Navy · USS Port Royal',basis:'official',
    url:'https://www.navsea.navy.mil/Portals/103/Documents/TeamShips/SEA21/InactiveShips/Historic/2024/CG-73%20USS%20PORT%20ROYAL%20%28CG-73%29%20Naval%20Historical%20Evaluation3192024_NHHC.pdf?ver=PGc37ogCQQzwDU5Un5azcA%3D%3D#page=2',
    extra:{source:'U.S. Navy · CG',url:'https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2169861/cruisers-cg/'},
    caption:'参照美国海军“皇家港”号，长宽由 567 × 55 英尺换算。后甲板去掉误留的高柱，双桅加上分层平台，侧廊下方留出阴影。',mark:'73',centre:.406
  },
  sh_sejong:{
    length:165,beam:21,source:'HD Hyundai · HDD-10000',basis:'approx',
    url:'https://naval-special.hhi.co.kr/en/product02',
    extra:{source:'HD Hyundai · 2023',url:'https://naval-special.hhi.co.kr/Uploads/Brochure/Attachment/20230913124846_SURFACE%20COMBATANS_202308%20%EC%88%98%EC%A0%95%28%EC%86%A1%EB%B6%80%29.PDF#page=2'},
    caption:'采用船厂 HDD-10000 公开整数作近似参考，不是单舰实测，也不是后续批次的 170 米。按照片把艉部机库向后延伸，主桅上端收细，调整两座烟囱的间距。',mark:'991',centre:.376
  },
  sh_sachsen:{
    length:143,beam:17.4,source:'Bundeswehr · Klasse F124',basis:'official',
    url:'https://www.bundeswehr.de/de/ausruestung-technik-bundeswehr/seesysteme-bundeswehr/sachsen-klasse-f124-fregatte',
    caption:'萨克森级，参照同级“汉堡”号。重点是上窄下宽的多面体塔楼、低矮的舰桥和后部横向深色轮廓。舷号位于舰桥下方。',mark:'F 220',centre:.185
  },
  burke:{length:feet(509.5),beam:feet(66),basis:'official',source:'U.S. Navy · USS Mustin',
    url:'https://cnrnw.cnic.navy.mil/Portals/82/CNRNW/Documents/USS%20Mustin%20Fact%20Sheet%20-%20May2025.pdf?ver=naYdn-GvJmcFPXCx71_loA%3D%3D#page=1',
    caption:'用同级“马斯廷”号资料中的英制数值换算：509.5 × 66 英尺，注意与公制整数略有出入。照片为后侧斜视。',mark:'89'},
  type055:{length:180,beam:22,basis:'approx',source:'中国国防部英文网 · 2019',
    url:'https://eng.mod.gov.cn/xb/News_213114/TopStories/4862976.html',
    extra:{source:'中国国防部英文网 · 2021',url:'https://eng.mod.gov.cn/xb/News_213114/TopStories/4880710.html'},
    caption:'参考南昌舰照片，把舰桥正面改成斜面，补宽侧肩，调整尾楼和长窗。公开报道的舰宽有 21 米、22 米两种说法，采用 2019 年的 22 米作近似值。',mark:'101',centre:.386},
  type45:{length:152.4,beam:21.2,basis:'official',source:'BAE Systems · Type 45',
    url:'https://www.baesystems.com/en-uk/product/destroyers?componentId=contentListing-39532b26-d3b6-4758-8b64-b0e0fea175fc&searchPageNo=5',
    caption:'取承建方公布的全长和最大宽度。照片为“卫士”号斜前视，远处舰艉受透视压缩。',mark:'D36',centre:.172},
  atago:{length:165,beam:21,basis:'official',source:'海上自衛隊 · あたご型',
    url:'https://www.mod.go.jp/msdf/equipment/ships/ddg/atago/',
    caption:'以日本海上自卫队公布的全长和宽度校对，保留游戏中的上层建筑与可换涂装。',mark:'177'},
  fremm:{length:142.2,beam:19.8,basis:'official',source:'Ministère des Armées · FREMM',
    url:'https://www.defense.gouv.fr/de/node/1343',
    caption:'取法国型 FREMM 的外形尺寸。参照同级“普罗旺斯”号，改为连贯的舱壁、中部细桅和前部低塔。',mark:'D652',centre:.265},
  kirov:{length:252,beam:28.5,basis:'archive',source:'RusNavy · Admiral Lazarev',
    url:'https://rusnavy.com/nowadays/strength/surfaceships/lazarev/index.php?print=Y',
    caption:'沿用游戏长宽，以同级“拉扎列夫海军上将”号的公开档案汇编作近似对照，不作首舰精确实测。'},
  iowa:{length:feet(887.25),beam:feet(108+2/12),basis:'official',source:'Battleship Missouri Memorial',
    url:'https://ussmissouri.org/images/Battleship-Missouri-Memorial-Fact-Sheet-2023.pdf#page=1',
    caption:'参考同级“密苏里”号纪念馆的 887 英尺 3 英寸长、108 英尺 2 英寸宽。照片为 1944 年“衣阿华”号。'},
  yamato:{length:263,beam:38.9,basis:'official',source:'呉市海事歴史科学館',
    url:'https://yamato-museum.com/yamato-data/',
    caption:'按吴市大和博物馆标注的全长与最大宽度。照片为试航期，甲板细节随年份会变。'},
  bismarck:{length:251,beam:36,basis:'official',source:'Lubuskie Muzeum Wojskowe',
    url:'https://muzeum.drzonow.eu/de/artykul/80-jahrestag-der-versenkung-des-schlachtschiffs-bismarck/',
    caption:'按波兰卢布斯卡军事博物馆发布的外形整数作对照。旧照片只用于查看船体和上层建筑的轮廓。'},
  richelieu:{length:247.9,beam:33,basis:'archive',source:'Navypedia · Richelieu',
    url:'https://navypedia.org/ships/france/fr_bb_richelieu.htm',
    caption:'使用公开舰史汇编中的全长，不取两柱间长。舰宽选“黎塞留”号一栏，不是其后改动的姊妹舰。'},
  kgv:{length:feet(745),beam:feet(103),basis:'archive',source:'Royal Museums Greenwich',
    url:'https://www.rmg.co.uk/collections/objects/rmgc-object-67523',
    extra:{source:'ClydeMaritime · KGV',url:'https://www.clydemaritime.co.uk/troon_shipbreaking/hms-king-george-v/'},
    caption:'同级“约克公爵”号的博物馆记录给出全长 745 英尺；参考 ClydeMaritime 舰史表中 103 英尺的约数校对舰宽。'},
  sodak:{length:feet(680),beam:feet(108+2/12),basis:'official',source:'U.S. Navy · NHHC (BB-57)',
    url:'https://www.history.navy.mil/research/histories/ship-histories/danfs/s/south-dakota-ii.html',
    caption:'取美国海军舰史所列的 680 英尺长、108 英尺 2 英寸宽。照片为高角度俯视，适合观察外缘曲线。'},
  vanguard:{length:feet(814.5),beam:feet(108.5),basis:'approx',source:'Canadian Navy · The Crowsnest',
    url:'https://publications.gc.ca/collections/collection_2015/mdn-dnd/D12-19-10-9-eng.pdf#page=71',
    caption:'按加拿大海军期刊所列 814.5 × 108.5 英尺换算。历史记载略有出入，保留近似值。'},
  littorio:{length:237.8,beam:32.9,basis:'official',source:'Marina Militare · Littorio',
    url:'https://www.marina.difesa.it/noi-siamo-la-marina/pilastro-operativo/mezzi/mezzi-storici/Pagine/LMNO/littorio.aspx',
    caption:'取意大利海军档案中的船体全长，不是两柱间长。照片取同级“维托里奥·维内托”号，外形会有少量差异。'}
};
export const STUDIES=['sh_tico','sh_sejong','sh_sachsen'];
