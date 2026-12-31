from PIL import Image, ImageDraw, ImageFont
F=ImageFont.truetype('/usr/share/fonts/opentype/unifont/unifont.otf',32)
S=ImageFont.truetype('/usr/share/fonts/opentype/unifont/unifont.otf',24)
def lab(im,t):
  d=ImageDraw.Draw(im);d.rectangle([0,0,len(t)*32+24,48],fill=(0,0,0));d.text((12,8),t,font=F,fill=(255,255,255));return im
names={'mig21':'米格-21bis','f4e':'F-4E','f16c':'F-16C','su35':'苏-35S'}
basis={
'f16c':['真机布局依据（F-16C Block 50/52）','','面板呈 T 形：','· 中央竖直台：平显正下方是前视控制','  面板（ICP）和数据显示（DED）','· 其下左空速、中姿态仪、右高度表，','  再下水平状态仪和升降速度表','· 右侧一列发动机表（转速、涡轮温度、','  喷口）和油量表','· 两块 4×4 英寸多功能显示器装在较低','  的两侧板上，朝飞行员倾斜','· 左侧板 MFD 上方：雷达告警方位显示器','  和告警灯（游戏里只显示空屏，无目标）','· 右侧板 MFD 上方：备用姿态仪和燃油','  流量计数器','· 遮光罩只盖中央竖台，两侧板只有窄边','','膝间下方面板：没找到可靠资料，不做','（不放占位板）；武器面板按规则不做','','来源：英文维基百科 F-16 条目；F-16C','飞行手册座舱图（公开版）；Hoggit Wiki','「Instrument Panel」；公开座舱照片','（只作参考，未放入）'],
'su35':['真机布局依据（苏-35S）','','· 两块 15 英寸（约 23×30 厘米）','  МФИ-35 彩色液晶屏并排，几乎占满面板','· 两屏之间上方是多功能控制面板，','  下方一块小型备份显示器','· 面板上沿两肩向侧台斜下','· 遮光罩深，正中托着广角平显','  （视场约 20×30°）','· 屏下膝间面板：没找到可靠资料，不做','','屏幕内容：左屏飞行页（速度、高度、','姿态、航向），右屏航向朝上的地图','（地形、河流、网格、航线点），','没有目标','','来源：globalsecurity.org Su-35BM','Avionics；airforce-technology.com','Su-35 条目；英文维基百科 Su-35 条目；','公开座舱照片（只作参考，未放入）'],
}
for id_,nm in names.items():
  rows=[lab(Image.open(f'/home/user/w2/before-{id_}-front.png').convert('RGB'),f'{nm} 改前（平板贴图）'),
        lab(Image.open(f'/home/user/w2/game-{id_}-front.png').convert('RGB'),f'{nm} 改后'),
        lab(Image.open(f'/home/user/w2/game-{id_}-down.png').convert('RGB'),f'{nm} 改后 低头看')]
  if id_=='mig21': rows.append(lab(Image.open('/home/user/w2/fg-mig21-front.png').convert('RGB'),'对照：FlightGear 米格-21bis（GPL，未放进游戏）'))
  side=640 if id_ in basis else 0
  s=Image.new('RGB',(1280+side,720*len(rows)),(18,20,22))
  for k,r in enumerate(rows): s.paste(r,(0,720*k))
  if side:
    d=ImageDraw.Draw(s)
    for k,line in enumerate(basis[id_]): d.text((1300,760+k*36),line,font=F if k==0 else S,fill=(235,235,225))
  s.save(f'/home/user/w2/out/{id_}-对照.jpg',quality=86)
