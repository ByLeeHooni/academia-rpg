"""Room 03 pilot. All dimensions are in floor-plan units (25 per metre).
Keep room-specific finishes independent from the other bedroom meshes.
"""
from math import sin, cos, tau, pi
from types import SimpleNamespace


def detailing(box, face, paint, disk, models):
    rod, ball, profile, shell = models.rod, models.ball, models.profile, models.shell
    brass, gold, cream = "ae723d", "ebbf74", "ffedca"
    dark, wine, walnut = "231622", "51252a", "773824"
    blue, navy, silk = "254977", "142844", "dfddd7"

    def timber(points, shade=1):
        # The atlas includes a vertical joint. Only use the long clean stave.
        paint("135_15", points, [(.07, .03), (.61, .03), (.61, .97), (.07, .97)], shade)

    def lining(length, side, top=76):
        # Repeat a full 128 px damask motif inside the printed black bounds.
        # Fit complete repeats to the wall instead of stretching a last strip.
        n = max(1, round(length / 21))
        for i in range(n):
            x = length * (i/n - .5)
            b = x + length/n
            y = 1.12 * side
            for j in range(3):
                h = 23.85 + (top-23.85)*j/3
                z = 23.85 + (top-23.85)*(j+1)/3
                q, r = 38/236, 166/236
                paint("blue", [(x,y,z),(b,y,z),(b,y,h),(x,y,h)],
                      [(q,q),(r,q),(r,r),(q,r)], [.39,.39,.58,.58] if j==2 else .54)
        dado(length, side)
        box(0,side*1.52,75.52,length,.71,.62,brass)
        box(0,side*1.63,74.95,length,.54,.56,dark)
        box(0,side*1.43,24,length,.51,.35,dark)

    def dado(length, side):
        n = max(1, round(length / 14))
        for j in range(n):
            x = length * (j/n-.5)
            b = x + length/n
            y = side*1.26
            timber([(x,y,21),(b,y,21),(b,y,3.6),(x,y,3.6)], [.59,.59,.32,.32])
            for u in (x+.93,b-.93):
                box(u,side*1.34,4.84,.23,.23,14.96,"a36541")
            for h in (4.82,19.64):
                box((x+b)/2,side*1.34,h,b-x-1.9,.24,.22,"a36541")
            if j:
                box(x,side*1.33,3.54,.88,.6,17.64,"563024")
        box(0,side*1.42,20.9,length,.81,.6,"693427")
        box(0,side*1.51,22.71,length,.73,.38,gold)

    def parquet():
        # Offset board joints. Use the room's existing footprint and threshold.
        for i in range(16):
            y = -60 + i*7.5
            x = -60
            while x < 60:
                b = min(60, x + (11 + i*13 % 29 if x == -60 else 39))
                t = .47 + .035*((i*19+int(x))%5)
                timber([(x,y,.12),(x,y+7.42,.12),(b-.055,y+7.42,.12),(b-.055,y,.12)],t)
                x = b

    def window(w):
        # Continue the wainscot and crown right up to the jambs.
        box(0,0,0,w,2,21,walnut)
        box(0,0,71,w,2,5,dark)
        # Continue the separate crown bands across the window header.
        for z,h,c in [(76,1,"332635"),(77,.8,gold),(77.8,3.2,"332635"),(81,2,"181623")]:
            box(0,.125,z,w,2.8,h,c)
        box(0,0,0,w,2.55,3,dark)
        box(0,0,3,w,2.55,.65,gold)
        dado(w,1)
        box(0,0,20,w+2,5.5,1.46,walnut)
        box(0,0,21.46,w+3,6,.54,gold)
        box(0,0,22,w+3.2,6.15,.46,cream)
        for j in range(5):
            x = (j-2)*w/4
            box(x,0,21.9,1.32,2.74,49.2,dark)
            box(x,1.4,22.44,.69,.15,48.6,"a36547")
        box(0,0,58,w,3,1.16,dark)
        box(0,1.52,58.35,w,.15,.29,brass)
        for h,col,depth,d in [(70,dark,1.2,6),(71,walnut,2.45,7),(73.45,brass,.42,7.5),
                               (73.87,gold,.31,7.87),(74.18,dark,1.15,8.2)]:
            box(0,2,h,w+9,d,depth,col)
        box(0,1.52,75.52,w,.71,.62,brass)
        # Curved pleats gather at a shaped brass tie, clear of the desk top.
        for k in [-1,1]:
            last = None
            for h,spread,depth,col in [
                (23.6,5.65,1.03,navy),(24.08,5.64,1.03,gold),(24.43,5.6,1.01,navy),
                (25.05,5.51,1,cream),(25.32,5.46,1,gold),(30,4.72,.91,blue),
                (36,3.86,.74,blue),(40,2.56,.45,blue),(40.4,2.91,.53,brass),
                (41,2.99,.53,gold),(42,3,.52,brass),(42.44,2.84,.49,gold),
                (43,3,.54,navy),(49,4.43,.72,blue),(58,6.37,.88,blue),
                (65,7.48,1,blue),(69,7.74,1.04,blue),(70.22,7.74,1.06,navy)
            ]:
                row=[]
                for i in range(41):
                    f=i/40
                    phase=f*5*tau
                    x=k*(32-spread+2*spread*f)
                    row.append((x,3.87+depth*cos(phase),h))
                if last:
                    for i in range(40):
                        def fold(t):
                            return .73+.4*cos(t*pi/4)+.14*sin(t*pi/4)
                        l,r=fold(i),fold(i+1)
                        face([last[i],last[i+1],row[i+1],row[i]],
                             gold if i==1 else col,[l,r,r,l])
                last=row
            rod((k*31,5,41),(k*30,5.3,36.65),.21,brass)
            ball(k*30,5.3,36.46,.59,.59,.74,gold)
            rod((k*30,5.3,36.12),(k*30,5.3,33.25),.32,"dda454",12,1.03)

    def carpet():
        # One woven field, brass key lines, inlaid corners and a compass
        # motif. Every printed detail is clear of the walking surface.
        def field(w,h,z,c):
            face([(-w,-h,z),(w,-h,z),(w,h,z),(-w,h,z)],c)
        def line(x,y,u,v,width,c,z=.32):
            m=width*.5/((x-u)**2+(y-v)**2)**.5
            a,b=(v-y)*m,(x-u)*m
            face([(x+a,y+b,z),(u+a,v+b,z),(u-a,v-b,z),(x-a,y-b,z)],c)
        def ring(radius,width,c):
            for i in range(72):
                def pt(j,r):
                    a=j*tau/72
                    return (cos(a)*r,sin(a)*r,.31)
                face([pt(i,radius),pt(i+1,radius),pt(i+1,radius-width),pt(i,radius-width)],c)
        for i,(d,c) in enumerate([(0,dark),(.36,brass),(.72,navy),(2.42,"bc9962"),
                                   (2.75,"172e57"),(4.1,"44628d"),(4.45,"213d6a")]):
            field(27-d,33-d,.17+i*.017,c)
        for k in (-1,1):
            for m in (-1,1):
                for x,y,u,v in [(14,29.7,21,29.7),(21,29.7,21,23.7),
                                (21,23.7,23.7,23.7),(23.7,23.7,23.7,19),
                                (18,29,23,24),(19,26.3,22.3,29.6)]:
                    line(k*x,m*y,k*u,m*v,.34,gold)
        ring(17,.24,"6482a0")
        ring(15.95,.5,"c2a06b")
        ring(12.1,.22,"58769c")
        ring(8,.48,"182948")
        # Neighbouring points meet on a bisector instead of crossing over
        # each other on the same plane.
        half_base = 4 * sin(pi/8) / cos(pi/8)
        for i in range(32):
            a=i*tau/32
            x,y=cos(a),sin(a)
            line(x*13.8,y*13.8,x*15.4,y*15.4,.33,"cba561")
            if i%4: continue
            length=12 if i%8 else 19
            for k,col in [(-1,"9f8056"),(1,"e1bc7e")]:
                face([(0,0,.344),(x*length,y*length,.344),
                      (x*4+y*half_base*k,y*4-x*half_base*k,.344)],col)
        disk(0,0,.36,3.5,navy)
        disk(0,0,.38,2.68,gold)
        disk(0,0,.4,2,blue)

    def wardrobe():
        # Doors face the room. Closed back sits against the west wall.
        profile(0,0,[
            (.12,10.95,10.68,.51,dark),(1.4,10.95,10.68,.51,wine),
            (1.84,11.63,11.38,.68,brass),(2.3,11.63,11.38,.68,gold),
            (2.7,11.29,11.08,.42,walnut),(51.85,11.29,11.08,.42,"62372b"),
            (52.2,11.73,11.58,.87,dark),(52.64,11.73,11.58,.87,brass),
            (53.36,12.05,11.9,1.17,walnut),(54.16,12.27,12.1,1.35,"a86539"),
            (54.51,12.31,12.14,1.39,gold),(55,12.1,11.93,1.18,walnut)
        ])
        for k in (-1,1):
            x=5.15*k
            for z,h in [(28.86,43.5),(4.97,3.55)]:
                shell(x,11.05,z,[(0,10.19,h,.12,dark),(.31,9.9,h-.26,.17,walnut),
                                 (.48,9.54,h-.7,.26,"a95f37")])
            for z,h in [(35.5,26.5),(14.6,11.8)]:
                shell(x,11.51,z,[(0,8.05,h,.75,brass),(.23,7.61,h-.44,.66,"dea258"),
                                 (.23,7.15,h-.9,.5,"69351e"),(.06,6.81,h-1.24,.4,wine)])
                timber([(x-3.05,11.61,z+h/2-1.06),(x+3.05,11.61,z+h/2-1.06),
                        (x+3.05,11.61,z-h/2+1.06),(x-3.05,11.61,z-h/2+1.06)],.94)
            for z in (21.2,26.6):
                rod((k*1.63,11.47,z),(k*1.63,12.83,z),.4,brass,12)
            rod((k*1.63,12.83,20.74),(k*1.63,12.83,27.06),.31,gold,16)
            rod((x,11.53,5),(x,12.55,5),.46,gold,16)
            for u in (-9.84,9.84):
                box(k*11.29,u,4,.3,.46,46,"ac7240")
            for z in (4,50):
                box(k*11.31,0,z,.33,19.96,.4,"b98748")

    def writing_desk():
        # Rounded hardwood top and three drawers, without the old painted slab.
        for k in (-1,1):
            for m in (-1,1):
                x,y=21.27*k,6.81*m
                for z,r,t,c in [(.12,.77,1.17,brass),(1.29,.91,11.86,walnut),
                                (13.15,1.06,.75,gold),(13.9,1.02,4.4,wine)]:
                    disk(x,y,z,r,c,t,16)
        profile(0,0,[(14,22.31,7.82,.68,wine),(14.3,22.51,7.97,.7,brass),
                      (14.63,22.31,7.87,.67,walnut),(17.96,22.31,7.87,.67,"653025"),
                      (18.12,23.45,8.98,.91,dark),(18.54,23.69,9.16,1.11,brass),
                      (18.78,23.69,9.16,1.11,gold),(19.26,23.55,9.01,1,"9a5832"),
                      (19.45,23.35,8.8,.83,walnut)])
        timber([(-22.91,-8.32,19.48),(-22.91,8.32,19.48),
                (22.91,8.32,19.48),(22.91,-8.32,19.48)],1.07)
        for x in [-14.55,0,14.55]:
            shell(x,7.85,16.19,[(0,14.38,3.33,.25,dark),(.38,13.93,3.03,.23,"8e492e"),
                                (.38,13.12,2.44,.2,brass),(.44,12.94,2.27,.15,"60302a")])
            for u in [-1.8,1.8]:
                rod((x+u,8.24,16.2),(x+u,9,16.2),.21,brass)
            rod((x-2,9,16.2),(x+2,9,16.2),.18,gold,12)

        for j,c in enumerate([wine,"2f505b","25233d","356163","97452e","793441",dark]):
            x=-19.98+j*1.62
            h=7.2+j*7%5*.53
            box(x,-3.82,19.5,1.51,5,h,c)
            box(x,-3.68,19.5+h,1.18,4.32,.06,cream)
            for a in (1,1.43,h-1.41,h-.9):
                box(x,-1.29,19.5+a,1.43,.09,.14,gold)
            box(x,-1.28,19.5+h*.52,1.09,.12,2.63,brass)
            box(x,-1.21,19.62+h*.52,.87,.06,2.39,c)
        for x in [-21.14,-9.08]:
            box(x,-3.69,19.51,.44,5.3,5,brass)
        profile(.84,.53,[(19.49,9.44,6.24,.61,wine),(19.56,9.44,6.24,.61,brass),
                          (19.6,9.16,5.97,.41,"19433d")])
        box(.95,.16,19.61,7.96,9.99,.19,"f5deb8")
        for i in range(7):
            box(.24,-3.43+i*.92,19.81,5.66 if i<6 else 3,.066,.03,"745a51")
        rod((6.44,2.87,19.8),(7.23,-3.55,19.8),.18,dark,12)
        rod((6.44,2.87,19.8),(6.35,3.59,19.8),.18,gold,10,.02)
        rod((7.14,-2.71,19.8),(7.23,-3.55,19.8),.21,brass,12)
        # Fluted brass reading lamp with an enamel shade.
        x,y=16.55,-2.61
        for z,r,h,c in [(19.49,3.36,.45,dark),(19.94,3.22,.45,brass),(20.39,2.68,.28,gold),
                        (20.67,1.21,.61,walnut),(21.28,.43,8.6,brass),(29.88,.71,1.58,gold)]:
            disk(x,y,z,r,c,h,24)
        for dx in (-4.97,4.97):
            rod((x,y,29.61),(x+dx,y,30.92),.21,brass,12)
            ball(x+dx,y,30.92,.54,.54,.54,gold)
        profile(x,y,[(29.55,4.61,2.68,.86,cream),(29.88,4.83,2.85,1.03,gold),
                     (30.19,4.79,2.81,1.03,"124134"),(31.45,4.55,2.53,1.04,"226854"),
                     (32.18,4.22,2.21,.98,"4da379"),(32.75,3.86,1.57,.91,"339980"),
                     (33,3.41,1,.83,"24715e")])
        rod((x+4.4,y,30.48),(x+4.4,y,26.34),.058,gold)
        ball(x+4.4,y,26.16,.26,.26,.37,brass)

    def lounge():
        # Bound journal, bookmark and a small porcelain cup and saucer.
        box(-2.3,1.57,17.02,8,10,.18,wine)
        box(-2.3,1.57,17.2,7.76,9.64,.98,cream)
        box(-2.3,1.57,18.18,8,10,.19,"6b2830")
        box(-6.13,1.57,17.11,.42,10,1.12,wine)
        box(-4.8,1.57,18.38,.19,9.95,.04,gold)
        box(-2.2,1.31,18.38,3.42,4.5,.04,brass)
        box(-2.2,1.31,18.42,3.14,4.22,.04,wine)
        box(.35,7.1,17.71,.53,2.3,.05,blue)
        x,y=6.18,-2.38
        disk(x,y,17.02,3.57,cream,.26,36)
        disk(x,y,17.28,3.42,gold,.12,36)
        disk(x,y,17.4,3.26,cream,.09,36)
        rod((x,y,17.48),(x,y,20.5),1.34,cream,32,2.13)
        disk(x,y,20.5,2.14,gold,.17,32)
        disk(x,y,20.67,1.95,cream,.03,32)
        disk(x,y,20.71,1.8,"573126",.02,32)
        def ear(a):
            return (x+1.67+sin(a)*1.69,y,19.15+cos(a)*1.06)
        for j in range(14):
            rod(ear(pi*j/14),ear(pi*(j+1)/14),.22,cream)

    def finish():
        # Recessed tuner dial on the bedside radio.
        box(-19,-40.82,15.08,5.64,.12,1.71,navy)
        for j in range(16):
            box(-21.47+j*.33,-40.73,16,.057,.07,.45 if j%5==0 else .22,cream)
        box(-19,-40.73,15.77,5.08,.08,.065,brass)
        box(-18.32,-40.65,15.37,.14,.08,1.19,"ff503f")
        for x in [-22.05,-15.96]:
            rod((x,-40.97,15.44),(x,-40.54,15.44),.44,brass,16)
        # Join the exposed ends of the utility pipes to the wall.
        for j in range(3):
            z=33+j*2.8
            rod((-56,-58.9,z),(-56,-55,z),.81,"c1c0bd",12)
            rod((-56,-59,z),(-56,-58.24,z),1.29,brass,16)
            rod((-56,-55.66,z),(-56,-54.34,z),.96,dark,16)
        # Shaped bed runner, including its returns over the rolled duvet.
        section=[(-12.64,9.65),(-13.35,12.19),(-12.93,13.05),(-12.24,13.48),
                 (-11.44,13.63),(11.44,13.63),(12.24,13.48),(12.93,13.05),
                 (13.35,12.19),(12.64,9.65)]
        rows=[(-12.7,navy),(-12.37,gold),(-12.15,blue),(-11.58,blue),
              (-11.43,cream),(-5.48,blue),(-5.31,cream),(-4.85,blue),(-4.56,gold),(-4.18,navy)]
        for (y,_),(v,col) in zip(rows,rows[1:]):
            for j,((x,h),(u,z)) in enumerate(zip(section,section[1:])):
                face([(-40+x,y,h),(-40+u,y,z),(-40+u,v,z),(-40+x,v,h)],col,
                     [.51,.64,.86,.96,1,.97,.9,.77,.58][j])
        # Decorative centre of the runner.
        for w,h,col in [(3.25,13.69,gold),(2.61,13.73,navy),(1.27,13.77,gold)]:
            face([(-40-w,-8.45,h),(-40,-8.45-w*.74,h),(-40+w,-8.45,h),(-40,-8.45+w*.74,h)],col)
        # Framed wall print with an original dawn motif.
        box(-58.23,2,30,1.43,30,33,dark)
        box(-57.44,2,30.49,.37,29.08,32.02,gold)
        box(-57.19,2,30.87,.32,28.31,31.3,cream)
        def print_face(x,pts,c,k=1):
            face([(x,y,z) for y,z in pts],c,k)
        print_face(-56.98,[(-10,34),(14,34),(14,59),(-10,59)],"305585",[1.6,1.6,.32,.32])
        print_face(-56.94,[(2+6.65*cos(j*tau/48),49+6.65*sin(j*tau/48)) for j in range(48)],gold)
        for j,col in enumerate(["805056","3a3b56","162941"]):
            pts=[(-10,34),(14,34)]
            for i in range(25):
                pts.append((14-i,44-j*3.22+2.19*sin(i*.32+j*2.1)+.43*cos(i*1.52)))
            print_face(-56.9+j*.05,pts,col)
        for y,z in [(-7,55),(9,51),(-6,47),(10,56),(6,57),(-3,56)]:
            print_face(-56.73,[(y-.41,z),(y,z+1.12),(y+.41,z),(y,z-1.12)],cream)
        # Secondary bronze rails above and below the picture.
        for h in [30.2,62.45]:
            box(-57.2,2,h,.62,30.12,.51,brass)

    return SimpleNamespace(lining=lining, window=window, parquet=parquet, carpet=carpet,
                           wardrobe=wardrobe, writing_desk=writing_desk, lounge=lounge, finish=finish)
