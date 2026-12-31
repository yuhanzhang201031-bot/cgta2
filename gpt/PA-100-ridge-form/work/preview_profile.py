import numpy as np,json
from pathlib import Path
root=Path(__file__).resolve().parents[2];j=json.load(open(root/'PA-94-ridge-far/QA.json'));g0=np.load(root/'PA-61-winter-ridge/work/main.npz');x,y=np.meshgrid(g0['x'],g0['y']);z=g0['Z']+g0['snow']*.32
def sm(a,b,v):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def g(cx,cy,wx,wy,dx=0):return np.exp(-((x-cx+dx*(y-cy))/wx)**2-((y-cy)/wy)**2)
cut=sm(-45,-23,x)*(1-sm(103,125,x))*sm(192,217,y)*(1-sm(360,385,y));height=sm(42,78,z)
high=sm(121,172,z)
# New broken visible crest in front side as drawn in the existing static composition.
cap=-18*g(35,254,10,19,.16)-8*g(36,260,20,28,0)+11*g(21,246,16,25,.13)+13*g(48,270,20,25,-.14)-4*g(55,282,8,15,.2)-6*g(48,310,22,38,.19)+7*g(10,322,28,29,.20)+5*g(72,324,23,34,-.19)
def ledge(cx,cy,wide,thin,slope,curve):
 xx=x-cx;yy=y-cy-slope*xx-curve*xx**2;return np.exp(-(xx/wide)**2-(yy/thin)**2)
face=(6.8*ledge(39,256,39,6.8,.25,.003)-5.2*ledge(35,269,34,7.3,.21,.002)+5.8*ledge(49,286,32,5.6,-.14,-.002)-4.9*ledge(22,298,27,6.4,.17,.002)+3.5*ledge(71,273,19,6.4,.36,.003))
face*=sm(58,90,z)*(1-sm(164,197,z))
n=(np.sin(.121*x+.073*y+1.2)*np.sin(.057*x-.14*y+.3)+.48*np.sin(.228*x-.087*y+1.9)+.36*np.sin(.056*x+.267*y))
dz=cut*height*(high*cap+face+1.55*n*sm(85,130,z))
M=np.array(j['same_original_camera_matrix']);inv=np.linalg.inv(M);f=j['same_original_camera_lens']/36*1280
def project(Z):
 V=np.stack([x,y,Z],-1).reshape(-1,3);c=V@inv[:3,:3].T+inv[:3,3];X=640+c[:,0]/-c[:,2]*f;Y=380-c[:,1]/-c[:,2]*f
 result=[]
 for lo in range(600,831,10):
  ix=np.where((X>=lo)&(X<lo+10)&(c[:,2]<0))[0];i=ix[Y[ix].argmin()];result.append(round(Y[i],1))
 return result
print(list(range(600,831,10)));print(project(z));print(project(z+dz))
