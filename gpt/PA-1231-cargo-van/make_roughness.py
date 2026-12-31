from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
P=Path(__file__).resolve().parent;T=P/'texture';T.mkdir(exist_ok=True)
rng=np.random.default_rng(116);n=rng.normal(0,1,(256,256));low=np.asarray(Image.fromarray(np.uint8(np.clip(n*28+128,0,255))).filter(ImageFilter.GaussianBlur(5)),dtype=float);fine=n*5
paint=np.uint8(np.clip(82+(low-128)*1.8+fine,67,99));rubber=np.uint8(np.clip(210+(low-128)*2.4+fine*1.25,194,228))
Image.fromarray(paint,mode='L').save(T/'art-paint-roughness.png')
Image.fromarray(rubber,mode='L').save(T/'art-rubber-roughness.png')
