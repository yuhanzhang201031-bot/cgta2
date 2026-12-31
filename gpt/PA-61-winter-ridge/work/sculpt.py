from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
w=Path(__file__).resolve().parent
def noise(X,Y,layers,seed=61):
 r=np.random.default_rng(seed);q=np.zeros_like(X)
 for scale,amp,count in layers:
  for i in range(count):
   a=r.uniform(0,2*np.pi);f=scale*r.uniform(.7,1.4);phase=r.uniform(0,2*np.pi)
   q+=amp/count**.5*np.sin(f*(np.cos(a)*X+np.sin(a)*Y)+phase)
 return q
def smooth(a,b,v):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def peak(X,Y,cx,cy,h,wx,wy,rot,teeth,phase):
 a=np.cos(rot);b=np.sin(rot);x=(X-cx)*a-(Y-cy)*b;y=(X-cx)*b+(Y-cy)*a
 p=x/wx;q=y/wy;r=np.sqrt(p*p+q*q);th=np.arctan2(q,p)
 # Original art silhouette: folded radial fan, multiple shoulders, uneven spur lengths and crest furrows.
 edge=1+.21*np.sin(th*3+phase)+.13*np.cos(th*5+2.7*phase)+.095*np.sin(th*7+.6*phase)
 rr=r/edge;body=np.maximum(0,1-rr)
 crest=body**(0.82+.26*(.5+.5*np.sin(th*2+phase)))
 t=th*teeth + rr*2.6*np.sin(th*3+phase)+.65*np.cos(th*2)
 incision=(.5+.5*np.sin(t+phase))**3
 flare=np.sin(np.pi*np.clip(rr,0,1))**.78
 gouge=.30*h*incision*flare*np.clip(body*1.7,0,1)
 surge=.071*h*flare*np.sin(th*(teeth+2)+2.1*rr+phase)
 return np.clip(h*crest-gouge+surge,0,None)
