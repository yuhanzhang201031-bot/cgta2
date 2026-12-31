import bpy,json,numpy as np
from pathlib import Path
r=Path.cwd()
# This checks only the local visual mesh ramp before/after, no actual route/traversal or physical ground calculation.
def g(p):
 bpy.ops.wm.open_mainfile(filepath=str(p))
 o=next(o for o in bpy.data.objects if o.name.startswith('Wet creekside shoulder'))
 a=np.array([v.co for v in o.data.vertices]).reshape(121,101,3);X,Y,Z=[a[:,:,k]for k in range(3)]
 edge=-.25+.23*np.sin(1.36*Y+.7)+.09*np.sin(4*Y-.35)+.045*np.sin(8.2*Y+.48)
 m=np.abs(X-edge)<.24
 dzdx=np.diff(Z,axis=0)/np.diff(X,axis=0);dzdy=np.diff(Z,axis=1)/np.diff(Y,axis=1)
 a=np.abs(dzdx[m[:-1]&m[1:]]);b=np.abs(dzdy[m[:,:-1]&m[:,1:]])
 return {'sampled_grid_vertices':len(o.data.vertices),'visual_transition_x_neighbor_height_diff_per_mesh_spacing_abs_p50_p95_p99':np.percentile(a,[50,95,99]).tolist(),'visual_transition_y_neighbor_height_diff_per_mesh_spacing_abs_p50_p95_p99':np.percentile(b,[50,95,99]).tolist()}
data={'before':g(r/'pack/CreeksidePathEdge-editable.blend'),'after':g(r/'revised/CreeksidePathEdge-editable.blend'),'note':'Purely local art-mesh continuity inspection at the authored blend band, not a physical traversability or real terrain metric.'}
(r/'revised/visual-continuity.json').write_text(json.dumps(data,indent=2));print(json.dumps(data,indent=2))
