from PIL import Image
from pathlib import Path
import numpy as np
P=Path(__file__).resolve().parent/'textures';r=np.random.default_rng(134)
w,h=512,128
def field(nx,ny):
 a=(r.random((ny,nx))*255).astype('uint8');return np.array(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC),np.float32)/255-.5
# Reproduce neutral limestone coping visual palette of original PA91 (.31,.305,.28 linear).
# This is an authored decorative surface texture, not an actual material performance recipe.
f=field(34,9)*7+field(76,22)*4+r.normal(0,1.4,(h,w))
for name,base in [('Pale-stone', [151,149,144]),('Slight-weathered-stone',[144,143,138]),('Soft-ash-stone',[155,152,146])]:
 im=np.stack([v+f for v in base],axis=2);Image.fromarray(np.clip(im,0,255).astype('uint8')).save(P/(name+'.png'))
