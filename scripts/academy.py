"""Blender 5.3 / Shapely 2.1. Coordinates in 40 mm plan units.
Regenerate the escutcheon with forma-3d eval --strict --out scripts/academy.stl < scripts/academy.forma
"""
import sys,struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'.local'/n) for n in ('blender-module','geo')]
# Reuse the residential plan frame, indexed colours, furniture kit and type conversion.
src=Path(__file__).with_name('residence.py').read_text(encoding='utf8')
exec(src[src.index('from pathlib'):src.index('def matfile')])
import numpy as np
from shapely import get_parts
obstacles=[]; doors=[]; lights=[]; rooms={}
wine='68203d'; navy='212139'; brass='bc8048'; ink='171225'; jade='156873'
rod=models.rod
def sector(n,poly,c,top=83):
    rooms[n]=(Polygon(poly),c,top)
def square(n,x,y,w,d,c):
    sector(n,[(x,y),(x+w,y),(x+w,y+d),(x,y+d)],c)
sector('Ginasio',[(55,212),(107,160),(610,160),(670,220),(670,820),(55,820)],'bc7144',164)
sector('Esporte',[(55,820),(392,820),(392,1105),(105,1105),(55,1055)],'874939')
square('EscadaIII',392,820,278,285,'624255')
sector('Docentes',[(750,160),(1055,160),(1055,463),(866,463),(750,347)],'654061')
for i in range(2):
    square('Sala2'+'AB'[i],1055+345*i,160,345,420,'22497b' if i==0 else '403361')
    square('Vest'+str(i),1380+182.5*i,660,182.5,215,'245572' if not i else '9a405a')
    square('WC'+str(i),750,895+105*i,210,105,'236a73')
sector('Piscina',[(1040,875),(1745,875),(1745,1050),(1690,1105),(1040,1105)],'087986',113)
square('Patamar',1040,660,340,215,wine)
hallways=[[(710,168),(710,1095)],[(710,620),(1745,620)],[(710,364),(966,620)],[(710,760),(805,855),(918,855),(1000,773)],[(1000,620),(1000,1105)]]
hallshape=union_all([LineString(a).buffer(40,cap_style='flat',join_style='mitre') for a in hallways]+[Point(941,620).buffer(119,quad_segs=2)]).difference(union_all([a[0] for a in rooms.values()]))
rooms['GaleriaII']=(hallshape,'432244',83)
def door(x,y,r,w,name,c):
    doors.append([x,y,r,w,name,c])
for y in (365,620):door(670,y,pi/2,62,'GINÁSIO',wine)
door(231,820,0,48,'DEPÓSITO',wood)
door(750,265,pi/2,40,'PROFESSORES','513760')
for i in range(2):
    for j in (0,1):door(1110+i*345+j*235,580,0,41,'SALA  2–'+'AB'[i],'34496d')
    door(1506+i*182.5,660,0,38,'VEST.  '+['MASC.','FEM.'][i],[jade,wine][i])
    door(1424+i*182.5,875,0,38,'PISCINA',jade)
    door(960,947+i*105,pi/2,35,'WC  '+['MASC.','FEM.'][i],jade)
door(1040,997,pi/2,46,'PISCINA',jade)
door(1290,660,0,60,'ESCADA  I',wine)
def aperture(x,y,r,w,*args):
    return LineString([(x+k*w*.5*cos(r),y+k*w*.5*sin(r)) for k in (-1,1)]).buffer(.05,cap_style='flat')
holes=union_all([aperture(*d) for d in doors]+[aperture(670,977,pi/2,65)])
def surface(poly,h,tex,scale,part):
    for tri in constrained_delaunay_triangles(poly).geoms:
        p=list(tri.exterior.coords)[:3]
        paint(tex,[(x,y,h) for x,y in p],[(x/scale,y/scale) for x,y in p],1,part)
def stripe(x,y,h,w,d,c):box(x,y,h,w,d,.11,c)
def light(x,y,h=83,r=0):
    global zone
    old=zone;zone='Roof_'+zone
    frame(x,y,r)
    box(0,0,h-2,35,11,1.7,steel)
    box(0,0,h-2.5,33,10,.46,navy)
    for k in (-2.6,0,2.6):
        rod((-15,k,h-3),(15,k,h-3),.79,'fffef0')
    for k in (-15,15):box(k,0,h-4,1.5,10,2,cream)
    frame(0,0);zone=old;lights.append([x,y,h-4])
