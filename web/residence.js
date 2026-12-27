import * as T from "three";

// A continuous field rendered through the glazing. Sample it in world space,
// so the view follows the eye rather than sticking to individual panes.
const common = `
uniform float level;
uniform float tick;
varying vec3 world;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p) {
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
`;
const sky = `
void main(){
 vec3 ray=normalize(world-cameraPosition);
 vec2 uv=ray.xz/max(.03,abs(ray.y));
 float t=level>=30.?0.:tick;
 float cloud=noise2(uv*.42+vec2(t*.021,0.))*.66+noise2(uv*1.3+t*.016)*.22+noise2(uv*3.1)*.12;
 vec3 air=mix(vec3(.72,.93,1.),vec3(.07,.39,.99),smoothstep(0.,.38,ray.y));
 air=mix(air,vec3(1.),smoothstep(.52,.67,cloud)*smoothstep(.025,.10,ray.y));
 vec2 g=cameraPosition.xz+uv*max(.2,cameraPosition.y);
 float grain=noise2(g*vec2(47.,18.)+sin(t*1.4+g.x*1.8)*.7);
 vec3 grass=mix(vec3(.019,.16,.015),vec3(.32,.79,.056),.63*noise2(g*.36)+.37*grain);
 grass=mix(grass,vec3(.46,.78,.25),smoothstep(-.28,0.,ray.y));
 vec3 rgb=mix(grass,air,smoothstep(-.002,.002,ray.y+.014));
 vec2 cell=vec2(atan(ray.z,ray.x),ray.y)*15.;
 float broken=hash(floor(cell));
 if(level>=75. && (level>=100. || (ray.y<0. && broken>.53))){
   vec2 lines=step(vec2(.94),fract(cell));
   rgb=mix(vec3(.014,.008,.039),vec3(1.,.02,.29),max(lines.x,lines.y));
   if(level>=100. && broken>.67)rgb=air.bgr*vec3(.75,.04,.31);
 }
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
}
`;
const interior = `
uniform sampler2D proximity;
varying vec3 tint;
varying vec3 local;
#ifdef SCHOOL_MAP
 varying vec2 texCoord;
 uniform sampler2D schoolMap;
#endif
void main(){
 vec3 c=tint;
 #ifdef SCHOOL_MAP
   vec4 surface=texture2D(schoolMap,texCoord);
   if(surface.a<.42)discard;
   #ifdef ENAMEL
     c*=mix(vec3(1.),surface.rgb*1.48,.7);
   #else
     c*=surface.rgb;
   #endif
 #endif
 float h=local.y;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float dist=length(world-cameraPosition);
 float light=.92+.085*sin(local.x*1.6)*sin(local.z*1.6)+.065*noise2(local.xz*2.+local.y);
 if(abs(n.y)<.8)light*=.65+.5*smoothstep(.0,1.4,h)-.24*smoothstep(2.7,3.32,h);
 if(h<.06){
   vec3 ray=normalize(world-cameraPosition);
   vec2 reflected=local.xz+ray.xz*3.15/max(.1,-ray.y);
   light+=.10*noise2(local.xz*13.);
   vec2 pos=.5+local.xz/68.32;
   float ao=texture2D(proximity,pos).r;
   light*=.29+.71*ao;
   // Broken bands of light from the overhead fixtures.
   vec2 strip=cos(reflected*vec2(1.78,1.75));
   c+=vec3(.044,.044,.061)*smoothstep(.95,1.98,strip.x+strip.y)*ao;
   c+=vec3(.14,.119,.09)*pow(noise2(reflected*.74),3.)*(1.-abs(ray.y));
 }
 // Ink and soft directional highlights on the modeled furnishings.
 #if !defined(SCHOOL_MAP) || defined(ENAMEL)
 if(h>.06){
   float key=dot(n, normalize(vec3(-.43,.81,.39)));
   float rim=1.-abs(dot(n,normalize(cameraPosition-world)));
   light*=.87+.17*smoothstep(-.1,.1,key)+.095*smoothstep(.64,.69,key);
   c+=vec3(.046,.036,.026)*smoothstep(.86,.97,rim)*max(key,0.);
   c*=.96+.08*hash(floor(local.xy*330.)+floor(local.z*330.));
 }
 #endif
 float band=floor(local.y*19.);
 float pulse=hash(vec2(floor(tick*2.),46.));
 if(level>=15.)light*=1.-step(.84,pulse)*.18;
 if(level>=30.)light*=.88;
 float bounce=.84+.20*smoothstep(.16,1.66,h)-.14*smoothstep(2.75,3.28,h);
 c*=light*bounce;
 c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.09);
 c=pow(max(c,vec3(0.)),vec3(1.05));
 c+=vec3(.009,.004,.012)*(1.-min(1.,light));
 if(level>=50.){
   float mask=hash(vec2(band,floor(tick*2.)));
   c=mix(c,c.brg*vec3(.2,1.,1.4),step(.945,mask)*.83);
   c.r+=step(.965,mask)*.32;
 }
 if(level>=75.)c=mix(c,vec3(dot(c,vec3(.32,.6,.08)))*vec3(1.1,.32,.49),.5);
 if(level>=100.){
   vec3 f=fract(local*2.);
   float chunkId=hash(floor(local.xz*2.)+floor(h*2.));
   if(chunkId>.68)c=vec3(.018,.003,.046)+vec3(1.,.01,.26)*step(.96,max(f.x,max(f.y,f.z)));
 }
 c=mix(c,vec3(.087,.043,.087),smoothstep(4.,34.,dist)*.77);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
`;
// Rasterize the same contours used for walking into one contact-shadow mask.
function buildOcclusion(lines) {
  const canvas = document.createElement("canvas");
  const size = 1536;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  for (const [[u, v], [x, y]] of lines) {
    ctx.moveTo((0.5 + u) * size, (0.5 + v) * size);
    ctx.lineTo((0.5 + x) * size, (0.5 + y) * size);
  }
  ctx.lineCap = "round";
  for (const [width, blur, amount] of [
    [32, 13, 0.45],
    [10, 4, 0.72],
    [3, 1, 1],
  ]) {
    ctx.lineWidth = width;
    ctx.filter = "blur(" + blur + "px)";
    ctx.globalAlpha = amount;
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}
export function residence() {
  let floorFile, floorRoot;
  const uniforms = {
    floorInverse: { value: new T.Matrix4() },
    proximity: { value: null },
    level: { value: 0 },
    tick: { value: 0 },
  };
  const shader = (fragmentShader, map) =>
    new T.ShaderMaterial({
      uniforms: map ? { ...uniforms, schoolMap: { value: map } } : uniforms,
      defines: map ? { SCHOOL_MAP: 1 } : {},
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `
 uniform mat4 floorInverse;
 varying vec3 tint;
 varying vec2 texCoord;
 varying vec3 world;
 varying vec3 local;
 void main(){
    texCoord=uv;
    local=(floorInverse*modelMatrix*vec4(position,1.)).xyz;
    tint=color.rgb;
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
      fragmentShader: common + fragmentShader,
    });
  const materials = new Map();
  function release() {
    for (const material of materials.values()) material.dispose();
    materials.clear();
    uniforms.proximity.value?.dispose();
    uniforms.proximity.value = null;
    floorFile = null;
  }
  function textured(map, enamel) {
    const key = enamel ? map.uuid + ":enamel" : map.uuid;
    if (!materials.has(key)) {
      map.anisotropy = 4;
      const mat = shader(interior, map);
      if (enamel) mat.defines.ENAMEL = 1;
      materials.set(key, mat);
    }
    return materials.get(key);
  }
  const field = shader(sky),
    wall = shader(interior);
  let doors = [],
    roofs = [],
    count = 0;
  const here = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    reset(retainFloor = false) {
      if (!retainFloor) release();
      doors = [];
      roofs = [];
      floorRoot = null;
      count = 0;
    },
    get active() {
      return count > 0;
    },
    install(root, piece) {
      if (floorFile !== piece.file) {
        release();
        uniforms.proximity.value = buildOcclusion(piece.barriers || []);
        floorFile = piece.file;
      }
      floorRoot = root;
      count++;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.material =
          o.name === "Horizon"
            ? field
            : o.material.map
              ? textured(o.material.map, o.userData.enamel)
              : wall;
        if (o.name === "Ceiling" || o.name === "Lights") roofs.push(o);
        if (o.name.startsWith("Slide_")) {
          const { slideX, slideZ } = o.userData;
          const axis = new T.Vector3(slideX, 0, slideZ).normalize();
          doors.push({ o, axis });
        }
      });
    },
    draw(camera, actors, level, time) {
      // Linked Blender meshes have their own transforms, but lighting,
      // corruption and ambient occlusion are anchored to the whole floor.
      if (floorRoot) {
        floorRoot.updateWorldMatrix(true, false);
        uniforms.floorInverse.value.copy(floorRoot.matrixWorld).invert();
      }
      uniforms.level.value = level;
      uniforms.tick.value = reduced.matches ? 0 : time * 0.001;
      const inside = camera.isPerspectiveCamera;
      for (const o of roofs) o.visible = inside;
      for (const { o, axis } of doors) {
        o.getWorldPosition(here);
        const distance = (p) => Math.hypot(p.x - here.x, p.z - here.z);
        const range = Math.min(
          inside ? distance(camera.position) : Infinity,
          ...actors.map(distance),
        );
        const amount = T.MathUtils.smoothstep(range, 0.65, 1.9);
        // Recess the sliding panel into the right jamb without piercing the next room.
        const u = axis.x,
          v = axis.z,
          k = amount - 1;
        o.visible = amount > 0.002;
        o.matrixAutoUpdate = false;
        o.matrix.set(
          1 + k * u * u,
          0,
          k * u * v,
          o.position.x - k * o.userData.slideX * 0.5,
          0,
          1,
          0,
          o.position.y,
          k * u * v,
          0,
          1 + k * v * v,
          o.position.z - k * o.userData.slideZ * 0.5,
          0,
          0,
          0,
          1,
        );
        o.matrixWorldNeedsUpdate = true;
      }
      return inside && !reduced.matches;
    },
  };
}
