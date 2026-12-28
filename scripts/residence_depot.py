"""School equipment store. Positive Y faces the aisle, each unit is 40 mm."""
from math import sin,cos,tau,pi
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def depot(box,face,models,suite):
    rod,shell,profile,turn=models.rod,models.shell,models.profile,suite.turned
    iron,edge,steel,brass='202038','373956','a2b5c1','e5a04f'
    red,teal,orange,ivory='b61f46','146469','f5782e','fff0cd'
    pine,kraft='91452b','cf9059'

    def depot_door():
        data=Path(__file__).with_name('depot-door.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(v[i]/40,v[i+2]/40,29.95+v[i+1]/40) for i in (0,3,6)],
                 teal,.76+.22*abs(nz)+.13*ny-.08*nx)
        for k in (-1,1):
            for z in (39.7,42.05,44.4,46.75,49.1):
                box(0,k*1.01,z+.46,19.72,.58,.43,steel)
            for x in (-13.69,13.69):
                box(x,k*.94,1.43,.73,.32,56.9,edge)
                for z in (3,13,34,53,57):rod((x,k,z),(x,k*1.23,z),.34,steel,8)
            box(0,k*.64,10.9,23,.12,21.94,edge)
            for u in (-1,1):
                for j in range(3):
                    x,z=u*(2.2+3*j),17.3
                    face([(x+u*a,k*.77,z+b) for a,b in [(0,0),(1.6,0),(-.5,3.7),(-2.1,3.7)]],brass)
            box(0,k*.94,1.64,25,.29,6.41,steel)
            for z in (2,7.41,35,54):box(0,k*1.11,z,25,.18,.37,iron)

    def bay(rail):
        for x in (-32,32):
            for y in (-10,10):
                box(x,y,.24,1.9,2,59,edge)
                box(x,y,.18,2.7,2.72,1.47,steel)
                for z in range(6,57,5):box(x,y+1.05,z,.66,.14,1.31,iron)
            for z in (2,31):rod((x,-10,z),(x,10,z+25),.55,steel)
            rod((x,10,2),(x,-10,56),.42,steel)
        for u in (-1,1):rod((-31*u,-10.3+u*.53,4),(31*u,-10.3+u*.53,57),.49,steel)
        for h in ([3,17,54] if rail else [3,20,37,54]):
            box(0,0,h-1.32,63.4,20,1.32,pine)
            box(0,10.23,h-1.32,63.6,.63,1.26,orange)
            box(0,10.64,h-.51,63.5,.24,.36,brass)
        if rail:rod((-32,1,50),(32,1,50),.57,steel)
        shell(0,10,57,[(0,65,6.7,.77,iron),(1.26,65,6.7,.77,brass),
                        (1.66,64.31,6,.78,teal if rail else iron)])
        for x in (-29,29):rod((x,11.61,57),(x,12,57),.72,steel)

    def blazer(color):
        # A real hanger, sculpted shoulders and flared, piped school jacket.
        for j in range(10):
            def hook(t):
                a=-.37+t*.402
                return (1.06*cos(a),0,1.06*sin(a))
            rod(hook(j),hook(j+1),.18,brass,6)
        rod((-1,0,-.48),(0,0,-3.73),.19,brass)
        for k in (-1,1):rod((0,0,-3.7),(7.1*k,0,-6.3),.38,pine)
        # Taper the waist, round the shoulders and carry folds into the hem.
        last=None
        for z,w,d in [(-26.74,5.65,1.63),(-26.53,6.33,1.88),(-25.8,6.37,1.86),
                      (-21,5.99,1.77),(-17.3,5.62,1.65),(-13,6.04,1.75),
                      (-9,6.59,1.79),(-6.57,6.26,1.69),(-5.36,3.79,1.39),(-4.9,2.37,1.11)]:
            level=max(0,(-z-16)/10)
            row=[]
            for i in range(24):
                t=i*pi/12
                u=cos(t)
                depth=d*sin(t)*(1+.19*level*cos(9*t))
                row.append((w*u,depth,z+.22*level*sin(7*t)))
            if last:
                for i in range(24):
                    def shade(j):
                        t=j*pi/12
                        return .74+.2*sin(t)+.22*level*cos(9*t)
                    a,b=shade(i-1),shade(i)
                    face([last[i-1],last[i],row[i],row[i-1]],color,[a,b,b,a])
            else:face(row,iron)
            last=row
        face(row,iron)
        for k in (-1,1):
            models.ball(5.54*k,0,-7.51,1.63,1.58,1.72,color,12)
            rod((5.54*k,0,-7.34),(7.91*k,.1,-23.4),1.68,color,12,1.28)
            for z in (-21.34,-22.31):
                rod((7.54*k,1.23,z),(7.54*k,1.5,z),.18,brass)
            rod((k*4.98,.81,-26.29),(k*.15,1.89,-26.37),.075,brass)
            rod((k*3.74,1.6,-5.39),(k*.18,2.16,-7.11),.44,ivory,8,.11)
            rod((7.97*k,.1,-23.4),(8.05*k,.1,-24.2),1.32,brass,12)
            face([(k*x,1.87,z) for x,z in [(0,-5.1),(3.9,-5.1),(0,-13.4)]],ivory)
            face([(k*x,1.98,z) for x,z in [(3.82,-5.1),(5.33,-8.3),(2.7,-9),
                  (3.47,-10.27),(0,-15)]],edge)
            rod((k*3.68,2,-5.21),(0,2,-14.76),.12,brass,6)
            box(k*3.59,1.23,-20,3.7,1.09,.46,color)
            box(k*3.59,1.79,-20,3.7,.11,.12,brass)
        face([(x,2.07,z) for x,z in [(0,-5.9),(.93,-8),(0,-13),(-.93,-8)]],red)
        for z in (-16,-19,-22):rod((0,1.77,z),(0,2.19,z),.38,brass)
        box(-3.72,1.53,-14.87,2.2,.96,2.6,color)
        box(-3.72,2,-14.87,2.2,.09,2.6,brass)
        box(-3.72,2.07,-14.53,1.63,.15,1.95,red)

    def parcel(tone):
        shell(0,0,6.1,[(-7,17.8,12.2,.36,pine),(6.82,17.8,12.2,.36,tone),(7,17.46,12,.3,tone)])
        box(-1.2,0,12.22,2.43,13.86,.06,ivory)
        box(-1.2,7.06,8.13,2.43,.14,4.13,ivory)
        box(4,7.09,4,6,.18,4.12,ivory)
        for j in range(8):box(2+j*.55,7.22,4.81,.14+.1*(j%3),.12,1.42,iron)
        for x in (-7,-4.7):
            box(x,7.09,2.4,.38,.18,2.5,iron)
            face([(x+a,7.21,z) for a,z in [(-.93,4.9),(.93,4.9),(0,6.22)]],iron)

    def basketball():
        # Seams share the sphere, including the curved side channels.
        def p(i,j):
            a=tau*i/32
            b=(j/20-.5)*pi
            r=3.32
            return (r*cos(a)*cos(b),r*sin(a)*cos(b),r+r*sin(b))
        for i in range(32):
            for j in range(20):
                def corner(a,b):
                    u,v=p(i+a,j+b)[:2]
                    z=p(i+a,j+b)[2]
                    return (u,v,z)
                a,b,c,d=corner(0,0),corner(1,0),corner(1,1),corner(0,1)
                face([a,b,c,d] if j not in (0,19) else [a,c,d] if j==0 else [a,b,c],
                     orange,.56+.43*sin(j*pi/26)+.06*cos(i*pi/16))
        for j in range(28):
            for k in (-1,0,1,2):
                def line(t,b):
                    a=t*tau/28
                    v=b+(.58+.19*cos(2*a))*k if k!=2 else b
                    x,y,z=3.35*sin(v),3.35*cos(v)*sin(a),3.35*cos(v)*cos(a)
                    return (x,y,z+3.32) if k!=2 else (y,z,x+3.32)
                face([line(j,-.028),line(j,.028),line(j+1,.028),line(j+1,-.028)],iron)

    def weights():
        for x in (-28,28):
            box(x,0,.23,4,21,2,iron)
            rod((x,7,1),(x,-5.5,39),1.51,edge)
            rod((x,-7,1),(x,-5.5,39),1.41,edge)
        for j in range(3):
            h,y=8+j*14,6-5*j
            box(0,y,h-1.1,58,8,1.1,iron)
            box(0,y+4,h-1.1,58,.55,1.24,brass)
            r=3.52-.47*j
            for x in (-18,0,18):
                rod((x-7,y,h+r),(x+7,y,h+r),.81,steel,10)
                for k in (-1,1):
                    for a,b,d,c in [(3.37,4.7,r,edge),(4.7,5.14,r,[red,teal,brass][j]),(5.14,7.12,r,iron),(7.12,7.5,.91,steel)]:
                        rod((x+a*k,y,h+r),(x+b*k,y,h+r),d,c,8)

    def waste(color):
        profile(0,0,[(.26,7.47,7.34,1.21,iron),(1.75,7.88,7.7,1.2,edge),
            (21,9,8.65,1.62,color),(21.5,9.32,9,1.62,iron),(23,9.42,9,1.62,color),
            (24,8.62,8,1.46,color)])
        box(0,0,24,10,3,.67,iron)
        box(0,8.5,11,15,1.1,4.7,ivory)
        box(0,8,1.34,7,3,.64,steel)

    def mat_roll(tone):
        turn(0,0,[(0,3.67,iron),(1,3.76,tone),(12,3.76,tone),(14,3.83,iron),
                  (29,3.76,tone),(31,3.83,iron),(42,3.76,tone),(42.1,2.8,ivory),
                  (42.1,2.41,tone),(42.12,1.7,iron)],16)

    return SimpleNamespace(**locals())
