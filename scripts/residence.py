"""Blender -b --factory-startup -P scripts/residence.py
Install shapely 2.1 (no deps, Blender provides numpy) in .local/arch.
The floor plan uses X right, Y south, 25 drawing units per metre.
"""
from pathlib import Path
import sys, json, math, hashlib, random
from collections import defaultdict
from math import sin, cos, pi, tau, atan2, hypot
root=Path(__file__).resolve().parents[1]
sys.path.append(str(root/'.local/arch'))
import bpy
from mathutils import Matrix, Vector
from shapely import Polygon, LineString, box as rect, union_all, constrained_delaunay_triangles
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(87)
out=root/'assets/school'
sc=bpy.context.scene
origin=(909,630.5)
s=.04
zone='Atrio'
batches=defaultdict(lambda:([],[],[]))
trans=(0,0,0)
def coord(x,y):
    a,b,r=trans
    return a+x*cos(r)-y*sin(r), b+y*cos(r)+x*sin(r)
def point(x,y,h):
    a,b=coord(x,y)
    return ((a-origin[0])*s,(origin[1]-b)*s,h*s)
def color(c,k=1):
    return tuple(min(1,(v/255)**2.2*k) for v in bytes.fromhex(c))+(1,)
def face(v,c,k=1,part=None):
    vs,fs,cs=batches[part or zone]
    fs.append(list(range(len(vs),len(vs)+len(v))))
    vs.extend(point(*p) for p in v)
    if isinstance(k,list): cs.extend(color(c,m) for m in k)
    else: cs.extend([color(c,k)]*len(v))
def slab(x,y,z,w,d,c,part=None):
    a,b=x-w/2,x+w/2
    f,g=y-d/2,y+d/2
    face([(a,f,z),(a,g,z),(b,g,z),(b,f,z)],c,1,part)
def box(x,y,z,w,d,h,c,part=None):
    a,b=x-w/2,x+w/2
    f,g=y-d/2,y+d/2
    edge=[(a,f),(a,g),(b,g),(b,f)]
    slab(x,y,z+h,w,d,c,part)
    face([(u,v,z) for u,v in reversed(edge)],c,.48,part)
    for i,(u,v) in enumerate(edge):
        p,q=edge[(i+1)%4]
        k=[.67,.91,.71,.84][i]
        face([(u,v,z),(p,q,z),(p,q,z+h),(u,v,z+h)],c,[k*.67,k*.67,k,k],part)
def disk(x,y,z,r,c,h=0,n=24):
    ring=[(x+r*cos(t*tau/n),y-r*sin(t*tau/n)) for t in range(n)]
    face([(a,b,z+h) for a,b in ring],c)
    if h:
        for i,(a,b) in enumerate(ring):
            u,v=ring[(i+1)%n]
            k=.68+.22*sin(i*tau/n)
            face([(a,b,z),(u,v,z),(u,v,z+h),(a,b,z+h)],c,[.4,.4,k,k])
black='181623'; trim='332635'; gold='edb555'; cream='ffedcc'; wood='a05636'; red='b02c45'; white='fff8e6'; steel='647187'; teal='3a8789'
texts=[]
def sign(x,y,h,word,size,c=cream):
    texts.append((zone,point(x,y,h),trans[2],word,size,c))
def frame(x,y,angle=0):
    global trans
    trans=(x,y,angle)
def furniture(x,y,w,d):
    ring=[coord(x+a,y+b) for a,b in [(-w/2,-d/2),(-w/2,d/2),(w/2,d/2),(w/2,-d/2)]]
    obstacles.extend([[list(q),list(r)] for q,r in zip(ring,ring[1:]+ring[:1])])
def plant(x,y):
    disk(x,y,.4,6,trim,9,9);disk(x,y,8,6.6,gold,1.4,9)
    for i in range(11):
        a=i*tau/11
        v=(x+cos(a)*7,y+sin(a)*7,18+i%3*4)
        face([(x,y,8),(x-3*sin(a),y+3*cos(a),16),v,(x+3*sin(a),y-3*cos(a),15)],['529668','296049','87b565'][i%3],[.45,.7,1,.9])
def table(x,y,w,d,h=19):
    for u in [-1,1]:
        for v in [-1,1]:box(x+u*(w/2-2),y+v*(d/2-2),0,2,2,h-1,trim)
    box(x,y,h-2,w,d,2,wood)
    box(x,y,h,w+.3,d+.3,.4,'e7b06c')
    furniture(x,y,w,d)
