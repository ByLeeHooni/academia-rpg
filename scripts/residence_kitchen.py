"""Kitchen fittings. Local +Y is the service face, 25 plan units per metre."""
from math import sin,cos,pi
from types import SimpleNamespace


def fittings(box,face,models,suite):
    rod,ball,shell,profile=models.rod,models.ball,models.shell,models.profile
    lathe=suite.turned
    ink,dark,teal,mint='151323','152b36','116065','4da69b'
    milk,ice,steel,iron='fff0c8','e2f1f5','94a7b3','495264'
    red,copper,gold='bb203b','c66a36','ffc363'

    def panel(x,y,z,w,h,col,edge=steel):
        shell(x,y,z,[(0,w-.4,h-.4,.66,ink),(.38,w,h,.78,edge),
            (1.09,w,h,.78,col),(1.34,w-.6,h-.6,.65,col)])

    def pull(x,y,z,length,vertical=False):
        dx,dz=(0,length/2) if vertical else (length/2,0)
        for k in (-1,1):
            p=x+k*dx,y,z+k*dz
            q=p[0],y+1.25,p[2]
            rod(p,q,.56,copper)
            ball(*q,.53,.53,.53,gold)
        rod((x-dx,y+1.25,z-dz),(x+dx,y+1.25,z+dz),.39,milk,10)

    def cold_store():
        profile(0,0,[(.3,22,12,1,ink),(2.8,22,12,1,iron),(3,24,14,2,steel),
            (58,24,14,2,ice),(59,23,13,1.7,steel)])
        box(0,14,2.9,46,.3,54,ink)
        for k in (-1,1):
            for z,h in [(13,19.4),(37,28)]:
                panel(k*11.36,14.1,z,22.3,h,ice)
                pull(k*2.5,15.39,z,9,True)
        panel(0,14.1,54.8,45,6.3,teal,gold)
        for i in range(14):box(-20+i*1.74,15.5,53,1,.26,3.45,dark)
        box(12,15.51,53,13,.35,3.6,ink)
        for x in (8,10,12,14,16):box(x,15.73,54,.85,.2,1.5,'80ffd6' if x<15 else red)
        # Slipped inventory card and magnets
        face([(11,15.53,37),(18,15.53,36),(19,15.53,45),(12,15.53,46)],milk)
        for i in range(4):rod((12.8,15.61,43-i*1.2),(17-i*.38,15.61,42.4-i*1.2),.12,iron)
        ball(15,15.65,45,.83,.41,.83,red)

    def base(width,depth,col):
        profile(0,0,[(.28,width-2,depth-2,1,ink),(2.5,width-2,depth-2,1,iron),
            (2.8,width,depth,1,copper),(3.25,width,depth,1,gold),(21,width,depth,1,col)])
        box(0,depth,3.3,width*2-1,.2,17.6,ink)

    def wash():
        base(17,14,teal)
        for k in (-1,1):
            panel(k*8.32,14.1,12,16.2,16.6,teal,mint)
            pull(k*8.32,15.44,17,8)
        # Continuous stainless draining lip, rolled edge, deep drawn basin.
        last=None
        for z,w,d,r,col in [(20.9,17.4,15,1,iron),(21.4,17.48,15.7,1,steel),
                (22,17.48,15.7,1,ice),(22.3,17.26,15.46,1,steel),
                (22.3,14,10.4,2,ice),(22.55,13.6,10,2,ice),(22,13.1,9.5,2,iron),
                (15.2,12.6,9,2,steel),(14.6,11.8,8.2,2,iron)]:
            row=[]
            for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
                for i in range(5):
                    a=(j+i/4)*pi/2
                    row.append((sx*(w-r)+r*cos(a),sy*(d-r)+r*sin(a),z))
            if last:
                for i in range(len(row)):face([last[i-1],last[i],row[i],row[i-1]],col)
            last=row
        face(last,steel)
        lathe(0,0,[(14.61,2,ice),(14.82,1.8,steel),(14.88,1.26,ink)])
        lathe(0,-13,[(22.31,1.6,iron),(23,1.5,ice),(23.5,.65,steel),(30,.65,ice)])
        for i in range(12):
            def p(t):return (0,-8-5*cos(t*pi/12),30+5*sin(t*pi/12))
            rod(p(i),p(i+1),.65,ice)
        lathe(0,-3,[(28,.85,iron),(29.6,.85,ice),(30,.65,steel)])
        for k in (-1,1):
            lathe(k*4,-13,[(22.31,1.4,iron),(23,1.19,ice),(24.5,1,steel),(24.7,.87,red if k==1 else '2263ae')])

    def dresser():
        base(32,14,teal)
        for x in (-23.4,-7.8,7.8,23.4):
            for z,h in [(9.2,11),(18,5.6)]:
                panel(x,14.1,z,15.18,h,teal,mint)
                pull(x,15.5,z+(.3 if z==18 else 2),6)
        profile(0,0,[(20.94,32.44,15.6,1,iron),(21.85,32.44,15.6,1,steel),(22.3,32.18,15.36,1,ice)])

    def range_island():
        base(57,15,red)
        profile(0,0,[(20.88,58,16.8,1.3,ink),(21.42,58,17,1.4,copper),
            (21.66,58,17,1.4,gold),(22.6,58,17,1.4,steel),(23,57.65,16.63,1.2,ice)])
        for x in (-45,-23):
            panel(x,15.1,12,21.4,16.7,teal,mint)
            pull(x,16.47,17,11)
        for x in (5.5,39):
            panel(x,15.1,10.1,32.9,12.7,iron,ice)
            shell(x,16.49,9.4,[(0,28,8,1,steel),(.22,27,7,1,ink)])
            for z in (7,8.5,10):box(x,16.76,z,24,.1,.24,iron)
            pull(x,16.47,14.1,24)
            for dx in (-12,-6,6,12):
                rod((x+dx,15,18.7),(x+dx,16,18.7),1.72,gold,14)
                rod((x+dx,16,18.7),(x+dx,17,18.7),1.38,ink,14)
                box(x+dx,17.11,18.87,.3,.26,1,milk)
            for y in (-7.4,7.4):
                for dx in (-7.5,7.5):
                    u=x+dx
                    lathe(u,y,[(23.02,6.8,iron),(23.3,6.4,ink),(23.38,4.4,steel),
                        (23.58,3.8,ink),(24,2.5,iron)],16)
                    for i in range(4):
                        a=i*pi/2
                        rod((u+6*cos(a),y+6*sin(a),23.4),(u+3.5*cos(a),y+3.5*sin(a),24.56),.48,ink)
        for x in (-42,-14,14,42):
            box(x,-15.11,5,26,.3,14,dark)
            box(x,-15.31,5.5,25,.22,13,teal)
            for i in range(4):box(x,-15.5,13+i*1.21,18,.33,.52,ink)

    def stockpot():
        lathe(0,0,[(0,4.63,ink),(.5,5,red),(6,5.35,red),(6.26,5.54,gold),
            (6.51,5.42,ink),(6.92,5.37,red),(8,2.74,red),(8.1,1.2,copper),(9,1.5,ink),(9.6,1.24,iron)])
        for k in (-1,1):
            rod((k*5,0,5),(k*7,0,5),.56,gold)
            rod((k*7,-1.8,5),(k*7,1.8,5),.68,ink)

    def hood():
        profile(0,0,[(0,37,16,2,ink),(1.3,37.8,16.7,2,copper),(1.7,37.8,16.7,2,gold),
            (5,37.8,16.7,2,teal),(5.55,37.5,16.4,2,mint),(13,26,9,1.5,steel),
            (13.65,25,8,1,iron),(14,20,7,1,ink),(24,20,7,1,steel)])
        for i in range(-13,14):box(i*2.46,0,-.45,1.3,17,.5,iron)
        for k in (-1,1):
            box(0,k*12,-.65,63,3,.7,milk)
            box(0,k*16.72,2.8,8,.3,1.6,ink)
            for x in (-2,0,2):box(x,k*16.96,3,.9,.35,.74,red if x==2 else gold)

    def rail():
        for k in (-1,1):
            rod((k*17,0,0),(k*17,0,25),.57,iron)
            rod((k*17,0,21),(k*17,0,23),1.2,gold)
        rod((-19,0,0),(19,0,0),.75,copper)
        for i,x in enumerate((-13,-7,-1,6,13)):
            z=-10-i%3
            ball(x,0,0,1,1,.98,gold)
            rod((x,0,0),(x,.64,z),.39,steel)
            rod((x,0,-1),(x,.2,-4),.55,red if i%2 else ink)
            if i%2:
                shell(x,.64,z-1,[(-.2,3.8,5,.55,steel),(.2,4,5.3,.55,ice)])
                for u in (-1,0,1):box(x+u,.91,z-2.8,.37,.18,3,iron)
            else:ball(x,1,z-1,2,.94,2.54,steel,18)

    def mise():
        profile(0,0,[(0,13,8,1, '63301c'),(.78,13,8,1,'a65a27'),(1.1,12.7,7.7,1,'efae62')])
        for x,y in [(-6,-3),(-5,2),(0,1)]:
            lathe(x,y,[(1.12,.92,'a61b2b'),(1.48,1.81,'c21c2c'),(2.14,2.38,'de2434'),
                (3,2.57,'ec3131'),(3.9,2.43,'ef3533'),(4.64,1.98,'fe4939'),
                (5.06,1.15,'ed3c2e'),(4.92,.38,'ab2018')],18)
            for i in range(5):rod((x,y,5.17),(x+1.54*cos(i*1.257),y+1.54*sin(i*1.257),4.86),.31,'55922d',5,.04)
        for i in range(3):
            x=4.4+i*2.8
            rod((x,-5,2.31),(x-1.7,5,1.52),1.15,'ff8d2a',10,.29)
            rod((x,-5,2.31),(x+.4,-6.8,2.72),.5,'72ae43')

    def drape(side,w):
        # Stay inside the 1.5..5.3 reveal between mullion and counter.
        # Stagger the two leading edges so the centre overlap never flickers.
        n=120
        rows=[(21.84,dark),(22.52,gold),(23.02,teal),(24.6,teal),
              (26.5,milk),(28.4,dark),(28.91,gold),(30,teal),
              (46,teal),(60,teal),(68,teal),(68.65,gold),(71.7,dark)]
        def fold(i,z):
            t=i/n
            a=2*pi*i/12+.13*sin(z*.09)*sin(t*pi)
            depth=.76*sin(a)+side*.31*max(0,1-(1-t)*35)
            return (-side*(w*.5+.24)*t,depth,z+.16*(1-cos(a))*(1-z/72))
        def shade(i):return .92+.34*sin(2*pi*i/12-.6)
        for i in range(n):
            for (a,_),(b,c) in zip(rows,rows[1:]):
                if a in (24.6,26.5) and (i//4)%2:c=dark if c==milk else milk
                face([fold(i,a),fold(i+1,a),fold(i+1,b),fold(i,b)],c,
                     [shade(i),shade(i+1),shade(i+1),shade(i)])

    def pelmet():
        for z,w,h,col in [(70,123,.55,gold),(70.55,124,2.7,teal),
                          (73.25,124.6,.55,copper),(73.8,125,.55,gold)]:
            box(0,5.1,z,w,1.12,h,col)
        for x in (-60,60):
            rod((x,1,72),(x,5.95,72),.87,copper)
            ball(x,6,72,1.16,.45,1.16,gold)

    def tableware():
        # Lip, foot ring and concave well instead of a stack of solid discs.
        for x,count in [(-18,5),(-7,3),(4,4)]:
            for j in range(count):
                h=.85*j
                lathe(x,0,[(h,2.52,iron),(h+.18,2.75,milk),(h+.75,4.85,ice),
                    (h+.96,5.04,teal),(h+1.12,4.86,gold),(h+1.1,4.52,milk),
                    (h+.94,4.28,teal),(h+.56,2.63,milk)],28)
        for x,y in [(13,1),(21,-1)]:
            lathe(x,y,[(0,2,teal),(.4,2.32,dark),(4.86,2.67,teal),(5,2.66,gold),
                (5.05,2.38,milk),(1.02,2.07,ice)],24)
            for i in range(12):
                def loop(j):
                    return (x,y+2.31+1.55*sin(pi*j/12),2.7+1.62*cos(pi*j/12))
                rod(loop(i),loop(i+1),.31,teal)

    def bottle():
        lathe(0,0,[(0,1.7,ink),(.4,1.91,dark),(2,1.91,teal),(2.14,1.93,gold),
            (5.8,1.93,milk),(6,1.91,copper),(7,1.91,teal),(8.4,.74,dark),(11,.74,teal),(11.1,.93,gold),(12,.93,red)],12)

    def tasklight():
        for k in (-1,1):rod((k*12,0,0),(k*12,0,15),.36,ink)
        profile(0,0,[(0,16,3.5,2,milk),(.64,16.7,4,2,gold),(3.7,16.7,4,2,teal),(4.5,16,3.6,2,iron)])
        for k in (-1,1):rod((-14,k*1.5,-.43),(14,k*1.5,-.43),.68,'fffada')

    def copperware():
        for x in (-25,25):
            rod((x,1.2,56),(x,4.4,56),1.3,iron)
            ball(x,4.5,56,1.1,1.1,1.1,gold)
        rod((-28,4.4,56),(28,4.4,56),.62,gold)
        for x,r,h in [(-18,6.5,38),(-.8,8.1,35),(17.4,6,40)]:
            # Hang from a pierced eye. Rounded copper body with a steel lining.
            rod((x,5,h+r-.43),(x,5,54.7),.73,ink,12,.92)
            rod((x,5,h+r-.53),(x,5,h+r+1.7),1.01,copper,14,.87)
            rod((x,5,h+r+1.64),(x,5,h+r+2.04),.91,gold,14)
            for i in range(14):
                def eye(j):return (x+1.2*cos(j*pi/7),4.4,56+1.2*sin(j*pi/7))
                rod(eye(i),eye(i+1),.32,iron,7)
            last=None
            for d,ratio,c in [(2.48,.01,iron),(2.48,.78,copper),(2.71,.87,copper),
                              (3.33,.92,'ad4525'),(6.42,.986,copper),(6.82,1,'faab56'),
                              (7.05,.99,gold),(7.05,.953,milk),(6.81,.932,steel),
                              (4.11,.86,'767483'),(3.52,.78,'524c5d'),(3.37,.68,iron),
                              (3.37,.61,'5d6473'),(3.37,.57,iron),(3.37,.01,'565668')]:
                ring=[(x+r*ratio*cos(j*pi/20),d,h+r*ratio*sin(j*pi/20)) for j in range(40)]
                if last:
                    def shine(j):
                        t=j*pi/20
                        return .71+.25*sin(t)+.89*abs(cos(t+.36))**18
                    for j in range(40):
                        a,b=shine(j-1),shine(j)
                        face([last[j-1],last[j],ring[j],ring[j-1]],c,[a,b,b,a])
                last=ring
            for k in (-1,1):
                ball(x+k*.69,5.39,h+r*.89,.28,.29,.32,milk)

    def drygoods():
        for x in (-24,24):
            box(x,2.1,28,1.8,1.5,29,teal)
            for z in (36,52):rod((x,2,z-7),(x,10,z),.59,gold)
        for z in (36,52):
            profile(0,7,[(z,28,5.5,1,ink),(z+.75,28.2,5.6,1,teal),(z+1.16,28,5.55,1,gold)])
            for i,x in enumerate((-22,-13,-4,7,17)):
                h=z+1.2
                col=[red,mint,teal,'e19b39','80324c'][(i+z)%5]
                top=h+7+(i+z)%4
                lathe(x,7,[(h,3,steel),(h+.42,3.41,milk),(top-1,3.42,milk),
                    (top,3,col),(top+.25,3.55,copper),(top+.91,3.59,col),
                    (top+1.37,2,col),(top+1.78,.7,gold)],16)
                ball(x,10.43,h+3.85,1.57,.22,1.57,col)
                ball(x,10.64,h+3.85,.62,.13,.62,gold)

    return SimpleNamespace(drape=drape,pelmet=pelmet,tableware=tableware,wash=wash,dresser=dresser,cold_store=cold_store,
        range_island=range_island,stockpot=stockpot,hood=hood,rail=rail,
        mise=mise,bottle=bottle,tasklight=tasklight,copperware=copperware,drygoods=drygoods)
