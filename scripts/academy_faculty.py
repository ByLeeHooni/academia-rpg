"""Faculty lounge for academy.py. Local furniture faces +Y. 25 units = 1 metre."""
walnut='69332c'
merlot='741d37'
peacock='144647'
vellum='e6cf9e'
oak='955134'

def faculty_leaf(m,w,k):
    # The pulls stay entirely inside the 2.1-unit wall pocket when open.
    box(m,0,.16,w-.1,1.24,58.7,walnut)
    if k<0:box(0,0,.2,.24,1.45,58.65,trim)
    for side in (-1,1):
        def panel(x,z,b,h,t,col):
            box(m+x,side*t,z,b,.07,h,col)
        panel(0,1,w-1.2,57,.66,oak)
        panel(0,2,w-2,55,.71,walnut)
        for z,h in [(4,17),(24,29)]:
            panel(0,z,15,h,.76,brass)
            panel(0,z+.45,14,h-.9,.81,trim)
            panel(0,z+1,13,h-2,.86,merlot if z==4 else '719194')
        for u in [-4,4]:
            panel(u,25,.28,27,.91,trim)
        for z in [29,48]:panel(0,z,13,.33,.91,trim)
        for radius,c,t in [(5,brass,.93),(4.25,peacock,.949),(2.1,gold,.968)]:
            face([(m+a*radius,side*t,38.5+b*radius) for a,b in [(0,-1.45),(.95,0),(0,1.45),(-.95,0)]],c)
        panel(-7.6*k,22,2.98,10,.937,brass)
        panel(-7.6*k,22.4,2.24,9.2,.98,ink)
        panel(-7.6*k,23.3,1.2,7.4,1.01,'99613b')
        panel(0,1,w-1.1,2,.85,brass)
        for h in [8,12,16]:panel(0,h,9,.39,.92,trim)

def intercom():
    models.shell(0,0,0,[(0,9.8,14,.65,trim),(.42,10,14.2,.81,brass),(1.8,9.7,14,.8,oak),(2.15,9.2,13.4,.65,vellum)])
    box(0,2.21,0,6.8,.16,5.2,black)
    # Real slots, bolt openings and rolled corners. Source in faculty.forma.
    data=Path(__file__).with_name('faculty.stl').read_bytes()
    for off in range(84,len(data),50):
        v=struct.unpack_from('<12f',data,off)
        face([(v[i]/40,2.41+v[i+2]/40,2.6+v[i+1]/40) for i in (3,6,9)],'c99458',.76+.2*v[2]+.1*v[1])
    for a in [-1,1]:
        for b in [-1,1]:
            rod((a*2.775,2.22,2.6+b*1.975),(a*2.775,2.55,2.6+b*1.975),.117,steel)
    box(0,2.3,-5,7,.3,4,walnut)
    for k,col in [(-1,cream),(1,teal)]:
        rod((k*1.62,2.44,-3),(k*1.62,2.92,-3),1.2,ink,16)
        rod((k*1.62,2.92,-3),(k*1.62,3.27,-3),.83,col,16)

def desk_lamp():
    suite.turned(0,0,[(0,2.7,trim),(.26,2.98,brass),(.55,2.96,gold),(.78,2.5,walnut),
        (1.2,1.1,brass),(1.75,.65,gold),(2,.32,brass),(8.2,.32,brass),(8.5,.58,gold)],20)
    # Opaline green banker's shade, tilting cradle and pull-chain.
    rod((-4.8,0,8.36),(4.8,0,8.36),.24,brass)
    for k in (-1,1):
        rod((4.76*k,0,8.33),(4.76*k,0,11),.24,brass)
        rod((4.2*k,0,10.91),(5.1*k,0,10.91),.45,gold,10)
    rim=[(2.56*cos(pi*i/14),9.7+2.49*sin(pi*i/14)) for i in range(15)]
    for j in range(14):
        face([(x,*rim[t]) for x,t in [(-4.4,j),(4.4,j),(4.4,j+1),(-4.4,j+1)]],'009671',.59+.54*sin(pi*j/14))
    for k in (-1,1):
        face([(4.4*k,y,h) for y,h in rim],peacock)
        rod((-4.42,k*2.54,9.7),(4.42,k*2.54,9.7),.14,gold)
    rod((-4,0,9.74),(4,0,9.74),.52,'ffffb1',10)
    rod((3,1,9.65),(3,1,5.65),.07,gold,6)
    models.ball(3,1,5.53,.26,.26,.35,brass,8)

