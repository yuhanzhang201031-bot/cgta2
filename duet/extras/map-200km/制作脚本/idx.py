import sys; sys.path.insert(0,'/root/w/tools' if __import__('os').path.isdir('/root/w/tools') else '/home/user/w/tools')
from common import *
import time
for b,p,n in [('nz-elevation','new-zealand/new-zealand/dem_1m/2193/','dem1'),('nz-elevation','new-zealand/new-zealand/dsm_1m/2193/','dsm1'),('nz-elevation','new-zealand/new-zealand-contour/dem_8m/2193/','dem8'),('nz-imagery','new-zealand/new-zealand_2024-2025_10m/rgb/2193/','sat10')]:
    t=time.time(); a=index(b,p,n); print(n,len(a),round(time.time()-t),'s',sum(x['size'] for x in a)/1e9,'GB', a[0] if a else '')
