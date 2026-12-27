"""Dining salon. Model once per fixture, in local plan units."""
from math import sin, cos, pi, tau
from types import SimpleNamespace


def salon(box, face, models, suite):
    rod, ball, profile, turn = models.rod, models.ball, models.profile, suite.turned
    dark, wood, brass, gold = '31191d','783726','bd793d','ffd281'
    milk, jade, wine = 'ffffee','167275','aa1d38'

    def banquet():
        suite.seat(wine,"481124","7b1534","c52a40")
        # A rolled velvet pad with a brass lozenge on the outward face.
        models.shell(0,6.45,20, [(-1.83,9.5,10,1.8,wine),(-1.38,10.2,10.8,2,'ce3042'),
            (.99,10.3,10.8,2,'681025'),(1.1,10.2,10.6,2,gold),(1.26,9.65,10.1,2,wine)])
        for r,c,y in [(2,brass,0),(1.52,dark,38),(.83,gold,76)]:
            face([(0,y*.001+7.76,20+r),(r*.72,y*.001+7.76,20),(0,y*.001+7.76,20-r),(-r*.72,y*.001+7.76,20)],c)

    def refectory():
        for i in (-1,1):
            for j in (-1,1):
                turn(28*i,9*j,[(.2,1.37,dark),(.74,1.63,brass),(1.4,1.58,gold),(2,1.1,wood),
                    (11,1.65,wood),(12,1.85,brass),(13,1.42,dark),(15,2,wood),(18,2.1,dark)],12)
            box(0,i*10,14.4,55,1.3,3.4,wood)
            box(0,i*10.7,14.92,54,.17,.26,gold)
        profile(0,0,[(17.2,31,12,2,dark),(17.9,32,13,2,wood),(18.28,32.5,13.4,2.4,brass),
            (18.55,32.6,13.5,2.4,gold),(19.26,32.6,13.5,2.4,wood),(19.5,32.3,13.2,2.2,'a34d2e')])
        box(0,0,19.52,64.7,6,.08,'194649')
        for k in (-1,1):
            box(0,k*2.62,19.62,64.7,.15,.06,gold)
            box(k*32.74,0,12,.2,6,7.65,jade)
            for h in (12.45,13):box(k*32.86,0,h,.1,6,.24,brass)
        for x in range(-30,31,5):
            face([(x-1,0,19.65),(x,1.42,19.65),(x+1,0,19.65),(x,-1.42,19.65)],gold)

    def china():
        turn(0,0,[(0,2.8,milk),(.55,4.55,milk),(.76,4.72,brass),(.81,4.52,gold),
                  (.73,4.34,milk),(.64,4.12,jade),(.57,4,milk),(.29,2.95,milk)],32)
        turn(6,-2.9,[(0,1.1,jade),(.32,1.32,brass),(3.52,1.7,jade),(3.7,1.71,gold),
                       (3.72,1.49,milk),(3.18,1.45,milk),(3.1,1.44,'492217')])
        for i in range(9):
            def handle(a):
                t=pi*a/9
                return (7.45+1.12*sin(t),-2.9,2+1.04*cos(t))
            rod(handle(i),handle(i+1),.2,gold)
        for x in (-6,6):
            y=1.62 if x>0 else 0
            rod((x,y+3,.18),(x,y-.89,.18),.24,'c7c2bc',8,.13)
            if x>0:ball(x,y-1.6,.23,.61,1.07,.17,'dededd')
            else:
                box(x,-1,.07,.94,.6,.2,'dadfe5')
                for j in range(4):rod((x-.39+j*.26,-1.25,.17),(x-.39+j*.26,-2.72,.23),.08,'edf0fc')

    def bouquet():
        turn(0,0,[(0,2,dark),(.48,2.3,gold),(3,1.78,jade),(4,.87,jade),(5,1,brass)])
        for i in range(7):
            a=tau*i/7
            x,y,z=2.36*cos(a),1.58*sin(a),7.6+1.12*sin(3*a)
            rod((0,0,4.7),(x,y,z),.13,'356333')
            ball(x,y,z-1,1.07,.78,.63,'49683a',6)
            for j in range(5):
                ball(x+.53*cos(tau*j/5),y+.53*sin(tau*j/5),z,.64,.63,.87,wine if i%2 else 'ff6479',6)
            ball(x,y,z+.5,.54,.54,.62,gold,6)

    def opaline():
        turn(0,0,[(58,1.14,brass),(59,2.2,gold),(60,7.3,'fff3ba'),(61,10,'fffad8'),
             (61.6,10.16,brass),(62,10,gold),(67,6.3,'ffe7a3'),(67.4,6.15,brass),(69,3.8,jade),
             (69.48,3.6,gold),(70,1.24,dark),(71,1.26,brass),(71.4,.36,dark),(81,.36,dark),
             (82,3.24,brass),(82.97,3.26,dark)],32)
        for i in range(16):
            a=tau*i/16
            rod((10*cos(a),10*sin(a),62),(6.33*cos(a),6.33*sin(a),67),.16,brass)
            ball(8.18*cos(a),8.18*sin(a),64.52,.67,.67,.92,jade,6)

    def drape(k,w):
        # Both halves end at the centre. All hems share their vertices with
        # the cloth, including when the renderer gathers it along local X.
        cycles=round(w/7)
        count=cycles*10
        rows=[(7.5,brass),(8.08,gold),(8.32,'70132b'),(9.93,wine),
              (10.23,gold),(10.54,wine),(27,wine),(48,wine),(68,wine),(71.6,'70132b')]
        def pleat(i,h):
            phase=tau*i/10
            bend=sin(phase)
            lift=.42*(1-cos(phase))*(1-h/72)
            return (-k*w*.5*i/count,(1.06+.17*sin(h*.12))*bend,h+lift)
        for i in range(count):
            def value(j):
                return .69+.34*sin(tau*j/10-.47)
            for (a,_),(b,c) in zip(rows,rows[1:]):
                face([pleat(i,a),pleat(i+1,a),pleat(i+1,b),pleat(i,b)],c,
                     [value(i),value(i+1),value(i+1),value(i)])

    def valance(w):
        # The moving fabric reaches y=6.23 and z=71.6. Keep the swag
        # entirely in front of it and butt its flat top against the cornice.
        count=5 if w>100 else 2
        width=(w+2.4)/count
        for j in range(count):
            cx=width*(j-(count-1)/2)
            def point(t,v):
                arc=sin(pi*t)
                drop=3.6+6.5*arc
                fold=sin(tau*(5*t+.16*sin(tau*t)))
                return (cx+(t-.5)*width,
                        8.27+.67*arc+.52*fold+.32*v,
                        72.1-drop*v)
            def shade(t,v):
                return (.61+.28*sin(tau*(5*t+.16*sin(tau*t))-.57)+.16*sin(pi*t))*(.53+.62*v)
            for i in range(60):
                a,b=i/60,(i+1)/60
                for low,high,c in [(0,.34,'82132e'),(.34,.68,'9f1632'),(.68,.91,wine),
                                   (.91,.94,'661026'),(.94,.975,gold),(.975,1,brass)]:
                    pts=[(a,low),(b,low),(b,high),(a,high)]
                    face([point(*p) for p in pts],c,[shade(*p) for p in pts])
        for j in range(count+1):
            x=(j-count*.5)*width
            ball(x,9.6,69.6,.94,.52,.93,brass,12)
            ball(x,10.02,69.6,.51,.23,.53,'ab1934',10)
            turn(x,9.63,[(64.91,.86,brass),(65.15,.91,gold),(67.49,.43,brass),
                          (67.72,.56,gold),(68,.47,brass),(68.88,.17,gold)],12)
        # Stepped timber pelmet with continuous inlaid strips.
        for z,h,y,d,extra,c in [(72.1,.42,6.1,9.6,6.4,brass),
                (72.52,.34,6.1,9.85,6.8,gold),(72.86,1.98,6.1,9.3,6,wood),
                (74.84,.32,6.1,9.6,6.38,gold),(75.16,.67,6.1,10,7,dark)]:
            box(0,y,z,w+extra,d,h,c)
        for k in (-1,1):
            box(k*(w/2+1.96),5.7,69.3,1.44,8.4,2.8,wood)
            box(k*(w/2+1.96),5.7,68.92,1.62,8.59,.38,brass)

    def service():
        # Enamel rocker in a countersunk bakelite bezel.
        shell=models.shell
        shell(0,1.36,35,[(0,8.2,11.8,1.3,dark),(1.12,8.2,11.8,1.3,wood),
            (1.42,7.88,11.48,1.22,gold),(1.65,7.48,11.08,1.03,brass),
            (1.79,7.08,10.68,.97,"202934")])
        shell(0,3.16,35,[(0,5.06,7.16,.67,brass),(.21,4.86,6.96,.59,gold),
            (.32,4.5,6.64,.46,dark)])
        for k in (-1,1):
            ball(0,3.2,35+4.38*k,.33,.13,.33,brass,12)
            rod((-.19,3.33,35+4.38*k-.07),(.19,3.33,35+4.38*k+.07),.049,dark)
        shell(0,3.5,35,[(0,4.14,6.21,.43,'b9a480'),(.52,4.1,6.12,.42,'f2d8ad'),
            (.8,3.71,5.76,.36,'fff9e6')])
        box(0,4.33,36.1,1.89,.12,.57,jade)
        for i in range(3):box(0,4.34,32.94+i*.33,2.27,.1,.12,"c4ae89")

    def palm():
        suite.planter()

    return SimpleNamespace(**{f.__name__:f for f in (banquet,refectory,china,bouquet,opaline,drape,valance,service,palm)})