def wall(a,b,c,h):
    x,y=a;u,v=b;w=hypot(u-x,v-y)
    if w<.1:return
    frame((x+u)/2,(y+v)/2,atan2(v-y,u-x))
    obstacles.append([a,b])
    wet=zone.startswith(('WC','Vest','Piscina'))
    box(0,0,0,w,2.1,h,'bcdae3' if wet else 'e3cdb8')
    box(0,0,0,w,2.45,24,c)
    for z,d,t,col in [(0,3.3,2.1,ink),(2,3,.55,gold),(22,3,1.5,navy),(23.5,3.4,.55,gold),(68,2.6,h-68,c),(67.3,2.9,.7,brass),(h-5,3,5,navy),(h-6,3.4,.6,gold)]:
        box(0,0,z,w,d,t,col)
    n=max(1,round(w/32))
    for i in range(n):
        m=w*(i+.5)/n-w/2
        if w<10:continue
        box(m,0,3,w/n-2,2.6,18,'30547b' if wet else '733244')
        box(m,0,4,w/n-3,2.72,16,c)
        if wet:
            for t in (31,39,47,55,63):box(m,0,t,w/n,2.21,.26,steel)
            for t in range(4):box(m+(t-1.5)*w/n/4,0,24,.21,2.23,43,steel)
        if i%3==0:
            box(m,0,0,3.1,3.6,h,navy)
            for z in (4,24,66):box(m,0,z,3.6,4,.95,gold)
    frame(0,0)
built=[]
for zone,(poly,c,h) in rooms.items():
    assert poly.is_valid and poly.area
    surface(poly,0,'001_22' if zone=='GaleriaII' else '144_3' if zone.startswith(('Vest','WC','Piscina')) else '141_6',92 if zone=='GaleriaII' else 45,zone+'_piso')
    surface(poly,h,'141_19',42,'Roof_'+zone+'_forro')
    edges=poly.boundary.difference(holes)
    for prev in built:edges=edges.difference(prev)
    for geom in get_parts(edges):
        for a,b in zip(geom.coords,list(geom.coords)[1:]):wall(a,b,c,h)
    built.append(poly.boundary)
    if zone in ('Ginasio','Sala2A','Sala2B','Docentes','Esporte','Patamar','EscadaIII'):
        # Staggered maple boards cut to the actual room perimeter.
        x0,y0,x1,y1=poly.bounds
        for j in range(int((y1-y0)/10)+1):
            for i in range(-1,int((x1-x0)/75)+1):
                x=x0+i*75+(j%3)*25
                y=y0+j*10
                patch=poly.intersection(rect(x+.09,y+.09,x+74.91,y+9.91))
                if patch.area<.01:continue
                if zone=='Ginasio' and rect(195,337,629,618).contains(patch):continue
                shade=['9a533d','864433','95503a','9f5943','8b493a'][(j*17+i*13)%5]
                face([(a,b,.064) for a,b in list(patch.exterior.coords)[:-1]],shade)
    if zone!='GaleriaII':
        for y in range(int(poly.bounds[1])+54,int(poly.bounds[3]),99):
            for x in range(int(poly.bounds[0])+55,int(poly.bounds[2]),111):
                if poly.contains(Point(x,y).buffer(19)):light(x,y,h)
    else:
        for way in hallways:
            line=LineString(way)
            for t in range(38,int(line.length),90):
                p=line.interpolate(t)
                if all(hypot(p.x-x,p.y-y)>57 for x,y,_ in lights):light(p.x,p.y)
# Fill clerestories on shared high walls.
zone='Clerestorio'
box(670,520,83,2.1,600,81,wine);box(362.5,820,83,615,2.1,81,wine)
box(1392.5,875,83,705,2.1,30,jade);box(1040,990,83,2.1,230,30,jade)
def crest():
    data=Path(__file__).with_name('academy.stl').read_bytes()
    for off in range(84,len(data),50):
        v=struct.unpack_from('<9f',data,off+12)
        face([(v[i]/40,v[i+2]/40,v[i+1]/40) for i in (0,3,6)],gold)
    rod((0,-.54,0),(0,.54,0),3.27,red,20)
    for k in (-1,1):face([(0,k*.59,2.6),(1.6,k*.59,0),(0,k*.59,-2.6),(-1.6,k*.59,0)],cream)
