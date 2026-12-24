import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const h = React.createElement;
const tau = 2 * Math.PI;
const sconces = Array.from({length:8}, (_, i) => {
  const angle = i * tau / 8;
  return [4.81 * Math.sin(angle), 1.79, 4.81 * Math.cos(angle)];
});

// Both marble materials share the same shader. Tile offsets keep adjacent veins distinct.
export function marble(material,mirror) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,mirror);
    shader.vertexShader = 'varying vec4 projected; varying vec2 slab;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n slab=position.xz;projected=projectionMatrix*modelViewMatrix*vec4(position,1.);');
    shader.fragmentShader = `
      uniform sampler2D mirrorMap; uniform float mirrorPower; varying vec4 projected;
      varying vec2 slab;
      float grain(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float cloud(vec2 p) {
        vec2 u=fract(p), k=floor(p); u=u*u*(3.-2.*u);
        return mix(mix(grain(k),grain(k+vec2(1,0)),u.x),
                   mix(grain(k+vec2(0,1)),grain(k+1.),u.x),u.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = slab*vec2(4.,7.) + floor(slab/.64)*13.;
      float f = cloud(p)+.48*cloud(p*2.7)+.21*cloud(p*6.1)+.08*cloud(p*13.);
      float line=abs(sin(2.*p.y+p.x+5.*f));
      float veins=1.-smoothstep(.01,.09+fwidth(line),line);
      float border=length(slab);
      float shade = 1.-.38*exp(-20.*abs(border-1.07))-.45*exp(-14.*abs(border-1.94));
      diffuseColor.rgb *= shade*(.84+.17*f-.24*veins);
      if(diffuseColor.r<.06) diffuseColor.rgb+=.013*veins;
    `).replace('#include <opaque_fragment>',`
      vec2 uvMirror=projected.xy/projected.w*vec2(.5,-.5)+.5;
      vec3 reflection=texture2D(mirrorMap,uvMirror,2.).rgb;
      outgoingLight+=mirrorPower*reflection;
      #include <opaque_fragment>
    `);
  };
}

// Procedural studio reflections for polished brass, without remote HDR files.
function reflections(){
  const w=256,h=128,data=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const v=j/h, u=i*tau/w;
    const sky=.49*Math.max(0,v-.45);
    const softbox=v>.68 && v<.77 ? 2.8:0;
    const windows=v>.44 && v<.655 && Math.cos(8*u)>.91 ? 5:0;
    const warm=.42*(windows+softbox);
    data.set([.036+warm+sky*.61,.019+.8*warm+sky*.78,.027+.55*warm+sky,1],4*(j*w+i));
  }
  const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  tex.needsUpdate=true;
  return tex;
}

function haloTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(64,64,0,64,64,64);
  for (const [at, alpha] of [[0,1],[.12,.64],[.32,.27],[.62,.065],[1,0]])
    g.addColorStop(at, "rgba(255,255,255," + alpha + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(canvas);
}

const additive = {transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false};
const ignorePointer = () => null;

function Accent({seat, glow, still}) {
  const rig = useRef();
  const angle = Math.atan2(seat[0], seat[2]);
  useFrame((_,dt) => {
    const group = rig.current;
    if (!group) return;
    const diff = angle - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (still ? 1 : -Math.expm1(-7 * dt));
  });
  // Keep the moving light on the circle, even when switching to the opposite seat.
  const [initial] = React.useState(angle);
  return h("group",{ref:rig,rotation:[0,initial,0]},
    h("pointLight",{position:[0,1.63,1.08],color:"#ffba66",intensity:2.4,distance:2.65}),
    h("sprite",{position:[0,1.04,1.94],scale:[1.8,2.45,1],renderOrder:-2,raycast:ignorePointer},
      h("spriteMaterial",{...additive,map:glow,color:"#ff7535",opacity:.105})));
}