def report(col,stamp):
    box(0,0,0,10.6,13,.45,col)
    box(0,0,.46,9.13,11.92,.23,cream)
    box(0,-4.3,.72,6.9,1.22,.04,peacock)
    for j in range(7):
        box(-.3,-2.75+j*.82,.717,5.8+cos(j*5),.13,.04,steel)
    if stamp:
        disk(2.63,3,.76,1.26,red,.04,16)
        disk(2.63,3,.81,.87,cream,.03,16)
        disk(2.63,3,.85,.66,red,.02,6)
    rod((-3,-5.6,.71),(-3,-4,.71),.12,brass)
    rod((6,-5,.18),(6,3,.18),.18,navy)
    rod((6,3,.18),(6,3.72,.18),.18,gold,8,.04)

def cup():
    suite.porcelain(0,0,0)

def council_table():
    # Chamfered meeting rug with brass keys, stitched border and corner rosettes.
    for r,c in enumerate(['251420','c2844a',merlot,'efbb67','421828','792338']):
        rounded(0,0,.09+r*.028,205-2*r,114-2*r,.027,9-r,c)
    for k in [-1,1]:
        for j in [-1,1]:
            for r,c,h in [(8,brass,.29),(6.9,trim,.31),(4,merlot,.33)]:
                face([(k*87+a*r,j*41+b*r,h) for a,b in [(1,0),(0,1),(-1,0),(0,-1)]],c)
        a=k*52
        rounded(a,0,.26,23,37,1.5,3,trim)
        rounded(a,0,1.71,20,34,.82,2.7,brass)
        for t in [-10,10]:
            suite.turned(a,t,[(2.5,5.8,walnut),(3.8,5.15,oak),(4,4.66,gold),(5,4.31,walnut),(8,3.34,oak),(14,3.46,walnut),(15,4.8,brass),(17,5.81,oak),(18,5.8,trim)],16)
    for h,w,d,t,c in [(16.8,149,40,1.99,walnut),(18.73,154,43,.62,gold),(19.32,157,46,1.3,oak),
                         (20.6,156,45,.32,'b16a3f'),(20.92,151,41,.06,brass),(20.98,150,40,.06,walnut)]:
        rounded(0,0,h,w,d,t,6,c)
    rounded(0,0,21.04,141,6.6,.14,2,peacock)
    for a in [-40,40]:place(desk_lamp,a,0,21.18)
    for k in (-1,1):
        for j in range(4):
            a=-57+38*j
            place(suite.seat,a+k*cos(j),k*(32.8+1.06*sin(j)),.16,(0 if k>0 else pi)+.1*sin(a+k),merlot,trim,'aa6347','9a3b4c')
            rounded(a,12*k,21.05,26.4,15.2,.12,1.36,'af7d48')
            rounded(a,12*k,21.17,25.7,14.6,.08,1.16,'193c3b')
            angle=(0 if k>0 else pi)+.19*sin(j*5+k)
            if j==1:place(book_open,a-2*k,11*k,21.26,angle)
            elif (j+k)%3==0:place(notebook,a-1*k,11*k,21.26,angle,merlot)
            else:place(report,a-2*k,12*k,21.26,angle,navy if j%2 else wine,j%2)
            if (j+k)%4!=1:place(cup,a+9*k,10*k,21.26,angle)
    furniture(0,0,157,47)
    for a in [-57,-19,19,57]:
        for j in [-1,1]:furniture(a,j*33,14,15)
def index_shelf(seed):
    # Per-bay variation while keeping a handful of shared book meshes.
    rng=random.Random(seed+77)
    colors=['702638','a6482c','a4723a','274c50','232542','533044','2b6161']
    a=-15.4
    while a<13:
        w=rng.uniform(2.15,3.9)
        if a+w>15.5:break
        h=rng.uniform(7.7,11.7)
        y=rng.uniform(.05,.62)
        c=rng.choice(colors)
        box(a+w/2,y,0,w-.08,8,h,c)
        box(a+w/2,y,h,w-.29,7.4,.13,vellum)
        for z in (1.41,h-1.28):box(a+w/2,y+4.06,z,w-.1,.15,.26,brass)
        box(a+w/2,y+4.06,h*.51,w-.68,.14,1.32,vellum if rng.random()>.42 else trim)
        a+=w

