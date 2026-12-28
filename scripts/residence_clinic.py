"""Infirmary fixtures in plan units. Forma parts are exported as binary STL in mm."""
from math import sin, cos, pi, tau
from pathlib import Path
from struct import iter_unpack
from types import SimpleNamespace


def infirmary(box,face,models,suite):
    rod,ball,shell,profile,turn=models.rod,models.ball,models.shell,models.profile,suite.turned
    ink,dark,blue,cyan='181c30','133c49','21737b','6ed3c6'
    milk,ice,steel='fff3ce','ecf5f5','99afc1'
    ruby,gold,copper='bf2352','ffcd74','b67944'

    def solid(part,y,z,col):
        data=Path(__file__).with_name('clinic-'+part+'.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(v[i]/40,y+v[i+2]/40,z+v[i+1]/40) for i in (0,3,6)],
                 col,.72+.29*abs(nz)+.28*ny-.17*nx)

    def pulse(x,y,z,scale=1):
        pts=[(-6,0),(-3,0),(-2,1),(-1,-2.1),(.4,3.4),(1.6,-1),(2.6,0),(6,0)]
        for (a,b),(c,d) in zip(pts,pts[1:]):
            rod((x+a*scale,y,z+b*scale),(x+c*scale,y,z+d*scale),.2*scale,cyan,6)

    def clinic_door():
        solid('door',0,29.95,blue)
        for k in (-1,1):
            for u in (-1,1):
                box(u*14.3,k*.96,.76,.67,.29,58.2,gold)
                box(u*9.36,k*1.08,36.45,1.16,.6,13.25,dark)
                box(u*9.34,k*1.42,36.45,.35,.15,13.25,gold)
            for z in (36.18,49.4):
                box(0,k*1.08,z,20,.6,1.16,dark)
                box(0,k*1.42,z+.25,19.65,.15,.38,gold)
            for z in (2,14.6,33,57):
                box(0,k*.94,z,28,.32,.53,gold)
            for j in range(4):
                box(0,k*1.23,7.71+j*1.875,16.5,.97,.63,ice)
            shell(0,k*.84,24,[(0,17,16,3,copper),(.32*k,16.2,15.2,2.7,gold),(.55*k,15.5,14.5,2.43,milk)])
            # Enamel heart and pulse line.
            for u in (-1,1):
                ball(u*2.29,k*1.45,26,2.94,.26,2.79,ruby,16)
            face([(-5.16,k*1.72,25.51),(5.16,k*1.72,25.51),(0,k*1.72,18.7)],ruby)
            pulse(0,k*1.99,24.4,.89)
            for u in (-1,1):
                rod((u*12,k,27),(u*12,1.23*k,27),1.24,copper,10)
            for u in (-1,1):
                box(u*6,k,53,6,.33,.52,milk)
            rod((0,k,53),(0,k*1.42,53),1.13,gold,8)

    def cot():
        for k in (-1,1):
            y=k*26
            solid('rail',y,20,blue)
            for u in (-1,1):
                x=12*u
                rod((x-.69,y,1.72),(x+.69,y,1.72),1.53,ink,12)
                rod((x-.85,y,1.72),(x+.85,y,1.72),.77,steel)
                turn(x,y,[(2,.74,dark),(4,1,steel),(5,.72,ice),(22.7,.72,ice),(23.45,.77,copper)],10)
                for h in (18,22):rod((u*9.975,y-.67,h),(u*9.975,y+.67,h),.41,gold)
            rod((-12,y,23.43),(12,y,23.43),.59,ice,12)
            rod((-12,y,16.55),(12,y,16.55),.52,steel)
            rod((k*12,-24,7),(k*12,24,7),.61,steel)
        profile(0,0,[(8,12.9,25,2,dark),(9.25,13.22,25.4,2,steel),(10,13,25,2,ice)])

    def quilt():
        profile(0,0,[(10,12.2,24.5,2,steel),(11,12.84,25,2,ice),
            (14,12.84,25,2,ice),(14.62,12.18,24.63,2,milk)])
        profile(0,-17.9,[(14.62,9,4,2,steel),(15.3,10.7,5.13,2.3,ice),
            (16.8,10.57,5,2.52,milk),(17.87,8.19,3.38,2,ice),(18.17,6,2,1,ice)])
        def p(i,y):
            a=pi*i/24
            h=10.34+5.43*min(1,sin(a)*3.8)+.22*sin(a*13+y*.13)
            return (13.34*cos(a),y,h)
        for i in range(24):
            for a,b,c in [(-10,-6,ice),(-6,-5.35,gold),(-5.35,17,blue),(17,18,cyan),
                          (18,19.7,blue),(19.7,20.7,cyan),(20.7,25.34,blue)]:
                face([p(i,a),p(i+1,a),p(i+1,b),p(i,b)],c,.62+.45*sin(pi*i/24)+.08*cos(i*1.31))
            for y,c in [(-10,ice),(25.34,blue)]:
                a,b=p(i,y),p(i+1,y)
                face([a,b,(b[0],y,10.34),(a[0],y,10.34)],c,.79)

    def privacy():
        rod((0,-31,61),(0,31,61),.67,steel,10)
        for y in (-29,29):
            rod((0,y,61),(0,y,82),.37,dark)
            rod((0,y,80),(0,y,82),1.45,copper)
        for j in range(9):
            y=-28+j*5
            rod((0,y,58),(0,y,61.55),.42,gold)
        for i in range(80):
            def p(j,h):
                a=j*pi/5
                return ((.79+.005*h)*sin(a),-28+j*.5,h+.32*cos(a))
            for a,b,c in [(6,7.2,blue),(7.2,9,milk),(9,11,blue),(11,48,'9edbd5'),
                          (48,49,milk),(49,56,'84c9c4'),(56,58,blue)]:
                face([p(i,a),p(i+1,a),p(i+1,b),p(i,b)],c,.77+.32*cos(i*pi/5))

    def bedside():
        shell(0,0,10, [(-6,12,19,1,steel),(5.5,12,19,1,ice)])
        for h in (4.3,10.1,15.9):
            shell(0,5.55,h,[(0,10.9,5.4,.45,dark),(.51,10.6,5,.37,blue)])
            rod((-2,6.51,h),(2,6.51,h),.39,gold)
        box(0,0,19.51,12.6,12.4,.76,steel)
        rod((0,0,20),(0,0,23),1.36,ink)
        shell(0,0,27,[(-3,11,8,.72,dark),(2,12.5,9,1,ice),(2.22,11,7.6,.7,ink)])
        pulse(0,2.34,27.38,.74)
        for j in range(3):box(-4+j*1.37,2.35,24.3,.83,.25,.43,(cyan,gold,ruby)[j])

    def stand():
        turn(0,0,[(.17,3.13,ink),(1,3.54,steel),(1.52,.66,blue),(24,.56,steel),
            (25,.71,dark),(25.5,.43,ice),(51,.43,steel)],10)
        rod((-4,0,51),(4,0,51),.43,steel)
        rod((-3,0,48),(-3,0,51),.21,ice)
        shell(-3,0,44,[(-.64,4,8,.9,steel),(.67,4,8,.88,ice)])
        box(-3,.77,40.7,3.54,.23,3.37,cyan)
        box(-3,.82,45,2.8,.28,1.42,'da5980')
        for j in range(16):
            def line(i):return (-3-1.53*sin(i*pi/8),0,40-1.25*i)
            rod(line(j),line(j+1),.117,ice,5)

    def terminal():
        profile(0,0,[(0,6,3,1,ink),(.59,6.1,3.1,1,steel),(.84,5.81,2.91,1,dark)])
        rod((0,-.75,.84),(0,-.75,6),.86,steel,12)
        shell(0,0,10,[(-2,16,9,1,dark),(.53,20,12,1,ice),(1.08,19.6,11.5,1,steel),
                       (1.2,18.3,10.3,.86,ink)])
        pulse(-2,1.33,11,.96)
        for i in range(5):
            box(5.8,1.35,13-i,3.6-i*.34,.15,.44,cyan if i else ruby)
        for i in range(3):
            box(-3+i*5,1.35,6.42,4.14,.16,.42,gold)
        box(0,6,.01,17,5,.54,dark)
        for j in range(4):
            for i in range(14):box(i*1.16-7.54,4.61+j*.97,.55,.97,.76,.32,ice)
        ball(-11,5,.44,1.22,2.15,.78,steel)

    def cabinet():
        # Flush-front enamel pharmacy unit. The compartments use the entire
        # carcass depth instead of projecting off the doors below.
        shell(0,0,10,[(-8,45,19.4,.7,ink),(11,45,19.4,.7,dark)])
        box(0,10.98,1.27,44,.31,.56,copper)
        for x in (-10.86,10.86):
            for j in range(3):
                h=5.01+5.5*j
                shell(x,11,h,[(0,21.39,5.19,.33,ink),(.62,21.14,5,.33,blue),
                             (.77,20.53,4.54,.31,'306471')])
                # Recessed label pulls, with two seated pivots and a curved lip.
                shell(x,11.78,h+.34,[(0,7,2.6,.36,copper),(.21,6.6,2.32,.24,gold),
                                     (.29,5.82,1.72,.18,milk)])
                for d in (-3,3):rod((x+d,11.71,h-.86),(x+d,12.92,h-.86),.26,copper)
                rod((x-3,12.92,h-.86),(x+3,12.92,h-.86),.24,gold)
        shell(0,0,20.12,[(-8,46,1.6,.26,dark),(12.8,46,1.6,.26,copper),
                          (13.15,45.61,1.45,.2,milk)])
        box(0,-7.24,20.92,45,1.52,29.89,'253547')
        for x in (-21.78,21.78):
            box(x,2.4,20.92,1.44,17.72,29.89,blue)
            box(x,11.4,20.92,1.42,.37,29.89,dark)
            box(x,11.63,21,.32,.21,29.7,gold)
        for h in (30.5,40.5):
            box(0,2.17,h,42.12,17.3,1,'b7d4cd')
            box(0,10.99,h,42.12,.43,1,blue)
            box(0,11.26,h+.15,42.1,.13,.21,gold)
        for h in (30.5,40.5,50.5):
            box(0,8.88,h-.22,40,1.4,.22,'ffefac')
        box(0,2.05,50.5,42.12,17.66,.31,dark)
        shell(0,0,53.32,[(-8,46,5.02,.72,blue),(11.88,46,5.02,.72,dark),
                          (12.14,45.4,4.76,.63,copper),(12.31,44.69,4.21,.54,milk)])
        for x in (-19,19):
            box(x,12.42,51.91,.84,.19,2.8,ruby)
            for d in (-1,1):box(x+d*.93,12.42,52.9,1.03,.19,.84,ruby)

    def vial(kind):
        # Labels wrap around the glass using one continuous revolved surface.
        c,cap,h,r=[('894327',copper,7.84,1.94),('12616c',cyan,6.41,1.69),
                   ('edf3eb',ruby,5.16,1.98)][kind]
        turn(0,0,[(0,r*.84,ink),(.26,r,c),(.85,r,c),(1,r,milk),
                  (1.52,r,cap),(h*.61,r,milk),(h*.62,r,c),(h*.74,r,c),
                  (h*.83,r*.61,c),(h*.86,r*.61,ink),(h*.87,r*.7,cap),
                  (h-.14,r*.7,cap),(h,r*.62,milk)],16)
        for z,w in [(1.88,2.12),(2.27,1.39),(2.63,1.77)]:
            for j in range(-2,2):
                def p(t,d):
                    a=t*w/(4*r)
                    return ((r+.065)*sin(a),(r+.065)*cos(a),z+d)
                face([p(j,0),p(j+1,0),p(j+1,.16),p(j,.16)],ink)

    def dressing_pack(col):
        box(0,0,0,5.51,7,6.73,milk)
        box(0,3.55,.5,5.49,.14,1.38,col)
        for z,w in [(2.25,3.8),(2.62,2.37),(3.01,3)]:
            box(0,3.55,z,w,.14,.16,dark)
        box(0,3.55,3.88,.69,.14,2.2,col)
        for d in (-1,1):box(.73*d,3.55,4.62,.78,.14,.69,col)
        box(0,0,6.73,5.51,7,.11,col)

    def gauze():
        for x,z in [(-4.6,2.28),(0,2.28),(4.6,2.28),(-2.3,6.26),(2.3,6.26)]:
            rod((x,-4,z),(x,3.52,z),2.27,ice,16)
            rod((x,3.52,z),(x,3.63,z),1.64,milk,16)
            rod((x,3.63,z),(x,3.68,z),.75,steel,12)
            rod((x,3.68,z),(x,3.7,z),.47,ink,12)

    def supply_bin():
        shell(0,0,2.7,[(-5,15,5.4,.55,dark),(5,15,5.4,.55,blue),
                         (5.24,14.56,5,.41,'648d93')])
        shell(0,5.28,3.41,[(0,6,1.4,.49,dark),(.19,5.62,1.1,.41,ink)])
        for x in (-5,5):
            for i in range(3):box(x,5.32,1.23+i*.96,2.8,.18,.42,dark)
        for i in range(4):
            box(-5.1+i*3.4,0,5.4,3.14,8,1.5+.36*(i%3),[ice,milk,steel,cyan][i])

    return SimpleNamespace(**locals())
