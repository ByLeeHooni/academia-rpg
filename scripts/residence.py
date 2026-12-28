"""Blender -b --factory-startup -P scripts/residence.py
Run scripts/prepare-residence.mjs with the school source first.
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
from shapely import Point, Polygon, LineString, box as rect, union_all, constrained_delaunay_triangles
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
# Keep the original UV seams. Furniture is independent of the navigation mesh.
source=root/'.local/residential'
geo={}
layers={}
uvs=defaultdict(list)
def paint(tex,pts,uv,k=1,group=None):
    part=group or f'{zone}__{tex}'
    layers[part]=tex
    face(pts,'ffffff',k,part)
    uvs[part].extend((u,1-v) for u,v in uv)
def art(tex,x,y,h,w,height,repeat=1,rows=1,shade=1,group=None,offset=0):
    a=x-w/2;b=x+w/2
    paint(tex,[(a,y,h+height),(b,y,h+height),(b,y,h),(a,y,h)],
        [(offset,0),(offset+repeat,0),(offset+repeat,rows),(offset,rows)],shade,group)
def prop(id,materials,x,y,h,w,d,height,turn=0,crop=None,lit=1):
    if id not in geo:geo[id]=json.loads((source/(id+'.json')).read_text())
    chunks=[];pts=[]
    for key,image in materials.items():
        data=geo[id][key]
        for n in range(0,len(data),15):
            tri=[data[t:t+5] for t in range(n,n+15,5)]
            if crop and not crop(*[sum(p[j] for p in tri)/3 for j in [0,1,2]]):continue
            chunks.append((str(image) if isinstance(image,str) else f'{id}_{image}',tri))
            pts.extend(tri)
    if not pts:raise ValueError(materials)
    a,b=cos(turn),sin(turn)
    def axes(p):return a*p[0]-b*p[2],a*p[2]+b*p[0],p[1]
    bounds=[(min(v),max(max(v)-min(v),.0001)) for v in zip(*(axes(p) for p in pts))]
    def mapped(p):
        l,m,t=[(val-start)/length for val,(start,length) in zip(axes(p),bounds)]
        return x+(l-.5)*w,y+(m-.5)*d,h+t*height
    for tex,tri in chunks:
        verts=list(map(mapped,tri))
        paint(tex,verts,[v[3:] for v in tri],[lit*(.64+.38*min(1,(z-h)/max(.1,height*.55))) for _,_,z in verts])
# A shared mesh per solid design. Keep placement separate from the base mesh
# so each chair or TV is independently movable in the editable Blender file.
sys.path.insert(0,str(Path(__file__).parent))
from residence_props import fixtures
models=fixtures(face,box,disk,paint)
from residence_room03 import detailing
suite=detailing(box,face,paint,disk,models)
from residence_stair import stairway
stair=stairway(box,face,models,suite)
from residence_hall import rotunda
hall=rotunda(box,face,models,suite)
from residence_utility import utility
utility_set=utility(box,face,models,suite)
from residence_depot import depot
store=depot(box,face,models,suite)
from residence_salon import social_club
club=social_club(box,face,models,suite)
from residence_bath import wet_rooms
bath=wet_rooms(box,face,models,suite)
from residence_clinic import infirmary
clinic=infirmary(box,face,models,suite)
from residence_laundry import washroom
laundry=washroom(box,face,models,suite)
from residence_pantry import larder
pantry=larder(face,box,models,suite)
from residence_kitchen import fittings
from residence_dining import salon
dining=salon(box,face,models,suite)
from residence_gallery import details
gallery=details(face,box,disk,models)
sconces=[]
boards,clear_bays=[],[]
pilot='Quarto_03'
placements=defaultdict(list)
def place(draw,x,y,z=0,turn=0,*args):
    global trans,zone
    saved=zone,trans
    key='Solid_'+draw.__name__+''.join('_'+str(v) for v in args)
    title=zone+'_'+draw.__name__
    where=point(x,y,z)
    rotation=-trans[2]-turn
    if key not in batches:
        zone=key
        frame(*origin)
        draw(*args)
        zone,trans=saved
    placements[key].append((title,where,rotation))
def camera(x,y,h=51):
    place(models.camera,x,y,h,.35 if x>900 else -.38)
def monitor(x,y,h,turn=0):
    place(models.monitor,x,y,h,turn)
    disk(x,y,h+19.5,1.06,black,82-h-19.5,10)
    disk(x,y,80,3.35,steel,3,12)
def dial(x,y,h):
    place(models.clock,x,y,h)
def leafy(x,y):
    place(models.pot,x,y)
def matfile(tex):
    if tex not in palette:
        m=bpy.data.materials.new('School_'+tex)
        m.use_nodes=True
        tree=m.node_tree
        node=tree.nodes.new('ShaderNodeTexImage')
        image=bpy.data.images.load(str(source/(tex+'.png')))
        image.pack()
        node.image=image
        node.location=(-620,220)
        bs=tree.nodes.get('Principled BSDF')
        tree.links.new(node.outputs[0],bs.inputs['Base Color'])
        tree.links.new(node.outputs[1],bs.inputs['Alpha'])
        palette[tex]=m
    return palette[tex]
palette={}
floorstyles={'Saida':('141_6',39),'Limpeza':('139_7',50),'Deposito':('141_6',42),'Galeria':('001_22',96),'Refeitorio':('135_16',48),'Cozinha':('136_8',22),'Despensa':('135_16',30),
    'Elevador':('201_0',72),'Lavanderia':('139_7',54),'Banho':('144_3',49),'Enfermaria':('011_6',57),
    'Convivencia':('014_2',78),'WC0':('016_8',42),'WC1':('016_8',42),'Vest_M':('141_6',72),'Vest_F':('141_6',72)}
def surface(poly):
    tex,period=('103_9',48) if zone.startswith('Quarto') else floorstyles.get(zone,('003_6',32))
    for tri in constrained_delaunay_triangles(poly).geoms:
        pts=list(tri.exterior.coords)[:3]
        paint(tex,[(x,y,.1) for x,y in pts],[((x-915)/period,(y-618)/period) for x,y in pts],.98)
def wall_tiles(w,period):
    # Project onto a common axis so cutting a door never restarts the UVs.
    x,y,r=trans
    phase=(x*cos(r)+y*sin(r))/period
    lo,hi=phase-w/(2*period),phase+w/(2*period)
    for i in range(math.floor(lo),math.ceil(hi)):
        a,b=max(lo,i),min(hi,i+1)
        if b-a<1e-7:continue
        u,v=a-i,b-i
        if i%2:u,v=1-u,1-v
        yield (a-phase)*period,(b-phase)*period,u,v

def wallskin(w,header=False):
    guest=zone.startswith('Quarto')
    hall=zone=='Galeria'
    tex={'WC0':'016_5','WC1':'016_5','Enfermaria':'011_27','Cozinha':'136_26','Banho':'144_6',
      'Refeitorio':'135_30','Convivencia':'103_19','Lavanderia':'139_20','Elevador':'201_4',
      'Vest_F':'141_19','Vest_M':'141_19'}.get(zone,'001_28')
    if guest:tex='blue' if int(zone[-2:])<=7 else '103_19'
    # Only the room-facing side receives wallpaper. The gallery covers
    # shared wall edges, regardless of which way the polygon winds.
    for k in [-1,1]:
        if not rooms[zone][0].contains(Point(*coord(0,k*2))):continue
        if zone==pilot:
            suite.lining(w,k,bottom=61 if header else 23.85)
            continue
        y=k*(1.39 if hall else 1.12)
        if hall:
            # Keep the school plaster between raised dado panels and a green frieze.
            if header:
                art('001_31',0,y,61,w*k,4,w/54,4/52,.73)
            else:
                art('001_31',0,y,24,w*k,41,w/54,41/52,[.75,.75,.65,.65])
            art('001_29',0,y,65,w*k,11,w/42,1,.55)
            for h,d,t,c in [(3.67,1.14,.52,'a36c43'),(20.24,1.14,.73,wood),
                            (22.8,1.31,.72,'e7b867'),(24.02,1.06,.44,trim),
                            (64.3,1,.48,trim),(64.78,1.3,.47,gold),(75,1.2,.61,'ac7440')]:
                if not header or h>=61:box(0,1.55*k,h,w,d,t,c)
            if header:continue
            count=max(1,round(w/16))
            for j in range(count):
                width=w/count
                px=(j+.5)*width-w/2
                box(px,k*1.36,4.19,width,.33,16.05,'402531')
                if width>3:
                    box(px,k*1.59,5,width-1,.32,14.45,'85462e')
                    box(px,k*1.81,5.6,width-2,.22,13.25,'60342a')
            count=max(1,round(w/101))
            yaw=0 if k==1 else pi
            if w>49:
                for j in range(count):
                    px=(j+.5)*w/count-w/2
                    place(gallery.pier,px,0,0,yaw)
                    sconces.append(coord(px,k*3.4))
                # Use a clear bay away from the reader, jamb and pilaster.
                span=w/count
                if span>=79:
                    saved=trans
                    px=k*(w*.5-span*.26)
                    cx,cy=coord(px,0)
                    dist=lambda point:math.hypot(cx-point[0],cy-point[1])
                    free=min(dist(d)-d[4]*.5 for d in doors)
                    # Room numbers and handles stay clear even on short returns.
                    if free<17:continue
                    if span>101 and free>28 and all(dist(pt)>220 for pt in boards):
                        boards.append((cx,cy))
                        place(gallery.mural,px,0,0,yaw)
                        frame(cx,cy,saved[2]+yaw)
                        sign(0,3.33,52.65,'AVISOS',4.36)
                    elif all(dist(pt)>331 for pt in clear_bays):
                        # Keep an empty bay between displays without relocating the signs.
                        clear_bays.append((cx,cy))
                    frame(*saved)
        else:
            if zone in ('WC0','WC1','Vest_M','Vest_F','Banho') and not header:
                for h in range(30,56,6):box(0,1.24*k,h,w,.11,.11,'708c99')
                count=max(1,round(w/12))
                for j in range(1,count):box(w*(j/count-.5),1.32*k,24,.12,.11,30,'708c99')
                box(0,1.37*k,54,w,.33,5,'702142' if zone in ('WC1','Vest_F') else '14384b')
                for h in (54,58.59):box(0,1.56*k,h,w,.15,.41,gold)
            if zone=='Deposito' and not header:
                for z,h,c in [(23.9,3,trim),(27,.73,gold),(60,1.2,gold),(61.2,5,'532437')]:
                    box(0,k*1.52,z,w,.81,h,c)
                for j in range(1,round(w/42)):
                    box((j/round(w/42)-.5)*w,k*1.56,27.75,1.21,.59,32.22,'44435a')
            if zone=='Convivencia' and not header:
                for z,c in [(24.17,gold),(61.1,'602041'),(62.4,'f5bd62')]:
                    box(0,k*1.57,z,w,.72,.64,c)
                n=max(1,round(w/23))
                for j in range(n):
                    a=w*((j+.5)/n-.5)
                    box(a,k*1.64,5,w/n-.46,.54,14,'562035')
                    box(a,k*2,6,w/n-1.26,.31,12,'884433')
                    box(a,k*2.24,6.8,w/n-2,.27,10.4,'572032')
            if zone in ('Lavanderia','Limpeza') and not header:
                # Porcelain splashback. Keep the grout behind the metal trim.
                for h in range(28,56,5):
                    box(0,1.21*k,h,w,.12,.12,'95afb6')
                for j in range(1,round(w/9)):
                    box(w*(j/round(w/9)-.5),1.27*k,24,.12,.12,29,'95afb6')
                for h,t,c in [(53,.49,gold),(53.49,5.8,'164954'),(59.29,.56,gold)]:
                    box(0,1.34*k,h,w,.32,t,c)
                for j in range(round(w/8)):
                    u=w*((j+.5)/round(w/8)-.5)
                    face([(u-2,1.57*k,56.4),(u,1.57*k,58.42),(u+2,1.57*k,56.4),
                          (u,1.57*k,54.38)],'6caeae' if j%2 else 'eedca3')
            if zone=='Cozinha' and not header:
                # Glazed dado and an inset checker stripe below the plaster.
                for z,h,col in [(24,9,'1a4246'),(33,1,'f3bc63'),(34,4,'183442'),(38,.55,'e79444')]:
                    box(0,1.37*k,z,w,.3,h,col)
                count=max(1,round(w/5))
                for j in range(count):
                    px=(j+.5)*w/count-w/2
                    for z in (24.1,28.6):
                        box(px,1.57*k,z,w/count-.12,.21,4.3,['267371','287577','236566'][(j+int(z))%3])
                    if j%2==0:box(px,1.57*k,34.07,w/count-.12,.21,3.86,'f0e6bd')
            if zone=='Refeitorio':
                for h in (24,44,74):
                    if header and h<61:continue
                    box(0,1.44*k,h,w,.67,1.32,wood)
                    box(0,1.84*k,h+.67,w,.33,.35,gold)
                # The source is a framed wall panel. Mirror the plaster and
                # wainscot separately so the frame never repeats in the room.
                for a,b,left,right in wall_tiles(w,57):
                    u,v=(10+236*left)/256,(10+236*right)/256
                    for lo,hi,top,bottom in [(24,44,164,248),(44,76,10,151)]:
                        shade=.79
                        if header:
                            if hi<=61:continue
                            shade=1-.21*(hi-61)/(hi-lo)
                            bottom=top+(bottom-top)*(hi-61)/(hi-lo)
                            lo=61
                        paint(tex,[(a,y,hi),(b,y,hi),(b,y,lo),(a,y,lo)],
                              [(u,top/256),(v,top/256),(v,bottom/256),(u,bottom/256)],
                              [1,1,shade,shade])
            else:
                lo=61 if header else 24
                span=(76-lo)/52
                # Avoid sampling painted borders of the source panels.
                u0,u1,v0,v1={
                    '011_27':(.035,.46,.04,.96),
                    '103_19':(38/236,166/236,38/236,166/236),
                    '001_28':(.04,.96,.33,.56)
                }.get(tex,(.04,.96,.05,.95))
                for a,b,left,right in wall_tiles(w,57):
                    u=u0+(u1-u0)*left
                    v=u0+(u1-u0)*right
                    bottom=v0+(v1-v0)*span
                    shade=.74+.26*span
                    paint(tex,[(a,y,76),(b,y,76),(b,y,lo),(a,y,lo)],
                          [(u,v0),(v,v0),(v,bottom),(u,bottom)],[.74,.74,shade,shade])
            if header:continue
            art('135_15',0,k*1.26,4,w*k,17,w/34,1,[.72,.72,.34,.34])
def dorm_panel(tex, name, half, side):
    # Mirror only clean wood from the left half of the original atlas. Its
    # right half contains a painted lock, lever and drop shadow. Route the
    # stepped moulding in the mesh on both sides instead.
    last = None
    for x, z, relief, shade in [
        (half,29.585,0,.68),(half-.23,29.36,.11,1.24),
        (half-.57,29.02,.11,.91),(half-.9,28.69,0,.64),
        (8.4,22.5,0,1.03),(8.12,22.22,.16,1.69),
        (7.85,21.95,.16,1.12),(7.7,21.8,.08,.52),
        (7.58,21.68,.11,1.25),(7.24,21.34,-.19,.63),
        (6.98,21.08,-.22,.5),(6.5,20.6,0,1.34),(6.38,20.48,0,.95)
    ]:
        rim=[(u*x,side*(.82+relief),29.985+v*z)
             for u,v in [(-1,-1),(0,-1),(1,-1),(1,1),(0,1),(-1,1)]]
        def surface(pts, light):
            # Sample the flat grain between the hinge strip and the old panel.
            uv=[(.278-.11*abs(p[0])/half,.907-.0133*p[2]) for p in pts]
            paint(tex,pts,uv,[light*(.74+.006*p[2]) for p in pts],name)
        if last:
            for j in range(6):
                surface([last[j-1],last[j],rim[j],rim[j-1]],shade)
        last=rim
    for j in [0,1]:
        surface([rim[j],rim[j+1],rim[4-j],rim[5-j]],1.03)


leverMounts=[]
def lever(name, x, side):
    # Revolved escutcheon and spindle through the wood, then a swept
    # flattened grip. All dimensions use the same 25 units/m as the room.
    z=0
    segments=36
    def sheen(t):
        return .68+.31*sin(t)+.12*cos(t)+.29*max(0,sin(3*t))**8
    def sweep(rings, axis):
        prev=None
        for center,rx,rz,tone in rings:
            row=[]
            for j in range(segments):
                t=tau*j/segments
                a,b=rx*cos(t),rz*sin(t)
                row.append((x+a,side*center,z+b) if axis else (x-center,side*(2.81+a),z+b))
            if prev:
                for j in range(segments):
                    t=tau*j/segments
                    lo,hi=sheen(t-tau/segments),sheen(t)
                    face([prev[j-1],prev[j],row[j],row[j-1]],tone,[lo,hi,hi,lo],name)
            prev=row
        face(prev,tone,.95,name)
    sweep([(.81,1.32,1.32,'30202a'),(.92,1.32,1.32,'342531'),
           (.98,1.26,1.26,'cd9b56'),(1.06,1.24,1.24,'ffe1a1'),
           (1.12,1.17,1.17,'fff3c7'),(1.12,1.04,1.04,'b47733'),
           (1.09,.98,.98,'55332e'),(1.09,.73,.73,'493337'),
           (1.18,.66,.66,'f4c678'),(1.24,.56,.56,'fff5cb'),
           (1.33,.54,.54,'7b5036'),(1.42,.48,.48,'e2aa5d'),
           (2.8,.43,.43,'d9a769')],True)
    sweep([(-.48,.16,.18,'d3a360'),(-.41,.36,.4,'bd854f'),
           (-.25,.48,.5,'ffe2a5'),(.14,.51,.51,'f1bd75'),
           (.5,.42,.4,'df9954'),(.92,.33,.29,'e0ac60'),
           (1.19,.39,.34,'fff1b6'),(1.28,.39,.34,'a0673a'),
           (1.38,.37,.32,'674136'),(3.9,.43,.37,'733f2a'),
           (4.47,.46,.4,'975530'),(4.55,.47,.41,'503031'),
           (4.66,.47,.41,'f7c476'),(4.76,.44,.38,'ffe5ab'),
           (4.91,.3,.27,'d89952'),(4.96,.12,.12,'c18542')],False)
    # Cap the end facing the jamb.
    face([(x+.48,side*(2.81+.16*cos(tau*j/segments)),z+.18*sin(tau*j/segments))
          for j in range(segments)],'d3a360',1,name)


def dining_leaf(left,right,name):
    global zone
    saved=zone
    zone=name
    gold,dark,wood='ecb660','301522','782a21'
    mid=(left+right)/2
    side=1 if mid>0 else -1
    width=right-left
    box(mid,0,.4,width,1.64,59.1,wood)
    if side>0:box(0,.93,.4,.54,.18,59.1,dark)
    for k in (-1,1):
        # Inset panels with fluted side stiles, a fanlight and leaded diamonds.
        for z,h,c in [(1,3.22,'af6930'),(5,.42,gold),(23,1.22,dark),(24.3,.43,gold),(57,.6,gold)]:
            box(mid,.94*k,z,width-.5,.29,h,c)
        for j in (-1,1):
            x=mid+j*(width/2-1.6)
            box(x,.95*k,5.6,1.75,.25,51,'531521')
            for dx in (-.54,.54):box(x+dx,1.12*k,5.7,.13,.16,50.8,'aa6638')
        for w,h,d,c in [(19,15,.9,dark),(18.2,14.2,1.04,gold),(17.6,13.6,1.17,'51171a'),(16,12,1.3,'873525')]:
            box(mid,d*k,14-h/2,w,.15,h,c)
        for j in range(18):
            a,b=j*pi/18,(j+1)*pi/18
            def rim(t):return (mid+8.94*cos(t),1.19*k,47+8.24*sin(t))
            face([(mid,k*.99,46.9),rim(a),rim(b)],'2e6669',.86+.25*sin(j*1.8))
            models.rod(rim(a),rim(b),.31,gold)
            if j%3==0:models.rod((mid,k*1.24,47),rim(a),.14,dark)
        box(mid,.94*k,26,18,.23,21,'205359')
        for x in (-9,9):box(mid+x,1.16*k,25.8,.55,.44,21.2,gold)
        for z in (26,47):box(mid,1.22*k,z,18.3,.39,.56,gold)
        for u in (-1,1):
            for v in (-1,1):
                for z,h,w,c in [(36.5,10.5,9,'c48d45'),(36.5,6,4.7,'e3b05e'),(14,4.6,5.6,'bd783b')]:
                    models.rod((mid+w*u,1.52*k,z),(mid,1.52*k,z+h*v),.18,c)
        for z in (14,36.5):
            models.ball(mid,1.51*k,z,1.09,.38,1.4,gold)
            models.ball(mid,1.83*k,z,.63,.17,.85,'951c32')
    zone='Handle_'+name[5:]
    for k in (-1,1):
        x=side*2.14
        for z in (21,37):
            models.rod((x,k,z),(x,1.86*k,z),1.04,gold,16)
        def curve(j):
            a=j*pi/22
            return (x+.38*side*sin(a),k*(1.82+2.14*sin(a)),29-8*cos(a))
        for j in range(22):models.rod(curve(j),curve(j+1),.49,gold if j<5 or j>=17 else '593024',12)
    zone=saved

# Rebuild the two binary STLs with forma-3d 0.4.6 eval --strict --out
# scripts/kitchen-{part}.stl, piping in the matching .forma file.
def kitchen_leaf(left,right,name):
    global zone
    from struct import iter_unpack
    saved=zone
    zone=name
    x=(left+right)/2
    side=1 if x>0 else -1
    brass,cream,ink,teal='da8d38','ffdf8c','171628','146265'
    def solid(part,height,offset,k):
        data=(root/'scripts'/('kitchen-'+part+'.stl')).read_bytes()
        # Forma mm -> plan coordinates. Keep the real hole open on both faces.
        for nx,ny,nz,*v in iter_unpack('<12f2x',data[84:]):
            pts=[(x+v[i]/40, k*(offset+v[i+2]/40),height+v[i+1]/40) for i in (0,3,6)]
            shade=.77+.22*abs(nz)+.24*ny-.16*nx
            face(pts if k>0 else pts[::-1],teal if part=='leaf' else brass,shade)
    solid('leaf',29.95,0,1)
    for k in (-1,1):
        solid('rim',41.95,1.066,k)
        for j in range(8):
            t=tau*j/8
            u,h=x+5.275*cos(t),41.95+5.275*sin(t)
            models.rod((u,.8*k,h),(u,1.44*k,h),.145,ink,8)
            models.rod((u,1.33*k,h),(u,1.52*k,h),.29,cream,6)
        for j in range(48):
            def ring(a):
                t=tau*a/48
                return x+4.58*cos(t),1.31*k,41.95+4.58*sin(t)
            models.rod(ring(j),ring(j+1),.15,ink,6)
        for sign in (-1,1):
            box(x+sign*6.82,.88*k,.6,.34,.19,58.7,brass)
        for z in (9,34.8,49,57.8):
            box(x,.91*k,z,13.47,.22,.31,cream)
        # Kick plate, inset ribs and enamel chevron.
        models.shell(x,.83*k,4.64,[(0,13,6.92,.69,ink),(.23*k,12.62,6.54,.53,'9e6333')])
        for z in (3,4.6,6.2):box(x,1.1*k,z,10,.14,.23,brass)
        for j in range(3):
            z=51.5+j*1.6
            for a in (-1,1):models.rod((x,1*k,z),(x+3.5*a,1*k,z+1.38),.21,cream)
        for a in (-1,1):
            models.rod((x+5.38*a,.93*k,11),(x+5.38*a,.93*k,33),.19,'43a59b')
        zone='Handle_'+name[5:]
        u=side*3.22
        models.shell(u,k*.84,25,[(0,3.22,17.7,.78,ink),(.23*k,2.98,17.29,.69,brass)])
        for h in (18.5,31.5):
            models.rod((u,k,h),(u,k*1.54,h),1.02,ink,16)
            models.rod((u,k*1.48,h),(u,k*2.8,h),.64,cream,12)
            models.ball(u,k*2.84,h,.7,.7,.7,brass)
        models.rod((u,2.84*k,18.5),(u,2.84*k,31.5),.54,ink,12)
        for h in (19.4,30.2):models.rod((u,2.84*k,h),(u,2.84*k,h+.4),.6,cream,12)
        zone=name
    zone=saved

def doorway(i,label,w,part):
    tex='103_8' if i<14 else {'REFEITÓRIO':'101_7','COZINHA':'101_11','LAVANDERIA':'101_12','DEPÓSITO':'101_9','BANHO':'101_15','SAÍDA':'101_20','TRIBUNAL':'101_7'}.get(label,'014_0')
    # The brass casing is stationary. The source atlases include some of it
    # around the door, so only map the inset rectangle onto the moving leaf.
    u0,v0,u1,v1={
        '103_8':(.162,.069,.887,.994),'101_7':(.064,.093,.941,.992),
        '101_11':(.047,.055,.946,.988),'101_12':(.067,.056,.936,.991),
        '101_20':(.039,.049,.956,.977)
    }.get(tex,(.007,.008,.993,.992))
    double=i==32 or tex in ['101_7','101_11','101_12','101_15']
    a=w/2-2.22
    leaves=[(-a,-.06,part+'_L'),(.06,a,part+'_R')] if double else [(-a,a,part)]
    for k in [-1,1]:
        # Stop on the corridor side, with enough clearance for the hinge barrel.
        box(k*(a+.33),1.38,.3,1.6,.84,59.7,'71452a')
        box(k*(a+1.48),0,.32,.6,9.7,59.7,'bf8c4a')
        if k<0 or double:
            for h in [9,29,49]:
                disk(k*a,-.86,h,.43,'633f25',4,12)
                for z in [h,h+1.9,h+3.8]:
                    disk(k*a,-.86,z,.47,'efd7a3',.24,12)
    box(0,0,59.54,w-2.2,9.7,.53,'ba8345')
    for left,right,name in leaves:
        if label in ('DESPENSA','ENFERMARIA','CONVIVÊNCIA','DEPÓSITO','LIMPEZA','SAÍDA'):
            global zone
            saved=zone
            zone=name
            if label=='ENFERMARIA':clinic.clinic_door()
            elif label=='CONVIVÊNCIA':club.leaf()
            elif label=='DEPÓSITO':store.depot_door()
            elif label=='LIMPEZA':utility_set.service_leaf()
            elif label=='SAÍDA':hall.exit_leaf()
            else:pantry.pantry_door()
            zone=saved
            handle='Handle_'+name[5:]
            leverMounts.append((handle,name,point(right-5.2,0,26),trans[2]))
            continue
        if i in (18,19,21,22,23,24):
            saved=zone
            zone=name
            if double:
                bath.bath_leaf((left+right)/2)
                zone='Handle_'+name[5:]
                laundry.grip(1 if left>0 else -1)
            else:
                bath.entrance(i in (19,22))
                leverMounts.append(('Handle_'+name[5:],name,point(right-5.2,0,26),trans[2]))
            zone=saved
            continue
        if i==32:
            saved=zone
            zone=name
            stair.gate((left+right)/2)
            zone=saved
            continue
        if label=='TRIBUNAL':
            saved=zone
            zone=name
            utility_set.court_leaf((left+right)/2)
            zone='Handle_'+name[5:]
            laundry.grip(1 if left>0 else -1)
            zone=saved
            continue
        if label=='LAVANDERIA':
            saved=zone
            zone=name
            laundry.door((left+right)/2)
            zone='Handle_'+name[5:]
            laundry.grip(1 if left>0 else -1)
            zone=saved
            continue
        if label=='COZINHA':
            kitchen_leaf(left,right,name)
            continue
        if label=='REFEITÓRIO':
            dining_leaf(left,right,name)
            continue
        lo=u0+(u1-u0)*(left+a)/(2*a)
        hi=u0+(u1-u0)*(right+a)/(2*a)
        # Keep the original glazing, cropping away the painted pull bars.
        if tex in ['101_7','101_11']:
            inset=.048 if tex=='101_7' else .082
            if left>0:lo=.5+inset
            else:hi=.5-inset
        for u,sample in [(left,lo+.02),(right,hi-.02)]:
            if tex=='103_8':sample=.21
            paint(tex,[(u,-.82,.4),(u,.82,.4),(u,.82,59.57),(u,-.82,59.57)],
                 [(sample,.92),(sample+.008,.92),(sample+.008,.15),(sample,.15)],.42,name)
        for h in [.4,59.57]:
            paint(tex,[(left,-.82,h),(right,-.82,h),(right,.82,h),(left,.82,h)],
                 [(lo,.1),(hi,.1),(hi,.12),(lo,.12)],.62,name)
        for k in [-1,1]:
            if tex=='103_8':
                dorm_panel(tex,name,a,k)
                continue
            y=k*.82
            paint(tex,[(left,y,59.57),(right,y,59.57),(right,y,.4),(left,y,.4)],
                  [(lo,v0),(hi,v0),(hi,v1),(lo,v1)],[.97,.97,.65,.65],name)
        # A metal fitting belongs to the leaf, so neither the lever nor the
        # pull changes sides when the door opens or is seen from the room.
        handle='Handle_'+name[5:]
        if tex in ['103_8','014_0']:
            # Build the fitting in spindle space once, then instance it under
            # each leaf with its own hinge transform.
            leverMounts.append((handle,name,point(right-3.6,0,25.6),trans[2]))
            if len(leverMounts)==1:
                saved=trans
                frame(*origin)
                for k in [-1,1]:lever('BrassLever',0,k)
                frame(*saved)
        elif double:
            hx=(1 if left>0 else -1)*max(1.3,a*.062)
            for k in [-1,1]:
                for h in (21.4,36.4):box(hx,1.48*k,h,.81,1.55,1.11,black,handle)
                box(hx,2.37*k,21.36,1.06,.94,16.15,'49404a',handle)
                box(hx,2.85*k,21.47,.52,.17,15.86,'c6a76f',handle)
    if tex in ['014_0','101_12']:
        for k in [-1,1]:
            box(k*(w*.5+3.8),k*3,22,4,5,8,black)
            box(k*(w*.5+3.8),k*5.45,26,2.5,1,1,gold)
    if i<14:
        place(gallery.casing,(1 if i==13 else -1)*(w*.5+6.4),0,36.5)
def table(x,y,w,d,h=19):
    for u in [-1,1]:
        for v in [-1,1]:box(x+u*(w/2-2),y+v*(d/2-2),0,2,2,h-1,trim)
    box(x,y,h-2,w,d,2,wood)
    box(x,y,h,w+.3,d+.3,.4,'e7b06c')
    furniture(x,y,w,d)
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
door(1291,662,180,'02  /  ESCADA',66)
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
# A 1-unit step between neighbouring rooms used to expose the end of the
# next wall through the corridor finish. Align the render contours only;
# keep the original plan for navigation, openings and the floor surfaces.
def flush_gallery(poly):
    def align(ring):
        pts=[list(p) for p in ring.coords[:-1]]
        n=len(pts)
        for i,p in enumerate(pts):
            q=pts[(i+1)%n]
            if not .01<math.dist(p,q)<=1.05:continue
            axis=0 if abs(q[0]-p[0])>.99 else 1
            if abs(p[1-axis]-q[1-axis])>.01:continue
            # Project the entire straight run, not just the two corners.
            axisValues=(p[axis],q[axis])
            probe=p.copy()
            probe[axis]=max(axisValues)+2
            value=max(axisValues) if poly.contains(Point(*probe)) else min(axisValues)
            for step,start in [(-1,i),(1,i+1)]:
                for j in range(n):
                    pt=pts[(start+step*j)%n]
                    if min(abs(pt[axis]-a) for a in axisValues)>.01:break
                    pt[axis]=value
        return pts
    result=Polygon(align(poly.exterior),[align(hole) for hole in poly.interiors]).simplify(.015)
    assert result.is_valid and result.hausdorff_distance(poly)<1.6
    return result

gallery_lining=flush_gallery(corridor)
def wall(p,q,c,header=False):
    x,y=p;u,v=q
    frame((x+u)*.5,(y+v)*.5,atan2(v-y,u-x))
    w=hypot(u-x,v-y)
    # Recessed wall panels, dark plinth, brass trim and crown.
    hall=zone=='Galeria'
    base=61 if header else 0
    box(0,0,base,w+.04,1.93 if hall else 1.7,83-base,c)
    if not header:box(0,0,0,w,2.38 if hall else 2.2,24,trim)
    # Split every crown into successive bands. The old inset put two
    # different colours at exactly the same depth over the full wall.
    crown = [(76,1,trim),(77,.8,gold),(77.8,3.2,trim)]
    for h,t,col in [(0,3,black),(3,.65,gold),(21,2,wood),(23,1,gold),*crown,(81,2,black)]:
        if header and h<61:continue
        if not hall and h>=76:
            # The gallery shares the entrance wall. Clear its 1.365-unit
            # return on the inside only, without moving the corridor face.
            side = 1 if rooms[zone][0].contains(Point(*coord(0,2))) else -1
            box(0,side*.125,h,w,2.8,t,col)
        else:
            box(0,0,h,w,2.73 if hall else 2.55,t,col)
    wallskin(w,header)
def floorpoly(poly,z,c,part,k=1):
    for tri in constrained_delaunay_triangles(poly).geoms:
        face([(x,y,z) for x,y in list(tri.exterior.coords)[:3]],c,k,part)
lamps=[]
for zone,(poly,c,tile) in rooms.items():
    frame(0,0)
    if zone.startswith("Quarto") and zone!=pilot:
        for p,q in segments(poly.boundary.difference(doorCuts)):
            obstacles.append([p,q])
        continue
    floorpoly(poly,0,trim,zone)
    if zone!='Escada':floorpoly(poly,83,'e4d4bc',pilot+'_ceiling' if zone==pilot else 'GaleriaCobertura' if zone=='Galeria' else 'Ceiling')
    if zone!=pilot:surface(poly)
    visible=gallery_lining if zone=='Galeria' else poly
    for p,q in segments(visible.boundary.difference(allCuts)):wall(p,q,c)
    # Continue each room's own wall plane over the doorway. This also
    # preserves the gallery face and both sides of double-depth partitions.
    for p,q in segments(visible.boundary.intersection(doorCuts)):
        wall(p,q,c,header=True)
    for p,q in segments(poly.boundary.difference(doorCuts)):
        obstacles.append([p,q])
    frame(0,0)
    if zone not in ('Galeria','Refeitorio','Cozinha','Despensa','Lavanderia','Enfermaria','WC0','WC1','Banho','Vest_M','Vest_F','Convivencia','Deposito','Limpeza','Saida','Escada') and not zone.startswith('Quarto'):
        x,y=poly.centroid.coords[0]
        lamps.append((x,y,79.5,0,32,11,'room'))
        box(x,y,80,35,14,2,trim,'Ceiling')
        box(x,y,79.5,32,11,.5,white,'Lights')
zone='Portais'
for i,(x,y,r,label,w,locked) in enumerate(doors):
    frame(x,y,r)
    for k in [-1,1]:
        box(k*(w/2+.5),0,0,3.3,9.8,60,black)
        box(k*(w/2+.5),0,2,.9,10.2,58,gold)
    box(0,0,60,w+5,11,1.4,gold)
    box(0,0,.13,w,11,.19,gold)
    # Side plates face the approach, clear of readers and hinge barrels.
    if i==14:
        # The lift opens flush against the narrow return beside the atrium.
        place(gallery.directory,-43,17,51,-pi/2)
    elif label=='DESPENSA':
        place(gallery.directory,34,4,41)
    else:
        place(gallery.directory,(1 if i<13 else -1)*(w*.5+14),4 if i in (23,24,26,28) else 0,41)
    if not locked:place(gallery.surround,0,0,0,0,w,i<14)
    if locked:
        for k in range(-30,31,5):box(k,0,0,2,3,60,black)
        for h in (17,35,53):
            box(0,0,h,w,6,4,red)
            for k in range(-30,31,8):box(k,0,h,4,6.5,4,gold)
        continue
    part=f'Door_{i:02}'
    doorway(i,label,w,part)
kitchen=fittings(box,face,models,suite)
for idx,(x,y,r,w) in enumerate(windows):
    frame(x,y,r)
    # Both window styles look out over the same field.
    for bottom,top,c,t in [(21,41.9,'8bc746',[.72,.72,1.4,1.4]),(41.9,71,'8dd3ff',[1.5,1.5,.73,.73])]:
        face([(-w/2,0,bottom),(w/2,0,bottom),(w/2,0,top),(-w/2,0,top)],c,t,'Horizon')
    # The first windows follow the bedrooms in plan order.
    if idx<len(beds):
        if beds[idx][0]!=pilot:continue
        zone=pilot
        suite.window(w)
        zone='Portais'
        continue
    box(0,0,0,w,2,20,trim)
    box(0,0,71,w,2,5,trim)
    for h,t,c in [(76,1,trim),(77,.8,gold),(77.8,3.2,trim),(81,2,black)]:
        box(0,.125,h,w,2.8,t,c)
    box(0,0,20,w+4,7,2,'fce4b4')
    for u in [-.5,-.25,0,.25,.5]:
        box(u*w,0,22,1.5,3,36,trim)
        box(u*w,0,59.1,1.5,3,11.9,trim)
    box(0,0,58,w,3,1.1,trim)
    if (x,y)==(1490,160):
        zone='Cozinha'
        for k in (-1,1):place(kitchen.drape,k*w*.5,3.38,0,0,k,w)
        place(kitchen.pelmet,0,0)
        zone='Portais'
        continue
    for k in [-1,1]:
        if (x,y) in [(1245,160),(1075,269)]:
            place(dining.drape,k*w*.5,5,0,0,k,w)
            continue
        for j in range(5):box((w/2-1.4*j)*k,2+(j%2),10,1.6,1.8,63,'f7edd8' if j%2 else 'd5bbaa')
    if (x,y) in [(1245,160),(1075,269)]:
        place(dining.valance,0,0,0,0,w)
        continue
    box(0,2,70,w+6,5,3,wood)
for zone,x,y,r in beds:
    frame(x,y,r)
    lamps.append((*coord(7,3),55,r,14,14,'pendant'))
    if zone!=pilot:continue
    start=len(obstacles)
    c='3384d9'
    suite.parquet()
    suite.carpet()
    place(models.dorm_bed,-40,-25)
    furniture(-40,-25,26,52)
    place(suite.writing_desk,24,-45)
    furniture(24,-45,47,18)
    place(suite.seat,26,-26)
    place(suite.vessel,49,-24)
    place(suite.pendant,7,3)
    camera(-41,-47)
    place(models.pipes,-56,-25)
    dial(47,-57.86,48)
    place(dining.service,-27,60,0,pi)
    place(suite.wardrobe,-46.4,37.6,0,-pi/2)
    furniture(-46.4,37.6,20.5,37.5)
    place(suite.planter,42,43)
    frame(*coord(55,0),r+pi/2);monitor(0,0,36);frame(x,y,r)
    place(suite.tea_table,28,10,-.77)
    place(suite.lounge,28,10,-.77)
    place(models.nightstand,-19,-43)
    box(-19,-40.94,14.96,5.9,.1,1.98,c)
    suite.finish()
    furniture(-19,-43,13.8,17.8)
    furniture(26,-26,12,12)
    for cx,cy,radius in [(28,10,13.5),(42,43,7),(49,-24,4.7)]:
        outline=[coord(cx+radius*cos(j*tau/16),cy+radius*sin(j*tau/16)) for j in range(16)]
        obstacles.extend(list(pair) for pair in zip(outline,outline[1:]+outline[:1]))
    furniture_edges=obstacles[start:]
    del obstacles[start:]
    cx,cy=x,y
for _,x,y,r in beds:
    frame(x,y,r)
    for edge in furniture_edges:
        obstacles.append([coord(u-cx,v-cy) for u,v in edge])
frame(0,0)
zone='Elevador'
# Brass interior of the tribunal lift, shut until a future floor is built.
box(915,169,0,114,2,79,black)
prop('201',{'elevator':4,'elevator_02':5,'elevator_03':6,'moziban':8,'switch':2},915,174,.3,105,8,77)
place(models.grille,915,179)
furniture(915,174,110,16)
for k in (-1,1):
    for y in (193,232,271):
        models.rod((915+k*95,y,24),(915+k*90,y,24),1.18,wood,10)
        models.rod((915+k*94,y,24),(915+k*93.4,y,24),2.41,gold,12)
    models.rod((915+k*90,193,24),(915+k*90,271,24),1.04,gold,12)
    for y in (193,271):models.ball(915+k*90,y,24,1.37,1.37,1.37,trim)
place(models.camera,980,193,51,atan2(65,46))
monitor(851,193,42,-atan2(64,46))
for i in [0,1,2]:
    disk(915,235,.2+i*.06,54-i*3,[black,gold,'702338'][i],0,8)
for k in [-1,1]:
    box(915+k*27,236,78,7,81,4,trim,'Ceiling')
    box(915+k*27,236,77,5,79,1,white,'Lights')
zone='Enfermaria'
for i,x in enumerate((295,355,415)):
    place(clinic.cot,x,417)
    place(clinic.quilt,x,417)
    furniture(x,417,26,54)
    place(clinic.privacy,x-22,414)
    furniture(x-22,406,2.4,41)
    place(clinic.bedside,x+19,394)
    furniture(x+19,394,12,13)
    place(clinic.stand,x+18,425)
    furniture(x+18,425,7,7)
    models.shell(x,368.4,42,[(0,29,13,1.6,black),(.48,28,12,1.4,gold),(.75,27.4,11.54,1.2,'164759')])
    sign(x,369.42,42,'LEITO 0'+str(i+1),4.12)
    box(x,370,51,26,3,1.7,steel)
    box(x,371,50.6,22,1.4,.45,cream)
    lamps.append((x,374,49,0,23,3,'pendant'))
place(pantry.counter,346,543,0,pi)
furniture(346,543,65,25)
place(models.chair,346,518,0,pi,2)
furniture(346,518,14,14)
place(clinic.terminal,366,544,21.78,pi)
place(laundry.linen,326,541,21.78,.08)
for i in range(3):
    box(346+i*.25,541-i*.3,21.8+i*.15,7,10,.14,white)
    for j in range(4):box(346+i*.25,542-j+i*.12,21.95+i*.15,4,.17,.02,black)
for i,x in enumerate((419,469)):
    place(clinic.cabinet,x,561,0,pi)
    furniture(x,558,46,23)
    frame(x,561,pi)
    sign(0,12.58,53.3,['FARMÁCIA','CURATIVOS'][i],3.42,black)
    for j in range(6):
        sign(-10.86+21.72*(j%2),12.16,5.35+5.5*(j//2),'AB'[i]+'-'+str(j+1).zfill(2),1.63,black)
    def stock(start,z,count,kind):
        for index in range(count):
            place(clinic.vial,start+index*4.82,7-.47*(index%2),z,.11*sin(index*7+z),kind)
    def packs(start,z,count,col):
        for index in range(count):
            place(clinic.dressing_pack,start+index*6.09,6.3-.38*(index%2),z,0,col)
    if not i:
        stock(-18,41.5,5,0)
        packs(10,41.5,2,teal)
        packs(-17,31.5,3,red)
        stock(4,31.5,4,2)
        place(clinic.supply_bin,-12,5,20.92)
        stock(0,20.92,4,1)
    else:
        place(clinic.gauze,-13,6,41.5)
        place(clinic.supply_bin,8,5,41.5)
        stock(-18,31.5,2,1)
        packs(-7,31.5,5,teal)
        place(clinic.gauze,12,6,20.92)
        packs(-17,20.92,3,red)
    frame(0,0)
place(kitchen.wash,498,420,0,pi/2)
furniture(498,420,32,35)
place(laundry.trolley,492,518,0,-.18)
furniture(492,518,29,22)
place(models.camera,499,540,51,atan2(110,-71))
monitor(355,501,48,pi)
for x in (318,413):
    place(kitchen.tasklight,x,457,67)
    lamps.append((x,457,65,0,32,8,'pendant'))
place(pantry.hanging,347,541)
lamps.append((347,541,57,0,16,16,'pendant'))
sconces.append((347,541))
# Wall-mounted first-aid case and pharmacy shelf lights.
frame(516,459,pi/2)
models.shell(0,0,43,[(0,32,32,3,black),(2,32,32,3,teal),(2.6,31,31,3,gold),
    (3.3,30,30,3,'e6efe3')])
box(0,3.48,33,6,.56,20,red)
for k in (-1,1):
    box(k*6.5,3.48,40,7,.56,6,red)
    for v in (-1,1):models.rod((12*k,3.3,43+12*v),(12*k,3.9,43+12*v),.5,steel)
frame(0,0)
for x in (419,469):
    lamps.append((x,540,53,0,40,3,'pendant'))
def cabin(x,y,angle,pink):
    global zone
    saved=zone
    frame(x,y,angle*pi/180)
    zone='Door_'+str(len(doors))
    door(x,y,angle,'Cabine',31.44)
    bath.stall(pink)
    zone=saved
    for side in (-1,1):
        box(side*16.3,0,.3,5.18,2.2,56,trim)
        box(side*16.3,0,1,3,2.5,54,wood)
        furniture(side*16.3,0,5.18,2.2)
    frame(0,0)

def screens(start,y):
    for j in range(4):
        a=start+j*38
        furniture(a,y,1.62,54)
        box(a,y,.27,1.62,54,55,'9ebcb9')
        box(a,y,55.27,2.1,54,1.28,trim)
        for side in (-1,1):
            box(a+side*.9,y,46.22,.23,53,4.72,'134857')
            for i in range(7):
                t=y-21+i*7
                face([(a+side*1.04,t+dx,48.6+dz) for dx,dz in [(0,-1.7),(1.37,0),(0,1.7),(-1.37,0)]],gold)
        for h in (4,46,51):box(a,y,h,1.84,53,.51,gold)

def wetlight(x,y,r=0):
    place(kitchen.tasklight,x,y,67,r)
    lamps.append((x,y,65,r,32,8,'pendant'))

for i,x in enumerate([260,392]):
    zone='WC'+str(i)
    screens(x+6,609)
    for cx in (x+25,x+63,x+101):
        cabin(cx,636,0,bool(i))
        place(bath.toilet,cx,594)
        furniture(cx,594,14,22)
    for y in (662,695):place(bath.basin,x+126,y,0,pi/2)
    furniture(x+116,679,20,62)
    wetlight(x+61,670)
    wetlight(x+63,603)
    place(bath.drain,x+88,683)
zone='Lavanderia'
for i,x in enumerate([554,595,636,677]):
    place(laundry.washer,x,542)
    models.shell(x,519.6,60.8,[(0,15,10,2,'132032'),(.48,14.7,9.8,2,gold),
        (.81,13.9,9.1,1.9,'195864')])
    sign(x,520.61,60.8,f'{i+1:02d}',6.7)
    furniture(x,544,36,36)
    if i in (0,3):place(laundry.soap,x,546,40.02)
    if i==1:place(laundry.linen,x,546,40.02,.14)
for z in (48,50.5):
    models.rod((536,521,z),(698,521,z),.76,'bc7731',12)
    for x in (539,575,615,657,694):models.rod((x,519,z),(x,522,z),1.18,steel)
place(kitchen.wash,545,602,0,-pi/2)
place(kitchen.dresser,545,654,0,-pi/2)
furniture(545,635,34,104)
place(laundry.soap,541,629,22.32,-pi/2)
for y in (652,671):place(laundry.linen,547,y,22.34,-pi/2)
place(laundry.drying,545,645,0,-pi/2)
place(laundry.trolley,691,592,0,.17)
furniture(691,592,29,23)
place(pantry.rack,563,719,0,pi)
furniture(563,719,59,22)
for row,z in enumerate((3,17,31,45)):
    for j in (-1,0,1):
        place(laundry.linen if (row+j)%3 else laundry.soap,563+18*j,718,z+.03,pi+.05*j)
for x,y in [(575,581),(665,580)]:
    place(kitchen.tasklight,x,y,67)
    lamps.append((x,y,65,0,32,8,'pendant'))
place(pantry.hanging,583,681)
lamps.append((583,681,57,0,15,15,'pendant'))
sconces.append((583,681))
# Look down the long diagonal from above washer 01. Keep the opposite
# corner free for the TV, facing the folding counter and the entrance.
place(models.camera,539,532,51,-atan2(82,88))
monitor(703,550,45,atan2(88,69))
zone='Banho'
for x in (155,511):
    furniture(x,989,86,54)
    models.profile(x,989,[(.19,42,26,6,trim),(1.8,43,27,6,wood),(2.4,42,26,6,gold),
        (10,42,26,6,'154551'),(10.42,42.76,26.76,6,gold),(12,43,27,6,'98512d'),
        (12.48,42.61,26.61,6,'da9762'),(12.48,38,22,4,'e9b77b'),
        (10.48,37.5,21.5,4,'327778'),(10.46,36,20,4,'68c7c2')])
    for j in range(12):
        slab(x+17*sin(j*17),972+j*3,10.54,7+j%5,.14,'a1e7dc')
    for side in (-1,1):
        for h in (3,8):box(x,989+side*26.12,h,74,.53,.68,gold)
    k=1 if x<325 else -1
    place(bath.tub_steps,x+50*k,990,0,-k*pi/2)
    furniture(x+50*k,990,14,28)
    wetlight(x,986)
for start in (136,402):
    screens(start,1074)
    for x in (start+19,start+57,start+95):
        cabin(x,1047,180,False)
        place(bath.shower_set,x,1101,0,pi)
        place(bath.drain,x,1058)
    wetlight(start+57,1080)
for x in (284,370):
    place(bath.slatted_bench,x,1060,0,pi/2)
    furniture(x,1060,13,60)
    place(laundry.linen,x,1080,12.14,pi/2)
wetlight(327,1002,pi/2)
for zone,rows,benches in [('Vest_M',[(103,889,-pi/2),(327,876,pi/2)],(180,267)),
                          ('Vest_F',[(401,830,0),(555,876,pi/2)],(410,507))]:
    for j,(x,y,r) in enumerate(rows):
        place(bath.lockers,x,y,0,r,zone=='Vest_F')
        frame(x,y,r)
        furniture(0,0,81,16)
        for k in range(5):sign((k-2)*16,8.23,40.7,'%02d'%(j*5+k+1),2,black)
        frame(0,0)
    for x in benches:
        place(bath.slatted_bench,x,878)
        place(laundry.linen,x-19,878,12.14)
        furniture(x,878,60,13)
        wetlight(x,878)
zone='Refeitorio'
for x in [1126,1217,1308]:
    furniture(x,242,65,26)
    place(dining.refectory,x,242)
    place(dining.bouquet,x,242,19.7)
    place(dining.opaline,x,242)
    lamps.append((x,242,57,0,16,16,'pendant'))
    for dx in (-21,0,21):
        for k in (-1,1):
            r=0 if k==1 else pi
            place(dining.banquet,x+dx,242+k*23,0,r)
            place(dining.china,x+dx,242+k*8,19.55,r)
place(dining.service,1218,346,0,pi)

for x in (1108,1342):place(dining.palm,x,319)
place(models.menu,1306,325,0,pi)
camera(1107,200);camera(1318,176)
# Aim the suspended screen across all three tables, clear of the drapery.
monitor(1357,179,40,atan2(110,70))
zone='Cozinha'
for x in (1419,1454):place(kitchen.wash,x,181)
place(kitchen.dresser,1504,181)
place(kitchen.tableware,1500,181,22.32)
for x in (1525,1530):place(kitchen.bottle,x,173,22.32)
place(kitchen.cold_store,1566,192,0,pi/2)
place(kitchen.range_island,1483,282,0,pi)
place(kitchen.stockpot,1485,274.6,25.05)
place(kitchen.mise,1517,282,23.05,.12)
place(kitchen.bottle,1532,291,23.05)
place(kitchen.hood,1461,282,58)
place(kitchen.rail,1519,282,57,pi)
for x,y,w,d in [(1469,181,135,32),(1566,192,32,48),(1483,282,116,34)]:
    furniture(x,y,w,d)
for x in (1432,1523):
    place(kitchen.tasklight,x,220,67)
    lamps.append((x,220,65,0,32,8,'pendant'))
for y in (270,294):
    lamps.append((1461,y,57,0,63,3,'pendant'))
    sconces.extend([(x,y) for x in (1439,1461,1483)])
place(kitchen.copperware,1419,346,0,pi)
place(kitchen.drygoods,1543,346,0,pi)
furniture(1543,339,56,11)
furniture(1419,342,55,6)
camera(1394,173)
monitor(1399,197,43,-.88)
zone='Despensa'
# Leave the sweep of the door clear on the west wall.
for i,(x,y,a) in enumerate([(1630,176,0),(1690,176,0),(1732,218,pi/2),
                             (1732,278,pi/2),(1663,295,pi)]):
    place(pantry.rack,x,y,0,a)
    furniture(x,y,*((22,59) if a==pi/2 else (59,22)))
    frame(x,y,a)
    for j,h in enumerate((3,17,31,45)):
        for col in (-1,0,1):
            group=(pantry.vent_bin,pantry.sack,pantry.tins,pantry.preserve)
            item=group[0 if not j else 1+(i+j+col)%3]
            place(item,col*18.6,.4,h+.02,.026*sin(j+i+col))
    frame(0,0)
place(pantry.counter,1662,224)
furniture(1662,224,65,25)
for x in (1643,1662,1681):place(pantry.vent_bin,x,224,5.34)
for j in range(2):place(models.crate,1646+32*j,224,21.42,0,j)
for x,y in [(1637,228),(1695,247)]:
    place(pantry.hanging,x,y)
    lamps.append((x,y,57,0,15,15,'pendant'))
    sconces.append((x,y))
zone='Deposito'
for i,x in enumerate((568,644,720)):
    frame(x,495,pi)
    place(store.bay,0,0,0,0,i==1)
    furniture(0,0,66,23)
    sign(0,11.92,57,['ALMOXARIFADO','UNIFORMES','ESPORTES'][i],4.3)
    if i==1:
        for j in range(3):
            place(store.blazer,(j-1)*20,1,49.5,0,('263150','7f2145','194858')[j])
            place(laundry.linen,(j-1)*20,2,3.03,.04*sin(j))
    elif not i:
        for j,h in enumerate((3,20,37)):
            for u in range(3):
                if j==2 and u==1:continue
                place(store.parcel,(u-1)*20,1.2*sin(5*j+u),h+.03,.061*sin(u+3*j),('c0874c','dbab6e')[(j+u)%2])
    else:
        for j in range(7):place(store.basketball,(j-3)*8,4,37.03,.37*j)
        for y in (.32,7.7):models.rod((-32,y,39.44),(32,y,39.44),.35,steel)
        for u in (-20,0,20):
            place(store.parcel,u,.3,3.03,0,'d0996b')
            for k in (-1,1):place(laundry.linen,u,1,20.02+(k+1)*3.45,.04*k)
frame(541,430,-pi/2)
place(store.weights,0,0)
furniture(0,0,61,21)
models.shell(0,-11.76,53,[(0,58,8,1,black),(.56,57,7.5,1,gold),(.84,56,6.8,1,teal)])
sign(0,-10.64,53,'MUSCULAÇÃO',4.33)
for y,z in [(6,10), (1,24),(-4,38)]:
    sign(0,y+4.42,z-2.42,{10:'10 KG',24:'6 KG',38:'3 KG'}[z],1.21,black)
frame(747,443,pi/2)
furniture(0,0,55,21)
box(0,0,.29,55,20,2,trim)
for j in range(6):
    place(store.mat_roll,(j-2.5)*8.53,0,2.29,0,['953454','144e64','127a70'][j%3])
for u in (-1,1):
    box(u*26,0,2.29,1.36,19,26,wood)
    models.rod((-26,5*u,23),(26,5*u,23),.73,gold)
frame(0,0)
for x,c,label in [(572,'226254','RECICLÁVEL'),(596,'793643','COMUM')]:
    place(store.waste,x,381,0,0,c)
    sign(x,390.23,13.34,label,2.31,black)
    furniture(x,381,19,19)
for x,y,r in [(575,447,pi/2),(644,452,0),(710,447,pi/2)]:
    place(kitchen.tasklight,x,y,67,r)
    lamps.append((x,y,65,r,31,8,'pendant'))
monitor(698,388,40,atan2(57,55))
place(models.camera,543,383,51,-atan2(100,55))
# Safety stripe outside the retrieval zone.
for j in range(36):
    x=535+6*j
    face([(x+d,y,.22) for d,y in [(0,477),(3,477),(5.5,480),(2.5,480)]],gold)
zone='Limpeza'
for i,x in enumerate((1433,1509)):
    frame(x,677)
    place(pantry.rack,0,0)
    furniture(0,0,59,22)
    box(0,10,56.09,56,1.6,5.8,teal)
    sign(0,10.99,58.9,['PRODUTOS','MATERIAIS'][i],3.71)
    for j in (-1,0,1):
        place(utility_set.bucket,j*18,2,3,0,[red,teal,gold][j+1])
        if i:
            place(laundry.linen,j*18,1,31.01,.065*j)
            place(clinic.supply_bin,j*18,1,17.01)
            place(clinic.supply_bin,j*18,1,45.01)
        else:
            place(laundry.soap,j*18,3,17.01)
            place(laundry.soap,j*18,3,45.01)
            for k in (-1,0,1):
                place(utility_set.spray,j*18+5*k,4,31.01,.1*k,[red,teal,gold][j+1])
frame(1390,745,-pi/2)
box(0,2.42,35,80,1.62,5,teal)
box(0,2.57,51,80,2,7,trim)
sign(0,3.75,54.5,'VASSOURAS  /  RODOS',3.82)
for j in range(5):
    x=(j-2)*17
    place(utility_set.brush,x,5,1.4,0,[0,1,2,0,1][j])
    models.rod((x,3,37),(x,5.81,37),1.36,steel,9)
    models.rod((x,5.8,37),(x,6.31,37),.7,gold,9)
furniture(0,4,82,8)
frame(0,0)
place(kitchen.wash,1409,817,0,-pi/2)
furniture(1409,817,33,35)
place(bath.drain,1439,816)
place(laundry.trolley,1504,841,0,.12)
furniture(1504,841,30,25)
place(utility_set.caution,1443,847,0,pi+.25)
furniture(1443,847,14,14)
for x in (1463,1479):place(utility_set.bucket,x,864,.21,pi,teal if x==1463 else red)
furniture(1471,864,29,13)
for x,y,r in [(1433,711,0),(1509,711,0),(1442,808,pi/2),(1500,810,0)]:
    place(kitchen.tasklight,x,y,67,r)
    lamps.append((x,y,65,r,32,8,'pendant'))
monitor(1420,855,41,-atan2(57,-86))
place(models.camera,1537,699,51,atan2(60,73))
zone='Convivencia'
for y,r in [(454,0),(554,pi)]:
    place(club.divan,1320,y,0,r)
    furniture(1320,y,118,27)
place(club.low_table,1320,504)
furniture(1320,504,60,24)
for w,d,h,c in [(141,78,.21,trim),(139,76,.28,gold),(137,74,.35,'5a1438'),(130,67,.42,'bc6b3d'),(129,66,.49,'43162e')]:
    slab(1320,504,h,w,d,c)
for k in (-1,1):
    for j in range(-6,7):
        face([(1320+j*9+u,504+k*35.1+v,.53) for u,v in [(-3,0),(0,1.22),(3,0),(0,-1.22)]],cream)
place(club.carom,1470,505)
furniture(1470,505,48,84)
for i in range(2):
    frame(1142+i*21,537-i*21,-pi/4)
    place(club.arcade,0,0)
    sign(0,5.59,48,['REPLAY','PULSO'][i],3)
    furniture(0,1,22,24)
frame(0,0)
for x,y in [(1120,561),(1527,557),(1235,456)]:
    place(dining.palm,x,y)
    furniture(x,y,12,12)
for x,y in [(1320,504),(1470,485),(1470,525),(1197,513)]:
    place(dining.opaline,x,y)
    lamps.append((x,y,57,0,18,17,'pendant'))
monitor(1232,504,37,-pi/2)
place(models.camera,1520,447,51,atan2(199,57))
zone='Escada'
# Two ten-step flights. The centre spine prevents crossing between levels.
for x in (1154,1342):
    furniture(x,766,3,208)
    box(x,766,.12,3,208,165.84,'421b38')
    k=1 if x<1200 else -1
    for j in range(8):
        y=675+j*26
        box(x+k*1.59,y,.21,.45,25.37,165.33,'4d2544' if j%2 else '522648')
        for h in (28,79,136):
            box(x+k*1.91,y,h,.45,24,3,'ac6236')
            box(x+k*2.2,y,h+1,.28,24,1,gold)
    for j in range(4):
        y=692+j*49
        h=54+min(41,max(0,(y-710)*.415)) if k<0 else 137-min(41,max(0,(y-710)*.415))
        place(stair.sconcelight,x+2*k,y,h,-k*pi/2)
        lamps.append((x+6*k,y,h,0,8,6,'pendant'))
furniture(1248,736,6.1,148)
box(1248,736,.21,6,148,82.79,trim)
# Cover the blind sides and the upper landing, retaining headroom over the gate.
box(1248,662,83,188,2,83,trim)
box(1248,870,83,188,2,83,'502339')
box(1248,766,166,190,210,1,trim,'Ceiling')
box(1200,686,0,90,48,83,wood)
box(1248,840,0,186,60,41.5,wood)
for x,y,z,w,d in [(1296,686,.36,57,47),(1200,686,83,59,48),(1248,840,41.5,155,58)]:
    box(x,y,z,w,d,.19,'751631')
    for k in (-1,1):box(x+k*(w*.5-1.5),y,z+.22,1.27,d,.1,gold)
for x,dir in ((1296,1),(1200,-1)):
    for j in range(10):
        z=(j+(0 if dir==1 else 10))*4.15
        y=715+10*j if dir==1 else 805-10*j
        place(stair.tread,x,y,z,0 if dir==1 else pi)
        if z:box(x,y,0,89.92,9.96,z,wood)
    for k in (-1,1):
        u=x+40.8*k
        # Newel posts stand on the landing, clear of the moving gate.
        base=0 if dir==1 else 83
        for y,h in ((706,base),(814,41.5)):
            place(stair.finial,u,y,h+.27)
        for j in range(10):
            h=(j+1 if dir==1 else 20-j)*4.15
            place(stair.baluster,u,715+j*10,h+.26)
        for h,r,c in [(21.85,1.22,trim),(23.05,.72,gold)]:
            models.rod((u,706,base+h),(u,814,41.5+h),r,c,10)
        furniture(u,759,2.53,109)
    place(kitchen.tasklight,x,748,151,pi/2)
box(1248,736,83,6,148,1.23,gold)
place(stair.landing_art,1248,867,91,pi)
frame(1248,864.64,pi)
sign(0,0,91,'II',29)
frame(1200,663.3)
models.shell(0,0,113,[(0,62,60,1.5,black),(2.4,60,59,1.3,gold),(2.77,57,57,1.2,trim)])
for k in (-1,1):
    box(k*14,3,85,27.23,.65,55,'6e1a39')
    box(k*14,3.48,91,22,.33,42,wood)
    box(k*14,3.79,92,21,.31,40,trim)
    models.rod((k*4,4.33,105),(k*4,4.33,115),.69,gold)
    for z in (105,115):models.rod((k*4,3.63,z),(k*4,4.33,z),.69,gold)
sign(0,3.1,149,'2º ANDAR',9)
box(0,4.44,116,49,1,8,black)
sign(0,5.07,120,'ACESSO BLOQUEADO',4.1)
frame(0,0)
furniture(1200,665,64,7)
for x,y,z in [(1296,708,72),(1200,718,151),(1248,836,142)]:
    lamps.append((x,y,z,0,36,9,'pendant'))
place(dining.opaline,1248,838,83)
zone='Saida'
# The outer iris is a sealed backdrop, behind a collision plane.
frame(915,949,pi)
place(hall.vault,0,0)
for k in (-1,1):
    place(hall.rib,54*k,4)
    place(hall.keypad,54*k,8.56)
    sign(54*k,10.45,46,'BLOQUEADO',3.18,cream)
    lamps.append((*coord(k*42,13),58,pi,5,4,'pendant'))
furniture(0,1,133,27)
for j in range(24):
    a=j*5.31-63.5
    face([(a+u,y,.25) for u,y in [(0,19),(2.72,19),(5.63,24),(2.91,24)]],gold)
box(0,21.5,.12,130,7,.06,black)
frame(0,0)
for k in (-1,1):
    x=915+k*84
    for h in (11,16,62):
        models.rod((x,840,h),(x,929,h),1.13,steel,10)
        for y in (844,870,896,924):
            models.rod((x,y-1,h),(x,y+1,h),1.57,trim,10)
            box(x+k, y,h-1.94,2.73,2.65,3.88,wood)
    place(kitchen.tasklight,915+48*k,898,72,pi/2)
    lamps.append((915+48*k,898,71,pi/2,32,8,'pendant'))
monitor(856,855,43,-atan2(59,40))
place(models.camera,988,858,51,atan2(73,37))

zone='Atrio'
frame(0,0)
for k in [-1,1]:
    leafy(915+29*k,328)
    camera(915+k*35,346)
    monitor(915+k*58,516,44,atan2(58*k,102))
    place(models.camera,915+k*66,713,51,atan2(66*k,-95))
place(hall.crown,915,618)
lamps.append((915,618,63,0,43,43,'pendant'))
frame(915,618)
# One layer per band, avoiding a pile of nearly coplanar disks.
disk(0,0,.23,30,trim,0,64)
for j in range(96):
    def polar(i,r,h=.23):
        a=i*tau/96
        return (r*cos(a),r*sin(a),h)
    for inner,outer,col in [(30,32,gold),(32,52,'351733'),(52,53,'c49556'),
                            (53,79,'211932' if (j//6)%2 else '2e1931'),(79,81,'ad3455'),
                            (81,104,'62142e' if (j//6)%2 else '781b3e'),
                            (104,105,gold),(105,118,trim),(118,121,'c98546'),(121,124,black)]:
        face([polar(j,inner),polar(j,outer),polar(j+1,outer),polar(j+1,inner)],col)
    if j%3:
        face([polar(j,109,.32),polar(j,115,.32),polar(j+.32,115,.32),polar(j+.32,109,.32)],gold)
    if j%6==0:
        for k,c in ((-1,'d79954'),(1,'ffecd2')):
            face([polar(j,33,.33),polar(j+1.71*k,60,.33),polar(j,98 if j%12==0 else 76,.33)],c)
        face([polar(j,106,.36),polar(j+.52,112,.36),polar(j,117,.36),polar(j-.52,112,.36)],cream)
# Inlaid central seal: nested brass rings and a four-pointed compass.
frame(915,618)
for i in range(64):
    def mark(t,r):
        a=tau*t/64
        return (r*cos(a),r*sin(a),.39)
    for outer,inner in [(26.4,25.7),(16.6,15.8)]:
        face([mark(i,outer),mark(i+1,outer),mark(i+1,inner),mark(i,inner)],'be8859')
    if i%2==0:
        face([mark(i-.22,24),mark(i+.22,24),mark(i+.22,21),mark(i-.22,21)],gold)
for j in range(8):
    frame(915,618,j*pi/4)
    tip=19 if j%2==0 else 11
    for side,shade in [(-1,'c08543'),(1,'ffe3ab')]:
        face([(0,tip,.42),(side*2.85,6.9,.42),(0,4.5,.42)],shade)
# The wall contour is the single source of truth for the piers and
# spring points. Each passage has its own width and orientation.
corner_caps=[]
for ring in [gallery_lining.exterior,*gallery_lining.interiors]:
    for x,y in list(ring.coords)[:-1]:
        if not 130<hypot(x-915,y-618)<166:continue
        if any(hypot(x-a,y-b)<6 for a,b in corner_caps):continue
        if min(hypot(x-a,y-b)-w*.5 for a,b,r,w in windows)<1:continue
        corner_caps.append((x,y))
def jamb(near):
    p=min(corner_caps,key=lambda point:math.dist(point,near))
    assert math.dist(p,near)<3, (near,p)
    return p
supports=set()
for left,right in [
    ((848,488),(958,478)),       # tribunal / north
    ((1011,517),(1071,578)),     # dining room
    ((1071,578),(1055,662)),     # east wing
    ((986,744),(872,758)),       # south wing and exit
    ((778,678),(820,516)),       # west wing
]:
    a,b=jamb(left),jamb(right)
    supports.update((a,b))
    frame((a[0]+b[0])/2,(a[1]+b[1])/2,atan2(b[1]-a[1],b[0]-a[0]))
    place(models.arch,0,0,0,0,math.dist(a,b)/2)
frame(0,0)
for x,y in corner_caps:
    for lo,hi,r,c in [(0,3,3.38,trim),(3,3.68,3.32,gold),(3.68,21,2.96,wood),
                      (21,23.8,3.26,trim),(23.8,24.5,3.38,gold),(24.5,75,2.91,'583032'),
                      (75,76,3.32,gold),(76,83,3.38,trim)]:
        models.rod((x,y,lo),(x,y,hi),r,c,12)
    if (x,y) in supports:
        for lo,hi,r1,r2,c in [(59,59.66,3.11,3.4,gold),(59.66,62.5,3.4,4.38,trim),
                              (62.5,63.22,4.38,4.38,gold),(63.22,64,4.38,3.27,wood)]:
            models.rod((x,y,lo),(x,y,hi),r1,c,16,r2)
for j,title in enumerate(['TRIBUNAL','REFEITÓRIO','CONVIVÊNCIA','08  -  14','SAÍDA','BANHOS','01  -  07','ENFERMARIA']):
    frame(915,618,tau*j/8)
    zone='Atrio'
    place(hall.marquee,0,-67)
    zone='Ceiling'
    sign(0,-65.35,68.1,title,6.85)
    box(0,-67,59.31,41,2.8,.81,white,'Lights')
    lamps.append((*coord(0,-67),59,trans[2],41,3,'ring'))
frame(0,0)
for line in routes:
    for (x,y),(u,v) in zip(line,line[1:]):
        count=max(1,round(hypot(u-x,v-y)/94))
        for i in range(count):
            f=(i+.5)/count
            x1=x+(u-x)*f;y1=y+(v-y)*f
            if hypot(x1-915,y1-618)<130 or not corridor.contains(Point(x1,y1)):continue
            frame(x1,y1,atan2(v-y,u-x))
            place(gallery.lightbox,0,0)
            lamps.append((x1,y1,78.6,trans[2],9,41,'hall'))
            for k in [-1,1]:
                for j in range(8):
                    def tube(t,y):
                        a=pi*t/8
                        return (k*3+1.27*cos(a),y,79.26-1.27*sin(a))
                    face([tube(j,-19.4),tube(j,19.4),tube(j+1,19.4),tube(j+1,-19.4)],white,.77+.23*sin(j*pi/8),'Lights')
frame(0,0)
font=bpy.data.fonts.load(str(root/'assets/fonts/barlow/BarlowCondensed-ExtraBoldItalic.ttf'))
for part,pos,r,title,size,c in texts:
    data=bpy.data.curves.new('Sign','FONT')
    data.resolution_u=3;data.body=title;data.font=font;data.size=size*s*1.11;data.align_x='CENTER';data.align_y='CENTER'
    obj=bpy.data.objects.new('Sign',data);sc.collection.objects.link(obj)
    transform=Matrix.Translation(Vector(pos)) @ Matrix.Rotation(-r,4,'Z') @ Matrix.Rotation(pi/2,4,'X')
    mesh=obj.to_mesh()
    if part=='Ceiling' and mesh.vertices:
        width=max(v.co.x for v in mesh.vertices)-min(v.co.x for v in mesh.vertices)
        if width>35*s:mesh.transform(Matrix.Diagonal((35*s/width,1,1,1)))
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
    if name in placements and name not in layers:
        # Project the central, borderless part of the school's brushed finish
        # along the dominant axis of each polygon. Keep UVs fixed on the mesh.
        layers[name]='141_19'
        for poly in mesh.polygons:
            axis=max(range(3),key=lambda j:abs(poly.normal[j]))
            u,v=[j for j in range(3) if j!=axis]
            for i in poly.vertices:
                uvs[name].append((.48+.22*vs[i][u],.33+.14*vs[i][v]))
    if name in layers:
        uv=mesh.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv',[v for p in uvs[name] for v in p])
        mesh.materials.append(matfile(layers[name]))
    else:mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh);sc.collection.objects.link(obj)
    if name.startswith('Door_'):
        x,y,r,_,w,_=doors[int(name.split('_')[1])]
        side=1 if name.endswith('_R') else -1
        pivot=side*(w/2-2.22)
        obj.location=point(x+pivot*cos(r)+.86*sin(r),y+pivot*sin(r)-.86*cos(r),0)
        mesh.transform(Matrix.Translation(-obj.location))
        cx,cy,_=point(x,y,0)
        obj['doorEnds']=[[(x+t*cos(r)-origin[0])/1708,(y+t*sin(r)-origin[1])/1708] for t in (-w/2,w/2)]
        obj['centerX']=cx;obj['centerZ']=-cy
        obj['swing']=-side
        obj['split']=name.endswith(('_L','_R'))
    if name.startswith('Handle_'):
        parent=sc.objects['Door_'+name[7:]]
        mesh.transform(Matrix.Translation(-parent.location))
        obj.parent=parent
    mesh.update()
    base=name.split('__')[0]
    if base in placements:
        for i,(title,pos,r) in enumerate(placements[base]):
            item=obj if i==0 else bpy.data.objects.new(title,mesh)
            if i:sc.collection.objects.link(item)
            item.name=title+('_finish' if '__' in name else '')
            item.location=pos
            item.rotation_euler.z=r
            if base=='Solid_casing':item['bellRoom']=i+1
            if base=='Solid_directory':
                item['directory']=i
                item['caption']=doors[i][3]
            item['fixture']=base
            item['enamel']=name==base
fitting=sc.objects['BrassLever']
for i,(name,doorName,center,r) in enumerate(leverMounts):
    item=fitting if i==0 else bpy.data.objects.new(name,fitting.data)
    if i:sc.collection.objects.link(item)
    item.name=name
    item.parent=sc.objects[doorName]
    item.location=Vector(center)-item.parent.location
    item.rotation_euler.z=-r
    item.scale=(.81,.82,.81)
    # Keep each escutcheon flush with the 65.6 mm leaf after scaling.
    if i==0:
        for v in item.data.vertices:
            v.co.y+=math.copysign(.82*s*(1/.82-1),v.co.y)
        item.data.update()
from residence_finishes import build_sheet, map_sheet
build_sheet(source/'Suite03.png')
sheet=matfile('Suite03')
# The renderer only applies the reading lamp to this room's own meshes.
_,cx,cy,_=next(b for b in beds if b[0]==pilot)
for obj in sc.objects:
    if obj.name==pilot or obj.name.startswith(pilot+'_'):
        center=[(cx-origin[0])*s,(cy-origin[1])*s]
        obj['readingRoom']=center
        if obj.name==pilot or obj.get('enamel') or obj.name.endswith(('_ceiling','_dorm_bed_finish')):
            map_sheet(obj,sheet,center)
        if obj.name.endswith('_dorm_bed_finish'):obj['quilt']=True
        if obj.name.endswith('_ceiling'):
            obj['roomCeiling']=True
# Use the approved room as a linked Blender assembly. Entry doors, signs,
# hallway trim and the field beyond the glazing remain common to both wings.
import numpy as np
from residence_light import png
wallpaper=bpy.data.images['blue.png']
pixels=np.array(wallpaper.pixels[:],dtype=np.float32).reshape((*reversed(wallpaper.size),4))
pattern=pixels[::-1,:,0:1]
pink=np.clip(pattern*np.array([.85,.59,.70])+[.39,.035,.15],0,1)
png(source/'rose.png',np.rint(pink**(1/2.2)*255).astype(np.uint8))
rose=matfile('rose')
variants={}
def rose_mesh(mesh):
    if mesh in variants:return variants[mesh]
    result=mesh
    if mesh.materials[0]==palette['blue']:
        result=mesh.copy()
        result.materials[0]=rose
    else:
        # Only recolour blue fabric and accents. Preserve wood, gilt, porcelain
        # and the neutral hardware, and keep their mesh data linked.
        rgba=np.empty(len(mesh.vertices)*4,dtype=np.float32)
        mesh.color_attributes['Color'].data.foreach_get('color',rgba)
        r,g,b,_=rgba.reshape(-1,4).T
        dye=(b>r*1.65)&(b>g*1.18)&(b>.006)
        if dye.any():
            result=mesh.copy()
            value=b[dye].copy()
            r[dye]=np.minimum(1,value*1.32)
            g[dye]=value*.19
            b[dye]=value*.55
            result.color_attributes['Color'].data.foreach_set('color',rgba)
    if result!=mesh:result.name=mesh.name+'_Rose'
    variants[mesh]=result
    return result

template=[obj for obj in sc.objects if obj.get('readingRoom') is not None]
bpy.context.view_layer.update()
pivot=Matrix.Translation(Vector(((cx-origin[0])*s,(origin[1]-cy)*s,0)))
for i,(name,x,y,angle) in enumerate(beds):
    if name==pilot:continue
    frame(x,y,angle)
    move=Matrix.Translation(Vector(point(0,0,0))) @ Matrix.Rotation(-angle,4,'Z') @ pivot.inverted()
    for src in template:
        item=src.copy()
        item.name=src.name.replace(pilot,name,1)
        if i>=7 and src.get('fixture') not in ('Solid_monitor','Solid_camera','Solid_clock','Solid_pipes','Solid_nightstand'):
            item.data=rose_mesh(src.data)
        item.matrix_world=move @ src.matrix_world
        item['readingRoom']=[(x-origin[0])*s,(y-origin[1])*s]
        item['roomAngle']=angle
        sc.collection.objects.link(item)
frame(0,0)
# Share UV-projected surfaces between all copies of a gallery fixture.
finished={}
for obj in sc.objects:
    kind=obj.get('fixture','')
    if obj.name in ('Lavanderia_camera','Enfermaria_camera'):
        # Pitch the camera body about its cradle, leaving the ceiling stem vertical.
        body=obj.data=obj.data.copy()
        pivot=Vector((0,0,7*s))
        tilt=Matrix.Rotation(math.radians(16),3,'X')
        for vertex in body.vertices:
            if vertex.co.z<11*s:
                vertex.co=pivot+tilt@(vertex.co-pivot)
        body.update()
    if (obj.name.startswith(('Door_', 'Handle_')) and int(obj.name.split('_')[1][:2]) in (14,32,33,34,17,18,19,21,22,23,24,29,30,31,*range(35,47))) or obj.name.startswith(('Door_25_','Handle_25_','Door_26_','Handle_26_','Door_27_','Handle_27_','Door_28','Door_20_','Handle_20_','Door_15','Door_16')) or kind.startswith(('Solid_drape','Solid_valance')) or (obj.name.startswith(('Refeitorio_','Cozinha_','Despensa_','Lavanderia_','Enfermaria_','WC0_','WC1_','Banho_','Vest_M_','Vest_F_','Convivencia_','Deposito_','Limpeza_','Elevador_','Saida_','Atrio_','Escada_')) and obj.get('enamel') and kind not in ('Solid_monitor','Solid_camera','Solid_clock')) or obj.name in ('Galeria','Atrio','GaleriaCobertura') or kind.startswith(('Solid_directory','Solid_pier','Solid_mural','Solid_casing','Solid_surround','Solid_lightbox')):
        mesh=obj.data
        if mesh not in finished:
            map_sheet(obj,sheet,(0,0))
            finished[mesh]=obj.data
        else:
            obj.data=finished[mesh]
            obj['surfaceSheet']=True
        if kind in ('Solid_marquee','Solid_crown','Solid_lightbox','Solid_opaline','Solid_tasklight','Solid_hanging') or obj.name=='GaleriaCobertura':obj['roomCeiling']=True
        if kind.startswith('Solid_drape'):
            obj.scale.x=.18 if kind.endswith('_120') else .19 if kind.endswith('_188') else .27
        if kind=='Solid_pier':obj['lantern']=True
bpy.context.view_layer.update()
from residence_light import bake
bake(out/'1F-light.png',rooms,windows,lamps,origin,s,sconces)
print('Architecture',len(batches),'groups',len(obstacles),'collisions',flush=True)
sc.world=bpy.data.worlds.new('Day');sc.world.color=(.32,.64,.95)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_distance=53;view.shading.type='MATERIAL'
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
    pbr=m.setdefault('pbrMetallicRoughness',{})
    pbr.pop('baseColorFactor',None)
    pbr.update(metallicFactor=0,roughnessFactor=1)
    if 'baseColorTexture' in pbr:
        m.update(alphaMode='MASK',alphaCutoff=.43,doubleSided=True)
    m.setdefault('extensions',{})['KHR_materials_unlit']={}
document.setdefault('extensionsUsed',[]).append('KHR_materials_unlit')
# Identical accessor payloads (especially indices of repeated fixtures) can
# share bytes. Preserve every view ID, layout, and original alignment.
payload=raw[end+8:]
# Pack the clamped finish atlas UVs in normalized 16-bit pairs.
# This keeps the full map below the Pages limit without resizing textures.
import numpy as np
atlas=set()
for mesh in document['meshes']:
    for prim in mesh['primitives']:
        if document['materials'][prim['material']]['name']=='School_Suite03':
            atlas.add(prim['attributes']['TEXCOORD_0'])
quantized={}
for index in atlas:
    acc=document['accessors'][index]
    ref=acc['bufferView']
    view=document['bufferViews'][ref]
    if acc['componentType']!=5126 or view.get('byteStride',8)!=8 or acc.get('byteOffset',0) or view['byteLength']!=acc['count']*8:continue
    uv=np.frombuffer(payload,dtype='<f4',count=acc['count']*2,offset=view.get('byteOffset',0))
    if uv.min()<0 or uv.max()>1:continue
    quantized[ref]=np.rint(uv*65535).astype('<u2').tobytes()
    acc.update(componentType=5123,normalized=True)
    acc.pop('min',None)
    acc.pop('max',None)
    view.pop('byteStride',None)
# Standard normalized RGBA8 for vertex tints. Do not quantize position data.
for acc in document['accessors']:
    if (acc['type'],acc['componentType'],acc.get('normalized'))!=('VEC4',5123,True):continue
    ref=acc['bufferView']
    view=document['bufferViews'][ref]
    if view.get('byteStride',8)!=8 or acc.get('byteOffset',0) or view['byteLength']!=acc['count']*8:continue
    rgba=np.frombuffer(payload,dtype='<u2',count=acc['count']*4,offset=view.get('byteOffset',0))
    quantized[ref]=np.rint(rgba/257.).astype('uint8').tobytes()
    acc.update(componentType=5121)
    view.pop('byteStride',None)
packed=bytearray()
offsets={}
for ref,view in enumerate(document['bufferViews']):
    begin=view.get('byteOffset',0)
    data=payload[begin:begin+view['byteLength']]
    if ref in quantized:
        data=quantized[ref]
        view['byteLength']=len(data)
    if data not in offsets:
        offsets[data]=len(packed)
        packed.extend(data)
        packed.extend(bytes(-len(packed)%4))
    view['byteOffset']=offsets[data]
document['buffers'][0]['byteLength']=len(packed)
raw=raw[:end]+struct.pack('<I',len(packed))+b'BIN\0'+packed
blob=json.dumps(document,separators=(',',':')).encode()
blob+=b' '*(-len(blob)%4)
path.write_bytes(raw[:8]+struct.pack('<II',20+len(blob)+len(raw)-end,len(blob))+b'JSON'+blob+raw[end:])
# Material preview in the .blend should show the same tinted UVs as WebGL.
for tex,material in palette.items():
    tree=material.node_tree
    image=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
    shader=tree.nodes.get('Principled BSDF')
    tint=tree.nodes.new('ShaderNodeVertexColor');tint.layer_name='Color';tint.location=(-620,-180)
    mul=tree.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1.;mul.location=(-320,100)
    tree.links.new(image.outputs[0],mul.inputs[1]);tree.links.new(tint.outputs[0],mul.inputs[2])
    tree.links.new(mul.outputs[0],shader.inputs['Base Color'])
for ob in sc.objects:
    if ob.get('roomCeiling'):ob.hide_set(True)
for name in ['Ceiling','Lights']+[n+'_ceiling' for n,*_ in beds]:bpy.data.objects[name].hide_set(True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root.parent/'outputs/Residencial-01.blend'),compress=True)
meta={'id':'1F','name':'1º andar · Ala residencial','room':True,'dimensions':[1708*s,167*s,943*s],'spawn':[.24,3.4,0],'bytes':path.stat().st_size,'rev':hashlib.sha256(path.read_bytes()).hexdigest()[:12]}
(out/'1F.json').write_text(json.dumps(dict(**meta,barriers=[[[round((x-origin[0])/1708,6),round((y-origin[1])/1708,6)] for x,y in line] for line in obstacles]),ensure_ascii=False,separators=(',',':')),encoding='utf8')