def records():
    # Freestanding archive in front of the shared east partition.
    for h,d,w,t,c in [(.11,19,233,2.4,trim),(2.45,19.6,234,.5,gold),(2.95,17,231,62,walnut),(64.9,18,234,1,brass),(65.9,20,235,2,trim),(67.9,21,237,.49,gold)]:
        box(0,12,h,w,d,t,c)
    for n in range(-3,4):
        x=n*32
        for j in range(2):
            z=3.25+8.15*j
            box(x,20.9,z,30.9,1.1,7.9,oak)
            box(x,21.58,z+.53,29.5,.45,6.75,walnut)
            box(x,21.91,z+2.91,6,.34,3,brass)
            box(x,22.11,z+3.45,4.86,.12,1.93,vellum)
            sign(x,22.26,z+4.28,str((n+3)*2+j+1).zfill(2),1.94,ink)
            rod((x-3,22.88,z+2.3),(x+3,22.88,z+2.3),.33,gold)
            for t in (-3,3):rod((x+t,21.7,z+2.3),(x+t,23,z+2.3),.36,brass)
        # Books need real recesses. Keep a dark back, and project the shelves.
        box(x,20.59,19.7,31.86,.27,44.65,ink)
        if abs(n)>1:
            for j in range(3):
                z=19.83+j*14.65
                box(x,25,z,32,10.6,1.45,oak)
                box(x,30.36,z+.35,32,.41,.35,brass)
                place(index_shelf,x,25.14,z+1.46,0,(n+j)%5)
        else:
            box(x,21,19.7,32,.68,44.65,merlot)
    for x in (-112,-80,-48,48,80,112):
        box(x,25,19.78,1.8,10.9,45,walnut)
        for z in [19.6,62.6]:box(x,25,z,3,11.8,2,brass)
    for z in [19.54,63.97]:box(0,25,z,232,11.2,1.27,walnut)
    # Enamel compass and gilded sunburst in a recessed central panel.
    for n in range(32):
        a=tau*n/32
        d=min(39/(abs(cos(a))+.001),18/(abs(sin(a))+.001))
        face([(r*cos(t),21.68,43+r*sin(t)) for r,t in [(7,a-.086),(d,a),(7,a+.086)]],brass if n%2 else 'a64f34')
    for t,r,c in [(22,14.2,brass),(22.53,13.7,trim),(23,12.45,gold),(23.5,12,peacock)]:
        rod((0,t-.58,43),(0,t,43),r,c,48)
    place(crest,0,24.1,43)
    sign(0,25.3,34.98,'A C A D E M I A',2.3,gold)
    box(0,26.3,21.8,75,1.8,6.3,ink)
    sign(0,27.38,25,'CONSELHO   DOCENTE',5,gold)
    for h in [21.8,28]:box(0,27.3,h,76,.32,.27,brass)
    for a in [-39,39]:
        rod((a,22,52),(a,27,52),1.6,brass)
        rod((a,27,37),(a,27,54),.83,'fff7a9')
        for h in (37,54):disk(a,27,h,1.73,gold,1.1)
    furniture(0,16,234,29)

def break_counter():
    for h,d,t,c in [(.12,18,2.5,trim),(2.56,17,19.45,walnut),(22,19,.48,brass),(22.44,20,1.6,'f3d6a5')]:
        rounded(0,12,h,87,d,t,1.5,c)
    for j in range(4):
        a=(j-1.5)*21
        box(a,20.86,3,20,1,18.48,oak)
        box(a,21.48,4,18,.29,16,peacock)
        rod((a-2,22,17),(a+2,22,17),.4,gold)
        for k in (-2,2):rod((a+k,21.5,17),(a+k,22,17),.38,brass)
    # Coffee maker with drip tray, twin taps and illuminated status indicators.
    rounded(21,11,24.05,23,14,.85,1,ink)
    rounded(21,7,24.89,22,6,14,.73,steel)
    box(21,10.23,25,17,.69,12,navy)
    rounded(21,11,35,23,13,5,1.1,merlot)
    box(21,17.76,36,20,.7,2.46,trim)
    for a in [-3,3]:
        disk(21+a,13,32.42,1.62,trim,3)
        disk(21+a,13,32.16,1.38,gold,.52)
        rod((21+a,18.2,37.25),(21+a,18.55,37.25),.79,'52e4bb')
    for a in [11,31]:
        rod((a,11,34.7),(a,16.8,34.7),.42,brass)
        rod((a,16.8,34.7),(a,17,29.1),.44,steel)
        for h in (31.7,32.6,33.5):disk(a,17,h,.71,ink,.52)
    for h in (35.25,39.64):box(21,17.67,h,21,.41,.32,brass)
    for a in (14,28):
        rod((a,17.8,37.28),(a,18.28,37.28),1.35,brass,16)
        rod((a,18.29,37.28),(a,18.41,37.28),1.07,cream,16)
        rod((a,18.52,37.28),(a+.55,18.52,37.9),.13,ink)
    for a in (15,27):disk(a,10,40,3.35,trim,.7,20)
    for j in range(4):
        rounded(15,10,40.7+j*.64,6,5,.48,1.3,vellum)
    for a in [-21,-12,18]:place(cup,a,14,24.13 if a<10 else 24.96,.41 if a==-12 else -.3)
    for j in range(3):
        disk(-3,14,24.1+j*.5,3.25,cream,.38,24)
        disk(-3,14,24.48+j*.5,3.28,brass,.12,24)
    for a in [-28,-15,-2]:
        disk(a,7,24.08,3.25,peacock,7.3,16)
        disk(a,7,31.42,3.46,brass,.88,16)
        disk(a,7,32.33,.88,trim,.77,12)
        box(a,10.31,26.52,3.73,.18,2.6,vellum)
        sign(a,10.45,27.81,{-28:"CAFÉ",-15:"CHÁ",-2:"AÇÚCAR"}[a],1.03,trim)
    box(0,2.65,47,71,1.13,13,brass)
    box(0,3.37,47.61,69,.42,11.8,peacock)
    sign(0,3.72,53.54,'INTERVALO   /   CAFÉ',6.82,cream)
    furniture(0,12,87,21)