def chair(x,y,k):
    box(x,y,0,2,2,11,steel);box(x,y,0,11,10,1,trim)
    box(x,y,11,12,11,2,red);box(x,y+k*5,12,12,1.5,11,wood)
def bed(x,y,c):
    box(x,y,0,26,52,8,trim);box(x,y,8,25,51,4,white)
    box(x,y-25,0,27,2,23,wood);box(x,y-18,12,20,9,3,cream)
    box(x,y+6,12,26,40,2,c);box(x,y-10,14,26,3,.4,white)
    box(x,y+21,14,26,1,.4,cream);furniture(x,y,26,52)
def cupboard(x,y,w,d,h):
    box(x,y,0,w,d,h,wood)
    for i in [-1,1]:
        box(x+i*w*.24,y+d/2,h*.05,w*.45,1,h*.90,trim)
        box(x+i*w*.24,y+d/2+.5,h*.1,w*.39,.6,h*.80,wood)
        box(x+i*2,y+d/2+1,h*.46,.7,1.5,5,gold)
    furniture(x,y,w,d)
# The wall and collision paths are cut from the same connected polygons.
rooms={};doors=[];windows=[];obstacles=[]
def room(n,poly,c='c4af96',floor='e3c490'):
    rooms[n]=(rect(*poly) if len(poly)==4 and isinstance(poly[0],int) else Polygon(poly),c,floor)
def door(x,y,r,label,w=36,locked=False):
    doors.append((x,y,r*pi/180,label,w,locked))
def window(x,y,r,w):
    windows.append((x,y,r*pi/180,w))
beds=[]
for i in range(14):
    x,y,r=([(320+j*126,223,0) for j in range(4)]+[(116,398+j*126,-90) for j in range(3)]+[(1702,520+j*126,90) for j in range(3)]+[(1508-j*126,1041,180) for j in range(4)])[i]
    n=f'Quarto_{i+1:02}'
    beds.append((n,x,y,r*pi/180))
    room(n,(x-60,y-60,x+60,y+60),'a3cff1' if i<7 else 'f3b0ce','dfb37b')
    frame(x,y,r*pi/180)
    door(*coord(0,60),r,f'{i+1:02}')
    window(*coord(0,-60),r,65)
frame(0,0)
room('Elevador',[(841,166),(989,166),(1011,188),(1011,280),(989,302),(841,302),(819,280),(819,188)],'a12348','5b2447')
door(915,302,0,'TRIBUNAL',52)
room('Enfermaria',(260,367,518,572),'98cabc','dee7dd')
door(460,367,180,'ENFERMARIA');door(260,492,90,'ENFERMARIA')
room('Deposito',[(526,367),(726,367),(762,403),(762,510),(526,510)])
door(638,367,180,'DEPÓSITO')
for i,x in enumerate([260,392]):
    room('WC'+str(i),(x,580,x+126,734),'97bccb','afcfce')
    door(x+63,734,0,'WC  M' if i==0 else 'WC  F')
