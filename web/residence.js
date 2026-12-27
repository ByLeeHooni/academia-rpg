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
varying vec3 tint;
varying vec3 local;
void main(){
 vec3 c=tint;
 float h=local.y;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float dist=length(world-cameraPosition);
 float light=.92+.085*sin(local.x*1.6)*sin(local.z*1.6)+.065*noise2(local.xz*2.+local.y);
 if(abs(n.y)<.8)light*=.65+.5*smoothstep(.0,1.4,h)-.24*smoothstep(2.7,3.32,h);
 if(h<.06){
   vec3 ray=normalize(world-cameraPosition);
   vec2 reflected=local.xz+ray.xz*3.15/max(.1,-ray.y);
   light+=.14*noise2(local.xz*13.);
   c+=vec3(.14,.119,.09)*pow(noise2(reflected*.74),3.)*(1.-abs(ray.y));
 }
 float band=floor(local.y*19.);
 float pulse=hash(vec2(floor(tick*2.),46.));
 if(level>=15.)light*=1.-step(.84,pulse)*.18;
 if(level>=30.)light*=.88;
 c*=light;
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
export function residence() {
  const uniforms = { level: { value: 0 }, tick: { value: 0 } };
  const shader = (fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `
 varying vec3 tint;
 varying vec3 world;
 varying vec3 local;
 void main(){
    local=position;
    tint=color.rgb;
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
      fragmentShader: common + fragmentShader,
    });
  const field = shader(sky),
    wall = shader(interior);
  let doors = [],
    roofs = [],
    count = 0;
  const here = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    reset() {
      doors = [];
      roofs = [];
      count = 0;
    },
    get active() {
      return count > 0;
    },
    install(root) {
      count++;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.name === "Horizon" ? field : wall;
        if (o.name === "Ceiling" || o.name === "Lights") roofs.push(o);
        if (o.name.startsWith("Slide_")) {
          const { slideX, slideZ } = o.userData;
          const axis = new T.Vector3(slideX, 0, slideZ).normalize();
          doors.push({ o, axis });
        }
      });
    },
    draw(camera, actors, level, time) {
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
