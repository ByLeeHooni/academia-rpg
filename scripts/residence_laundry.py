"""Laundry. Rebuild each wash-*.stl by piping its .forma file to forma-3d eval --strict --out."""
from math import sin,cos,pi,tau
from struct import iter_unpack
from pathlib import Path
from types import SimpleNamespace


def washroom(box,face,models,suite):
    rod,ball,profile,shell,lathe=models.rod,models.ball,models.profile,models.shell,suite.turned
    midnight,black,petrol,sea='16233a','111522','145360','42b8b2'
    pink,cream,brass,gold='dd4264','fff6db','be7838','ffcb73'
    steel,ice='879baa','dce8ea'

    def part(key,x,y,z,col):
        data=Path(__file__).with_name('wash-'+key+'.stl').read_bytes()
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            face([(x+v[i]/40,y+v[i+2]/40,z+v[i+1]/40) for i in (0,3,6)],
                 col,.75+.21*abs(nz)+.23*ny-.15*nx)

    def door(x):
        part('leaf',x,0,29.95,petrol)
        for k in (-1,1):
            for j in (-1,1):
                box(x+j*6.95,.91*k,.68,.48,.24,58.5,gold)
                box(x+j*4.18,.96*k,34.05,.86,.33,13.5,brass)
                for i in range(18):
                    def rim(t):
                        return (x+4.18*cos(t*pi/18),k*.99,40.8+j*(6.75+4.18*sin(t*pi/18)))
                    rod(rim(i),rim(i+1),.44,gold,7)
            for z in (2,14.57,28,55.55,58):
                box(x,k*.96,z,13.4,.35,.48,gold)
            for z in (7.21,9.06,10.91,12.76):
                box(x,k*1.2,z+.39,9,.99,.41,steel)
            # Three enamel waves on each push plate.
            box(x,k*.94,16,12,.2,10.45,midnight)
            for j in range(3):
                for i in range(12):
                    def wave(t):
                        return (x-3.4+t*.69,k*1.19,19+j*2+.64*sin(t*pi/4))
                    rod(wave(i),wave(i+1),.19,sea if j!=1 else cream,6)

    def grip(side):
        for k in (-1,1):
            x=side*2.3
            for z in (18,26):
                rod((x,k,z),(x,1.72*k,z),.91,brass,12)
                rod((x,1.72*k,z),(x,3*k,z),.46,gold)
                ball(x,k*3,z,.57,.57,.57,gold)
            rod((x,k*3,18),(x,k*3,26),.5,cream,10)

    def washer():
        profile(0,0,[(.24,16,14,1,black),(2.45,16,14,1,midnight),(3,18,16,2,steel),
            (39,18,16,2,ice),(39.48,18,16,2,petrol),(40,17.57,15.67,2,ice)])
        shell(0,16,34.8,[(0,32,7.47,1,brass),(.58,31.64,7.16,1,petrol)])
        # Coin return, selector with tick marks, segment display.
        box(-10.5,16.76,33.2,7,.52,3.69,ice)
        box(-10.5,17.1,34.63,5,.29,.72,midnight)
        for u,r,c in [(16.93,2.68,gold),(17.61,2.28,midnight),(18.15,1.91,ice)]:
            rod((-1,u-.74,34.8),(-1,u,34.8),r,c,20)
        box(-1,18.23,35.22,.34,.22,1.42,petrol)
        for i in range(9):
            a=i*pi/8
            box(-1+3.13*cos(a),16.7,34.8+3.13*sin(a),.27,.3,.32,cream)
        box(9,16.74,33,10,.44,3.49,black)
        for i in range(6):box(5.62+i*1.35,17,34,.72,.22,1.42,sea if i<4 else pink)
        for y,r,c in [(16.6,11.41,midnight),(17.18,10.9,steel),(18,8.66,black)]:
            rod((0,15.97,19),(0,y,19),r,c,36)
        part('collar',0,18,19,ice)
        for i in range(12):
            a=tau*i/12
            x,z=9.775*cos(a),19+9.775*sin(a)
            rod((x,18.71,z),(x,19.06,z),.39,brass,6)
        ball(0,17.94,19,8.16,1.37,8.16,'243e57',32)
        for j in range(2):
            for i in range(9):
                def shine(t):
                    a=1.87+t*.111
                    return ((6.49-j*.81)*cos(a),19.02+j*.13,19+(6.49-j*.81)*sin(a))
                rod(shine(i),shine(i+1),.17 if not j else .09,ice,5)
        shell(10.55,18.92,19,[(0,2.13,6,.73,midnight),(1,1.74,5.6,.67,petrol)])
        for j in range(3):box(0,16.21,4.22+j*.74,24,.47,.31,midnight)
        for k in (-1,1):
            rod((k*10,-12,40),(k*10,-12,48),.66,steel)
            rod((k*10,-12,48),(k*10,-21,48),.66,steel)
            rod((k*10,-12,45),(k*10,-10,45),1.33,pink if k<0 else sea,10)

    def linen():
        for j,c in enumerate((petrol,ice,pink,cream)):
            z=1.72*j
            x=.41*sin(j*4)
            profile(x,0,[(z,7,4.1,.91,c),(z+.4,7.58,4.61,1.2,c),
                (z+1.28,7.55,4.58,1.21,c),(z+1.69,7,4,1,c)])
            for u in (4.3,5.1):box(u+x,4.58,z+.47,.36,.11,.78,gold)

    def soap():
        for i,col in enumerate((sea,pink)):
            x=i*6-3
            lathe(x,0,[(0,2.38,midnight),(.4,2.62,col),(6.68,2.62,col),
                (7.9,1.78,col),(8.3,1.26,ice),(10.14,1.43,petrol)],12)
            ball(x,2.58,3.8,1.98,.24,2.26,cream,10)
            ball(x,2.83,3.8,1.12,.14,1.12,petrol)
            for j in range(7):
                def hook(t):
                    return (x+(1.4+1.56*sin(t*pi/7))*(1 if i else -1),0,6.13+2.36*cos(t*pi/7))
                rod(hook(j),hook(j+1),.43,col)

    def drying():
        for x in (-27,27):
            rod((x,0,61),(x,0,82),.43,steel)
            lathe(x,0,[(80,1,brass),(81,2,steel),(82,2,midnight)],10)
        rod((-30,0,61),(30,0,61),.64,brass)
        for j,c in enumerate((sea,cream,pink)):
            x=19*(j-1)
            for k in (-1,1):
                box(x+5*k,0,58.6,.67,2.67,4.42,'dc9859')
                rod((x+5*k,-1.54,60.26),(x+5*k,1.54,60.26),.42,steel,7)
            def p(i,h):
                return (x-8+i,.79*sin(i*1.41+h*.035)+.11*j,60-h+.19*cos(i))
            for i in range(16):
                bottom=21+3*j
                for a,b,col in [(0,bottom-3,c),(bottom-3,bottom-2,petrol),(bottom-2,bottom,c)]:
                    face([p(i,a),p(i+1,a),p(i+1,b),p(i,b)],col,.77+.25*sin(i*1.41))

    def trolley():
        for x in (-11,11):
            for y in (-7,7):
                rod((x-.61,y,1.73),(x+.61,y,1.73),1.5,midnight,12)
                rod((x,y,2),(x,y,19),.51,steel)
        profile(0,0,[(3,11,7,2,steel),(4,11.3,7.3,2,petrol),(16,13,9,2,sea),
            (16.51,13.4,9.44,2,steel),(17,13.3,9.41,2,petrol)])
        for k in (-1,1):
            for i in range(-5,6):
                rod((i*1.87,k*8,8),(i*1.87,k*8.85,14.7),.47,petrol,6)
            rod((k*11,7,19),(k*11,11,23),.55,steel)
        rod((-11,11,23),(11,11,23),.73,petrol)
        for i in range(6):ball((i%3-1)*7,(-1)**i*3,17,5.66,4.83,2.76+sin(i),[cream,ice,pink][i%3])

    return SimpleNamespace(**locals())
