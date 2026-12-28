"""Build a packed material sheet and box-project it on the selected bedroom only."""
import numpy as np
from residence_light import png


def build_sheet(path):
    # Each tile has a neutral midtone so the object's original dye stays visible.
    n = 768
    rng = np.random.default_rng(319)
    y, x = np.mgrid[:n,:n].astype(np.float32) / n

    def noise(w,h,u=x,v=y):
        grid = rng.standard_normal((h,w),dtype=np.float32)
        a,b = (u%1)*w,(v%1)*h
        i,j = a.astype(int)%w,b.astype(int)%h
        du,dv = a-np.floor(a),b-np.floor(b)
        du,dv = du*du*(3-2*du),dv*dv*(3-2*dv)
        return ((1-dv)*((1-du)*grid[j,i]+du*grid[j,(i+1)%w])
                +dv*((1-du)*grid[(j+1)%h,i]+du*grid[(j+1)%h,(i+1)%w]))

    # Quarter-sawn grain with a few elongated knots, alternating growth rings
    # and irregular pores. Stretch along the stile, not across its width.
    bend=x+.009*noise(6,3)+.0025*noise(11,7)+.00072*noise(70,14)
    for u,v in [(.22,.42),(.39,.85),(.67,.24),(.84,.69)]:
        bend+=(x-u)*.98*np.exp(-((x-u)/.046)**2-((y-v)/.126)**2)
    phase=bend*222+noise(16,2)*2.3
    grain=np.sin(phase)+.51*np.cos(2*phase+.4)+.23*np.sin(phase*4)
    wood=193+grain*16+noise(42,5,bend)*12+noise(233,12,bend)*9+noise(470,142,bend)*8
    wood-=np.maximum(0,noise(428,87,bend)-1.25)*24
    # Woven twill with a diagonal rib, alternating over/under and stray fibres.
    a,b=(x+.0007*noise(21,32))*175,(y+.00075*noise(36,29))*175
    warp,weft=np.cos(a*np.pi*2),np.cos(b*np.pi*2)
    twill=np.where((np.floor(a)+np.floor(b))%3<1,warp,weft)
    cloth=201+24*twill+9*(warp+weft)+noise(84,81)*9+noise(13,11)*6+noise(560,570)*11
    metal=205+noise(32,27)*7+noise(7,4)*9+noise(18,617)*10+noise(582,544)*8
    metal-=np.maximum(0,noise(175,175)-1.21)*25
    enamel=206+noise(17,15)*7+noise(84,91)*9+noise(388,364)*10+noise(615,610)*6
    sheet=np.block([[wood,cloth],[metal,enamel]])
    pixels=np.clip(sheet,92,255).astype(np.uint8)
    png(path,np.repeat(pixels[:,:,None],3,axis=2))


def map_sheet(obj, material, center):
    # Mesh copies keep the original 13 rooms and library fixtures intact.
    mesh=obj.data
    if mesh.users>1:
        obj.data=mesh=mesh.copy()
    mesh.materials.clear()
    mesh.materials.append(material)
    uv=mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
    name=obj.name
    main=name=="Quarto_03"
    size=len(mesh.vertices)
    p=np.empty(size*3,dtype=np.float32)
    mesh.vertices.foreach_get("co",p)
    p=p.reshape((-1,3))
    if main:
        p[:,0]-=center[0]
        p[:,1]+=center[1]
    col=np.empty(size*4,dtype=np.float32)
    mesh.color_attributes["Color"].data.foreach_get("color",col)
    rgb=col.reshape((-1,4))[:,:3]
    coords=np.empty((len(mesh.loops),2),dtype=np.float32)
    for poly in mesh.polygons:
        idx=list(poly.vertices)
        pts=p[idx]
        r,g,b=rgb[idx].mean(axis=0)
        axis=max(range(3),key=lambda i:abs(poly.normal[i]))
        z=poly.center.z
        # Source colours are linear. Preserve brass, ivory, blue fabric and
        # mahogany independently, even when they share one Blender object.
        tile=3
        if 'copperware' in name:
            tile=2 if min(r,g,b)>.007 else 3
        elif 'carom' in name and g>r*1.8:
            tile=1
        elif 'billiard' in name or ('lounge' in name and pts[:,0].mean()>.095):
            tile=3
        elif 'arcade' in name and (z>.94 or g>r):
            tile=3
        elif ("tread" in name and r>g*2) or "blazer" in name or "mat_roll" in name or "divan" in name or "quilt" in name or "privacy" in name or "linen" in name or "drying" in name or "sack" in name or "drape" in name or ("valance" in name and g<b) or ("banquet" in name and (b>r*1.25 or g<b)):
            tile=1
        elif "dorm_bed_finish" in name:
            tile=1
        elif name.startswith(("Cozinha_","Lavanderia_","Enfermaria_")) and "mise" not in name and (abs(r-b)<.15 or b>g>r):
            tile=2
        elif "vault" in name or "rib" in name or "bucket" in name or "spray" in name or "weights" in name or "bay" in name or "lockers" in name or "drain" in name or "pipes" in name or "camera" in name or "monitor" in name:
            tile=2 if min(r,g,b)>.04 else 3
        elif "planter" in name and z>.39:
            tile=3
        elif ("dorm_bed" in name and .30<z<.616 and b>r*.54
              or "seat" in name and b>r*1.25
              or main and (z<.018 or (b>r*1.23 and z<2.9))):
            tile=1
        elif r>g*1.21 and g>b*1.85 and g>r*.28:
            tile=2
        elif r>g*1.33 and r>b*1.12 and "lamp" not in name:
            tile=0
        elif "wardrobe" in name or "tea_table" in name:
            tile=0
        elif "pendant" in name or "clock" in name:
            tile=2
        # All UVs stay inside a padded tile, including the largest room quads.
        dims=[j for j in range(3) if j!=axis]
        xy=pts[:,dims]
        if tile==0 and (axis==2 or np.ptp(xy[:,0])>3*np.ptp(xy[:,1])):
            xy=xy[:,::-1]
        width=np.array([(1.45,2.64),(1.5,1.64),(.84,.93),(1.32,1.52)][tile])
        if main and z<.018:
            tile=1
            width=np.array([2.36,2.88])
        width=np.maximum(width,np.ptp(xy,axis=0)*1.12)
        local=xy/width+.5
        # Align neighbouring faces. Fold the projection about the object
        # centre only where a long piece would cross a tile boundary.
        local-=np.floor((local.max(axis=0)+local.min(axis=0))*.5)
        local-=np.maximum(0,local.max(axis=0)-.945)
        local+=np.maximum(0,-local.min(axis=0)+.055)
        coords[poly.loop_start:poly.loop_start+poly.loop_total]=(
            local+[tile%2,1-tile//2])*.5
    uv.data.foreach_set("uv",coords.ravel())
    mesh.update()
    obj["surfaceSheet"]=True