def scenegrid(tag,extent,nx,ny,peaks,seed):
 x=np.linspace(extent[0],extent[1],nx);y=np.linspace(extent[2],extent[3],ny);X,Y=np.meshgrid(x,y)
 n=noise(X,Y,[(.023,4.2,5),(.073,3.1,6),(.19,1.2,6),(.57,.6,4)],seed)
 if tag=='near':
  # A broken snow bank / scree overlook, no trail or actual geography.
  Z=1.8+.115*np.sin(X*.17+Y*.045)+1.05*np.sin(X*.09+Y*.071)+.8*np.cos(Y*.098)
  Z+=4.1*np.exp(-((X+12)/22)**2-((Y+13)/32)**2)
  Z+=5.8*np.exp(-((X-23)/28)**2-((Y-5)/32)**2)
  Z+=2.0*np.exp(-((X+35)/20)**2-((Y-22)/28)**2)
  Z+=noise(X,Y,[(.08,1.2,4),(.20,.55,5),(.47,.17,4),(1.6,.08,4)],seed+27)
  # Keep foreground smooth enough for soft snow, with sharp rubble scars.
  Z-=1.1*np.exp(-((X-4)/12)**2-((Y-11)/27)**2)
  Z*=1-smooth(46,83,Y)
  Z-=.3*smooth(65,83,Y)
 else:
  Z=np.zeros_like(X)
  for p in peaks:
   zz=peak(X,Y,*p)
   # soft max only within a very narrow joining band, not broad soft pillows
   high=np.maximum(Z,zz)
   Z=high+.9*np.maximum(0,1-abs(Z-zz)/2.4)**2*(Z>0)*(zz>0)
  adapt=np.clip(Z/18,0,1)
  Z+=1.45*n*adapt
  Z+=noise(X,Y,[(.043,3.5,6),(.105,2.4,7),(.23,1.7,6)],seed+26)*np.clip(Z/100,0,1)
  # Periodic bedrock ledges modulated with nonperiodic broad field; this is a sculptor's relief, not geology.
  _,slope_x=np.gradient(Z,y,x)
  slope_y,_=np.gradient(Z,y,x)
  steep=np.sqrt(slope_x**2+slope_y**2)
  bedding=np.sin(.27*Z+.038*X-.021*Y+.7*np.sin(.047*X+.018*Y))
  Z+=2.15*bedding*np.clip(steep-.55,0,1)*adapt
  Z+=1.1*np.sin(.082*X+.05*Y)*np.clip(steep,0,1)*adapt
  Z=np.maximum(0,Z)
  if tag=='far':Z+=1
 gy,gx=np.gradient(Z,y,x);normz=1/np.sqrt(1+gx*gx+gy*gy)
 lap=gaussian_filter(np.gradient(gy,y,axis=0)+np.gradient(gx,x,axis=1),1.0)
 patch=noise(X,Y,[(.036,.095,5),(.12,.055,5),(.34,.030,6),(.91,.018,5)],seed+8)
 if tag=='near':
  field=.81+.22*normz +patch*2.6 - .36*np.clip(np.abs(gy)+np.abs(gx),0,1)
  # scattered rock banks and larger bare hollows, softly irregular snow edges
  field-=.55*np.exp(-((X+13)/7.5)**2-((Y+17)/9)**2)
  field-=.48*np.exp(-((X-20)/8)**2-((Y-1)/12)**2)
  field-=.5*np.exp(-((X-1)/3.8)**2-((Y+10)/11)**2)
  field-=.47*np.exp(-((X+26)/7)**2-((Y-20)/12)**2)
  snow=smooth(.46,.70,field)
 elif tag=='far':
  field=Z/230*.58+.68*normz+patch+.045*np.tanh(lap*2.5)
  snow=smooth(.55,.74,field)
 else:
  field=Z/220*.76+.79*normz +patch + .11*np.tanh(lap*3.5)
  # exposed dark rock streaks on sharp ledges, snow clumps lodged in broad artistic chutes
  field-=.055*np.sin(.23*Z+.025*X+.06*Y)*np.clip((1-normz)*2,0,1)
  snow=smooth(.61,.77,field)
  snow*=smooth(5,30,Z)
  # Hand-painted uneven white tongues in the low rocky apron. Static visual masks only.
  drift=np.zeros_like(Z)
  for (cx,cy,wd,length) in [(-221,187,12,65),(-121,220,11,73),(-51,225,19,74),(31,229,13,66),(104,245,10,71),(177,246,16,64),(260,260,13,74)]:
   bend=4.5*np.sin((Y-cy)*.075+cx*.014)+10*np.sin((Y-cy)*.032+cx*.03)
   g=np.exp(-((X-cx-bend)/wd)**2-((Y-cy)/length)**2)
   drift=np.maximum(drift,g)
  drift=smooth(.25,.84,drift+patch*.76)*(.64+.16*normz)*smooth(7,28,Z)
  snow=np.maximum(snow,drift)
 tone=np.clip(.92+noise(X,Y,[(.024,.06,6),(.11,.035,4)],seed+108),.67,1.15)
 # UV coordinates purpose-made to bake scenic material if desired; real photo textures are projected by shader.
 np.savez_compressed(w/(tag+'.npz'),x=x.astype('float32'),y=y.astype('float32'),Z=Z.astype('float32'),snow=snow.astype('float32'),tone=tone.astype('float32'),normz=normz.astype('float32'))
 print(tag,Z.shape,'height',float(Z.min()),float(Z.max()),'snow',float(snow.mean()),'steep area',float((normz<.7).mean()),flush=True)
p_far=[(-355,515,222,205,220,.15,7,2.6),(-195,570,246,190,220,-.45,5,.8),(-28,630,270,190,190,.2,6,1.1),(166,575,240,205,190,-.35,7,2.9),(330,544,218,184,170,.1,6,4.9),(500,599,267,218,215,.5,7,3.6)]
p_main=[(-310,255,150,145,160,.3,7,4.2),(-196,260,148,170,150,-.54,6,2.8),(-117,266,183,159,185,.22,6,5.3),(-52,292,158,140,174,-.2,8,6.2),(47,306,208,157,175,-.35,7,1.8),(107,324,189,123,165,.5,6,4.6),(216,308,161,162,168,-.31,5,3.2),(304,344,148,141,149,.41,6,.2)]
scenegrid('far',(-740,740,335,850),360,175,p_far,67)
scenegrid('main',(-500,500,45,520),425,244,p_main,61)
scenegrid('near',(-80,80,-52,84),241,206,[],83)