room('Lavanderia',[(526,518),(718,518),(718,616),(600,734),(526,734)],'abd4ca','b0d6d0')
door(656,678,-45,'LAVANDERIA')
room('Vest_M',[(118,818),(338,818),(338,934),(89,934),(89,847)],'b4c3cb','a0caca')
room('Vest_F',(346,818,567,934),'b4c3cb','a0caca')
door(281,818,180,'VESTIÁRIO M');door(456,818,180,'VESTIÁRIO F')
room('Banho',[(89,942),(567,942),(567,1053),(519,1101),(138,1101),(89,1052)],'97d0c7','dfd4be')
for x in [221,456]: door(x,938,0,'BANHO')
window(325,1101,180,136)
room('Refeitorio',[(1132,160),(1374,160),(1374,346),(1075,346),(1075,217)],'d9916b','efcf9f')
window(1245,160,0,188);window(1075,269,-90,74)
door(1257,346,0,'REFEITÓRIO',56)
room('Cozinha',(1382,160,1584,346),'bdbdab','d5d7d0')
window(1490,160,0,120)
door(1378,254,90,'COZINHA');door(1477,346,0,'COZINHA')
room('Despensa',[(1592,160),(1722,160),(1747,185),(1747,310),(1592,310)])
door(1588,254,90,'DESPENSA')
room('Convivencia',[(1219,430),(1528,430),(1558,460),(1558,578),(1071,578)],'c095bb','bc8765')
door(1442,430,180,'CONVIVÊNCIA');door(1208,578,0,'CONVIVÊNCIA');door(1558,510,-90,'CONVIVÊNCIA')
room('Escada',[(1120,662),(1378,662),(1378,870),(1140,870),(1120,850)],'a56663')
door(1291,662,180,'02  /  INTERDITADO',66,True)
room('Limpeza',[(1390,662),(1558,662),(1558,840),(1520,878),(1390,878)])
door(1558,742,-90,'LIMPEZA')
room('Saida',[(828,834),(1002,834),(1002,932),(973,961),(857,961),(828,932)],'8a5654','6c5960')
door(915,834,180,'SAÍDA',50)
hub=Polygon([(858,478),(972,478),(1055,561),(1055,675),(972,758),(858,758),(775,675),(775,561)])
routes=[[(915,270),(915,556)],[(850,546),(620,776),(290,776),(218,704),(218,325),(746,325),(942,521)],[(978,610),(1200,388),(1548,388),(1600,440),(1600,858),(1519,939),(1120,939),(902,721)],[(1030,620),(1600,620)],[(915,681),(915,847)]]
corridor=union_all([hub]+[LineString(line).buffer(43,join_style=2) for line in routes]).difference(union_all([v[0] for v in rooms.values()])).simplify(.03)
rooms['Galeria']=(corridor,'bf896b','d9caba')
def opening(x,y,r,w,depth):
    frame(x,y,r)
    return Polygon([coord(a*w/2,b*depth) for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]])
# More glazing along the two approaches to the central hall.
window(1119,408.2,-45,95)

doorCuts=union_all([opening(x,y,r,w,13) for x,y,r,label,w,locked in doors if not locked])
allCuts=union_all([doorCuts]+[opening(x,y,r,w,4) for x,y,r,w in windows])
def segments(lines):
    for ln in getattr(lines,'geoms',[lines]):
        for p,q in zip(ln.coords, list(ln.coords)[1:]):
            if math.dist(p,q)>.04:yield p,q
def wall(p,q,c):
    x,y=p;u,v=q
    frame((x+u)*.5,(y+v)*.5,atan2(v-y,u-x))
    w=hypot(u-x,v-y)
    # Recessed wall panels, dark plinth, brass trim and crown.
    box(0,0,0,w+.04,2.05 if zone=='Galeria' else 1.7,83,c)
    box(0,0,0,w,2.2,24,trim)
    for h,t,col in [(0,3,black),(3,.65,gold),(21,2,wood),(23,1,gold),(76,5,trim),(77,.8,gold),(81,2,black)]:
        box(0,0,h,w,2.55,t,col)
    n=max(1,round(w/42))
    if w>=13:
        for j in range(n):
            a=w*((j+.5)/n-.5)
            box(a,0,5,w/n-3,2.31,14,wood)
            box(a,0,6,w/n-5,2.39,12,'58363a')
            box(a,0,29,w/n-3,1.79,43,c)
            if zone=='Galeria':
                box(a,0,30,w/n-5,2.1,41,'dfa880')
                box(a,0,31,w/n-6,2.16,39,'a9474f')
                if w/n>28:
                    for side in [-1,1]:
                        for d,hue in [(1,'d18b62'),(.91,'893346'),(.32,'f5c378'),(.22,'843044')]:
                            off=side*(1.14+(1-d)*.14)
                            face([(a-d*7,off,51),(a,off,51+d*16),(a+d*7,off,51),(a,off,51-d*16)],hue)
            else:
                box(a,0,25,.44,1.9,51,'ffdfad')
def floorpoly(poly,z,c,part,k=1):
    for tri in constrained_delaunay_triangles(poly).geoms:
        face([(x,y,z) for x,y in list(tri.exterior.coords)[:3]],c,k,part)