for i,(x,y,r,w,name,c) in enumerate(doors):
    frame(x,y,r);zone='Portal'
    for k in [-1,1]:
        box(k*(w/2-1),0,0,2,4,61,navy)
        box(k*(w/2-.88),0,0,.5,4.4,60,gold)
        frame(x,y,r+(pi if k<0 else 0))
        sign(0,1.85,66,name,5.1)
    frame(x,y,r);box(0,0,60,w,3.3,23,navy);box(0,0,59,w+3,4,1,gold)
    for k in (-1,1):place(crest,0,k*1.85,76)
    for k in (-1,1):
        zone='Slide%02d%s'%(i,'L' if k<0 else 'R')
        m=w/4*k
        box(m,0,.16,w/2-.1,1.45,58.65,c)
        box(m,0,3,w/2-3,1.59,22,trim)
        box(m,0,4,w/2-4,1.74,20,c)
        box(m,0,34,w/2-4,1.72,19,brass)
        box(m,0,35,w/2-5,1.87,17,'81acbb' if not name.startswith(('WC','VEST')) else navy)
        for t in [-1,1]:
            rod((k*2.5,t*1.46,21),(k*2.5,t*1.46,32),.41,gold)
            for z in (21,32):box(k*2.5,t,z,.8,1,.8,brass)
    frame(0,0)

def desk():
    box(0,0,18,22,14,1.35,'cea65e')
    box(0,0,17,21,13,1,wood)
    box(0,0,13,19,11,.6,steel)
    box(0,-5.3,13,19,.6,4,navy)
    for k in (-9,9):
        for j in (-5,5):
            rod((k,j,.28),(k,j,17),.53,steel)
            disk(k,j,.1,.68,ink,1,8)
        box(k,0,13,.5,11,4,steel)
    box(3,1,19.36,7,9,.46,'ede4cd')
    box(-.3,1,19.85,.45,9,.12,red)
    rod((-7,-4,19.6),(-4,3,19.6),.19,gold)
def bank(x,y,n):
    for i in range(n):
        for j in range(3):
            q=x+i*17;z=1+j*17
            box(q,y,z,16.9,14,16.9,navy)
            box(q,y+7,z+.65,15.7,.82,15.8,['7d8c9e','839690','74849a'][i%3])
            for h in [11,12,13]:box(q,y+7.57,z+h,9,.32,.37,trim)
            box(q+5,y+7.73,z+6,1.8,1,3,cream)
    furniture(x+(n-1)*8.5,y,17*n,15)
def screen(x,y,angle,top=83):
    place(models.monitor,x,y,top-41,angle)
    disk(x,y,top-22,1,ink,22)
    disk(x,y,top-3,3,steel,3)
def window(x,y,w,angle,c):
    # Recessed sky and field beyond a dark reveal, folding velvet panels.
    frame(x,y,angle)
    box(0,2.4,23,w,1.1,44,navy)
    box(0,3,24,w-2,.2,42,'a7dbfc')
    box(0,3.2,24,w-2,.2,16,'9cc852')
    for j in range(-2,3):box(j*w*.19,3.8,23,1.15,.9,44,trim)
    for z in (23,52,66):box(0,3.8,z,w,1,1.35,trim)
    box(0,4,22,w+3,5,1.42,cream)
    rod((-w*.55,5,69),(w*.55,5,69),.73,brass)
    for k in (-1,1):
        for j in range(18):
            def fold(n,z):return (k*(w*.52-(.6+abs(z-32)/63)*n),5.7+sin(n*1.5),z)
            for z,t in [(9,10),(10,11),(11,31),(31,33),(33,68)]:
                face([fold(j,z),fold(j+1,z),fold(j+1,t),fold(j,t)],gold if z in (10,31) else c,.75+.25*sin(j*1.5))
    frame(0,0)
