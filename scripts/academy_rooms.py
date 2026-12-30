"""Classroom kit for academy.py. One unit = 40 mm, +Y faces the rear doors."""
# Cut ventilation slots and pocket pulls into the visual design of the two leaves.
def class_leaf(m, w, k, c):
    walnut='643338'
    box(m,0,.15,w-.09,1.32,58.75,walnut)
    for side in [-1,1]:
        def panel(x,z,b,h,t,col):
            box(m+x,side*t,z,b,.09,h,col)
        panel(0,1,w-1.6,56,.72,c)
        for edge in [-1,1]:
            panel(edge*(w/2-1),1,.36,56,.78,brass)
        panel(0,1,w-1.2,2.6,.79,brass)
        panel(0,2.2,w-1.2,.2,.86,gold)
        panel(0,5,w-4,17,.79,ink)
        panel(0,5.5,w-5,16,.86,walnut)
        for h in range(7,14):
            panel(0,h,w-7,.64,.92,trim)
            panel(0,h+.5,w-7,.12,.98,'b18065')
        panel(0,33,w-3.6,21,.78,gold)
        panel(0,33.4,w-4.4,20.2,.83,ink)
        panel(0,34,w-5.6,19,.89,'8394a6')
        for t in (-1,1):panel(3.1*t,34,.32,19,.96,trim)
        for t in [40,46]:panel(0,t,w-5.6,.42,.96,trim)
        panel(-k*6,23.4,3.4,8,.79,gold)
        panel(-k*6,24,2.7,6.8,.88,ink)
        panel(-k*6,24.2,1.4,6,.97,'5e464a')

