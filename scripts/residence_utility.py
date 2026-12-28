"""Utility room and tribunal vestibule. +Y faces the aisle. 40 mm per unit."""
from math import cos,sin,pi,tau
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def utility(box,face,models,suite):
    shell,rod,turn=models.shell,models.rod,suite.turned
    ink,iron,steel='17162a','363749','afbdc8'
    red,wine,gold,brass='bf2142','671536','ffdb84','b17439'
    mint,sea,milk,wood='7bc8bc','175c68','fff1d0','bc7842'

    def leaf(part,x,c):
        data=Path(__file__).with_name(part+'-door.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(x+v[i]/40,v[i+2]/40,29.95+v[i+1]/40) for i in (0,3,6)],
                 c,.76+.21*abs(nz)+.12*ny-.08*nx)

    def service_leaf():
        leaf('utility',0,sea)
        for k in (-1,1):
            box(0,.64*k,38.5,22.15,.14,6.88,milk)
            for x in (-13.7,13.7):
                box(x,.92*k,1,1,.27,57.8,steel)
            for z in (3.3,17.3,35.1,48.5,55):
                box(0,.92*k,z,26,.29,.49,gold)
            for j in range(4):
                box(0,1*k,9.85+2.05*j,20.56,.7,.42,steel)
            for u in (-6.8,0,6.8):
                # Three droplets in the enamel insert.
                face([(u+a,.78*k,41.4+b) for a,b in [(0,3),(1.41,0),(1.1,-1.1),(0,-1.6),(-1.1,-1.1),(-1.41,0)]],sea)

    def court_leaf(x):
        leaf('lift',x,ink)
        for k in (-1,1):
            box(x,.61*k,11.7,18.24,.12,41,wine)
            for u in (-1,1):
                box(x+u*10.32,.93*k,1.2,.8,.31,57,brass)
                box(x+u*8.57,.76*k,12.2,.24,.16,40,gold)
            for z in (2,6,9,54,57):box(x,.94*k,z,20.6,.31,.54,brass)
            for z in (17,49):
                face([(x+a,.8*k,z+b) for a,b in [(0,-2),(1.2,0),(0,2),(-1.2,0)]],gold)
            # Sunburst around a pair of scales.
            for j in range(24):
                def p(i,r,d):
                    t=i*tau/24
                    return (x+r*cos(t),d*k,35+r*sin(t))
                face([p(j,6.2,.78),p(j+1,6.2,.78),p(j+1,6.65,.78),p(j,6.65,.78)],gold)
                if j%2==0:face([p(j-.53,6.8,.8),p(j+.53,6.8,.8),p(j,8,.8)],brass)
            rod((x,.87*k,31),(x,.87*k,39),.29,gold)
            rod((x-4,.89*k,37.5),(x+4,.89*k,37.5),.26,gold)
            for u in (-3,3):
                for v in (-1.63,1.63):rod((x+u,.89*k,37.5),(x+u+v,.89*k,34),.12,gold,5)
                face([(x+u+a,.95*k,34+b) for a,b in [(-1.97,0),(1.97,0),(.95,-1.15),(-.95,-1.15)]],gold)
            box(x,.94*k,30.7,4,.29,.57,gold)

    def bucket(color):
        turn(0,0,[(0,4.06,iron),(.63,4.27,color),(8.3,5.63,color),
                  (8.52,5.98,ink),(9.14,5.99,color),(9.14,5.3,color),
                  (8.71,5.23,iron),(.73,3.81,iron)],18)
        for k in (-1,1):rod((k*5,0,7.58),(k*6.2,0,7.58),.74,steel,10)
        def arc(i):
            a=i*pi/16
            return (6.12*cos(a),5.08*sin(a),7.58+4.43*sin(a))
        for j in range(16):rod(arc(j),arc(j+1),.39 if 5<j<10 else .18,ink if 5<j<10 else steel,6)

    def brush(mode):
        c=[red,sea,brass][mode]
        rod((0,0,4),(0,0,45),.57,wood,9)
        for z in (5,42):rod((0,0,z),(0,0,z+4.11),.78,c,9)
        if mode==2:
            for i in range(15):
                a=i*tau/15
                rod((cos(a),sin(a),6.4),(3.53*cos(a),3.53*sin(a),.57+.17*sin(i)),.68,milk,6)
            turn(0,0,[(5.51,2.08,sea),(6.53,2.01,mint),(8,.84,sea)],12)
        else:
            shell(0,0,4.6,[(-1.7,15,2.41,.54,c),(1.5,15,2.41,.52,c),(1.78,14.6,2,.44,steel)])
            if mode==0:
                for j in range(-9,10):
                    rod((j*.71,0,3.5),(j*.83,0,.32+.12*cos(j)),.49,wood if j%3 else brass,6)
            else:
                box(0,0,2.6,14.8,1.27,1,iron)
                box(0,0,1.08,14.81,.41,1.52,mint)

    def spray(c):
        turn(0,0,[(0,1.47,ink),(.36,1.72,c),(1.1,1.78,c),(1.15,1.81,milk),
                  (4.03,1.81,milk),(4.07,1.79,c),(5.2,1.69,c),(6.33,.89,c),
                  (7.8,.77,c),(8.49,.91,iron)],12)
        shell(0,0,9.06,[(-.75,4.11,1.3,.23,milk),(.75,4.11,1.3,.23,milk)])
        box(2.19,0,8.64,.48,1.22,.91,c)
        rod((1,0,8.68),(1.63,0,7),.23,iron)
        box(0,1.82,2.39,1.7,.13,.64,c)

    def caution():
        for k in (-1,1):
            for a,b in [(0,2),(4,14),(14,18)]:
                face([(u, k*(6.2-.32*h),h) for u,h in [(-6,a+.23),(6,a+.23),(6,b+.23),(-6,b+.23)]],'ffbc22')
            for x in (-5.59,5.59):rod((x,6.2*k,.26),(x,.44*k,18.3),.55,brass)
            def icon(x,z):return (x,k*(6.52-.32*z),z)
            face([icon(-4.27,5.4),icon(4.27,5.4),icon(0,13.31)],ink)
            for z,h in [(8.14,2.7),(6.49,.91)]:
                face([(u,k*(6.63-.32*t),t) for u,t in [(-.46,z),(.46,z),(.46,z+h),(-.46,z+h)]],milk)
        rod((-6,0,18.35),(6,0,18.35),.87,iron)

    return SimpleNamespace(**locals())