for i in range(2):
    zone='Sala2'+'AB'[i];x=1227.5+345*i
    for a in range(4):
        for b in range(4):
            q=x+(a-1.5)*64;t=275+b*62
            place(desk,q,t);place(models.chair,q+sin(b+a),t+16,0,.09*cos(a*4+b),0)
            furniture(q,t+6,23,28)
    for k in (-1,1):
        box(x+49*k,163,23,98,4,41,wood)
        box(x+49*k,165,24.6,95,1,38,'154c48')
    box(x,166,23,201,4,1.5,brass)
    for n in range(5):box(x+48+n*6,167,24.5,3,.75,.65,[cream,'edc469'][n%2])
    sign(x-48,166,49,['QUEM FALTOU HOJE?','AULA  02    /    LÓGICA'][i],7)
    for j in range(5):box(x-50,166,43-j*3,60-j*5,.1,.23,cream)
    sign(x+48,166,44,'2 – '+'AB'[i],19,gold)
    box(x+32,203,.2,44,18,24,wood);box(x+32,203,24,46,20,2,'d39c62')
    for a in range(4):box(x+42,204,26+a*1.4,9,13,1.33,[red,navy,cream,jade][a])
    furniture(x+32,203,46,20)
    for j in range(3):window(x-172.5,257+117*j,100,-pi/2,['374e89',wine][i])
    frame(x,580,pi);bank(-85,12,11);frame(0,0)
    screen(x-122,191,.42);camera(x+144,190)
    for k in (-1,1):place(models.pot,x+146*k,545)
    frame(x+172.5,340,pi/2);box(0,2,28,88,2,33,wood);box(0,3.4,29,85,1,31,'42625b')
    for j in range(6):
        box(j*13-32,4.1,36+j%2*3,11,.25,16,cream)
        for m in range(4):box(j*13-32,4.34,39+m*2+j%2*3,7,.1,.32,steel)
    frame(0,0)
zone='Docentes'
window(908,160,125,0,'48406b')
box(906,297,18,156,47,2.5,'854332')
for k in [-1,1]:
    box(906+k*62,297,.24,9,37,18,trim)
    for j in range(4):
        x=846+j*40
        place(models.chair,x,297+k*37,0,0 if k>0 else pi,1)
        box(x,297+k*12,20.6,12,14,.6,cream);box(x,297+k*12,21.22,12,14,.3,[navy,wine][j%2])
        disk(x+10,297+k*14,20.6,2.1,cream,4.5);disk(x+10,297+k*14,25.12,1.7,trim)
furniture(906,297,162,92)
frame(1055,298,pi/2);bank(-95,12,12);frame(0,0)
screen(794,192,.6);camera(1000,180)
for x,y in [(795,188),(884,437),(1004,435)]:place(models.pot,x,y)
zone='Ginasio'
def ring(x,y,z,r,w,c,n=48):
    for j in range(n):
        def pt(j,t):return (x+t*cos(j*tau/n),y+t*sin(j*tau/n),z)
        face([pt(j,r),pt(j+1,r),pt(j+1,r+w),pt(j,r+w)],c)
for i in range(42):
    for j in range(5):
        stripe(238+87*j,340+6.65*i,.12,86.92,6.59,['c27a3a','b96830','d58843','ba682d'][(i+j*2)%4])
for x in [203,412,621]:stripe(x,476,.28,1.3,272,cream)
for y in [340,612]:stripe(412,y,.28,419,1.25,cream)
ring(412,476,.33,48,1.3,cream);disk(412,476,.26,31,wine,.1,48)
for j in range(4):
    frame(412,476,j*pi/2)
    face([(0,28,.43),(8,0,.43),(-8,0,.43)],gold)
frame(0,0)
for k in (-1,1):
    x=412+209*k
    stripe(x-40*k,476,.27,78,83,wine)
    ring(x-80*k,476,.39,40,1,cream)
    for y in (435,517):stripe(x-40*k,y,.41,80,1,cream)
    box(x,476,65,1.5,52,35,cream)
    for y in (464,488):box(x-k, y,72,.4,1.2,17,red)
    for z in (72,89):box(x-k,476,z,.4,25,1.2,red)
    for y in (461,491):rod((x,y,98),(x,y,164),1.14,steel)
    ring(x-8*k,476,74,6,1.1,red,20)
    for n in range(10):
        t=tau*n/10
        for a in [-.55,.55]:rod((x-8*k+6*cos(t),476+6*sin(t),74),(x-8*k+3.8*cos(t+a),476+3.8*sin(t+a),62),.19,cream,5)
    for j in range(4):
        x=245+j*108
        for u in range(5):
            y=476+k*(186+17*u)
            box(x,y,0,98,17,8+u*7,navy)
            for z in range(3):box(x,y+5*z-5,8+u*7,98,4.86,1.14,'bc6236')
            box(x,y-k*8.6,6.7+u*7,98,.65,1,gold)
        furniture(x,476+k*220,98,85)
    for j in range(9):
        box(411,476+k*(186+j*9),.1,10,9,4.7*(j+1),steel)
