from pathlib import Path
from PIL import Image,ImageEnhance
R=Path(__file__).resolve().parent;(R/'textures').mkdir(exist_ok=True)
for p in (R/'sources').glob('*.jpg'):
 im=Image.open(p).convert('RGB').resize((640,640),Image.Resampling.LANCZOS)
 if p.name=='seaside_rock_diff_1k.jpg':im=ImageEnhance.Color(im).enhance(.50);im=ImageEnhance.Brightness(im).enhance(1.26)
 im.save(R/'textures'/p.name.replace('_1k','_640'),quality=90,subsampling=0)

rock=Image.open(R/'sources/seaside_rock_diff_1k.jpg').convert('RGB').resize((640,640),Image.Resampling.LANCZOS);rock=ImageEnhance.Color(rock).enhance(.48)
ImageEnhance.Brightness(rock).enhance(1.63).save(R/'textures/seaside_rock_dry_640.jpg',quality=90,subsampling=0)
ImageEnhance.Brightness(rock).enhance(1.93).save(R/'textures/seaside_rock_cap_640.jpg',quality=90,subsampling=0)
