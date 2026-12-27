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
        # Origin at the end stop. The game extends the pleats along local X.
        count=round(w/7)*4
        def pleat(i,h):
            return (-k*(w/2+.12)*i/count,1.12*sin(i*pi/2),h+.31*cos(i*pi/2))
        for i in range(count):
            for lo,hi,c in [(8,9,brass),(9,11,wine),(11,11.42,gold),(11.42,66,wine),(66,67,gold),(67,71,'6f1523')]:
                face([pleat(i,lo),pleat(i+1,lo),pleat(i+1,hi),pleat(i,hi)],c,[.49,.86,1,.57] if i%4<2 else [.83,.35,.42,.95])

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

    return SimpleNamespace(**{f.__name__:f for f in (banquet,refectory,china,bouquet,opaline,drape,service,palm)})