# Stage, draped proscenium, suspended scoreboard and roof trusses
box(109,476,0,105,299,16,'63362c');box(110,476,16,106,302,1.5,wood)
furniture(110,476,106,302)
for j in range(4):box(167+j*7,476,0,7,76,(4-j)*4,'bc7540')
frame(78,476,-pi/2)
for k in (-1,1):
    for j in range(12):rod((k*(105+3.4*j),0,17),(k*(105+3.4*j),0,142),2.32,[wine,'a61839'][j%2],10)
    box(k*151,2,0,9,10,153,navy);box(k*151,2,117,10,11,4,gold)
box(0,0,126,303,8,23,wine);box(0,0,125,305,9,1.8,gold)
sign(0,4.6,137,'SHATTERED   /   REVERIE',14)
box(0,-14,26,188,5,92,navy);sign(0,-11,85,'CERIMÔNIA  DE  ABERTURA',12);sign(0,-11,60,'—   TURMA  02   —',16,gold)
box(0,46,17.5,25,14,26,wood);box(0,46,43,28,16,2,brass);place(crest,0,53,32)
frame(0,0)
for j in range(6):
    x=146+j*93
    for z in (138,158):box(x,490,z,2.5,655,3,navy)
    for n in range(22):rod((x,162+n*29,139+19*(n%2)),(x,191+n*29,158-19*(n%2)),1.34,steel)
for y,r in [(165,0),(815,pi)]:
    frame(413,y,r);box(0,2,65,161,5,50,ink);sign(0,5,102,'CASA      •      VISITANTE',9,gold);sign(0,5,83,'00    08:00    00',17,'ff4984')
    for k in (-1,1):
        for j in range(4):
            x=k*(118+j*50)
            box(x,2,60,32,2,66,[wine,navy][j%2])
            sign(x,3.4,98,'0'+str(j+1),13)
            face([(x-16,3.2,60),(x+16,3.2,60),(x,3.2,43)],gold)
    frame(0,0)
camera(633,289,132);screen(612,270,.4,132)
zone='Esporte'
for i in range(2):
    for j in range(3):
        x=118+i*204;y=880+j*78
        place(models.crate,x,y,0,0,j%2);furniture(x,y,45,37)
for i in range(5):
    for j in range(3):
        x=172+i*18;y=1014+j*19
        models.ball(x,y,10,8,8,8,'eb7229',14);ring(x,y,10,8,.55,ink,20)
        rod((x-8,y,10),(x+8,y,10),.42,navy)
for k in (-1,1):box(208+k*46,1033,0,2,66,18,steel)
for y in (1000,1066):box(208,y,0,94,2,18,steel)
furniture(208,1033,94,66)
for i in range(2):
    zone='Vest'+str(i)
    x=1380+i*182.5
    frame(x+13,767,-pi/2);bank(-77,0,10);frame(x+169,767,pi/2);bank(-77,0,10);frame(0,0)
    for k in [-1,1]:
        place(models.bench,x+91,765+k*34);furniture(x+91,765+k*34,16,57)
    zone='WC'+str(i);y=895+i*105
    for j in range(3):
        t=775+j*44
        disk(t,y+20,.1,7,cream,11);disk(t,y+20,11.2,5,jade)
        box(t,y+9,0,14,7,22,cream);box(t-21,y+24,.1,1,46,51,navy)
        box(t,y+46,3,39,1.6,47,['265771',wine][i]);disk(t+13,y+47,21,1,gold,4)
    furniture(819,y+24,134,46)
    box(809,y+94,16,98,17,3,'d3c7be');box(809,y+103,21,98,1,38,'698ca2')
    for j in range(3):
        disk(777+j*31,y+94,19.1,6,'fdf8dd',1)
        disk(777+j*31,y+94,20.2,4.6,steel);place(models.faucet,777+j*31,y+99,19,pi)
    furniture(809,y+94,98,17)
