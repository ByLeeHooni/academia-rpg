"""Wet rooms. Local front is +Y. Rebuild bath-*.stl from the matching Forma recipes."""
from math import pi,sin,cos,tau
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def wet_rooms(box,face,models,suite):
    profile,shell,rod,ball,turn=models.profile,models.shell,models.rod,models.ball,suite.turned
    ink,navy,aqua,jade='141526','12364b','75d7cf','176469'
    wine,rose,gold,bronze='852448','f08a9c','ffd27c','a86733'
    oak,wood,ice,milk,steel='9c5131','502222','ebf9fb','fff0cb','879fab'

    def solid(name,c):
        raw=Path(__file__).with_name('bath-'+name+'.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',raw[84:]):
            def point(i):
                x,y,z=(v[i+j]/40 for j in range(3))
                return (x,y,z+.37) if name=='drain' else (x,z,29.95+y)
            face([point(i) for i in (0,3,6)],c,.7+.26*abs(nz)+.14*ny-.1*nx)

    def drain():
        box(0,0,.14,5.23,5.23,.12,ink)
        solid('drain',steel)

    def crest(x,y,z,s):
        # Steam above a shallow bowl.
        for j in (-1,0,1):
            def line(i):return (x+s*(j*3+.48*sin(i*.93)),y,z+s*(.3+i*.67))
            for i in range(7):rod(line(i),line(i+1),.29*s,milk,6)
        for i in range(14):
            def bowl(t):return (x+s*5.24*cos(t*pi/14),y,z-s*(.84+3.1*sin(t*pi/14)))
            rod(bowl(i),bowl(i+1),.35*s,gold,6)
        rod((x-5.18*s,y,z-.88*s),(x+5.18*s,y,z-.88*s),.31*s,aqua)

    def entrance(pink):
        col=wine if pink else jade
        solid('door',wood)
        for k in (-1,1):
            box(0,k*.61,22.55,23.66,.14,29.12,col)
            for u in (-1,1):
                box(u*12.37,k*.88,21.86,.47,.23,30.6,gold)
                box(u*14.33,k*.91,1,.96,.25,57,oak)
                for v in (-1,1):rod((9.8*u,.88*k,38),(0,.88*k,38+10*v),.27,gold)
            for z in (3,21.96,52,57.6):box(0,k*.93,z,26,.24,.52,gold)
            for i in range(7):box(-9+i*3,k*.69,9.78,2.73,.19,5.92,oak)
            crest(0,1.1*k,38,1.07)
            rod((10.58,.8*k,26),(10.58,1.2*k,26),1.28,bronze,12)

    def bath_leaf(mid):
        box(mid,0,.4,15.72,1.64,59.1,wood)
        for k in (-1,1):
            shell(mid,.83*k,35,[(0,13.8,41,.91,bronze),(.22*k,13.3,40.4,.87,gold),
                (.38*k,12.72,39.8,.76,jade)])
            for j in range(5):box(mid-5.2+j*2.6,k*.96,2,2.35,.28,11,oak)
            for z in (1.56,13.1,56.57):box(mid,k, z,15,.34,.49,gold)
            crest(mid,1.34*k,41,.93)

    def stall(pink):
        c=wine if pink else jade
        box(0,0,3,27,1.64,52,c)
        for k in (-1,1):
            for x in (-12.6,12.6):box(x,k*.92,3.3,.54,.29,51.5,bronze)
            for z in (4.44,47.4,53.62):box(0,k*.94,z,25,.29,.43,gold)
            for j in range(9):box(-10.4+j*2.6,.86*k,6,2.36,.14,40,'9f3754' if pink else '226f74')
            rod((9.9,k,27),(9.9,1.57*k,27),1.47,gold,14)
            rod((9.9,1.58*k,27),(9.9,2.48*k,27),.66,ink)
            ball(9.9,2.55*k,27,1.08,.74,1.08,steel)

    def tub_steps():
        profile(0,0,[(.22,14,7,2,ink),(4.9,14,7,2,wood),(5.44,14.4,7,2,oak)])
        for j in range(4):box(0,-4.8+3.2*j,5.44,26,2.96,.57,'bf7642')
        for x in (-13,13):
            rod((x,4,6),(x,4,22),.62,steel)
            rod((x,4,22),(x,-10,22),.62,gold)
            rod((x,-10,22),(x,-10,12.18),.62,steel)
            for y in (4,-10):
                ball(x,y,22,.76,.76,.76,steel)

    def toilet():
        profile(0,-5,[(.18,5.27,5,1.61,steel),(.86,5.53,5.12,1.8,ice),
            (7,4.16,4.6,1.67,ice)])
        profile(0,-8,[(7,6.5,2.48,1,steel),(18.7,6.5,2.48,1,ice),
            (19,6.68,2.69,1,steel),(19.62,6.59,2.64,1,ice)])
        turn(0,-8,[(19.63,1.07,steel),(19.88,.93,navy)],12)
        last=None
        for z,w,d,c in [(.2,4,5,steel),(1,4.48,5.38,ice),(4,4,5,ice),
                (8.7,6.54,8.29,ice),(9.43,6.62,8.35,ice),(9.61,6.68,8.38,navy),
                (10.27,6.53,8.26,jade),(10.45,5,6.15,jade),(9.2,4.87,6,ice),
                (5,3.21,4.4,steel)]:
            row=[(w*cos(i*pi/12),2.4+d*sin(i*pi/12),z) for i in range(24)]
            if last:
                for i in range(24):face([last[i-1],last[i],row[i],row[i-1]],c,.83+.17*sin(i*pi/12))
            last=row
        face(last,aqua)
        rod((15,7,15),(17.4,7,15),.48,steel)
        rod((15,4.9,15),(15,9.1,15),2.04,milk,14)
        box(12.98,7,11.7,.16,4,3.42,ice)

    def basin():
        # Wall-hung vanity with porcelain bowl, mixer and bevelled silver mirror.
        shell(0,2,12,[(0,28,14,1,ink),(13,28,14,1,oak),(13.5,27,13,.92,wood)])
        for x in (-6.8,6.8):
            box(x,15.66,6,13.13,.58,12.4,jade)
            for u in (-2,2):rod((x+u,15.8,15),(x+u,16.27,15),.28,bronze)
            rod((x-2,16.27,15),(x+2,16.27,15),.32,gold)
        profile(0,10,[(18.7,14.4,9,1,bronze),(20,14.4,9,1,milk)])
        turn(0,11,[(20,4,steel),(22,6.98,ice),(23.12,7.19,ice),(23.3,6.72,milk),
            (22.9,6.44,ice),(20.52,2.33,steel),(20.64,1,ink)],24)
        rod((0,3.3,20),(0,3.3,27),.66,steel)
        rod((0,3.3,27),(0,8.33,27),.67,ice)
        rod((0,8.33,27),(0,8.33,25.3),.69,steel)
        for x in (-3,3):turn(x,3.4,[(20,1.16,steel),(21.44,1.13,ice),(21.67,.74,rose if x<0 else aqua)],10)
        shell(0,1.55,43,[(0,24,29,2,ink),(.55,24,29,2,bronze),(1.1,23.6,28.7,2,gold),
            (1.22,22.72,27.91,2,navy),(1.4,21.6,26.6,2,'749aa9')])
        for x,w in [(-10,3.55),(-5.5,.78)]:
            face([(x,3,34),(x+w,3,34),(x+w+11,3,54),(x+11,3,54)],'a3c1cc')
        box(0,3,58,23,4,2,navy)
        rod((-10,4,58),(10,4,58),.76,milk)

    def shower_set():
        rod((0,3,22),(0,3,54),.45,steel)
        rod((0,3,54),(0,13,54),.59,ice)
        turn(0,13,[(51,3.32,navy),(51.68,3.42,gold),(53,1.07,steel),(54.4,.6,steel)],16)
        for i in range(8):
            x,y=2.53*cos(pi*i/4),13+2.53*sin(pi*i/4)
            rod((x,y,50.83),(x,y,51),.15,ice,5)
        rod((-5,3,22),(5,3,22),.92,steel)
        for x in (-4,4):
            rod((x,1,22),(x,4.8,22),1.43,steel)
            rod((x,4.82,22),(x,5.12,22),1,rose if x<0 else aqua)
        box(10,3.87,29,10,6.22,.75,bronze)
        for x,c in [(8,jade),(12,rose)]:
            turn(x,4,[(29.76,1.45,c),(34,1.44,c),(34.6,.65,milk),(35.5,.71,ink)],9)
        for j in range(10):
            box(0,6+j*3.1,.35,32,2.91,.5,oak if j%2 else 'b87443')

    def lockers(pink):
        c=wine if pink else jade
        box(0,0,.22,81,13.8,57,ink)
        for i in range(5):
            x=(i-2)*16
            shell(x,6.96,29,[(0,15.66,53,1.1,bronze),(.61,15.39,52.52,1,c)])
            for z in (6,46):
                for j in range(3):box(x,7.68,z+j*1.32,8,.24,.58,ink)
            box(x,7.79,39,6,.42,3.51,gold)
            box(x,8.06,39.36,5.23,.15,2.83,milk)
            box(x+5,7.89,23,2,.72,8,navy)
            for z in (24,28):rod((x+5,8, z),(x+5,8.87,z),.4,steel)
            rod((x+5,8.87,24),(x+5,8.87,28),.43,steel)
            rod((x+5,8,29.7),(x+5,8.56,29.7),.76,gold)
        box(0,0,57.25,82,15,1.27,bronze)

    def tub_fitting():
        # Tub rim carries the mixer and the two ceramic valve caps.
        for k in (-1,1):
            x=4.26*k
            turn(x,0,[(0,1.61,bronze),(.32,1.59,gold),(.43,1.2,steel),(1.89,.94,ice),
                      (2,1.44,gold),(2.63,1.45,steel),(2.75,1.12,aqua if k<0 else rose)],16)
            rod((x-1.88,0,2.22),(x+1.88,0,2.22),.34,ice)
        turn(0,0,[(0,1.86,bronze),(.31,1.73,gold),(.76,1.29,ink),(1,.86,steel),
                  (5,.86,ice),(5.33,.85,gold)],20)
        for j in range(14):
            def pt(i):return (0,3.43*(1-cos(i*pi/14)),5.24+3.43*sin(i*pi/14))
            rod(pt(j),pt(j+1),.75,steel,12)
            ball(*pt(j),.751,.751,.751,ice,10)
        turn(0,6.86,[(3.91,.94,navy),(4.22,.96,gold),(5.34,.78,ice)],16)

    def slatted_bench():
        for x in (-24,24):
            for y in (-4,4):turn(x,y,[(.27,1.38,navy),(1.33,1.27,bronze),(10.2,.88,ink)],8)
            box(x,0,9.7,2,12,1.1,steel)
        for j in range(4):
            profile(0,-4.8+3.2*j,[(10.7,30,1.45,.57,wood),(11.8,30,1.45,.57,oak),(12.12,29.78,1.29,.46,'c77b44')])

    return SimpleNamespace(**locals())
