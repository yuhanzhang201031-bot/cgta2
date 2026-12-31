import sys,os,json,numpy as np
sys.path.insert(0,'/home/user/work/cw-tools/afd/tools')
import render as R0, render_cw as RC
exp=sys.argv[1]; jid=sys.argv[2]; near=float(sys.argv[3]); out=sys.argv[4]
idx=json.load(open(os.path.join(exp,'index.json'))); r=R0.Renderer(1400,875)
r.load(exp,jid,idx[jid]); r.set_uniforms(r.meta['detail']['params'],{})
for name,eye,tgt,fov in RC.cams(r.meta):
    if name!='rear': continue
    img,_=r.render(np.array(eye,float),np.array(tgt,float),fov,True,near=near); img.save(out)