for zone,(poly,c,tile) in rooms.items():
    frame(0,0)
    floorpoly(poly,0,trim,zone)
    floorpoly(poly,83,'e4d4bc','Ceiling')
    a,b,m,n=map(int,poly.bounds)
    size=24 if zone=='Galeria' else 25
    for x in range(a,m+1,size):
        for y in range(b,n+1,size):
            if not poly.intersects(rect(x,y,x+size,y+size)):continue
            clip=poly.intersection(rect(x+.12,y+.12,x+size-.12,y+size-.12))
            if clip.area<.01: continue
            col=tile
            if zone in ['Galeria','Refeitorio','Elevador'] and ((x-a)//size+(y-b)//size)%2:col='3d3340'
            floorpoly(clip,.08,col,zone,random.uniform(.8,1))
    for p,q in segments(poly.boundary.difference(allCuts)):wall(p,q,c)
    for p,q in segments(poly.boundary.difference(doorCuts)):
        obstacles.append([p,q])
    frame(0,0)
    if zone!='Galeria':
        x,y=poly.centroid.coords[0]
        box(x,y,80,35,14,2,trim,'Ceiling')
        box(x,y,79.5,32,11,.5,white,'Lights')
zone='Portais'
for i,(x,y,r,label,w,locked) in enumerate(doors):
    frame(x,y,r)
    for k in [-1,1]:
        box(k*(w/2+.5),0,0,3.3,9.8,62,black)
        box(k*(w/2+.5),0,2,.9,10.2,58,gold)
    box(0,0,61,w+4,10,22,trim)
    box(0,0,60,w+5,11,1.4,gold)
    box(0,0,.13,w,11,.19,gold)
    for j in [0,1]:
        frame(x,y,r+pi*j)
        box(0,5,64,max(w-3,31),1.5,13,black)
        sign(0,5.85,70.5,label,10 if len(label)==2 else min(6.2,(w-2)/len(label)*1.48))
    frame(x,y,r)
    if locked:
        for k in range(-30,31,5):box(k,0,0,2,3,60,black)
        for h in (17,35,53):
            box(0,0,h,w,6,4,red)
            for k in range(-30,31,8):box(k,0,h,4,6.5,4,gold)
        continue
    part=f'Slide_{i:02}'
    box(0,0,.4,w-1,1.8,59,'442931',part)
    for h in [6,33]:
        box(0,0,h,w-6,2,22,wood,part)
        box(0,0,h+1,w-8,2.2,20,'723931',part)
    box(w*.34,0,21,2,2.6,11,gold,part)
    box(w*.27,0,27,w*.21,4,1.6,gold,part)
    box(0,0,40,w*.6,2.5,10,black,part)
    box(0,0,41,w*.55,2.6,8,'637890',part)
for x,y,r,w in windows:
    frame(x,y,r)
    box(0,0,0,w,2,21,trim);box(0,0,71,w,2,12,trim)
    box(0,0,20,w+4,7,2,'fce4b4')
    for u in [-.5,-.25,0,.25,.5]:box(u*w,0,21,1.5,3,50,trim)
    box(0,0,58,w,3,1.1,trim)
    # Flat landscape for the Blender material preview. WebGL adds parallax and wind.
    for bottom,top,c,t in [(21,41.9,'8bc746',[.72,.72,1.4,1.4]),(41.9,71,'8dd3ff',[1.5,1.5,.73,.73])]:
        face([(-w/2,0,bottom),(w/2,0,bottom),(w/2,0,top),(-w/2,0,top)],c,t,'Horizon')
    for k in [-1,1]:
        for j in range(5):box((w/2-1.4*j)*k,2+(j%2),10,1.6,1.8,63,'f7edd8' if j%2 else 'd5bbaa')
    box(0,2,70,w+6,5,3,wood)
for i,(zone,x,y,r) in enumerate(beds):
    frame(x,y,r)
    c='3384d9' if i<7 else 'e4538b'
    slab(-38,-24,.16,33,60,'926247')
    slab(23,-43,.16,53,28,'926247')
    slab(0,0,.22,60,73,trim);slab(0,0,.23,58,71,c)
    slab(0,0,.24,54,67,cream);slab(0,0,.25,53,66,c)
    bed(-40,-25,c);table(24,-45,47,18);chair(24,-27,1)
    box(18,-45,19.4,12,9,1,cream);disk(42,-46,19.5,3,trim,1);disk(42,-46,20,1,trim,9);disk(42,-46,28,4,gold,4)
    cupboard(-43,39,23,24,55);plant(42,40)
    box(56,0,26,4,32,21,black);box(53.8,0,28,1,29,17,'344467')
    disk(28,10,.4,3,black,14);disk(28,10,14,12,wood,2)
    frame(x,y,r)
    box(0,-55,73,72,2,.9,gold)
    # Desk stationery, bedside cabinet, headboard, matching school crest
    for j in range(4): box(5+j*3,-51,19.5,2.8,7,10+j%2*2,[red,teal,trim,wood][j])
    box(-19,-43,0,13,17,13,wood)
    box(-19,-34,6,11,.5,5,trim);box(-19,-33.5,8,4,.6,.6,gold)
    box(-19,-43,13,14,18,.6,cream)
    box(-19,-43,14,8,4,4,black);box(-19,-40.8,15,6,.6,2,c)
    box(-57,2,29,2,31,33,trim);box(-55.7,2,30,1,29,31,cream)
    box(-54.9,2,31,.7,27,29,c)
    face([(-54.35,-8,45),(-54.35,2,57),(-54.35,12,45),(-54.35,2,33)],cream)
    face([(-54.3,-6,45),(-54.3,2,54),(-54.3,10,45),(-54.3,2,36)],trim)
    face([(-54.2,-1,45),(-54.2,2,51),(-54.2,5,45),(-54.2,2,39)],gold)
frame(0,0)
zone='Elevador'
# Brass interior of the tribunal lift, shut until a future floor is built.
box(915,170,0,98,6,74,black)
for k in [-1,1]:
    box(915+k*21,174,.5,41,3,65,steel)
    box(915+k*21,176,3,36,1,60,trim)
    box(915+k*21,177,5,33,1,56,'863449')
    box(915+k*3,178,1,1,1,62,gold)
    box(915+k*42,178,1,1,1,62,gold)
    box(915+k*91,232,24,3,93,2,gold)
    box(915+k*92,232,38,3,90,2,gold)
box(915,175,64,68,4,11,black)
sign(915,177.2,69.5,'TRIBUNAL   /   B1',6,gold)
box(976,172,26,12,6,27,black)
for j in range(4):box(976,175,29+j*6,5,1,3,gold if j==2 else steel)
for i in [0,1,2]:
    disk(915,235,.2+i*.06,54-i*3,[black,gold,'702338'][i],0,8)
for k in [-1,1]:
    box(915+k*27,236,78,7,81,4,trim,'Ceiling')
    box(915+k*27,236,77,5,79,1,white,'Lights')
zone='Enfermaria'
for x in [302,361,420]:
    bed(x,416,'b1dadd')
    box(x-20,421,0,1,76,1,steel)
    box(x-20,421,17,1,76,43,'e0e9d9')
table(344,541,96,28);chair(344,519,-1);plant(489,546)
box(516,459,31,2,10,30,red);box(515,459,41,2,30,10,red)
for i,x in enumerate([260,392]):
    zone='WC'+str(i)
    for j in range(3):
        a=x+27+j*36
        box(a-17,607,0,1.5,48,53,'538f93')
        box(a,592,0,14,7,20,white)
        disk(a,606,.3,7,white,11);disk(a,606,11.4,5,'568da3')
    box(x+112,676,0,19,68,20,white)
    for k in [-1,1]:disk(x+112,676+k*15,20.3,7,teal)
zone='Lavanderia'
for x in [554,595,636,677]:
    box(x,542,0,35,33,35,'d2dad6')
    box(x,559,4,27,2,22,steel)
    box(x,561,6,22,2,18,'273c52')
    box(x,559,29,27,1,3,trim)
    furniture(x,542,35,33)
zone='Banho'
for x in [170,460]:
    box(x,1008,0,135,88,7,cream)
    box(x,1008,7,128,81,.4,'65c9c8')
    for k in range(6):slab(x+(-1)**k*23,977+12*k,7.5,42,.65,'b9eeee')
for x in range(160,510,32):
    box(x,1095,15,1,1.5,42,steel);box(x,1090,56,2,11,2,steel);disk(x,1085,54,4,steel,2)
for x,zone in [(221,'Vest_M'),(456,'Vest_F')]:
    for k in [-1,1]:
        for j in range(5):
            y=834+j*21
            box(x+k*86,y,0,17,20,48,steel)
            box(x+k*77,y,2,2,18,44,'96b1b4')
            for h in [36,38,40]:box(x+k*75,y,h,1,10,.8,black)
    table(x+41,873,18,57,11)
zone='Refeitorio'
for x in [1126,1217,1308]:
    table(x,242,65,26)
    for j in range(3):
        for k in [-1,1]:
            chair(x+21*(j-1),242+k*23,k)
            disk(x+21*(j-1),242+k*7,19.5,4.5,white,.35)
            box(x+21*(j-1)+6,242+k*7,19.5,.7,6,.25,steel)
            disk(x+21*(j-1)-6,242+k*4,19.5,1.7,teal,3.8)
    disk(x,242,64,10,gold,6);disk(x,242,63,8,cream,1);disk(x,242,70,1,trim,13)
plant(1108,319);plant(1342,319)
zone='Cozinha'
for y in [186,298]:
    box(1482,y,0,152,27,22,steel);box(1482,y,22,154,29,1,cream)
    furniture(1482,y,152,27)
for i in range(6):disk(1421+22*i,186,23.1,8,trim,1)
for zone,x,y in [('Despensa',1667,178),('Deposito',644,486),('Limpeza',1474,686)]:
    for j in range(4):
        box(x,y,1+j*14,122,23,2,wood)
        for i in range(7):
            box(x-51+i*17,y,3+j*14,14,18,random.randint(5,11),random.choice([red,cream,teal,gold,wood]))
    for k in [-1,1]:box(x+k*61,y,0,2,23,56,black)
    furniture(x,y,122,23)
zone='Convivencia'
for y,k in [(451,-1),(558,1)]:
    box(1322,y,0,134,25,10,'592443');box(1322,y+k*10,10,134,6,16,red)
    for i in range(4):box(1273+i*33,y,10,32,20,4,'de595b')
    furniture(1322,y,134,24)
table(1322,504,63,27,11);plant(1144,550)
table(1494,504,50,85);slab(1494,504,19.6,44,79,'286952')
for j in range(9):disk(1494+random.uniform(-15,15),504+random.uniform(-30,30),20,2,random.choice([red,white,gold]),2)
zone='Escada'
for j in range(17):box(1250,715+8*j,0,122,8,4+j*4,steel)
zone='Saida'
box(915,928,0,135,9,79,steel)
for j in range(6):box(915,922,j*13,142,6,5,trim)
box(915,915,28,61,7,18,red);frame(915,915,pi);sign(0,4,37,'LACRADA',8)
zone='Atrio'
frame(915,618)
for i,(radius,col) in enumerate([(124,black),(121,gold),(119,trim),(110,'6d2437'),(105,gold),(104,'341a32'),(84,black),(82,'92243f'),(80,trim),(51,gold),(50,black),(31,'b5284e'),(29,trim)]):
    disk(0,0,.12+.014*i,radius,col,0,64)
for j in range(16):
    a=j*tau/16
    frame(915,618,a)
    face([(0,42,.32),(-5,55,.32),(0,78 if j%2 else 97,.32),(5,55,.32)],gold if j%2 else cream)
    slab(0,114,.33,5,6,gold)
# Cornice pylons, backlit wayfinding and a suspended octagonal clock ring
for i in range(8):
    a=tau*i/8+pi/8
    frame(915,618,a)
    for y,z,r,h,c in [(141,0,10,6,black),(141,6,9,2,gold),(141,8,7,62,'7b343d'),(141,70,9,5,gold),(141,75,10,8,black)]:
        disk(0,y,z,r,c,h,8)
    pt=coord(0,141)
    for j in range(8):
        def side(t):return (pt[0]+8*cos(t*tau/8),pt[1]+8*sin(t*tau/8))
        obstacles.append([side(j),side(j+1)])
for j,title in enumerate(['TRIBUNAL','REFEITÓRIO','ALA LESTE','08  -  14','SAÍDA','BANHOS','01  -  07','ENFERMARIA']):
    frame(915,618,tau*j/8)
    box(0,-67,60,56,3,23,trim,'Ceiling')
    for h in [60,76]:box(0,-67,h,57,4,1.5,gold,'Ceiling')
    zone='Ceiling'
    sign(0,-65.2,69,title,6.4)
    box(0,-68,59,50,4,1,white,'Lights')
frame(0,0)
for line in routes:
    for (x,y),(u,v) in zip(line,line[1:]):
        count=max(1,round(hypot(u-x,v-y)/94))
        for i in range(count):
            f=(i+.5)/count
            x1=x+(u-x)*f;y1=y+(v-y)*f
            if hypot(x1-915,y1-618)<130:continue
            frame(x1,y1,atan2(v-y,u-x))
            box(0,0,79,13,44,4,black,'Ceiling')
            for k in [-1,1]:box(k*3,0,78.6,4,41,.5,white,'Lights')
frame(0,0)
font=bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf')
for part,pos,r,title,size,c in texts:
    data=bpy.data.curves.new('Sign','FONT')
    data.body=title;data.font=font;data.size=size*s;data.align_x='CENTER';data.align_y='CENTER'
    obj=bpy.data.objects.new('Sign',data);sc.collection.objects.link(obj)
    transform=Matrix.Translation(Vector(pos)) @ Matrix.Rotation(-r,4,'Z') @ Matrix.Rotation(pi/2,4,'X')
    mesh=obj.to_mesh()
    vs,fs,cs=batches[part]
    base=len(vs)
    vs.extend(tuple(transform@v.co) for v in mesh.vertices)
    fs.extend([[base+i for i in f.vertices] for f in mesh.polygons])
    cs.extend([color(c)]*len(mesh.vertices))
    obj.to_mesh_clear();bpy.data.objects.remove(obj,do_unlink=True)
mat=bpy.data.materials.new('Reverie')
mat.use_nodes=True
nodes=mat.node_tree.nodes
nodes.clear()
em=nodes.new('ShaderNodeEmission')
attr=nodes.new('ShaderNodeVertexColor');attr.layer_name='Color'
mat.node_tree.links.new(attr.outputs[0],em.inputs[0]);mat.node_tree.links.new(em.outputs[0],nodes.new('ShaderNodeOutputMaterial').inputs[0])
for name,(vs,fs,cs) in batches.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vs,[],fs)
    col=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    col.data.foreach_set('color',[v for rgba in cs for v in rgba])
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh);sc.collection.objects.link(obj)
    if name.startswith('Slide_'):
        x,y,r,_,w,_=doors[int(name.split('_')[1])]
        obj.location=point(x,y,0)
        mesh.transform(Matrix.Translation(-obj.location))
        obj['slideX']=cos(r)*w*s;obj['slideZ']=sin(r)*w*s
    mesh.update()