export function CourtLights({seats, still, wireframe}) {
  const env = useMemo(reflections,[]);
  React.useEffect(()=>()=>env.dispose(),[env]);
  const glow = useMemo(haloTexture,[]);
  React.useEffect(()=>()=>glow.dispose(),[glow]);
  const candles = useRef(), dust = useRef();
  const motes = useMemo(() => {
    const coords = [];
    for(let i=1;i<=460;i++){
      const r = 1.65 + 3.9 * ((i*.754877666)%1);
      coords.push(Math.sin(i*2.4)*r, .2 + 3.1*((i*.56984029)%1), Math.cos(i*2.4)*r);
    }
    return new Float32Array(coords);
  },[]);
  useFrame(({clock}) => {
    if(still || !candles.current) return;
    const t = clock.elapsedTime;
    candles.current.children.forEach(({material},i)=>{
      material.opacity = .43 + .048*Math.sin(5*t+i) + .033*Math.sin(11*t+4*i);
    });
    dust.current.rotation.y = t*.014;
    dust.current.position.y = .13*Math.sin(t*.43);
  });
  return h(React.Fragment,null,
    h("primitive",{object:env,attach:"environment"}),
    h("hemisphereLight",{color:"#c5d7ff",groundColor:"#633044",intensity:.52}),
    h("directionalLight",{position:[-3,8,4],intensity:.84,color:"#c0d3ff",castShadow:true,
      "shadow-camera-left":-5,"shadow-camera-right":5,"shadow-camera-top":5,"shadow-camera-bottom":-5,
      "shadow-camera-far":19,"shadow-normalBias":.008,"shadow-mapSize-width":1024,"shadow-mapSize-height":1024}),
    h("pointLight",{position:[0,3.45,0],color:"#ffe6c4",intensity:6,distance:5.5}),
    h("pointLight",{position:[0,2.42,-2.3],color:"#ff9238",intensity:4,distance:4}),
    h("pointLight",{position:[0,2.6,2.8],color:"#8ba2ff",intensity:5,distance:4}),
    !wireframe && h(React.Fragment,null,
      h("fogExp2",{attach:"fog",args:["#29162b",.045]}),
      ...seats.map((seat,i)=>h(Accent,{key:i,seat,glow,still})),
      h("group",{ref:candles},...sconces.map((position,i)=>
        h("sprite",{key:i,position,scale:[2.8,2.8,1],renderOrder:-2,raycast:ignorePointer},
          h("spriteMaterial",{...additive,map:glow,color:"#ff852d",opacity:.43})))),
      h("points",{ref:dust,raycast:ignorePointer,renderOrder:-2},
        h("bufferGeometry",null,h("bufferAttribute",{attach:"attributes-position",args:[motes,3]})),
        h("pointsMaterial",{...additive,map:glow,color:"#ffc681",size:.039,opacity:.68}))));
}

// All marble slabs share a single low-resolution planar reflection pass.
// The duel uses two independent lenses, so keep only environment reflections there.
export function useMarbleReflection(model, enabled) {
  const pass = useMemo(()=>{
    const target = new THREE.WebGLRenderTarget(640,360,{
      generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter
    });
    const floor=[];
    model.traverse(m=>{ if(m.isMesh && m.name.startsWith("Marble")) floor.push(m); });
    return {target, floor, lens:new THREE.PerspectiveCamera(), direction:new THREE.Vector3(),
      uniforms:{mirrorMap:{value:target.texture},mirrorPower:{value:0}},last:-1};
  },[model]);
  React.useEffect(()=>()=>pass.target.dispose(),[pass]);
  useFrame(({camera,gl,scene,clock})=>{
    const {target,lens,direction,uniforms,floor}=pass;
    camera.getWorldDirection(direction);
    if (!enabled || camera.position.y<.06 || direction.y>.22 || gl.capabilities.maxTextures<12) {
      uniforms.mirrorPower.value=0;
      return;
    }
    if (clock.elapsedTime-pass.last<.05 && uniforms.mirrorPower.value) return;
    pass.last=clock.elapsedTime;
    lens.copy(camera,false);
    lens.position.y=-.14-camera.position.y;
    direction.y*=-1;
    lens.up.set(0,1,0);
    lens.lookAt(direction.add(lens.position));
    const previous=gl.getRenderTarget(),shadows=gl.shadowMap.autoUpdate;
    floor.forEach(m=>m.visible=false);
    try {
      gl.shadowMap.autoUpdate=false;
      gl.setRenderTarget(target);
      gl.clear();
      gl.render(scene,lens);
      uniforms.mirrorPower.value=.115;
    } finally {
      gl.setRenderTarget(previous);
      gl.shadowMap.autoUpdate=shadows;
      floor.forEach(m=>m.visible=true);
    }
  });
  return pass.uniforms;
}

export function fabric(mat) {
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 loom;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n loom=position;');
    shader.fragmentShader='varying vec3 loom;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=length(loom.xz);
      float a=atan(loom.x,loom.z);
      vec2 uv=loom.y<.02 ? loom.xz : vec2(a*5.,loom.y);
      float x=uv.x*39.,y=uv.y*22.;
      float brocade=cos(x+.58*sin(2.*y)*sin(x))*cos(y)+.23*cos(2.*x)*cos(3.*y);
      float pattern=(1.-smoothstep(.035,.13,abs(brocade-.53)))+.55*smoothstep(.8,.92,brocade);
      diffuseColor.rgb *= .72+.12*brocade+.22*pattern;
      diffuseColor.rgb += vec3(.012,.003,.0006)*pattern;
      if (loom.y<.02) {
        float rail=1.164+.078*pow(abs(fract(a*2.54648+.5)-.5)*2.,2.);
        diffuseColor.rgb*=1.-.8*exp(-13.*abs(r-rail));
      } else {
        diffuseColor.rgb*=.43+.57*smoothstep(.04,.7,loom.y);
      }
    `);
  };
}
