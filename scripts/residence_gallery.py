"""Residential gallery. Local +Y points into the hall, 25 units per metre."""
from math import sin, cos, pi, tau
from types import SimpleNamespace


def details(face, box, disk, models):
    rod, ball = models.rod, models.ball
    shadow, ink, walnut = "211622", "302335", "733726"
    amber, gilt, bronze = "ffca78", "eab462", "a16432"
    green, ivory = "194544", "eed6af"

    def panel(x,y,z,w,h,r,d,c):
        # Chamfered face, with a narrow bevel catching the overhead light.
        def loop(a,b,t):
            return [(x+u,y+t,z+v) for u,v in
                [(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]]
        prev=loop(w/2,h/2,0)
        edge=min(.24,d*.4)
        for row in (loop(w/2,h/2,d-edge),loop(w/2-edge,h/2-edge,d)):
            for j in range(8):
                face([prev[j-1],prev[j],row[j],row[j-1]],c,.62+.45*sin(j*pi/8))
            prev=row
        face(prev,c)

    def gem(x,y,z,w,h,c):
        face([(x-w,y,z),(x,y,z+h),(x+w,y,z),(x,y,z-h)],c)

    def pier():
        panel(0,1.43,39.6,5.5,73, .66,1.05,shadow)
        for x in [-1.99,1.99]:
            rod((x,2.62,5),(x,2.62,74),.34,bronze,8)
        for z,h,w,c in [(0,4,6,shadow),(4,.65,6,gilt),(19,1,5.8,bronze),
                        (22,2,6,gilt),(64,.8,5.8,bronze),(71,3,6,walnut),(74,1,6,gilt)]:
            box(0,2.53,z,w,1.34,h,c)
        panel(0,2.49,44,2.85,38,.55,.4,walnut)
        for z,w,r,c in [(49,3.82,1.6,shadow),(50.6,3.5,.54,gilt),
                        (59.9,3.52,.66,gilt),(60.56,3.76,.55,shadow)]:
            disk(0,3.32,z,w*.5,c,r,12)
        disk(0,3.32,51.14,1.37,"ffda89",8.76,12)
        for i in range(6):
            a=i*pi/5
            x=1.42*cos(a)
            y=3.32+1.42*sin(a)
            rod((x,y,51.1),(x,y,60),.085,bronze,5)
        ball(0,3.32,61.15,.74,.74,.82,gilt)
        gem(0,2.94,34,1,2.41,gilt)

    def casing():
        # Cast bronze reader with a recessed badge slot and pilot lamp.
        panel(0,1.52,0,6.55,10.1,.86,1.92,shadow)
        panel(0,3.44,0,6.08,9.68,.77,.53,bronze)
        panel(0,3.97,0,5.58,9.18,.74,.39,"373543")
        panel(0,4.36,.13,4.52,4.78,.48,.29,"101624")
        box(0,4.71,1.5,3.45,.18,.37,"56f3ce")
        for i in range(3):
            box(0,4.45,-3.88+i*.45,2.8,.24,.19,shadow)
        for r in (.54,1.03,1.52):
            for i in range(6):
                def pt(j):
                    a=(j-3)*.34
                    return (-1.04+r*cos(a),4.75,-.62+r*sin(a))
                rod(pt(i),pt(i+1),.071,ivory,5)

    def surround(w,number):
        for k in (-1,1):
            x=k*(w*.5+.48)
            for z,h,l,c in [(0,4,4.4,shadow),(4,.55,4.4,gilt),(4.55,52.3,3.36,walnut),
                            (56.85,.62,4,gilt),(57.47,2.58,4.48,bronze)]:
                box(x,5.28,z,l,1.02,h,c)
            for dx in (-1,1):
                rod((x+dx,5.79,4.55),(x+dx,5.79,56.85),.22,gilt,8)

    def directory():
        # Dark vitreous enamel set in an aged, stepped brass rim.
        panel(0,1.3,0,19.2,23.9,2.3,2.94,shadow)
        panel(0,4.24,0,18.89,23.57,2.18,.59,bronze)
        panel(0,4.83,0,18.22,22.9,1.98,.38,gilt)
        panel(0,5.21,0,17.79,22.43,1.79,.24,ink)
        panel(0,5.45,0,16.79,21.36,1.32,.22,"0a141f")
        for side in (-1,1):
            for end in (-1,1):
                x,z=side*8.39,end*9.98
                ball(x,5.5,z,.35,.17,.35,gilt,8)
                rod((x-.19,5.663,z-.09*side),(x+.19,5.663,z+.09*side),.052,shadow,5)
            for j in range(9):
                x=side*(8.96+.09*sin(j*2.42))
                z=8.4*sin(2.54*j+side)
                rod((x,5.213,z),(x+.046,5.22,z+.25+.18*cos(j)),.036,bronze,5)
        for i in range(18):
            t=i*pi/18
            rod((4.7*cos(t),4.72,11.4+2.21*sin(t)),
                (4.7*cos(t+pi/18),4.72,11.4+2.21*sin(t+pi/18)),.24,bronze)
        gem(0,5.53,11.75,1.1,1.92,gilt)
        gem(0,5.56,11.75,.62,1.12,"8c0b28")

    def lightbox():
        # Recessed twin tubes with ceramic sockets, louvres and retaining clips.
        for z,w,d,h,c in [(81.98,15.3,46.2,1,shadow),(80.1,14.5,45.4,1.88,"514652"),
                            (79.68,13.9,44.8,.42,bronze),(79.48,12.8,43.8,.2,"cbc8bb")]:
            box(0,0,z,w,d,h,c)
        for k in (-1,1):
            box(k*6.4,0,78.1,.61,44,1.58,"4c4452")
            box(0,k*21,77.9,12.2,2,1.58,ink)
            for i in range(3):
                box(0,k*(20.36+i*.53),77.77,8.4,.22,.13,"8f7962")
            for j in (-1,1):
                box(k*3,j*19.63,77.71,3.2,1.13,1.77,"867879")
            for j in (-13.4,0,13.4):
                box(k*6.3,j,77.83,1.25,.81,2.49,bronze)
        box(0,0,78.16,.59,40,1.32,shadow)

    def mural():
        # Pinned notices under a machined display rail.
        panel(0,1.48,43,38,27,1.7,.86,shadow)
        panel(0,2.34,43,37.26,26.25,1.38,.42,bronze)
        panel(0,2.76,43,36.38,25.43,1.13,.35,green)
        for x,z,w,h,c in [(-10.8,41.23,9.8,14.8,"f4dfb7"),(.52,40,9.5,13.8,"9d2041"),
                          (10.6,42.58,8.44,12.84,"f2dec5")]:
            box(x,3.25,z-h/2,w,.25,h,c)
            ball(x,3.6,z+h/2-.7,.42,.32,.42,gilt)
            if x<0 or x>2:
                box(x,3.42,z+2,w*.76,.08,2,"88203b")
                for j in range(5):
                    box(x,3.43,z+.12-j*.81,w*(.68-.05*(j%3)),.09,.28,"493444")
            else:
                gem(x,3.44,z,3.96,4.86,ivory)
                gem(x,3.5,z,3.28,3.8,shadow)
                ball(x,3.61,z,1.67,.21,1.67,"e03258")
        box(0,3.5,49.8,32,.2,.19,gilt)
        box(0,3.43,56,38,2.46,.57,walnut)

    def crest():
        panel(0,1.51,43,20,27,2.25,1,shadow)
        panel(0,2.51,43,19.2,26.22,2.06,.37,bronze)
        panel(0,2.88,43,18.48,25.48,1.91,.36,"651431")
        for i in range(8):
            a=i*tau/8
            def point(t,r):
                return (r*cos(t),3.36,45+r*sin(t))
            face([point(a,7.62 if i%2==0 else 5.3),point(a+.37,2.36),
                  point(a,1.84),point(a-.37,2.36)],gilt if i%2 else ivory)
        gem(0,3.39,45,1.71,1.71,amber)
        box(0,3.36,36.9,14,.15,.22,gilt)

    return SimpleNamespace(**{f.__name__:f for f in (pier,casing,directory,surround,lightbox,mural,crest)})
