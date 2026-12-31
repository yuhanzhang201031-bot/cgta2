"""Landing-gear legs from Codex M14/M15 (strut and wheels, without their doors) as small vertex-coloured GLBs for gearLegs() in
render/nozzleShell.ts. Usage: python3 scripts/build-legs.py <folder with M14 and M15> <output folder>. Needs numpy."""
import os, sys
sys.argv, args = [sys.argv[0], '', ''], sys.argv[1:]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-rigs.py')).read().split('# ---- what each part')[0]
exec(src.replace("SRC, OUT = sys.argv[1], sys.argv[2]", ""))
SRC, OUT = args
def pick(n):
    if n in ('Gear_Nose', 'Gear_L', 'Gear_R'): return {'kind': 'gleg', 'ax': (1, 0, 0)}
    return 'drop' if n.startswith('GearDoor') else None
for id, f in [(k, f'M14/{k}-near.glb') for k in ('f22', 'f35a', 'f15ex', 'f16c')] + [(k, f'M15/models/{k}-near.glb') for k in ('su27', 'su35', 'mig29', 'j20', 'j10c')]:
    p = Plane(id); p.named = 1; g = G(f'{SRC}/{f}')
    for x in g.j['nodes']: # M14 rests at scale 0
        if x.get('scale', [1])[0] == 0: del x['scale']
    p.add(g, pick); p.write()
