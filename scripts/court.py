"""Build the Reverie courtroom. Run in a fresh background Blender process.
blender -b --factory-startup -P scripts/court.py -- path/to/court.blend
"""
import bpy, bmesh, sys
from pathlib import Path
from math import sin, cos, pi, tau, exp
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
def surface(name, color, metal=0, rough=.4, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    p = m.node_tree.nodes.get("Principled BSDF")
    rgb = tuple((c/255)**2.2 for c in bytes.fromhex(color)) + (1,)
    m.diffuse_color = rgb
    p.inputs["Base Color"].default_value = rgb
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if glow:
        p.inputs["Emission Color"].default_value = rgb
        p.inputs["Emission Strength"].default_value = glow
    materials[name] = m
    return name

gold = surface("Gilt","f1b657",.83,.23)
bronze = surface("Antique","aa5e29",.77,.32)
trim = surface("Champagne","ffdf92",.78,.19)
wood = surface("Ebony","341920",.16,.28)
stone = surface("Obsidian","191828",.27,.23)
ivory = surface("Calacatta","dcd5c8",.12,.28)
navy = surface("Midnight","23213f",.08,.63)
wine = surface("Velvet","a20c29",0,.72)
rug = surface("Crimson","740b24",0,.83)
ruby = surface("Garnet","dc0937",.36,.16,.23)
glass = surface("Amber","ff992e",.1,.28,2.8)
flame = surface("Opal","ffdf9f",0,.24,5)
blue = surface("Skylight","779fff",.15,.32,1.35)
parts = {}
layer = "Gallery"

def grid(mat, rows, wrap=False, smooth=False, loop=False):
    vs,fs,sh = parts.setdefault((layer,mat),([],[],[]))
    n = len(rows[0])
    start = len(vs)
    for row in rows: vs.extend(row)
    for j in range(len(rows)-1+int(loop)):
        a,b = start+j*n,start+((j+1)%len(rows))*n
        for i in range(n-1+int(wrap)):
            k=(i+1)%n
            fs.append((a+i,a+k,b+k,b+i))
            sh.append(smooth)

# Radial coordinates. Blender's -Y becomes +Z in the web scene.
def at(a,r,z,x=0):
    return Vector((sin(a)*r+cos(a)*x,-cos(a)*r+sin(a)*x,z))

def lathe(mat,a,r,z,profile,n=16,x=0,smooth=True):
    p=at(a,r,z,x)
    grid(mat,[[p+at(i*tau/n,w,h) for i in range(n)] for h,w in profile],True,smooth)

def tube(mat,path,radius,n=6,closed=False):
    rows=[]
    axis=Vector((0,0,1))
    for i,p in enumerate(path):
        left=path[i-1] if i or closed else p
        right=path[(i+1)%len(path)] if i+1<len(path) or closed else p
        d=(right-left).normalized()
        if abs(axis.dot(d))>.97: axis=Vector((1,0,0)) if abs(d.x)<.8 else Vector((0,1,0))
        side=d.cross(axis).normalized()
        axis=side.cross(d).normalized()
        rows.append([p+radius*(cos(tau*j/n)*axis+sin(tau*j/n)*side) for j in range(n)])
    grid(mat,rows,True,True,closed)

def box(mat,a,r,z,w,d,h,x=0,b=.003):
    b=min(b,w/4,d/4,h/4)
    rows=[]
    for dz,off in [(-h/2,b),(-h/2+b,0),(h/2-b,0),(h/2,b)]:
        rows.append([at(a,r+v*(d/2-off),z+dz,x+u*(w/2-off)) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    grid(mat,rows,True)
    vs,fs,sh=parts[layer,mat]
    k=len(vs)
    fs.extend([(k-13,k-14,k-15,k-16),(k-4,k-3,k-2,k-1)])
    sh.extend([False,False])

def ring(mat,r,z,width,height,n=128):
    b=min(.006,width*.23,height*.23)
    lo,hi=r-width/2,r+width/2
    lathe(mat,0,0,z,[(0,lo),(0,hi),(height-b,hi),(height,hi-b),(height,lo+b),(height-b,lo),(0,lo)],n)

def gem(a,r,z,w,h,mat=ruby):
    p=[at(a,r,z+h),at(a,r,z,w),at(a,r,z-h),at(a,r,z,-w)]
    tube(trim,p,.009,5,True)
    grid(mat,[p,[at(a,r-.036,z)+.48*(v-at(a,r,z)) for v in p],[at(a,r-.042,z)]*4],True)

layer="Marble"
# Inlaid floor with different veining on each tile.
for i in range(-9,9):
    for j in range(-9,9):
        x,y=(i+.5)*.64,(j+.5)*.64
        if x*x+y*y<6.05**2:
            box(ivory if (i+j)%2 else stone,0,y,-.097,.639,.639,.054,x,.003)
ring(wood,2.82,-.143,5.639,.019)
for j in range(8):
    a=(j+.5)*pi/4
    box(rug,a,3.57,-.064,.76,3.8,.012)
    for sign in [-1,1]:
        box(gold,a,3.57,-.056,.015,3.8,.004,sign*.347)
        box(bronze,a,3.57,-.056,.006,3.8,.004,sign*.314)
ring(wood,1.505,-.075,.89,.059)
ring(rug,1.505,-.018,.86,.018)
for r in [1.087,1.112,1.872,1.91]:
    ring(gold,r,-.018,.012 if r in [1.112,1.872] else .035,.022)
ring(stone,.974,-.078,.178,.015)
for r in [.881,.909,1.028,1.055,.41,.429]:
    ring(trim,r,-.069,.009,.009)
for i in range(64):
    a=i*tau/64
    box(gold,a,.974,-.059,.014,.074 if i%4==0 else .036,.004)
for i in range(16):
    a=i*pi/8
    tip=.792 if i%2==0 else .532
    p=[at(a,tip,-.063),at(a,.23,-.063,.043),at(a,.124,-.063),at(a,.23,-.063,-.043)]
    grid(gold,[[p[0],p[1]],[p[3],p[2]]])
    tube(bronze,p,.006,4,True)
ring(wood,.064,-.068,.127,.015)
ring(trim,.119,-.064,.016,.015)
layer="Tribunal"
for i in range(16):
    a=i*pi/8
    def rail(t,z,r=0):
        return at(a+t*pi/16,1.164+.078*t*t+r,z)
    def band(mat,z,h,w):
        profile=[(-w,0),(w,0),(w,h-.005),(w-.005,h),(-w+.005,h),(-w,h-.005),(-w,0)]
        grid(mat,[[rail(j/7,z+y,x) for x,y in profile] for j in range(-7,8)])
    band(wood,.006,.061,.048)
    band(bronze,.012,.018,.052)
    band(gold,.06,.018,.052)
    band(wood,.423,.082,.043)
    band(gold,.425,.014,.052)
    band(gold,.49,.025,.054)
    band(trim,.515,.006,.049)
    for t in [-.72,-.36,0,.36,.72]:
        p=rail(t,0)
        lathe(gold,a+t*pi/16,p.length,0,[(.074,.022),(.103,.022),(.113,.012),(.153,.009),(.174,.017),(.194,.01),(.326,.009),(.351,.017),(.371,.011),(.408,.021),(.43,.022)],10)
    for k in [-1,1]:
        tube(gold,[rail(k*(.12+.76*j/20),.468+.013*sin(j*pi/5),-.045) for j in range(21)],.005,5)
        tube(bronze,[rail(k*j/16,.355+.069*(j/16)**2) for j in range(17)],.009)
    gem(a,1.104,.466,.048,.066)
    lathe(gold,a+pi/16,1.242,0,[(0,.06),(.04,.06),(.052,.047),(.09,.041),(.107,.028),(.374,.029),(.403,.043),(.427,.056),(.511,.054),(.523,.06),(.542,.047),(.557,.016),(.568,.001)],16)
    lathe(bronze,a+pi/16,1.242,0,[(.11,.032),(.12,.035),(.36,.035),(.37,.032)],8,smooth=False)
    for z in [.112,.36,.435,.51]:
        lathe(trim,a+pi/16,1.242,z,[(0,.036 if z<.4 else .056),(.007,.037 if z<.4 else .057)],12)

layer="Gallery"
for r,z,w,h,m in [(5.34,-.07,.26,.24,wood),(5.249,.14,.12,.035,gold),(5.34,3.3,.32,.18,wood),(5.19,3.28,.12,.042,gold),(5.22,3.49,.16,.045,trim),(5.3,3.54,.32,.33,navy),(5.16,3.83,.22,.09,gold)]:
    ring(m,r,z,w,h)
for i in range(16):
    a=i*pi/8
    box(navy,a,5.45,1.91,2.19,.13,4.01)
    b=a+pi/16
    lathe(wood,b,5.35,0,[(0,.195),(.29,.18),(.38,.135),(3.11,.135),(3.23,.193),(3.42,.194)],20)
    for z,r in [(.07,.2),(.25,.186),(.355,.151),(3.09,.154),(3.17,.176),(3.26,.204)]:
        lathe(gold,b,5.35,z,[(0,r),(.024,r+.009),(.043,r)],20)
    for j in range(-3,4):
        d=b+pi+j*.405
        base=at(b,5.35,0)+at(d,.134,0)
        tube(bronze,[base+Vector((0,0,z)) for z in [.397,3.09]],.014,5)
    for r,w in [(5.31,.798),(5.303,.849)]:
        tube(gold,[at(a,r,.18,w)]+[at(a,r,2.32+w*sin(j*pi/28),w*cos(j*pi/28)) for j in range(29)]+[at(a,r,.18,-w)],.019)
    if i%2==0:
        # Geometric tracery and a three-flame wall sconce.
        for k in [-1,1]:
            for j in range(3):
                x=k*(.215+.164*j)
                tube(bronze,[at(a,5.34,z,u) for u,z in [(x,.16),(x,2.08),(0,2.84-.16*j),(-x,2.08),(-x,.16)]],.011,5)
            for j in range(4):
                z=.46+.43*j
                x=.41*k
                tube(gold,[at(a,5.32,z+v,x+u) for u,v in [(0,.21),(.122,0),(0,-.21),(-.122,0)]],.007,4,True)
        gem(a,5.23,2.44,.102,.18)
        box(bronze,a,5.21,1.38,.14,.12,.66,b=.022)
        gem(a,5.12,1.335,.082,.139)
        for k in [-1,0,1]:
            z=1.64-.108*abs(k)
            tube(gold,[at(a,5.16-.235*sin(j*pi/24),1.29+(z-1.29)*(j/12)**2,k*.218*sin(j*pi/24)) for j in range(13)],.022)
            lathe(gold,a,4.925,z,[(-.036,.03),(0,.08),(.018,.08),(.035,.033)],12,x=k*.218)
            lathe(glass,a,4.925,z,[(.031,.031),(.173,.027)],10,x=k*.218)
            lathe(flame,a,4.925,z,[(.17,.012),(.202,.038),(.231,.027),(.315,.001)],10,x=k*.218)
    else:
        # Paired stage curtains. Folds gather towards each tieback.
        box(rug,a,5.298,1.62,1.824,.04,3.36)
        for sign in (-1,1):
            def fold(u,v):
                knot=exp(-((v-.39)/.185)**2)
                x=(.946-(.96-.705*knot)*u)*sign
                r=5.125-.083*cos(tau*(5*u+.15*v))*(1-.75*knot)-.155*sin(pi*u)*(1-knot)
                return at(a,r,3.38*v-.041+.04*cos(tau*5*u)*(1-v)**6,x)
            grid(wine,[[fold(j/36,k/26) for j in range(37)] for k in range(27)],smooth=True)
            tube(gold,[fold(1,k/26) for k in range(27)],.015)
            for v in [.378,.392]:
                tube(trim,[fold(u/22,v-.025*sin(pi*u/22))-at(a,.084,0) for u in range(23)],.012)
            lathe(gold,a,5.014,1.134,[(-.3,.047),(-.12,.016),(-.09,.04),(-.04,.041),(0,.012)],10,x=sign*.688)
        def swag(t,u):
            return at(a,4.86+.086*cos(5*pi*u),3.38-(.19+.56*(1-t*t))*u,t*.955)
        grid(rug,[[swag(i/20,j/18) for i in range(-20,21)] for j in range(19)],smooth=True)
        tube(trim,[swag(j/20,1) for j in range(-20,21)],.022)
        gem(a,4.74,2.95,.103,.19)
layer="Dais"
a=pi
for i in range(3):
    box(wood,a,3.93,i*.105-.02,1.63-i*.18,1.35-i*.155,.108,b=.015)
    box(bronze,a,3.93,i*.105+.023,1.65-i*.18,1.37-i*.155,.014)
box(wood,a,4.22,1.269,.978,.18,2.06,b=.04)
box(wine,a,4.09,1.353,.78,.138,1.75,b=.052)
box(wood,a,3.89,.486,1.14,.655,.49,b=.035)
box(wine,a,3.84,.762,1.02,.668,.158,b=.038)
for k in [-1,1]:
    for x,r,z,h in [(.534,4.17,1.28,2.11),(.641,3.61,.643,.83)]:
        lathe(gold,a,r,z,[(-h/2,.064),(h/2,.054),(h/2+.08,.079),(h/2+.245,.001)],12,x=x*k)
    box(gold,a,3.89,1.023,.136,.71,.082,k*.628,.018)
    tube(trim,[at(a,3.973,2.16+.253*(1-u/16),k*.435*u/16) for u in range(17)],.034)
    for i in range(4):
        for j in range(2):
            lathe(gold,a,4.012,.997+.281*i,[(0,.024),(.028,.021)],8,x=k*(.098+.182*j))
gem(a,3.952,2.232,.155,.218)
# Seated adaptation of the campaign artwork.
layer="Judge"
white=surface("Porcelain","f4f5fb",0,.75,.29)
black=surface("Ink","05050b",0,.96)
def ellipsoid(mat,center,radii,first=-pi,last=pi,n=24,rows=16,tilt=0):
    def point(a,b):
        x,y,z=radii
        u,v,w=x*sin(a)*cos(b),-y*cos(a)*cos(b),z*sin(b)
        return Vector(center)+Vector((u*cos(tilt)-w*sin(tilt),v,u*sin(tilt)+w*cos(tilt)))
    grid(mat,[[point(first+(last-first)*j/n,pi*(k/rows-.5)) for j in range(n+1)] for k in range(rows+1)],smooth=True)

head=(0,3.655,1.636)
size=(.283,.268,.272)
# Trace the supplied artwork in its native pixel coordinates. Project
# features onto the head so they stay crisp on a full-screen close-up.
art=bpy.data.images.load(str(root/"assets"/"monokuma.png"))
assert tuple(art.size)==(180,180)
art.use_fake_user=True
art.pack()
eye=surface("Signal","ff0e1a",0,.44,.92)
def portrait(u,v,depth=.004):
    x=(u-90.6)*.00825
    z=(47.5-v)*.00825
    return Vector((x,head[1]-size[1]*max(.001,1-(x/size[0])**2-(z/size[2])**2)**.5-depth,head[2]+z))

ellipsoid(black,portrait(77.8,40),(.026,.014,.027),tilt=-.16)
for top,bottom in [
    ([(95,41),(101,37),(103,35),(105,38),(110,37),(116,33)],
     [(95,41),(101,40),(103,41),(105,39),(110,42),(116,33)])]:
    grid(eye,[[portrait(x,y,.012) for x,y in line] for line in [top,bottom]])
# Tooth edges follow the grin, with dark grooves between the enamel pieces.
def smile(t,v):
    return portrait(90+27*t,58.2-10.2*t*t+7.8*v*(1-.76*t),.008)
for i in range(7):
    grid(white,[[smile((i+u)/7,v) for u in [.05,.51,.97]] for v in [0,1]],smooth=True)
ellipsoid(black,(0,3.383,1.586),(.117,.067,.074))
ellipsoid(white,(0,3.375,1.586),(.109,.07,.065))
ellipsoid(black,(0,3.302,1.608),(.032,.018,.018))
def muzzle(x,z):
    return Vector((x,3.375-.07*max(0,1-(x/.109)**2-((z-1.586)/.065)**2)**.5-.004,z))
tube(black,[muzzle(0,z) for z in [1.607,1.585,1.56]],.005)
for k in [-1,1]:
    tube(black,[muzzle(k*.105*j/16,1.56-.014*sin(pi*j/16)+.021*j/16) for j in range(17)],.006)

# Low, splayed pose from the supplied seated reference.
def arm(k,fur):
    rings=[]
    for j in range(21):
        t=j/20
        x=k*(.181+.211*t+.027*sin(t*pi))
        z=1.506-.36*t
        r=.061+.016*cos(pi*t)
        rings.append([Vector((x+r*sin(i*tau/16),3.675+r*cos(i*tau/16)-.07*t,z)) for i in range(16)])
    grid(fur,rings,True,True)
    ellipsoid(fur,(k*.397,3.594,1.155),(.062,.063,.072),tilt=-k*.4)
    ellipsoid(fur,(k*.354,3.556,1.143),(.029,.041,.05),tilt=k*.23)

for k,fur in [(-1,white),(1,black)]:
    ellipsoid(fur,head,size,0,k*pi,36,32)
    ellipsoid(fur,(k*.197,3.675,1.855),(.095,.074,.095))
    ellipsoid(fur,(0,3.701,1.189),(.304,.253,.369),0,k*pi)
    arm(k,fur)
    ellipsoid(fur,(k*.233,3.491,.923),(.206,.081,.058),tilt=-k*.035)
    ellipsoid(fur,(k*.395,3.46,.945),(.079,.082,.119),tilt=-k*.67)

ellipsoid(black,(0,3.465,1.1),(.168,.084,.207))
ellipsoid(white,(0,3.451,1.1),(.16,.084,.199))
tube(black,[Vector((.042*cos(tau*i/28),3.369,1.09+.049*sin(tau*i/28))) for i in range(5,24)],.006,5)
for k in [-1,1]:
    tube(black,[Vector((k*.017*j,3.362,1.097+.018*j)) for j in [-1,0,1]],.005,5)
layer="Canopy"
for i in range(32):
    a=i*pi/16
    grid(blue if i%2 else navy,[[at(a+j*pi/128,r,z) for j in range(9)] for r,z in [(.01,5.7),(1.54,5.52),(3.2,5.04),(4.33,4.52),(5.35,3.86)]],smooth=True)
    tube(gold,[at(a,r,z-.04) for r,z in [(.01,5.7),(1.54,5.52),(3.2,5.04),(4.33,4.52),(5.35,3.86)]],.035)
for r,z in [(.68,5.55),(1.54,5.46),(3.2,4.98),(4.33,4.46)]:
    ring(gold,r,z,.092,.083)
    ring(glass,r,z-.01,.031,.013)

for (group,name),(verts,faces,flags) in parts.items():
    mesh=bpy.data.meshes.new(group+"_"+name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(materials[name])
    mesh.polygons.foreach_set("use_smooth",flags)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    ob=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(ob)

# Export only the architecture. Camera and lighting are controlled by R3F.
output=root/"assets"/"court-reverie.glb"
bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_cameras=False,export_lights=False)
print("GLB",output.stat().st_size,"bytes",sum(len(o.data.polygons) for o in bpy.context.scene.objects),"faces")
for kind,loc,power,color in [("AREA",(0,0,3.5),320,(1,.72,.42)),("POINT",(0,2,2),95,(1,.35,.12)),("POINT",(-2,-2,2),120,(.4,.52,1))]:
    bpy.ops.object.light_add(type=kind,location=loc)
    light=bpy.context.object.data
    light.energy=power
    light.color=color
    if kind=="AREA": light.shape="DISK";light.size=4
bpy.ops.object.camera_add(location=(.74,-3.25,2.55))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,.45,.62))-cam.location).to_track_quat("-Z","Y").to_euler()
cam.data.lens=26
bpy.context.scene.camera=cam
bpy.context.scene.render.resolution_x=1920
bpy.context.scene.render.resolution_y=1080
bpy.context.scene.render.resolution_percentage=100
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[-1]).resolve()),compress=True)
