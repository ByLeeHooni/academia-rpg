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


def export_model(name_out):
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
    output=root/"assets"/name_out
    bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_cameras=False,export_lights=False)
    print("GLB",output.stat().st_size,"bytes",sum(len(o.data.polygons) for o in bpy.context.scene.objects),"faces")
