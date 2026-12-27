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
 vec3 ray=isOrthographic ? vec3(0.,.15,1.) : normalize(world-cameraPosition);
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
uniform sampler2D irradiance;
uniform bool baked;
uniform mat4 floorInverse;
#ifdef SLIDE
uniform vec3 doorClip;
#endif
varying vec3 tint;
varying vec3 local;
#ifdef SCHOOL_MAP
 varying vec2 texCoord;
 uniform sampler2D schoolMap;
#endif
void main(){
 #ifdef SLIDE
 if(dot(local.xz,doorClip.xy)>doorClip.z)discard;
 #endif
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
 vec3 sight=normalize(world-cameraPosition);
 float dist=isOrthographic ? 0. : length(world-cameraPosition);
 // Top half stores traced visibility, sun through the glazing and short-range
 // occlusion. Lower half stores light falloff, colour temperature and emitters.
 vec2 p=local.xz/vec2(71.68,40.96)+.5;
 vec2 uv=clamp(p,vec2(.001),vec2(.999))*vec2(1.,.5);
 vec3 shadow=texture2D(irradiance,uv).rgb;
 vec3 lamp=texture2D(irradiance,uv+vec2(0.,.5)).rgb;
 if(!baked){
   shadow=vec3(1.,0.,1.);
   lamp=vec3(.68,.36,0.);
 }
 float edge=texture2D(proximity,.5+local.xz/68.32).r;
 float hub=1.-smoothstep(3.,5.88,length(local.xz-vec2(.24,-.50)));
 float warm=lamp.g;
 float falloff=lamp.r;
 float contact=smoothstep(.03,.65,h);
 float raised=smoothstep(.06,.34,h);
 float ambient= mix(.21+.79*shadow.b,1.,contact)*mix(.38+.62*edge,1.,contact);
 float exposed=mix(shadow.r,1.,raised);
 float pool=pow(max(falloff,.0),1.58);
 vec3 key=mix(vec3(.51,.94,1.16),vec3(1.29,.87,.57),warm);
 vec3 shade=mix(vec3(.057,.038,.126),vec3(.13,.063,.135),warm);
 vec3 bounce=textureLod(irradiance,uv,4.).rgb;
 float floorLight=mix(.17+.83*exposed,1.,raised);
 float wall=1.-smoothstep(.45,.9,abs(n.y));
 float crown=smoothstep(2.53,3.32,h);
 float high=1.-.52*crown;
 float vertical=smoothstep(.0,.85,h)*(1.-.64*crown);
 float light=(.09+pool*1.13)*floorLight*high;
 light*=mix(1.,.54+.79*vertical,wall);
 // Coloured penumbra and cool fluorescent shafts on the corridor walls.
 vec3 lighting=shade+key*light;
 lighting+=wall*vec3(.085,.119,.159)*vertical*(.27+.73*falloff);
 lighting+=vec3(.14,.054,.095)*hub*(1.-pool);
 lighting+=vec3(.70,.72,.78)*bounce.g*raised;
 lighting*=ambient;
 vec3 reflectedLight=vec3(0.);
 if(h<.06){
   // Mirror the actual ceiling strips in floor space, even on rotated maps.
   vec3 ray=normalize(mat3(floorInverse)*sight);
   vec2 reflected=local.xz+ray.xz*3.08/max(.12,-ray.y);
   vec2 samplePos=reflected/vec2(71.68,40.96)+.5;
   float inside=step(max(abs(samplePos.x-.5),abs(samplePos.y-.5)),.496);
   vec2 a=clamp(samplePos,vec2(.005),vec2(.995))*vec2(1.,.5)+vec2(.0,.5);
   float bar=textureLod(irradiance,a,1.6).b;
   float halo=textureLod(irradiance,a,3.7).b;
   float grain=noise2(local.xz*27.);
   float gloss=(.26+.74*pow(1.-abs(ray.y),2.))*(.6+.4*grain);
   reflectedLight=key*(.31*bar+.47*halo)*inside*ambient*gloss*exposed;
   reflectedLight+=key*.033*pool*gloss*ambient;
   reflectedLight*=isOrthographic ? 0. : 1.-.89*smoothstep(.005,.008,h);
   lighting+=vec3(1.35,1.12,.74)*shadow.g*ambient;
 }
 // Keep the furniture's shaded side cool while catching light on the edges.
 float side=dot(n,normalize(vec3(-.46,.8,.38)));
 float rim=1.-abs(dot(n,-sight));
 #if !defined(SCHOOL_MAP) || defined(ENAMEL)
 if(h>.06){
    lighting*=.78+.26*smoothstep(-.1,.1,side)+.13*smoothstep(.64,.69,side);
    reflectedLight+=vec3(.069,.048,.025)*smoothstep(.82,.97,rim)*max(side,0.)*falloff;
 }
 #endif
 #ifndef SCHOOL_MAP
   // Backlit lettering. Wallpaper and painted ceilings stay in shadow.
   if(tint.r>.95 && tint.g>.66)
     lighting=mix(lighting,max(lighting,vec3(1.15,.94,.81)),smoothstep(2.25,2.5,h));
   if(h>3.31 && n.y<-.9)lighting*=vec3(.62,.69,.97);
 #endif
 #ifdef LIGHT_SOURCE
    lighting=key*1.95;
    reflectedLight=key*.22;
 #endif
 // Subtle spill near ceiling fixtures and warm central rotunda.
 float bloom=textureLod(irradiance,uv+vec2(0.,.5),4.).b;
 reflectedLight+=key*(.58*bloom+.13*pool*pool)*crown*crown;
 // Glow only where the sightline reaches the luminaire before the surface.
 vec3 viewRay=mat3(floorInverse)*(world-cameraPosition);
 float reach=1.-(h-3.119)/max(.01,viewRay.y);
 if(viewRay.y>.01 && reach>0. && reach<1.09 && h>2.8){
   vec2 tubeUV=(local.xz-viewRay.xz*(1.-reach))/vec2(71.68,40.96)+.5;
   float glow=textureLod(irradiance,clamp(tubeUV,vec2(.01),vec2(.99))*vec2(1.,.5)+vec2(.0,.5),3.2).b;
   reflectedLight+=key*glow*.32*smoothstep(2.8,3.12,h);
 }
 if(isOrthographic)lighting=mix(lighting,vec3(.89),.42);
 c=c*lighting+reflectedLight;
 float band=floor(local.y*19.);
 float pulse=hash(vec2(floor(tick*2.),46.));
 if(level>=15.)c*=1.-step(.84,pulse)*.18;
 if(level>=30.)c*=.88;
 c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.15);
 c=pow(max(c,vec3(0.)),vec3(1.04));
 c+=vec3(.006,.003,.014)*(1.-min(1.,light));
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
 c=mix(c,vec3(.048,.024,.074),smoothstep(3.,23.,dist)*.85);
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
export function residence(invalidate) {
  let floorFile, floorRoot;
  const uniforms = {
    floorInverse: { value: new T.Matrix4() },
    proximity: { value: null },
    irradiance: { value: null },
    baked: { value: false },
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
    uniforms.irradiance.value?.dispose();
    uniforms.irradiance.value = null;
    uniforms.baked.value = false;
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
    wall = shader(interior),
    emit = shader(interior);
  emit.defines.LIGHT_SOURCE = 1;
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
        const atlas = new T.TextureLoader().load(
          new URL(
            "../assets/school/1F-light.png?v=" +
              encodeURIComponent(piece.revision || "lumen1"),
            import.meta.url,
          ).href,
          (loaded) => {
            if (loaded !== uniforms.irradiance.value) return;
            uniforms.baked.value = true;
            invalidate();
          },
        );
        atlas.flipY = false;
        atlas.colorSpace = T.NoColorSpace;
        uniforms.irradiance.value = atlas;
        floorFile = piece.file;
      }
      floorRoot = root;
      count++;
      root.traverse((o) => {
        if (!o.isMesh) return;
        const map = o.material.map;
        o.material =
          o.name === "Lights"
            ? emit
            : o.name === "Horizon"
              ? field
              : o.material.map
                ? textured(o.material.map, o.userData.enamel)
                : wall;
        if (o.name === "Ceiling" || o.name === "Lights") roofs.push(o);
        if (o.name.startsWith("Slide_")) {
          const { slideX, slideZ, split } = o.userData;
          const move = new T.Vector3(slideX, 0, slideZ);
          const span = move.length();
          const axis = move.clone().normalize();
          // A rigid panel enters the jamb at its original scale. Clip the part
          // inside the wall to avoid protrusions on the other side of a corner.
          if (!materials.has(o.name)) {
            const door = shader(interior, map);
            door.defines.SLIDE = 1;
            door.uniforms.doorClip = {
              value: new T.Vector3(
                axis.x,
                axis.z,
                axis.dot(o.position) + span / 2,
              ),
            };
            materials.set(o.name, door);
          }
          o.material = materials.get(o.name);
          doors.push({ o, move: move.multiplyScalar(split ? 0.5 : 1) });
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
      const inside = camera.isPerspectiveCamera === true;
      for (const o of roofs) o.visible = inside;
      for (const { o, move } of doors) {
        o.parent.localToWorld(here.copy(o.position));
        const distance = (p) => Math.hypot(p.x - here.x, p.z - here.z);
        const range = Math.min(
          inside ? distance(camera.position) : Infinity,
          ...actors.map(distance),
        );
        const amount = T.MathUtils.smoothstep(range, 0.65, 1.9);
        const shift = 1 - amount;
        o.visible = amount > 0.002;
        o.matrixAutoUpdate = false;
        o.matrix.makeTranslation(
          o.position.x + move.x * shift,
          o.position.y,
          o.position.z + move.z * shift,
        );
        o.matrixWorldNeedsUpdate = true;
      }
      return inside && !reduced.matches;
    },
  };
}
