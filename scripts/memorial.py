"""blender -b --factory-startup -P scripts/memorial.py -- Pedestal.blend"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from court_geometry import *

black=surface("Satin","16141e",.1,.48)
ink=surface("Vermilion","bc0718",.08,.56,.2)
for i,(w,z,m) in enumerate([(.34,.018,stone),(.33,.04,gold),(.309,.055,wood),(.27,.072,bronze),(.23,.086,stone)]):
    box(m,0,0,z,w,w*.69,.036 if not i else .017,b=.006)
lathe(bronze,0,0,0,[(.094,.1),(.109,.08),(.119,.06),(.146,.038),(.177,.028),(.698,.023),(.734,.042),(.754,.055)],32)
for i in range(12):
    a=tau*i/12
    tube(gold,[at(a,.028,.18),at(a,.023,.697)],.002)
for z,w in [(.108,.08),(.151,.044),(.177,.034),(.68,.029),(.713,.038),(.732,.055)]:
    lathe(gold,0,0,z,[(-.009,w*.8),(-.003,w),(.004,w),(.008,w*.84)],24)
# Portrait opening 0.36 square, facing -Y. Insert at depth .024 in Three.
c=.948
box(stone,0,0,c,.444,.035,.444,b=.009)
box(ivory,0,.018,c,.367,.006,.367)
for s in [-1,1]:
    for m,d,w,y in [(bronze,.204,.044,.026),(stone,.201,.031,.035),(trim,.181,.006,.042),(gold,.219,.009,.043)]:
        box(m,0,y,c+s*d,.44,.014,w,b=.003)
        box(m,0,y,c,w,.014,.44-2*w,s*d,b=.003)
    for t in [-1,1]:
        def corner(x,y,r=.054): return at(0,r,c+t*y,s*x)
        tube(gold,[corner(.119,.211),corner(.154,.195),corner(.188,.198),corner(.198,.188),corner(.195,.154),corner(.211,.119)],.005)
        tube(trim,[corner(.193,.211),corner(.21,.194),corner(.229,.211),corner(.21,.228)],.006,8,True)
        box(ruby,0,.055,c+t*.211,.019,.014,.019,s*.21)
    # Tapered diagonal paint with a dry, broken edge
    for t in [-1,1]:
        grid(ink,[[at(0,.029+s*.0003,c+t*u,s*t*(u+j*(.001+.09*u*(.84+.16*sin(i*17))))) for j in [-1,1]] for i in range(36) for u in [i*.005]])
    grid(black,[[at(0,.072,c+.23-u*.155+j*.016,s*(.018+.19*u+j*.011)) for j in [-1,1]] for u in [0,.3,.7,1]])
    grid(black,[[at(0,.074+.021*sin(pi*u),c+.213+j*(.012+.022*u),s*(.01+.085*u)) for j in [-1,1]] for u in [0,.32,.67,1]])
lathe(gold,0,0,1.167,[(0,.044),(.014,.044),(.041,.001)],8,smooth=False)
box(black,0,.09,c+.213,.048,.034,.044,b=.01)
box(trim,0,.108,c+.213,.014,.01,.014)
export_model("memorial.glb")
bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[-1]).resolve()),compress=True)