def faculty():
    global zone
    zone='Docentes'
    frame(909,297)
    council_table()
    frame(1055,297,pi/2)
    records()
    frame(808,405,-3*pi/4)
    break_counter()
    frame(951,463,pi)
    # Period timetable and staff bench.
    box(0,3,26,116,2,38,walnut)
    box(0,4.2,27,114,.57,36,gold)
    box(0,4.6,27.6,113,.34,34.8,peacock)
    sign(0,5,58,'HORÁRIO   DE   AULAS',5.8,vellum)
    for j in range(5):box(0,5,29+j*5.92,108,.13,.2,vellum)
    for i,day in enumerate(['TURMA','SEG','TER','QUA','QUI','SEX']):
        u=-45+i*18
        box(u-9,5,29,.18,.12,24,cream)
        sign(u,5,50,day,3.65,cream)
        for j in range(3):
            word=['2-A','2-B','PLANTÃO'][j] if not i else ['ARTES','FÍS.','MAT.','LÓGICA','LIVRE'][(i-1+2*j)%5]
            sign(u,5,44-j*6,word,3.52,'edb75c' if i==0 else cream)
    box(54,5,29,.18,.12,24,cream)
    for k in (-1,1):
        rounded(43*k,13,.09,4,18,10,1.5,walnut)
        rounded(43*k,13,1,4.5,18.2,1.3,1.4,brass)
        rounded(43*k,13,10,4.8,18,6,1.3,merlot)
    rounded(0,13,7.7,85,17,2,2,oak)
    for i in [-1,0,1]:
        rounded(27*i,14,9.7,26.9,16,3.14,1.87,merlot)
        rounded(27*i,5,10,26.9,5,12,1.5,'932440')
        for a in [-8,0,8]:rod((27*i+a,7,16),(27*i+a,7.8,16),.55,brass)
    furniture(0,13,92,19)
    frame(0,0)
    for x,y in [(773,330),(1026,438),(878,441),(1030,179),(774,179)]:
        place(suite.planter,x,y)
        furniture(x,y,14,14)
    # Reuse the three-dimensional pleats on the existing 125-unit window.
    frame(908,160)
    casement(2,0)
    for k in (-1,1):
        a=k*87
        rod((a-12,4,68),(a+12,4,68),.6,gold)
        face([(a-10,4,68),(a+10,4,68),(a+10,4,25),(a,4,17),(a-10,4,25)],peacock)
        place(crest,a,4.6,44)
        sign(a,5,32,'II',6)
    frame(0,0)
    screen(794,192,-.77)
    frame(794,192,-.77)
    face([(-9.2,6.83,46.45),(9.2,6.83,46.45),(9.2,6.83,57.55),(-9.2,6.83,57.55)],'191e35',1,'BroadcastStaff')
    frame(0,0)
    place(models.camera,1004,183,51,.74)
    frame(750,265,-pi/2)
    place(intercom,31,1.92,37)
    box(-29,2.1,27,6,1,8,brass)
    box(-29,2.76,27.6,5,.44,6.8,trim)
    box(-29,3.17,28.68,3.2,.5,4.6,cream)
    box(-29,3.55,31,1.8,.27,.57,'89ffd8')
    for k in (-1,1):
        box(k*21,2.25,0,2.2,1.35,59.6,walnut)
        box(k*21,3,2,.44,.29,56,gold)
        for z in (2,56):box(k*21,2.23,z,3,2,1.85,brass)
    frame(0,0)
    zone='Roof_Docentes'
    for x in (821,909,997):
        length=min(x-403,463)-162
        box(x,161+length/2,78.9,4,length,4.03,walnut)
        box(x,161+length/2,78.61,2.69,length,.36,brass)
    for y,length,start in [(231,300,902),(363,285,910)]:
        box(start,y,78.04,length,4,4.8,trim)
        box(start,y,77.57,length,2.56,.57,brass)
    for x in (862,956):
        place(suite.pendant,x,297)
        lights.append([x,297,54])
    for x,y in [(801,215),(989,211),(964,413),(865,373)]:
        disk(x,y,80,6.3,trim,3,20)
        disk(x,y,79.6,5.9,brass,.48,20)
        disk(x,y,79,4.8,'fff2c6',.64,20)
        lights.append([x,y,78])
    zone='Docentes'