zone='Piscina'
for j in range(4):
    y=931+j*41
    for k in (-1,1):
        x=1340+253*k
        box(x,y,.1,15,18,9,cream);box(x,y,9,17,19,1,jade)
        frame(x,y+9.3);sign(0,0,5,str(j+1),6,ink);frame(0,0)
    stripe(1340,y,.4,482,40.9,'109cbe')
    stripe(1340,y,.53,450,2,'11578e')
    for x in (1115,1565):stripe(x,y,.56,2,18,navy)
    for n in range(48):
        x=1100+10*n
        rod((x,y-20,1.32),(x+9.5,y-20,1.32),1.1,red if n%5==0 else cream)
    for n in range(32):stripe(1105+n*14.8,y+sin(n*23+j*4)*17,.68,6,.4,'76cadf')
for y in [908,1078]:box(1340,y,0,489,4,1.3,cream)
furniture(1340,993,524,172)
for i in range(5):
    x=1137+i*126
    window(x,1105,107,pi,jade)
    for j in range(5):
        q=x-50+j*20
        face([(q,913,77),(q+19,913,77),(q+10,913,63)],[cream,red,jade][j%3])
rod((1040,913,77),(1745,913,77),.48,steel)
for y in (932,1002,1070):place(models.bench,1699,y)
frame(1745,980,pi/2);sign(0,3,49,'PISCINA   /   02',15);frame(0,0)
screen(1703,903,.4,102);camera(1091,906,80)

zone='EscadaIII'
frame(670,977,pi*1.5)
for j in range(-5,6):rod((j*6,0,0),(j*6,0,61),.94,steel)
for z in (3,21,45,59):box(0,0,z,66,3,2,brass)
place(crest,0,2,34)
box(0,0,61,66,4,22,wine);sign(0,2.3,70,'III   /   INTERDITADO',6)
for j in range(15):box(0,-35-10*j,0,80,10,4*(j+1),wood)
frame(0,0);obstacles.append([[670,942],[670,1011]])
zone='Patamar'
frame(1290,870,pi)
box(0,0,0,66,7,68,brass);box(0,4,0,61,3,65,navy)
for k in (-1,1):
    box(k*14,6,1,27,2,62,wine);box(k*14,7.3,4,23,.6,53,wood)
    rod((k*4,8,22),(k*4,8,34),.6,gold)
sign(0,1.7,74,'I   /   RESIDENCIAL',6)
frame(0,0);furniture(1290,866,66,16)
bank(1090,675,6);place(models.pot,1070,844)
zone='GaleriaII'
for x,y in [(706,193),(725,1071),(944,529),(1701,606),(903,708)]:place(models.pot,x,y)
for k in range(8):
    frame(941,620,k*pi/4)
    box(0,-55,72,51,4,11,wine);box(0,-55,71,51,4,1,gold)
    sign(0,-52.7,77,['II','SALAS','ESCADA I','PISCINA','II','ESCADA III','GINÁSIO','DOCENTES'][k],6)
    rod((-18,-55,81),(-18,-55,83),.8,gold)
frame(0,0)
disk(941,620,.19,65,ink,0,48)
for r in (30,56,61):ring(941,620,.33,r,1.3,gold)
for j in range(8):
    frame(941,620,j*pi/4)
    face([(-12,0,.5),(0,53,.5),(12,0,.5)],wine)
    face([(0,0,.55),(0,53,.55),(12,0,.55)],brass)
frame(0,0)
camera(982,567);screen(966,548,.25)
# Upholstered storage benches, lamp sconces, washroom hardware and rescue kit.
for zone,x,y,r in [('Ginasio',660,540,pi/2),('GaleriaII',714,1088,pi),('Patamar',1045,766,-pi/2),('Docentes',948,459,pi)]:
    frame(x,y,r)
    for a in (-19,19):
        box(a,6,0,3,10,11,trim)
        box(a,6,1,3.4,10.5,1,brass)
    box(0,6,10,49,12,2,wood)
    box(0,6,12,48,12,2.5,wine)
    box(0,1,14,48,2,12,trim)
    for i in range(6):box(-20+i*8,2.3,15,7.8,2,10,wine)
    furniture(0,6,49,12)
    frame(0,0)
zone='Piscina'
for x in (1164,1324):
    for j in range(32):
        t=j*tau/32;u=t+tau/32
        rod((x+11*cos(t),880,43+11*sin(t)),(x+11*cos(u),880,43+11*sin(u)),2.6,cream if j%8<2 else 'ee3827',12)
    box(x,878,53,3,6,4,navy)