def rounded(x,y,z,w,d,h,r,c):
    rim=[]
    for j,(a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for n in range(4):
            t=(j+n/3)*pi/2
            rim.append((x+a*(w/2-r)+r*cos(t),y+b*(d/2-r)+r*sin(t)))
    face([(a,b,z+h) for a,b in reversed(rim)],c)
    face([(a,b,z) for a,b in rim],c,.35)
    for j,(a,b) in enumerate(rim):
        u,v=rim[j-1]
        face([(u,v,z),(u,v,z+h),(a,b,z+h),(a,b,z)],c,[.54,.94,.94,.54])

def pupil_chair():
    # Bend the slotted Forma backrest around a shallow arc before instancing.
    def bend(x,y,z):
        return x,5.7-.027*x*x+.13*z+y,18.4+z
    # Split wide triangles along the bend axis first. Otherwise the thin front
    # and rear skins can cross when opposite diagonals span the hand grip.
    def clip(vertices,cut,sign):
        result=[]
        for a,b in zip(vertices[-1:]+vertices[:-1],vertices):
            if (a[0]-cut)*(b[0]-cut)<0:
                t=(cut-a[0])/(b[0]-a[0])
                result.append((cut,*(a[j]+(b[j]-a[j])*t for j in [1,2])))
            if (b[0]-cut)*sign>=0:result.append(b)
        return result
    data=Path(__file__).with_name('class-back.stl').read_bytes()
    for off in range(84,len(data),50):
        n=struct.unpack_from('<12f',data,off)
        tri=[(n[i]/40,n[i+2]/40,n[i+1]/40) for i in (3,6,9)]
        for j in range(-5,6):
            patch=clip(clip(tri,j-.5,1),j+.5,-1)
            if len(patch)>2:
                face([bend(*p) for p in patch],'b36a3b',.78+.2*n[1]+.12*n[2])
    for k in (-1,1):
        x=k*4.3
        for z in (.875,-1.5):
            rod(bend(x,-.55,z),bend(x,.36,z),.2,brass,10)
        rod((x,4,10.4),bend(x,-.65,2),.37,'424656')
        rod((x,-4.3,10.3),(x,4.2,10.3),.43,steel)
        for f in [-1,1]:
            rod((x,f*4.7,.3),(x,f*3.8,10.3),.41,'54586a')
            disk(x,f*4.7,.08,.54,ink,1.05,8)
    rounded(0,0,10.6,11.4,10,.66,1.23,'c0824c')
    rounded(0,0,10.45,11.45,10.1,.22,1.23,trim)
    rod((-4.3,-3.8,6.5),(4.3,-3.8,6.5),.28,steel)

def pupil_table():
    rounded(0,0,18,22,14,1.16,1.14,'78402b')
    rounded(0,0,19.12,22.1,14.1,.33,1.18,'dfaa65')
    rounded(0,0,17.35,20.5,12.6,.67,.8,navy)
    box(0,0,13,18.2,11,.43,steel)
    box(0,-5.3,13,18.2,.44,4.4,'3e4756')
    for k in (-1,1):
        x=k*9
        box(x,0,13,.41,11,4.42,'556074')
        for j in (-1,1):
            rod((x,j*5.65,.32),(x,j*4.88,17.5),.49,'797e82')
            disk(x,j*5.65,.09,.62,ink,1.33,10)
            disk(x,j*5,14.8,.64,navy,2.55,10)
        rod((x,-5.48,4),(x,5.48,4),.37,'525462')
    for j in range(4):box(-4,1,13.5+j*.76,7,8,.7,[wine,cream,jade,wood][j])
    for a,b in [((9,2,15),(10.7,2,14)),((10.7,2,14),(11.2,2,15.5))]:rod(a,b,.18,brass)

def notebook(c):
    box(0,0,0,6.6,8.7,.09,c)
    box(0,0,.09,6.45,8.5,.36,cream)
    box(0,0,.45,6.6,8.7,.09,c)
    box(-3.16,0,.01,.35,8.7,.58,ink)
    box(.32,-1.8,.55,4.1,2.6,.04,cream)
    for j in range(3):box(.33,-2.5+j*.6,.6,3.1,.13,.03,steel)
    rod((-8.1,-2,.14),(-6,2,.14),.145,gold)
    rod((-6,2,.14),(-5.72,2.53,.14),.14,wood,8,.02)

def book_open():
    for k in (-1,1):
        box(k*3.28,0,.04,6.54,9,.31,cream)
        for j in range(10):
            box(k*3.29,-3.6+j*.74,.36,4.4+.63*cos(j),.09,.025,steel)
    rod((6,-4,.51),(2,1,.51),.17,ink)

def bag(col):
    rounded(0,0,0,9,4,7,.95,col)
    rounded(0,1.78,1,7,1.5,3.55,.6,trim)
    for k in (-2,2):
        box(k,2.66,2,.8,.34,3.77,'945437')
        box(k,2.89,3,1.15,.29,.87,brass)
        rod((k,0,7),(k,0,8.54),.29,trim)
    rod((-2,0,8.54),(2,0,8.54),.3,trim)

def casement(room,j):
    global zone
    # The simulated horizon stays behind the wooden muntins. Each panel has
    # its own folded silhouette, weighted hem and sliding rings.
    start={key:len(value[0]) for key,value in batches.items()} if room==2 else {}
    box(0,2.7,22,103,1.65,45,trim)
    box(0,3.7,23,100,.55,43,'afd5fc')
    box(0,4.4,21,107,5.4,1.5,'aa6335')
    box(0,4.5,22.35,107,5.4,.38,gold)
    for t in (-50,-25,0,25,50):
        box(t,4.6,22,1.1,1.3,45,navy)
        box(t+.4,5.31,22,.19,.28,45,brass)
    for z in (22.6,53,65.7):box(0,4.7,z,101,1.6,1.32,trim)
    for k in (-1,1):
        rod((54*k,2,70),(54*k,9,70),.8,brass)
        disk(54*k,9,68,1.4,gold,3,10)
    rod((-55,9,69),(55,9,69),.62,gold,12)
    box(0,6,71,110,10,3.3,trim)
    box(0,11.2,71.62,110,.5,.55,brass)
    box(0,6,74,112,11,.8,'aa603d')
    old=zone
    for k in (-1,1):
        zone=f'Drape{room}{j}'+('L' if k<0 else 'R')
        # Runtime spreads the pleats along the rail. Full span for editing in Blender.
        def knot(n,z):
            u=n/48
            return (k*(53-u*(53.12+.08*cos(z*.08))),9.4+1.51*sin(n*pi/4)+.03*n/2+.42*k,z+.4*sin(n*.7)*max(0,1-z/25))
        for n in range(48):
            for a,b in [(6,7),(7,7.56),(7.56,9),(9,9.32),(9.32,20),(20,38),(38,55),(55,66),(66,67)]:
                def shade(t):return .74+.34*cos(t*pi/4)+.08*sin(t*pi/4)
                face([knot(n,a),knot(n+1,a),knot(n+1,b),knot(n,b)],gold if a in (7,9,66) else ['3953a4','9b2851','822341'][room],[shade(n),shade(n+1),shade(n+1),shade(n)])
            if n%8==0:rod(knot(n,66),(knot(n,67)[0],9,69),.38,brass)
    zone=old
    if room==2:
        # North-facing faculty casement is wider than the classroom modules.
        center=point(0,0,0)[0]
        for key,(vs,_,_) in batches.items():
            for idx in range(start.get(key,0),len(vs)):
                x,y,z=vs[idx]
                vs[idx]=(center+(x-center)*1.25,y,z)

def classroom(i,x):
    global zone
    name='AB'[i]
    side=1 if not i else -1
    zone='Sala2'+name
    accent=['27427b','772840'][i]
    # Roller chalkboard on a raised teaching platform.
    frame(x,160)
    rounded(0,31,.08,209,57,2.6,2.6,'602e28')
    rounded(0,31,2.68,210,57.3,.38,2.67,'c08249')
    for b in range(7):box(0,8+b*7.5,3.07,206,7.4,.12,'ab6337' if b%2 else 'bc7448')
    box(0,59.8,1.53,205,.28,.52,brass)
    box(0,4,20,208,4,46,trim)
    for k in (-1,1):
        q=50*k
        box(q,6.3,23,99.2,1.7,40,'ba8856')
        box(q,7.3,24,97,.65,38,'154641' if i else '16473d')
        for h in [21,64]:
            rod((q-49,7,h),(q+49,7,h),.63,brass)
        for j in range(5):disk(q-41+2.7*j,9.4,22.42,.92,['edf5bf',red,jade,gold,white][j],.87,10)
        box(q*2.038,6.8,21,2.2,2,44,steel)
        for h in (29,56):box(q*2.04,7.9,h,2.6,.8,4,brass)
    box(0,8,21,207,5,1.38,wood)
    box(0,10.6,22,207,.4,.81,gold)
    box(23,9,22.43,7,2,1,ink)
    box(23,9,23.46,7,2,.52,red)
    for j in range(3):rod((-9+j*4,9,22.74),(-6+j*4,9,22.74),.29,cream)
    # Chalk diagrams for two different lessons.
    sign(-53,7.82,54,['O  ENIGMA  DA  SOMBRA','PARADOXO  DO  MENTIROSO'][i],6.4,'f6e6ac')
    box(-52,7.83,50,80,.14,.19,white)
    sign(-53,7.82,43,['A  +  B  =  16','ESTA  FRASE  É  FALSA.'][i],6.7)
    sign(-53,7.82,34,['B  –  A  =  02','VERDADEIRO  OU  FALSO?'][i],6.4)
    sign(69,7.82,44,'2–'+name,21,'f3d788')
    pts=[(11,31),(30,55),(42,31),(11,31),(29,42),(42,31)]
    for a,b in zip(pts,pts[1:]):rod((a[0],7.97,a[1]),(b[0],7.97,b[1]),.21,cream,6)
    for a,b in pts[:3]:rod((a,7.95,b),(a,8.12,b),1.1,gold)
    for k in (-1,1):
        rod((k*71,2,69),(k*71,15,69),.46,steel)
        box(k*48,15,68,93,6,2,navy)
        rod((k*48-44,15,67.5),(k*48+44,15,67.5),.76,'fff8c6')
    # Teacher's desk, framed front, brass rails, attendance ledger and pen cup.
    q=28*side
    box(q,42,4,46,17,21,'63302b')
    for k in (-1,1):
        box(q+k*22,42,3.2,2.75,18,23,wood)
        box(q+k*22,42,3.2,3,18.3,1.6,brass)
    box(q,51,6,40,1,17,brass)
    box(q,51.6,6.6,39,.4,15.8,accent)
    place(crest,q,52,14.4)
    rounded(q,42,25,49,20,1.77,1.2,'cc904a')
    place(book_open,q-4,43,26.8,pi+.08)
    for j in range(3):place(notebook,q-15,40,26.8+.65*j,.13*j,[navy,wine,wood][j])
    disk(q+17,44,26.8,1.9,jade,3.7,14)
    for j in range(5):rod((q+17,44,29),(q+17+2*cos(j),44+sin(j),32.3+j*.33),.18,[gold,ink][j%2])
    furniture(q,42,49,20)
    # Side banners and room speaker.
    for k in (-1,1):
        a=120*k
        rod((a-11,4,68),(a+11,4,68),.55,brass)
        face([(a-9,4,68),(a+9,4,68),(a+9,4,30),(a,4,23),(a-9,4,30)],accent)
        for v in (-8,8):box(a+v,4.15,30,.34,.15,38,brass)
        place(crest,a,4.6,48)
        sign(a,4.3,36,'II',7)
    box(0,4,69,18,4,10,wood)
    for j in range(7):box(0,6.14,70+j*1.2,15,.44,.75,ink)
    frame(0,0)
    for a in range(4):
        for b in range(4):
            q=x+(a-1.5)*62;t=279+b*62
            n=a*4+b+i*5
            place(pupil_table,q,t,.01)
            place(pupil_chair,q+1.37*sin(n),t+12+1.51*cos(n),0,.15*cos(n*4))
            furniture(q,t+5.6,23,26)
            if n%4==1:place(book_open,q,t,19.48,.12*sin(n))
            elif n%6:place(notebook,q+1.85,t,19.48,.19*sin(n),[navy,wine,jade,'ba783e','633d6f'][n%5])
            if n%5==2:place(bag,q+1,t+1,.12,.12,accent)
    # Use opposite exterior walls so the classrooms no longer look into one another.
    for j in range(3):
        frame(x-side*172.5,257+117*j,-side*pi/2)
        casement(i,j)
    frame(x,580,pi)
    bank(-85,12,11)
    box(0,12,52,190,16,1.24,wood)
    box(0,12,53,190,16.3,.33,brass)
    for j in range(11):
        a=-85+17*j
        sign(a-3,20.14,39,str(j+1).zfill(2),3.65,navy)
        if j%4==1:place(bag,a,13,53.35,.15,navy)
    for k in (-1,1):
        box(137*k,2.41,27,5.2,1.13,7,brass)
        box(137*k,3,27.4,4.4,.65,6,cream)
        box(137*k,3.47,28.27,2.55,.51,4.2,steel)
        box(137*k,3.8,31,1.6,.24,.52,'89ffd8')
    frame(0,0)
    # Ceiling-mounted broadcast CRT and surveillance head face into the aisle.
    tx=x-side*138
    screen(tx,195,-side*.55,83)
    frame(tx,195,-side*.55)
    face([(-9.2,6.83,46.45),(9.2,6.83,46.45),(9.2,6.83,57.55),(-9.2,6.83,57.55)],'191e35',1,'Broadcast'+name)
    frame(0,0)
    place(models.camera,x+side*140,187,51,side*.64)
    for k in (-1,1):
        place(suite.planter,x+150*k,535)
        furniture(x+150*k,535,17,17)
    frame(x+side*172.5,365,side*pi/2)
    # Framed coursework and a bookcase against the shared wall.
    box(0,2.94,30,106,2.4,33,wood)
    box(0,4.28,31,103,.67,31,'244541')
    for j in range(5):
        a=j*19-38;h=36+j%2*4
        box(a,4.78,h,15,.23,18,cream)
        box(a,4.96,h+14,14,.15,2,[wine,jade][j%2])
        for m in range(5):box(a,4.96,h+3+m*2,10+cos(j+m),.1,.41,steel)
        rod((a,5,h+17),(a,5.46,h+17),.62,red)
    for k in (-1,1):box(54*k,9,0,2,14,25,wood)
    box(0,3,0,107,2,25,trim)
    for h in [1,12,24]:
        box(0,9,h,108,14,1,wood)
        box(0,16,h,108,.41,.4,brass)
    for j in range(29):
        a=-50+3.47*j
        h=7+j%3;z=2 if j<18 else 13
        box(a,10,z,3.29,10,h,[jade,navy,wine,wood][j%4])
        box(a,15.07,z+2,2.7,.2,.4,gold)
        box(a,15.07,z+4,2.5,.2,2,cream)
    furniture(0,9,110,15)
    frame(0,0)
