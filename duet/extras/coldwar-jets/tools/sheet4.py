import sys
from PIL import Image
d,out=sys.argv[1],sys.argv[2]
for j in sys.argv[3:]:
  ims=[Image.open(f'{d}/{j}-{v}.png').resize((700,437)) for v in ['hero','rear','side','nose']]
  o=Image.new('RGB',(1400,874))
  for k,i in enumerate(ims): o.paste(i,((k%2)*700,(k//2)*437))
  o.save(f'{out}/{j}-sheet.jpg',quality=85)
