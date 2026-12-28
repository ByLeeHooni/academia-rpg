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

    def lining(length, side, top=76, bottom=23.85):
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
                if z<=bottom:continue
                q, r = 38/236, 166/236
                v=q+(r-q)*(z-max(h,bottom))/(z-h)
                h=max(h,bottom)
                paint("blue", [(x,y,z),(b,y,z),(b,y,h),(x,y,h)],
                      [(q,q),(r,q),(r,v),(q,v)], [.39,.39,.58,.58] if j==2 else .54)
        if bottom<24:dado(length, side)
        box(0,side*1.52,75.52,length,.71,.62,brass)
        box(0,side*1.63,74.95,length,.54,.56,dark)
        if bottom<24:box(0,side*1.43,24,length,.51,.35,dark)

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
                # Return the fabric to the window on both edges. The old
                # zero-thickness pleats vanished when viewed along the sill.
                back=[(row[-1][0],2.61,h),(row[0][0],2.61,h)]
                if last:
                    for i in (-1,0):
                        j=0 if i==-1 else 1
                        face([last[i],prev_back[j],back[j],row[i]],col,.7)
                    face([*prev_back,*back[::-1]],navy,.53)
                if not last or h==70.22:
                    for i in range(40):
                        face([row[i],row[i+1],(row[i+1][0],2.61,h),(row[i][0],2.61,h)],navy)
                last,prev_back=row,back

            # Closed, rounded sash around the pleats, with a central
            # rosette carrying the cord rather than a floating tassel.
            prev=None
            for z,scale,c in [(40,.92,brass),(40.13,1,gold),(40.42,1,gold),
                              (40.56,.98,brass),(41.95,.98,"c18a44"),
                              (42.1,1,brass),(42.37,1,gold),(42.5,.92,brass)]:
                def arc(t):
                    return (1 if t>=0 else -1)*abs(t)**.46
                loop=[(32*k+3.55*scale*arc(cos(i*tau/40)),
                       3.55+1.39*scale*arc(sin(i*tau/40)),z) for i in range(40)]
                if prev:
                    for i in range(40):
                        face([prev[i-1],prev[i],loop[i],loop[i-1]],c)
                else:
                    face(loop[::-1],brass)
                prev=loop
            face(prev,gold)
            x=32*k
            ball(x,4.95,41.22,1.05,.55,1.05,gold,16)
            ball(x,5.36,41.22,.63,.28,.63,navy,16)
            rod((x,5.26,41),(x,5.68,36.56),.18,gold,12)
            turned(x,5.68,[(33.12,1,brass),(33.36,.99,gold),(35.81,.43,"cc8c42"),
                   (36,.54,brass),(36.24,.54,gold),(36.32,.36,brass),
                   (36.6,.48,gold),(36.99,.29,gold),(37.06,.16,brass)],16)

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
        # Continuous mitred borders, one surface per band. Each corner
        # holds a closed lozenge with clear space on all four sides.
        def band(outer,inner,c,z):
            for i in range(4):
                face([(x,y,z) for x,y in (outer[i-1],outer[i],inner[i],inner[i-1])],c)
        def rect(d):
            return [(-27+d,-33+d),(27-d,-33+d),(27-d,33-d),(-27+d,33-d)]
        for a,b,c in [(0,.36,dark),(.36,.72,brass),(.72,2.42,navy),
                      (2.42,2.75,gold),(2.75,4.1,"172e57"),(4.1,4.45,"44628d")]:
            band(rect(a),rect(b),c,.27)
        field(22.55,28.55,.27,"213d6a")
        for k in (-1,1):
            for m in (-1,1):
                def diamond(r):
                    return [(k*(18.6+x),m*(24.6+y)) for x,y in [(0,-r),(r,0),(0,r),(-r,0)]]
                band(diamond(3.25),diamond(2.67),gold,.32)
                face([(x,y,.32) for x,y in diamond(1.33)],"dca65f")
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

    def turned(x,y,rows,n=20):
        # Revolve a continuous profile, with shaded coves between fillets.
        last=None
        for z,r,c in rows:
            rim=[(x+r*cos(tau*i/n), y+r*sin(tau*i/n), z) for i in range(n)]
            if last is None:
                face(rim[::-1],c,.42)
            else:
                for i in range(n):
                    def light(j):
                        a=tau*j/n
                        return .86-.18*cos(a)+.15*sin(a)
                    a,b=light(i-1),light(i)
                    face([last[i-1],last[i],rim[i],rim[i-1]],c,[a,b,b,a])
            last=rim
        face(last,c)

    def wardrobe():
        # Double armoire, 1.55 m wide. The jambs, door frames and fields
        # have distinct depths so their reveals still read from the entry.
        for k in (-1,1):
            for j in (-1,1):
                turned(k*15.7,j*7.4,[
                    (.12,1.19,dark),(.48,1.28,brass),(.65,1.22,gold),
                    (.94,1.06,wine),(1.62,1.52,walnut),(2.08,1.67,"925432"),
                    (2.55,1.34,wine),(2.99,1.39,brass),(3.45,1.76,walnut)])
        profile(0,0,[
            (3.43,17.92,9.1,1.18,wine),(3.87,18.65,9.85,1.52,"975430"),
            (4.23,18.76,9.96,1.63,gold),(4.47,18.76,9.96,1.63,brass),
            (4.85,18.21,9.45,1.18,walnut),(5.32,18.1,9.34,1.15,"5a3026"),
            (5.6,18.1,9.34,1.15,"84422a"),(5.87,17.79,8.5,.91,dark),
            (51.1,17.79,8.5,.91,"673828"),(51.52,18.1,9.43,1.28,wine),
            (51.86,18.32,9.71,1.36,brass),(52.04,18.32,9.71,1.36,gold),
            (52.63,18.74,10.03,1.55,"9b5939"),(52.94,18.66,10,1.49,wine),
            (53.39,19.17,10.47,1.72,walnut),(53.9,19.36,10.66,1.88,brass),
            (54.1,19.34,10.64,1.86,gold),(54.57,18.96,10.26,1.52,"a2633d")])
        # Compound curved crest with a raised central lozenge.
        last=None
        for j in range(49):
            x=(j-24)*.75
            h=54.73+5.95*(.5+.5*cos(pi*x/18))**1.65
            row=[(x,y,z) for y,z in [(7.5,54.53),(7.5,h),(9.28,h),
                 (9.61,h-.24),(9.61,h-.53),(9.27,h-.82),(9.27,54.53)]]
            if last:
                for i,c in enumerate([wine,walnut,"9e6742",gold,brass,wine,"78412a"]):
                    face([last[i-1],row[i-1],row[i],last[i]],c)
            if j in (0,48):face(row,walnut)
            last=row
        for y,w,col in [(9.64,2.58,brass),(9.69,2.21,navy),(9.75,1.46,gold)]:
            face([(-w,y,57.4),(0,y,57.4+w),(w,y,57.4),(0,y,57.4-w)],col)
        for k in (-1,1):
            x=7.92*k
            # Rounded stiles with brass collars. Recessed side panels.
            turned(16.61*k,8.37,[
                (5.76,1.13,dark),(6.09,1.28,brass),(6.48,1.35,gold),
                (7.09,1.13,walnut),(8.4,.94,"98512e"),(48.4,.94,"794227"),
                (49.41,1.14,"955339"),(49.78,1.22,brass),(50.24,1.27,gold),
                (51.26,1.17,walnut)])
            for u in (-6.92,6.92):
                box(17.92*k,u,6.1,.74,1.37,44.9,"8e4f2b")
                box(18.04*k,u*.85,6.86,.41,.18,43.4,brass)
            for h in (6.87,28.24,50.05):
                box(17.89*k,0,h-.77,.88,12.62,1.5,walnut)
                box(18.35*k,0,h-.1,.12,12.42,.2,brass)
            # Solid raised door with a wide bevel and two carved panels.
            shell(x,8.42,31.57,[(0,15.65,38.61,.24,dark),(.45,15.58,38.48,.27,wine),
                (.79,15.49,38.38,.36,"b27142"),(1.09,15.21,38.05,.42,"905031"),
                (1.09,14.83,37.62,.45,"633225"),(1.19,14.58,37.4,.49,"a65f36")])
            for z,h in [(37.25,23.6),(19.08,10.93)]:
                shell(x,9.59,z,[(0,12.98,h,1.27,wine),(.28,12.71,h-.32,1.23,"734024"),
                    (.55,12.32,h-.77,1.1,brass),(.6,12.05,h-1.08,.98,gold),
                    (.57,11.81,h-1.32,.91,"9a5734"),(.19,11.14,h-2.07,.78,"4f261c"),
                    (.17,10.54,h-2.61,.74,"47201e"),(.57,9.63,h-3.48,.67,"a16039"),
                    (.67,9.31,h-3.81,.59,"81442a")])
            for z in (16,31,46):
                turned(k*15.42,9.41,[(z-1.25,.31,brass),(z-1.07,.36,gold),
                       (z-.84,.31,brass),(z+1,.31,brass),(z+1.15,.34,gold)],12)
            shell(x,8.48,8.86,[(0,15.46,5.64,.32,dark),(.68,15.26,5.45,.32,wine),
                (1.17,14.83,5.02,.38,"a65d32"),(1.17,13.22,3.48,.25,brass),
                (1.08,12.81,3.06,.22,"66311e")])
            for u in [-2.1,2.1]:
                rod((x+u,9.51,9),(x+u,10.62,9),.34,brass,12)
            rod((x-2.29,10.62,9),(x+2.29,10.62,9),.26,gold,16)
            hx=k*1.49
            shell(hx,9.56,28.9,[(0,1.74,9.3,.83,wine),(.43,1.65,9.17,.78,brass),
                                 (.59,1.37,8.82,.65,"814b29")])
            for z in (25.72,32.08):
                rod((hx,10,z),(hx,11.74,z),.37,brass,16)
                ball(hx,11.7,z,.58,.58,.58,gold,16)
            turned(hx,11.74,[(25.74,.34,brass),(26.67,.35,gold),(26.91,.41,brass),
                (30.88,.41,"482525"),(31.1,.4,brass),(32.1,.35,gold)],16)

    def seat(blue=blue,navy=navy,piping="31558b",top="345789"):
        for k in (-1,1):
            for m in (-1,1):
                x,y=5.34*k,4.82*m
                turned(x,y,[(.13,.74,dark),(.48,.78,brass),(.83,.69,gold),
                   (1.26,.59,wine),(6.36,.49,walnut),(7.9,.74,"9e5531"),
                   (8.7,.65,wine),(9.23,.81,brass),(10.52,.88,walnut)],14)
            rod((k*5.34,-4.82,4.68),(k*5.34,4.82,4.68),.32,walnut,12)
            rod((k*5.34,4.82,10),(k*5.42,7.08,26.18),.63,walnut,18)
            ball(k*5.42,7.08,26.18,.72,.72,.72,brass,16)
            rod((k*5.42,6.94,25.1),(k*5.42,7.01,25.61),.69,gold,18)
        rod((-5.34,0,4.68),(5.34,0,4.68),.36,wine,14)
        profile(0,0,[(9.88,5.97,5.36,1.05,wine),(10.42,6.48,5.93,1.38,walnut),
            (10.84,6.62,6,1.5,brass),(11.06,6.62,6,1.5,gold),
            (11.39,6.42,5.86,1.36,walnut),(11.53,6.05,5.53,1.07,navy),
            (11.97,6.15,5.62,1.16,blue),(12.08,6.11,5.6,1.17,"c39b65"),
            (12.65,5.88,5.4,1.21,piping),(13.01,5.4,4.96,1.36,blue),
            (13.26,4.45,4.14,1.34,top)])
        for j in range(3):
            h=15.8+4*j
            d=5.7+j*.54
            b=1.98 if j<2 else 3.12
            shell(0,d,h, [(-.54,10.51,b,.54,"6b331e"),(-.36,10.62,b+.24,.53,"c98e47"),
                          (.21,10.61,b+.2,.55,walnut),(.47,10.41,b-.06,.48,"a16132"),
                          (.5,9.85,b-.51,.46,"663421")])
        for x in [-3.96,3.96]:
            rod((x,7.21,23.8),(x,7.44,23.8),.28,gold,12)

    def vessel():
        turned(0,0,[(.13,3.15,dark),(.46,3.44,brass),(.8,3.51,gold),
             (1.12,3.46,wine),(9.76,4.48,"66392c"),(10,4.52,brass),
             (10.55,4.68,"895128"),(10.95,4.84,gold),(11.16,4.73,brass),
             (11.16,4.29,gold),(10.89,4.13,dark),(1.37,2.74,"25151c")],32)
        for i in range(18):
            a=tau*i/18
            rod((3.46*cos(a),3.46*sin(a),1.1),(4.45*cos(a),4.45*sin(a),9.71),
                .088,"bf8851",6)

    def tea_table():
        turned(0,0,[(1,2.83,dark),(1.46,3.18,walnut),(1.79,3.22,gold),
            (2.2,2.85,"965532"),(3.64,2.16,walnut),(4.45,2.46,brass),
            (5.51,2.45,gold),(6.09,1.78,wine),(9.74,1.38,walnut),
            (10.84,1.81,"9b603b"),(11.28,2.19,brass),(11.54,2.28,gold),
            (12.1,2.1,walnut),(13.7,4.11,walnut),(14.6,7.14,wine)],28)
        for i in range(3):
            a = i*tau/3
            def foot(r,z):
                return (cos(a)*r,sin(a)*r,z)
            rod(foot(1.8,3.97),foot(6.6,3.34),1.1,walnut,14,1.23)
            rod(foot(6.48,3.36),foot(10.36,1.98),1.27,walnut,14,.92)
            ball(*foot(6.54,3.34),1.28,1.28,1.28,walnut,14)
            ball(*foot(10.3,1.95),1.07,1.07,1.05,brass,14)
        turned(0,0,[(14.51,11.6,dark),(14.97,12.51,walnut),(15.23,12.65,gold),
            (15.6,13.37,"9e552e"),(15.95,13.61,walnut),(16.36,13.61,brass),
            (16.55,13.52,gold),(16.94,13.12,walnut),(17,12.18,"854026"),
            (17,11.96,gold),(17,11.76,wine),(17,11.34,"94502e")],64)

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
            # Separate covers, signatures and a rounded, gilded spine.
            front=-1.32+.18*sin(j*2)
            for dx in (-.689,.689):
                box(x+dx,front-2.5,19.5,.13,4.96,h,c)
            box(x,front-2.41,19.58,1.23,4.58,h-.19,"eed4ac")
            for u in (-.35,-.14,.27,.49):
                box(x+u,front-2.41,19.5+h-.105,.019,4.52,.01,"b09575")
            def curve(a,r=.755):
                return x+r*sin(a),front-.13+r*cos(a)*.53
            for z,t,r,col in [(0,h,.755,c),(.72,.12,.789,brass),(.92,.055,.79,gold),
                                (h-.93,.12,.79,gold),(h-1.17,.058,.792,brass)]:
                for n in range(8):
                    p,q=[curve((k/8-.5)*pi,r) for k in (n,n+1)]
                    face([(*p,19.5+z),(*q,19.5+z),(*q,19.5+z+t),(*p,19.5+z+t)],col,.59+.42*sin((n+.5)*pi/8))
            y=front+.286
            for n in range(j%3+1):
                box(x,y,19.5+h*.65+n*.27,.74-n*.08,.06,.09,gold)
            for k in (-1,1):
                rod((x+.33*k,y,19.5+h*.42),(x,y,19.5+h*.42+.56),.054,gold,5)
                rod((x+.33*k,y,19.5+h*.42),(x,y,19.5+h*.42-.56),.054,gold,5)
        for x in [-21.14,-9.08]:
            box(x,-3.69,19.51,.44,5.3,5,brass)
        profile(.84,.53,[(19.49,9.44,6.24,.61,wine),(19.56,9.44,6.24,.61,brass),
                          (19.6,9.16,5.97,.41,"19433d")])
        # A page of field notes with a folded corner and a stamped seal.
        box(.95,.16,19.61,7.96,9.99,.13,"c9a375")
        box(.95,.16,19.75,7.91,9.96,.039,"ffe8bf")
        for i in range(9):
            y=-2.29+i*.71
            for j in range(4-(i%4==3)):
                w=.89+.41*sin(i*4+j*1.7)
                box(-1.48+j*1.55,y,19.792,w,.068,.012,"52423c")
        for i in range(2):box(-.28,-3.91+i*.37,19.793,3.99-i*1.4,.144,.01,navy)
        disk(3.47,3.75,19.8,.76,"a92a3e",.086,14)
        disk(3.47,3.75,19.89,.55,"7a1425",.044,14)
        face([(3.46+u,3.75+v,19.94) for u,v in [(0,-.47),(.28,0),(0,.47),(-.28,0)]],gold)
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

    def planter():
        turned(0,0,[
            (.12,4.51,dark),(.45,4.91,brass),(.71,4.9,gold),(.94,4.52,navy),
            (2.17,4.89,blue),(5.65,5.98,"305880"),(8.89,6.27,"22385b"),
            (9.2,6.23,brass),(9.53,6.06,gold),(9.94,6.04,navy),
            (10.16,6.53,brass),(10.53,6.6,gold),(10.91,6.32,"995a27"),
            (10.91,5.81,navy),(10.12,5.64,wine),(10.12,5.35,"331f21")],40)
        # Each leaf curls over its stem and folds along a raised central vein.
        for i in range(23):
            a=i*2.39996
            height=14+(i*7%17)
            reach=13-height*.31+(i%4)*.82
            tint=["547c45","77914e","426a42","889a51","67884a"][i%5]
            def leaf(t,u):
                spread=sin(pi*t)**.74
                w=(1.75+.36*(i%3))*spread
                r=1.1+reach*(.1+.9*t**1.25)
                h=11.8+height*(1-(1-t)**1.86)-reach*.84*t**3
                h+=w*(.16*u-.4*abs(u))
                twist=a+.29*t
                return (r*cos(twist)-u*w*sin(twist),r*sin(twist)+u*w*cos(twist),h)
            rod((cos(a)*1.45,sin(a)*1.45,10.1),leaf(.11,0),.19,"40532a",7,.1)
            last=None
            for j in range(12):
                t=.006+.988*j/11
                row=[leaf(t,u) for u in [-1,-.042,.042,1]]
                if last:
                    for m,shade in enumerate([.68,1.51,1.07]):
                        face([last[m],last[m+1],row[m+1],row[m]],tint,shade*(.62+.43*t))
                last=row

    def pendant():
        turned(0,0,[(66,.32,brass),(78,.32,wine),(78.53,1.33,brass),
            (79,1.51,gold),(79.68,2.29,walnut),(80.55,3.29,brass),
            (81,3.42,gold),(81.76,4.17,wine),(82.96,4.34,"542d26")],32)
        # Opaline bowl with a brass finial, rolled lip and twelve ribs.
        turned(0,0,[(54.8,.53,brass),(55.16,.89,gold),(55.57,1.32,"9c6338"),
            (55.96,1.51,gold),(56.1,2.42,cream),(56.48,4.76,"ffe4ab"),
            (57.06,7.38,"ffe8c0"),(57.88,9.8,"ffedc8"),(58,10.2,"b2763b"),
            (58.41,10.36,gold),(58.74,10.26,"784329"),(59,10,navy),
            (59.3,9.85,gold),(62.9,5.42,"dfcab3"),(64.36,3.84,cream),
            (64.69,3.58,brass),(65.42,2.14,walnut),(65.75,1.89,gold),
            (66.41,1.02,brass),(66.73,.81,gold)],48)
        for i in range(12):
            a=tau*i/12
            last=None
            for r,z in [(10.03,59.19),(5.46,62.92),(3.87,64.41)]:
                pt=(r*cos(a),r*sin(a),z)
                if last:rod(last,pt,.09,brass,6)
                last=pt

    def lounge():
        # Bound journal, bookmark and a small porcelain cup and saucer.
        profile(-2.3,1.57,[(17.02,3.96,4.97,.29,wine),(17.15,4,5,.33,"974d38"),
                          (17.21,3.88,4.83,.21,dark),(18.15,3.88,4.83,.21,cream),
                          (18.2,3.99,4.99,.33,wine),(18.37,4,5,.34,"6b2830")])
        box(-6.13,1.57,17.11,.42,10,1.12,wine)
        box(-4.8,1.57,18.38,.19,9.95,.04,gold)
        box(-2.2,1.31,18.38,3.42,4.5,.04,brass)
        box(-2.2,1.31,18.42,3.14,4.22,.04,wine)
        box(.35,7.1,17.71,.53,2.3,.05,blue)
        x,y=6.18,-2.38
        for i in range(8):
            a=i*pi/4
            face([(-2.2+r*cos(a+t),1.31+r*sin(a+t),18.48)
                  for r,t in [(.19,0),(.62,.29),(1.36,0),(.62,-.29)]],gold)
        porcelain(x,y,17.02)

    def porcelain(x,y,h):
        # Rolled saucer, raised foot, porcelain lip and a recessed meniscus.
        turned(x,y,[(h+z,r,c) for z,r,c in [
            (0,1.68,walnut),(.13,2.8,cream),(.48,3.53,cream),(.57,3.55,gold),
            (.59,3.42,cream),(.25,2.26,cream),(.23,2.13,brass),(.22,1.96,cream),
            (.22,1.24,cream),(.38,1.26,gold),(.48,1.16,cream),(.88,1.68,cream),
            (1.27,1.88,"ffe1bb"),(2,2.03,cream),(2.32,2.04,navy),(2.45,2.04,gold),
            (2.76,2.04,cream),(2.88,2.08,gold),(2.93,2.04,gold),(2.93,1.9,cream),
            (2.84,1.89,cream),(2.53,1.88,"ddac77"),(2.48,1.87,"783a17"),
            (2.43,1.73,"442015"),(2.43,1.56,"492416")]],36)
        def ear(a):
            return (x+1.65+sin(a)*1.61,y,h+1.68+cos(a)*.86)
        for j in range(14):
            rod(ear(pi*j/14),ear(pi*(j+1)/14),.19,gold if j in (2,11) else cream)
        for j in range(10):
            a=1.76+j*.088
            rod((x+1.51*cos(a),y+1.51*sin(a),h+2.442),
                (x+1.51*cos(a+.088),y+1.51*sin(a+.088),h+2.442),.032,"d68e60",5)

    def finish():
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

    return SimpleNamespace(turned=turned, porcelain=porcelain, planter=planter, pendant=pendant, lining=lining, window=window, parquet=parquet, carpet=carpet,
                           wardrobe=wardrobe, seat=seat, vessel=vessel, tea_table=tea_table, writing_desk=writing_desk, lounge=lounge, finish=finish)
