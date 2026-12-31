import sys; sys.path.insert(0,'/root/w/tools')
import common as c
c.E0-=102400; c.N0-=102400; c.E1+=102400; c.N1+=102400
c.D+='/big'; c.os.makedirs(c.D,exist_ok=True)
for b,p,n in [('nz-elevation','new-zealand/new-zealand-contour/dem_8m/2193/','dem8'),('nz-imagery','new-zealand/new-zealand_2024-2025_10m/rgb/2193/','sat10')]: print(n,len(c.index(b,p,n)))