for x in (1155,1505):
    for k in (-1,1):
        a=x+k*7
        for j in range(10):
            t=j*pi/10;u=t+pi/10
            rod((a,1079+6*cos(t),1+14*sin(t)),(a,1079+6*cos(u),1+14*sin(u)),.79,'cad3e0')
zone='GaleriaII'
for x,y,r in [(745,313,pi/2),(675,515,-pi/2),(675,837,-pi/2),(1083,584,0),(1227,584,0),(1570,584,0),(1430,656,pi),(1624,656,pi)]:
    frame(x,y,r)
    box(0,-1,29,5,5,30,trim)
    for z in (30,55):box(0,1,z,6,6,2,brass)
    for k in (-1,1):rod((k*1.25,3,32),(k*1.25,3,55),1.05,'ffdb87')
    frame(0,0)
    lights.append([x,y,47])
# Use the same Blender font outlines as the ground floor.
exec(src[src.index('font=bpy.data.fonts.load'):src.index("mat=bpy.data.materials.new('Reverie')")])
exec(src[src.index('def matfile'):src.index('floorstyles=')])
for name,(vs,fs,cs) in batches.items():
    if not vs:continue
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vs,[],fs)
    col=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    col.data.foreach_set('color',[v for rgba in cs for v in rgba])
    uv=mesh.uv_layers.new(name='UVMap')
    if name in layers:coords=[uvs[name][l.vertex_index] for l in mesh.loops]
    else:
        coords=[]
        for poly in mesh.polygons:
            axis=max(range(3),key=lambda j:abs(poly.normal[j]))
            u,v=[j for j in range(3) if j!=axis]
            coords.extend((.48+.22*vs[i][u],.33+.14*vs[i][v]) for i in poly.vertices)
    uv.data.foreach_set('uv',[v for p in coords for v in p])
    mesh.materials.append(matfile(layers.get(name,'141_19')))
    mesh.update()
    for title,pos,r in placements.get(name.split('__')[0],[(name,(0,0,0),0)]):
        obj=bpy.data.objects.new(title,mesh);sc.collection.objects.link(obj)
        obj.location=pos;obj.rotation_euler.z=r
path=out/'2F.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True,export_normals=True)
for tex,material in palette.items():
    material.use_backface_culling=False
    tree=material.node_tree
    image=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
    # Mirror and inset the brushed surface just as in the tabletop shader.
    if tex=='141_19':
        coords=tree.nodes.new('ShaderNodeTexCoord')
        coords.location=(-2430,220)
        wire=coords.outputs['UV']
        for j,(op,k) in enumerate([('MULTIPLY',.5),('FRACTION',0),('MULTIPLY',2.),('SUBTRACT',1.),('ABSOLUTE',0),('MULTIPLY',.89),('ADD',.055)]):
            vec=tree.nodes.new('ShaderNodeVectorMath')
            vec.operation=op
            vec.location=(-2230+j*205,220)
            vec.inputs[1].default_value=(k,k,k)
            tree.links.new(wire,vec.inputs[0])
            wire=vec.outputs[0]
        tree.links.new(wire,image.inputs[0])
    shader=tree.nodes.get('Principled BSDF')
    tint=tree.nodes.new('ShaderNodeVertexColor');tint.layer_name='Color'
    mul=tree.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1
    tree.links.new(image.outputs[0],mul.inputs[1]);tree.links.new(tint.outputs[0],mul.inputs[2])
    tint.location=(-605,-140)
    mul.location=(-250,120)
    tree.links.new(mul.outputs[0],shader.inputs['Base Color'])
for x,y,h in lights:
    data=bpy.data.lights.new('Luz','AREA');data.energy=150 if h<100 else 540;data.size=1.9
    obj=bpy.data.objects.new('Luminaria',data);sc.collection.objects.link(obj);obj.location=point(x,y,h-1)
sc.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root.parent/'outputs/Academia-02.blend'),compress=True)
(out/'2F.json').write_text(json.dumps(dict(doors=doors,lights=lights,walls=obstacles),separators=(',',':')),encoding='utf8')
print('Export',path.stat().st_size,len(doors),len(obstacles),len(sc.objects))