print('Architecture',len(batches),'groups',len(obstacles),'collisions',flush=True)
sc.world=bpy.data.worlds.new('Day');sc.world.color=(.32,.64,.95)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_distance=53;view.shading.color_type='VERTEX'
            view.region_3d.view_rotation=(1,0,0,0);view.region_3d.view_perspective='ORTHO'
            view.overlay.show_overlays=False
path=out/'1F.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_extras=True,export_normals=False,export_vertex_color='ACTIVE',export_materials='EXPORT')
# Blender exports a white emissive factor for a vertex-colour emission node.
# Preserve the same unlit colour in standard GLB viewers.
import struct
raw=path.read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
document=json.loads(raw[20:end])
for m in document['materials']:
    m.pop('emissiveFactor',None)
    m['pbrMetallicRoughness']={'metallicFactor':0,'roughnessFactor':1}
    m.setdefault('extensions',{})['KHR_materials_unlit']={}
document.setdefault('extensionsUsed',[]).append('KHR_materials_unlit')
blob=json.dumps(document,separators=(',',':')).encode()
blob+=b' '*(-len(blob)%4)
path.write_bytes(raw[:8]+struct.pack('<II',20+len(blob)+len(raw)-end,len(blob))+b'JSON'+blob+raw[end:])
for name in ['Ceiling','Lights']:bpy.data.objects[name].hide_set(True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root.parent/'outputs/Residencial-01.blend'),compress=True)
meta={'id':'1F','name':'1º andar · Ala residencial','room':True,'dimensions':[1708*s,83*s,943*s],'spawn':[.24,3.4,0],'bytes':path.stat().st_size,'rev':hashlib.sha256(path.read_bytes()).hexdigest()[:12]}
(out/'1F.json').write_text(json.dumps(dict(**meta,barriers=[[[round((x-origin[0])/1708,6),round((y-origin[1])/1708,6)] for x,y in line] for line in obstacles]),ensure_ascii=False,separators=(',',':')),encoding='utf8')
