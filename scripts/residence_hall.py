"""Rotunda and exit vestibule. +Y is the public face. One unit is 40 mm."""
from math import sin,cos,tau,pi
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def rotunda(box,face,models,suite):
    rod,shell,turn=models.rod,models.shell,suite.turned
    iron,ink,gun,steel='37354a','121222','555673','9da5b7'
    gold,bronze,ivory='ffcf67','9c542b','fff4d2'
    crimson,wine,hot,cyan='b11e41','601734','ff3552','69f4fd'

    def solid(kind,y,z,col):
        raw=Path(__file__).with_name('hall-'+kind+'.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',raw[84:]):
            face([(v[i]/40,y+v[i+2]/40,z+v[i+1]/40) for i in (0,3,6)],col,
                 .76+.22*abs(nz)+.14*ny-.1*nx)

    def exit_leaf():
        solid('door',0,29.95,iron)
        for k in (-1,1):
            box(0,k*.615,8.02,34.53,.13,29.54,wine)
            for x in (-19.9,19.9):
                box(x,.95*k,1,1.67,.28,57.6,gun)
                for z in (3,13,38,55):rod((x,k,z),(x,k*1.27,z),.42,steel)
            for h in (3,6,39.4,50.3,55.7):
                box(0,k*.96,h,37,.35,.52,bronze)
            for j in range(-4,5):
                face([(j*3.39+x,.75*k,z) for x,z in [(-1.91,9),(0,9),(2.1,13),(.2,13)]],gold)
            for x in (-14.76,14.76):box(x,k,42.58,1,.44,6.36,steel)
            for z in (41.66,48.93):box(0,k,z,30.45,.52,.91,steel)
            for x in (-9,-4.5,0,4.5,9):rod((x,k,42.51),(x,k,49),.28,gun)
            for h in (15,34.65):
                box(0,k*.75,h,30,.12,.29,bronze)
            for x in (-15,15):
                box(x,k*.75,15,.29,.12,19.65,bronze)
                for z in (15,34.65):rod((x,k*.74,z),(x,k*.9,z),.53,gold,6)
            # An inset, high contrast egress arrow.
            face([(x,.74*k,z) for x,z in [(-2,18),(2,18),(2,26),(7,26),(0,33),(-7,26),(-2,26)]],ivory)

    def rib():
        shell(0,0,41,[(0,21,81,2,ink),(3,21,81,2,gun),(4,19,79,1.8,iron)])
        for u in (-8,8):
            box(u,4.21,4,1.1,.55,74,bronze)
            for z in range(7,79,13):rod((u,4.3,z),(u,5,z),.69,steel,6)
        for z in (9,65):
            for j in range(4):
                box(0,4.31,z+j*2.1,12,.72,1.31,ink)
                box(0,4.77,z+j*2.1+.78,12,.31,.53,gun)
        for h in (23,52):
            shell(0,4.12,h,[(0,18,8,1,ink),(1,18,8,.81,gun),(1.38,16,6,.8,iron)])
            for j in range(-2,3):
                face([(j*2.68+x,5.62,h+z) for x,z in [(-1.94,-2),(-.45,-2),(1.74,2),(.25,2)]],gold)

    def vault():
        shell(0,0,41,[(0,133,82,2,ink),(3.4,133,82,2,gun),(4,131,81,2,iron)])
        rod((0,4,40),(0,5.4,40),37.8,ink,64)
        rod((0,5.4,40),(0,6.2,40),35.36,gun,64)
        solid('bezel',7.32,40,steel)
        rod((0,6.2,40),(0,6.86,40),28.35,ink,64)
        # Radial shutter plates with a machined lip at each joint.
        for i in range(12):
            def p(v,r,d):
                a=(i+v)*tau/12
                return (r*cos(a),d,40+r*sin(a))
            for j in range(4):
                a,b=.016+j*.242,.016+(j+1)*.242
                face([p(a-.5,9,7),p(b-.5,9,7),p(b,28,7),p(a,28,7)],gun if i%2 else iron)
            rod(p(-.48,9,7.14),p(.016,28,7.14),.26,steel,6)
            for j in (-.14,.14):rod(p(.5+j,36.37,5.38),p(.5+j,36.37,6.12),.67,steel,6)
            if i%3:
                for a,b,d,c in [(23,36,8.38,ink),(23.8,35.6,9,gun),(24,28,9.4,iron)]:
                    rod(p(0,a,d),p(0,b,d),3.14 if c==ink else 2.67,c,8)
                rod(p(0,28.1,9),p(0,29.14,9),2.72,cyan,8)
        for r,d,c in [(11,8.25,ink),(10.1,9.3,bronze),(9.39,9.66,gold),(8.77,10,iron)]:
            rod((0,7,40),(0,d,40),r,c,32)
        for k in (-1,1):
            rod((k*35,7,40),(k*51,7,40),3.43,steel,12)
            rod((k*12,7,40),(k*27,7,40),2.53,ink,12)
            for j in range(4):
                x=(15+j*3)*k
                box(x,9.58,38.33,1.16,.43,3.34,cyan)
            for z in (9,71):
                for j in range(3):box(39*k,4.4,z+j*1.4,14,.84,.72,gun)
        for j in range(8):
            a=j*tau/8
            face([(r*cos(t+a),10.1,40+r*sin(t+a)) for r,t in [(1,0),(4,.29),(8 if j%2==0 else 6,0),(4,-.29)]],gold)
        for k in (-1,1):
            rod((k*42,4,58),(k*42,6.12,58),3.06,ink,16)
            rod((k*42,6.12,58),(k*42,6.68,58),2.52,hot,16)

    def keypad():
        shell(0,0,33,[(0,12,19,1.6,ink),(2,12,19,1.6,steel),(2.4,11,18,1.45,iron)])
        box(0,2.59,36,9.4,.42,4,ink)
        box(0,2.87,37.5,6,.24,.78,hot)
        for i in range(12):
            box((i%3-1)*2.64,2.72,26+(i//3)*2.41,2.16,.71,1.92,hot if i==2 else steel)

    def marquee():
        # The sign housing is suspended from the ceiling on each side.
        for x in (-21,21):rod((x,0,73),(x,0,83),.91,bronze,8)
        shell(0,0,68,[(-2.1,52.3,14.6,2.3,ink),(.57,52.3,14.6,2.3,bronze),
                      (.89,51.6,14,2,gold),(1.26,51,13.26,2,ink)])
        for k in (-1,1):
            face([(k*x,1.37,z) for x,z in [(18,62.37),(23.6,62.37),(25.14,64),(25.14,72),
                                          (23.46,73.57),(20,73.57)]],crimson)
            face([(k*x,1.48,z) for x,z in [(20.33,68),(22.02,65),(23.82,68),(22.02,71)]],ivory)
        box(0,0,60.09,42,3,.75,gold)

    def crown():
        turn(0,0,[(63,2,bronze),(65,5,ivory),(66,6,gold),(67,21,wine),
                   (68,24,bronze),(69,24,gold),(73,25,ivory),(74,26,bronze),
                   (75,26,gold),(79,36,wine),(80,38,gold),(82.9,39,ink)],48)
        for j in range(24):
            a=tau*(j+.92)/24
            def pt(r,z):return (r*cos(a),r*sin(a),z)
            rod(pt(6,66.1),pt(24,68),.44,gold,6)
            rod(pt(24,68),pt(26,75),.53,bronze,6)
            rod(pt(26,75),pt(37,80),.56,gold,6)
            if j%2:continue
            rod(pt(20,67),pt(20,65.78),.18,gold,5)
            rod(pt(20,65.78),pt(20,64.48),.18,ivory,6,1.32)
            rod(pt(20,64.48),pt(20,61.94),1.32,crimson,6,.09)

    return SimpleNamespace(**locals())
