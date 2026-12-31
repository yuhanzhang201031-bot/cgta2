// Profiles are hand-drawn knots in arbitrary display units, with no physical scale.
// Signed station coordinates run from the stern (-1) to the bow (+1).
export const folio=[
  {
    id:'f26-minas-geraes', title:'米纳斯吉拉斯', label:'Minas Geraes', country:'巴西', era:'1910',
    aliases:['Minas Gerais','Minas Geraes','米纳斯吉拉斯','米纳斯杰拉斯','米納斯吉拉斯'],
    note:'高三脚前桅、分离的双烟囱与低矮后楼。浅灰船壳配浅黄木甲板。', seed:121,
    L:9.67, B:1.51, rake:.24, stern:.18, flare:.03,
    beam:[[-1,.065],[-.985,.21],[-.94,.39],[-.8,.64],[-.58,.9],[-.36,1],[.39,1],[.59,.92],[.77,.68],[.9,.37],[.98,.094],[1,.009]],
    sheer:[[-1,.83],[-.72,.75],[.025,.76],[.034,1.065],[.65,1.065],[1,1.195]],
    hull:0x8e9faa, house:0xc3c7be, shade:0x4e6571, deck:0xbf9667, trim:0xf0cd86, pipe:0xbca07a, flag:0x397e6b
  },{
    id:'f26-danton', title:'丹东', label:'Danton', country:'法国', era:'1911',
    aliases:['Danton','Cuirassé Danton','丹东','丹顿','丹東','丹頓'],
    note:'略向内收的舰艏、圆肩舰桥与分作两簇的五支烟囱。深蓝舷侧下缘露出红漆。', seed:312,
    L:8.13, B:1.54, rake:-.12, stern:.12, flare:-.07,
    beam:[[-1,.14],[-.99,.23],[-.945,.43],[-.82,.67],[-.61,.9],[-.45,.98],[-.17,1],[.45,.986],[.64,.89],[.77,.71],[.91,.361],[1,.012]],
    sheer:[[-1,.82],[-.52,.77],[-.39,.77],[-.374,1.08],[.61,1.1],[.89,1.21],[1,1.33]],
    hull:0x576e83, house:0x9aabb2, shade:0x38485a, deck:0xb0875f, trim:0xf3c478, pipe:0xb6986f, flag:0xb44d45
  },{
    id:'f26-viribus-unitis', title:'联合力量', label:'Viribus Unitis', country:'奥匈帝国', era:'1912',
    aliases:['Viribus Unitis','SMS Viribus Unitis','Tegetthoff','联合力量','聯合力量','团结力量','特格特霍夫','特格霍夫'],
    note:'短而饱满的船身、两根高直桅和紧邻的烟囱。宽阔的中段承托成排小艇。', seed:439,
    L:8.64, B:1.685, rake:-.04, stern:.06, flare:-.018,
    beam:[[-1,.07],[-.981,.29],[-.92,.47],[-.74,.77],[-.51,.97],[-.34,1],[.29,1],[.49,.966],[.7,.76],[.92,.26],[1,.012]],
    sheer:[[-1,1.03],[-.72,.98],[-.25,.956],[.51,.98],[.84,1.085],[1,1.16]],
    hull:0x78867f, house:0xa2afa5, shade:0x3b5459, deck:0xc5a372, trim:0xf7db99, pipe:0x99a699, flag:0xc5493d
  },{
    id:'f26-nevada', title:'内华达', label:'USS Nevada', country:'美国', era:'1916',
    aliases:['USS Nevada','Nevada','BB36','BB-36','Battleship No. 36','内华达','內華達'],
    note:'双曲线笼桅、单支深色烟囱、前高后低的甲板。双桅以交叉细线勾出轮廓。', seed:804,
    L:10.32, B:1.62, rake:.32, stern:.21, flare:.054,
    beam:[[-1,.09],[-.99,.23],[-.955,.398],[-.85,.614],[-.55,.939],[-.33,1],[.39,1],[.63,.905],[.81,.63],[.925,.28],[1,.009]],
    sheer:[[-1,.87],[-.72,.825],[-.2,.835],[-.19,1.16],[.67,1.16],[.91,1.28],[1,1.44]],
    hull:0x708494, house:0x9aa9b5, shade:0x394d61, deck:0xb78f64, trim:0xe4b473, pipe:0x73869c, flag:0xba574f
  },{
    id:'f26-fuso', title:'扶桑', label:'Fusō', country:'日本', era:'1930 年代',
    aliases:['Fuso','Fusō','IJN Fuso','Fusou','扶桑','ふそう'],
    note:'取三十年代的高耸塔式前楼。逐层错开的挑台与低后楼围出开阔的中段。', seed:187,
    L:11.25, B:1.58, rake:.38, stern:.29, flare:.068,
    beam:[[-1,.16],[-.978,.31],[-.88,.452],[-.75,.675],[-.51,.944],[-.31,1],[.35,1],[.57,.913],[.73,.694],[.9,.309],[1,.008]],
    sheer:[[-1,.845],[-.66,.75],[-.52,.75],[-.502,1.05],[.52,1.05],[.75,1.149],[.933,1.327],[1,1.395]],
    hull:0x576777, house:0x798997, shade:0x303f50, deck:0xba986e, trim:0xc6b691, pipe:0x617385, flag:0xca6957
  },{
    id:'f26-nelson', title:'纳尔逊', label:'HMS Nelson', country:'英国', era:'1927',
    aliases:['Nelson','HMS Nelson','HMS Nelson (28)','纳尔逊','納爾遜','纳尔森','尼尔森'],
    note:'长而平整的前甲板与后移的方形舰桥。宽烟囱、后桅和斜削舰尾组成紧凑后段。', seed:689,
    L:11.0, B:1.656, rake:.49, stern:.44, flare:.048,
    beam:[[-1,.13],[-.988,.278],[-.94,.415],[-.805,.636],[-.62,.89],[-.38,1],[.36,1],[.56,.91],[.72,.74],[.85,.49],[.945,.193],[1,.01]],
    sheer:[[-1,1.11],[-.6,1.0],[-.23,1.02],[.42,1.078],[.76,1.21],[1,1.39]],
    hull:0x788e9b, house:0xb2c0c4, shade:0x415d6c, deck:0xc4a478, trim:0xe0b466, pipe:0x86999f, flag:0x36679a
  }
];
