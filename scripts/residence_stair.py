"""Residential switchback staircase. One plan unit is 40 mm."""
from math import sin,cos,pi,tau
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def stairway(box,face,models,suite):
    rod,shell,turn=models.rod,models.shell,suite.turned
    bronze,gold,cream='ac6236','ffca68','fff3c1'
    iron,ink,steel='353049','141222','8689a1'
    wine,scarlet,wood='771638','bf314d','703333'

    def gate(x):
        data=Path(__file__).with_name('stair-gate.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(x+v[i]/40,v[i+2]/40,29.95+v[i+1]/40) for i in (0,3,6)],
                 iron,.82+.13*abs(nz)+.13*ny-.1*nx)
        for j in range(-3,4):
            u=x+j*3.95
            rod((u,0,14.6),(u,0,54.8),.54,ink,8)
            for h in (18,47):
                turn(u,0,[(h,.64,bronze),(h+.4,.88,gold),(h+1.3,.69,bronze)],8)
        for k in (-1,1):
            for h in (2,12.6,15,53.8,57.3):box(x,.91*k,h,30,.32,.53,bronze)
            for u in (-14.51,14.51):box(x+u,.88*k,1,.27,.3,57,gold)
            box(x,.61*k,4.63,24.54,.17,6.32,wine)
            for j in range(-2,3):
                face([(x+4.4*j+a,.78*k,z) for a,z in [(-1.9,5.4),(-.2,5.4),(2,10),(.31,10)]],gold)
            for j in range(-1,2):
                for side in (-1,1):
                    a=x+8*j
                    rod((a,k*.74,22),(a+side*4,k*.74,33),.33,bronze,6)
                    rod((a+side*4,k*.74,33),(a,k*.74,44),.33,bronze,6)
                rod((a,.74*k,33),(a,1.18*k,33),.97,gold,8)
            for h in (21.61,43.74):box(x,.76*k,h,28,.69,.64,iron)
            u=x-10.9*(1 if x>0 else -1)
            shell(u,.7*k,32,[(0,4.8,10,.68,ink),(.57*k,4.44,9.63,.55,gold),(.7*k,4,9.12,.42,wine)])
            for h in (29,35):rod((u,k,h),(u,2.6*k,h),.46,bronze)
            rod((u,2.6*k,29),(u,2.6*k,35),.49,gold)

    def tread():
        box(0,0,0,90,10,4.15,wood)
        box(0,-4.77,3.24,90,1.22,.91,bronze)
        box(0,.02,4.15,90,9.96,.14,'c29878')
        for x in (-38,38):box(x,-4.96,1.13,5,.22,.69,cream)
        # Wrap the runner over the nosing, down to the previous step.
        box(0,0,4.29,59,10,.14,wine)
        box(0,-5.25,.24,59,.41,4.19,wine)
        for k in (-1,1):
            for x,w,c in [(28.4,1.38,scarlet),(26.9,.61,gold),(24.8,.29,bronze)]:
                box(k*x,0,4.43,w,10,.066,c)
                box(k*x,-5.5,.26,w,.17,4.23,c)
        rod((-30,-5.83,.87),(30,-5.83,.87),.31,bronze,8)

    def finial():
        turn(0,0,[(0,2.38,ink),(2.2,2.38,wood),(2.9,2.1,gold),(4,1.57,bronze),
                  (20,1.54,wood),(21,2.14,gold),(22,2,iron),(23,1.63,gold),
                  (24,1.28,bronze),(26,2.02,scarlet),(29,.16,gold)],10)

    def baluster():
        turn(0,0,[(0,.95,iron),(1.1,.95,bronze),(2,.61,gold),(9,.5,iron),(11,1.42,bronze),
                  (13,.5,iron),(20,.6,iron),(21,.92,gold),(22,.92,bronze)],8)

    def sconcelight():
        shell(0,0,0,[(0,8,23,1.9,iron),(1,8,22,1.6,bronze),(1.4,6,20,1.3,wine)])
        for z in (-7,7):rod((0,1,z),(0,4,z),1.26,gold)
        turn(0,4,[(-9,.82,ink),(-7,2.64,bronze),(-6,2.52,gold),
                  (6,2.52,cream),(7,2.65,bronze),(9,.88,gold)],12)
        for x in (-1.69,1.69):rod((x,5.84,-6),(x,5.84,6),.19,iron,5)

    def landing_art():
        # Wall mosaic: fragmented rays around a dark eclipse.
        shell(0,0,0,[(0,113,69,4,ink),(.57,112,68,4,gold),(1,110,66,4,wine)])
        for j in range(40):
            def pt(i,r):
                a=i*tau/40
                return (r*1.73*cos(a),1.15,r*sin(a))
            face([pt(j,10),pt(j+.24,29 if j%2 else 23),pt(j+.94,10)],
                [bronze,scarlet,gold,scarlet][j%4])
        for y,r,c in [(1.42,18.5,ink),(1.78,17.62,gold),(2.04,16.71,iron)]:
            rod((0,1,0),(0,y,0),r,c,48)

    return SimpleNamespace(**locals())
