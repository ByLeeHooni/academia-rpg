"""Larder, in plan units. Pipe scripts through forma-3d eval --strict --out <name>.stl."""
from math import pi,cos,sin
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def larder(face,box,models,suite):
    rod,ball,shell,turn=models.rod,models.ball,models.shell,suite.turned
    ink,iron,teal='231726','23333a','1e6766'
    wine,oak,walnut='842635','b56730','57281b'
    brass,gold,milk='b57434','ffd378','fff0cb'

    def forma(part,y,z,c):
        data=Path(__file__).with_name('pantry-'+part+'.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(v[i]/40,y+v[i+2]/40,z+v[i+1]/40) for i in (0,3,6)],
                 c,.66+.32*abs(nz)+.23*ny-.12*nx)

    def pantry_door():
        forma('leaf',0,29.95,walnut)
        for k in (-1,1):
            for u in (-1,1):
                box(14*u,.93*k,.55,2.61,.27,58.7,oak)
                box(12.72*u,1.09*k,1,.24,.18,57,gold)
                for z in (4,55):
                    rod((14*u,k,z),(14*u,1.24*k,z),.37,brass,8)
            for z in (2,20,32,57):
                box(0,.94*k,z,25.3,.32,1.18,oak)
                box(0,1.13*k,z+.16,25.3,.16,.22,gold)
            for z in (8.45,10.65,12.85,15.05,17.25):
                box(0,1.18*k,z+.53,16.6,.8,.42,brass)
                box(0,1.61*k,z+.28,16.65,.18,.48,gold)
            for u in (-1,1):box(8.65*u,k,6.4,.79,.43,12.5,iron)
            for w,h,d,c in [(23,22,.86,brass),(22,21,1.05,ink),(20.8,19.8,1.24,teal)]:
                shell(0,k*d,45,[(0,w,h,2,c),(.16*k,w-.15,h-.15,2,c)])
            # Wheat sheaf in a bevelled enamel lozenge.
            for u in (-1,1):
                for v in (-1,1):
                    rod((8.7*u,k*1.57,45),(0,k*1.57,45+8.78*v),.19,gold)
                for j in range(4):
                    rod((0,k*1.67,42+j*1.76),(u*(3.41-.45*j),k*1.67,44.17+j*1.76),.72,gold,8,.13)
            rod((0,k*1.67,39),(0,k*1.67,51),.27,milk)
            for j in range(5):
                box(-8+j*3.45,.96*k,22,3.23,.24,9.65,oak if j%2 else '9c4926')

    def rack():
        for x in (-28,28):
            for y in (-9,9):
                box(x,y,.2,1.6,1.6,62,iron)
                for z in (.25,59.9):box(x,y,z,2.1,2.1,2,brass)
            for z in (8,36):rod((x,-9,z),(x,9,z+15),.58,iron)
        for k in (-1,1):rod((k*27,-9.4,4),(-k*27,-9.4,59),.45,brass)
        for z in (3,17,31,45,59):
            box(0,0,z-1.45,58.6,20,1.45,oak)
            box(0,10.14,z-1.44,58.4,.38,1.37,walnut)
            box(0,10.36,z-.51,58,.19,.26,gold)
            if z<59:
                for x in (-19,0,19):
                    box(x,10.47,z-1.54,6,.24,1.42,brass)
                    box(x,10.63,z-1.25,4.95,.15,.85,milk)
                    box(x,10.74,z-1,2.75,.07,.22,ink)
        box(0,9,59,57,2.32,2,teal)
        box(0,10.24,60.55,56,.26,.41,gold)

    def vent_bin():
        forma('bin',7.55,4.2,teal)
        box(0,0,.14,18,14.5,.54,iron)
        box(0,-7,0,18,.65,8,teal)
        for k in (-1,1):box(8.76*k,0,.11,.65,14.5,8,teal)
        box(0,7.62,8.28,18.49,1,.39,gold)
        for x in (-5,0,5):
            for y in (-3,2):ball(x,y,5+.59*cos(y*x),2.54,2.45,2.49,'fca332' if x else 'd02c26',9)

    def tins():
        for j in range(3):
            x=(j-1)*5.92
            c=(wine,teal,'ce5425')[j]
            turn(x,3.2,[(0,2.63,iron),(.41,2.69,gold),(.57,2.62,c),
                (6.6,2.62,c),(6.87,2.72,gold),(7.02,2.48,iron)],12)
            ball(x,5.78,3.51,1.7,.16,1.93,milk,8)
            ball(x,5.97,3.51,.88,.12,1.07,c,8)

    def sack():
        for i in (-1,1):
            x=i*4.21
            turn(x,1,[(.02,3.35,walnut),(.8,4.18,'cc9a59'),(4,4.32,'f7d598'),
                (8,3.61,milk),(9.46,1.2,'d7a567'),(10,1.24,wine),(11.46,2.36,'f0ca83')],12)
            for z in (2,6.4):turn(x,1,[(z,4.34 if z==2 else 3.97,wine),(z+.33,4.33 if z==2 else 3.94,wine)],12)
            ball(x,5.23,4.17,1.26,.26,1.64,teal,8)

    def preserve():
        for i in (-1,1):
            x=i*4.14
            turn(x,2,[(0,3,ink),(.65,3.63,teal),(7.51,3.63,wine if i>0 else '547729'),
                (8.44,2.64,teal),(9,2.76,iron),(9.17,3.1,gold),(10.11,3.11,brass)],14)
            shell(x,5.58,4.2,[(0,4.4,4,.51,brass),(.23,4.1,3.72,.48,milk)])
            for j in range(3):box(x,5.87,3.35+.67*j,2.8-j*.39,.12,.29,walnut)

    def counter():
        for x in (-28,28):
            for y in (-9,9):
                turn(x,y,[(.22,1.56,ink),(1.64,1.57,brass),(3,1.12,walnut),
                    (16,1.84,oak),(17,2,brass),(19,2,walnut)],10)
        box(0,0,4.14,56,19,1.18,walnut)
        box(0,0,17,59,20,2.62,teal)
        models.profile(0,0,[(19.54,32,12,1.8,walnut),(20,32.5,12.5,2,brass),
            (21.4,32.5,12.5,2,oak),(21.78,32.1,12,2,'efa963')])

    def hanging():
        turn(0,0,[(58,4.8,milk),(59,8,milk),(59.7,8.35,gold),(60.34,8.1,teal),
            (64.6,3.17,teal),(65,2.9,brass),(67,1.93,iron),(68,1.65,gold),
            (68.2,.37,ink),(81,.37,ink),(81.44,2.32,brass),(82.76,2.4,iron)],24)

    return SimpleNamespace(**locals())
