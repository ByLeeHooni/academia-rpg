import {labels as EXPRESSION_LABELS,playerSprite} from "./test-sprites.js";
import {reaction} from "./trial-motion.js?v=motion4";
import {spriteBounds,portraitCrop,standLayout} from "./trial-portrait.js?v=aligned1";
import { CourtLights, marble, fabric, useMarbleReflection } from "./trial-lighting.js?v=royal1";
import {speakerFor} from "./trial-voice.js?v=clash1";
import {serverTimestamp} from "./transport.js";
import {toOptimizedSprite} from "./sprite-image.js?v=vertical1";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useTexture, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { configured, db, doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion } from "./firebase/firebase.js?v=session2";
import { watchAuth, isGM } from "./firebase/auth.js?v=session2";

import { TrialHUD } from "./trial-hud.js?v=counter3";
import { useCourt } from "./trial-live.js?v=clash1";
import { useOpening, frameOpening, throneOffset, SEAT_RADIUS, OPENING_MS } from "./trial-opening.js?v=motion4";
const h = React.createElement;
const params = new URLSearchParams(location.search);
const campaignId = params.get("campaign") || "";
const sessionId = params.get("session") || "";
const palette = ["#f04b68", "#32d4d7", "#edb83f", "#a77bfa", "#78d18b", "#ff8a43", "#58a7ef", "#ed78ce"];
const initials = text => String(text || "?").trim().split(/\s+/).slice(0, 2).map(v => v[0] || "").join("").toUpperCase();
const esc = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const phaseName = phase => ({ preparacao: "Preparação", debate: "Debate", votacao: "Votação", encerrado: "Encerrado" }[phase] || phase || "Carregando");
const poseSounds={happy:"024",angry:"025",talking:"026",thinking:"026",point:"026",idle:"026",
  shock:"027",hurt:"027",confused:"028",despair:"029",sad:"037"};
const EXPRESSIONS = Object.keys(EXPRESSION_LABELS).filter(k=>k!=="dead");
const expressionFromFile = name => {
  const key = String(name || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "").toLowerCase().replace(/[ _-]/g, "");
  const aliases = { parado:"idle",confuso:"confused",confused:"confused",normal: "idle", idle: "idle", talking: "talking", falando: "talking", speaking: "talking", thinking: "thinking", think: "thinking", pensando: "thinking", point: "point", apontando: "point", happy: "happy", feliz: "happy", angry: "angry", bravo: "angry", sad: "sad", triste: "sad", shock: "shock", surprised: "shock", surpreso: "shock", despair: "despair", desespero: "despair", desesperado: "despair", hurt: "hurt", ferido: "hurt" };
  return aliases[key] || "";
};
const fileLooksLikeImage = file => !!file && (String(file.type || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file.name || ""));
const PLAYER_COUNT = 16;
// Blender scene coordinates: carpet at y=0, rail posts at 11.25° + n × 22.5°.
// Start on the far side and spread smaller parties across actual bays.
const seatNumber=(index,count)=>Math.round(index*PLAYER_COUNT/count);
function playerPosition(index, count) {
  const seat = seatNumber(index,count);
  const angle = Math.PI + seat * 2 * Math.PI / PLAYER_COUNT;
  return [Math.sin(angle) * SEAT_RADIUS, 0.002, Math.cos(angle) * SEAT_RADIUS];
}

function TrialGroundsModel({ wireframe, duel }) {
  const { scene } = useLoader(GLTFLoader, "assets/court-reverie.glb?v=seat2");
  const roofPanels = useMemo(()=>scene.children.filter(m=>m.name.startsWith("Canopy")),[scene]);
  useFrame(({camera})=>{
    for(const panel of roofPanels) panel.visible=camera.position.y<3.84;
  });
  const mirror = useMarbleReflection(scene, !duel && !wireframe);
  React.useLayoutEffect(() => {
    scene.traverse(node => {
      if (!node.isMesh) return;
      const roof = node.name.startsWith("Canopy");
      node.castShadow = !roof && !node.name.startsWith("Marble");
      node.receiveShadow = !roof;
      const mat = node.material;
      mat.wireframe = !!wireframe;
      if (mat.name === "Calacatta" || mat.name === "Obsidian") marble(mat,mirror);
      if (mat.name === "Velvet" || mat.name === "Crimson") {
        fabric(mat);
        mat.roughness = .86;
        mat.side = THREE.DoubleSide;
      }
      mat.needsUpdate = true;
    });
  }, [scene, wireframe, mirror]);
  return h("primitive", { object: scene });
}

// Project a soft contact patch onto the carpet and keep the parallax
// silhouette close to the sprite. Fade that silhouette on overhead shots.
function ParallaxShade({reduced,texture,dimensions,center,yaw}) {
  const plane=useRef(null);
  const view=useMemo(()=>new THREE.Vector3(),[]);
  const uniforms=useMemo(()=>({art:{value:texture},shade:{value:.5}}),[texture]);
  useFrame(({camera},dt)=>{
    camera.getWorldDirection(view);
    const side=view.x*Math.cos(yaw)-view.z*Math.sin(yaw);
    const offset=.026+(reduced?0:THREE.MathUtils.clamp(side*.06,-.045,.045));
    plane.current.position.x=THREE.MathUtils.damp(plane.current.position.x,center[0]+offset,14,dt);
    uniforms.shade.value=.62*(1-THREE.MathUtils.smoothstep(camera.position.y,1.18,2.05));
  });
  const vertexShader="varying vec2 coord; void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
  return h(React.Fragment,null,
    h("mesh",{rotation:[-Math.PI/2,0,0],position:[0,.001,-.075],renderOrder:-2,raycast:()=>null},
      h("planeGeometry",{args:[.51,.48]}),
      h("shaderMaterial",{vertexShader,transparent:true,depthWrite:false,fragmentShader:`
        varying vec2 coord;
        void main(){
          float d=length(coord*2.-1.);
          gl_FragColor=vec4(.008,.002,.006,.75*(1.-smoothstep(.04,1.,d)));
        }`})),
    h("mesh",{ref:plane,position:[center[0]+.026,center[1]-.013,-.049],renderOrder:-1,raycast:()=>null},
      h("planeGeometry",{args:dimensions}),
      h("shaderMaterial",{uniforms,vertexShader,transparent:true,depthWrite:false,fragmentShader:`
        varying vec2 coord;
        uniform sampler2D art;
        uniform float shade;
        void main(){
          float mask=texture2D(art,coord,3.5).a;
          gl_FragColor=vec4(.012,.002,.009,shade*mask);
        }`})));
}

function SpriteCharacter({ reduced, person, index, count }) {
  const stand=useRef(null), poseTrack=useRef({});
  useFrame(({clock})=>{
    const move=reaction(poseTrack.current,person.id,person.trialProfile?.expression||"idle",
      seatNumber(index,count),clock.elapsedTime,!reduced);
    if(stand.current)stand.current.rotation.z=move?.lean||0;
  },-2);
  const texture=useTexture(playerSprite(person.spritePack,person.trialProfile?.expression));
  const position = playerPosition(index, count);
  const yaw = Math.atan2(-position[0], -position[2]);
  React.useLayoutEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }, [texture]);
  const {dimensions,center,framing}=useMemo(()=>standLayout(
    texture.image.width/texture.image.height,spriteBounds(texture.image,true)
  ),[texture]);
  return h("group", { ref:stand, position, rotation: [0, yaw, 0],name:"stand-"+index,
    userData:framing },
    h(ParallaxShade,{reduced,texture,dimensions,center,yaw}),
    h("mesh", { position: center, castShadow:true },
      h("planeGeometry", { args: dimensions }),
      h("meshBasicMaterial", { map: texture, transparent: true, alphaTest: 0.08, side: THREE.FrontSide, shadowSide: THREE.DoubleSide, toneMapped: false })),
    h("mesh", { position: center },
      h("planeGeometry", { args: dimensions }),
      h("meshBasicMaterial", { map: texture, color: "#000", transparent: true, alphaTest: 0.08, side: THREE.BackSide, toneMapped: false })));
}
function monochromePortrait(shader){
  shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
    "#include <map_fragment>\n diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));");
}
function Memorial({person,index,count}) {
  const {scene}=useLoader(GLTFLoader,"assets/memorial.glb");
  const model=useMemo(()=>{
    const copy=scene.clone(true);
    copy.traverse(o=>{if(o.isMesh)o.castShadow=true});
    return copy;
  },[scene]);
  const position=playerPosition(index,count);
  const source=useTexture(playerSprite(person.spritePack,"dead"));
  const portrait=useMemo(()=>{
    const {x,y,w,h}=portraitCrop(source.image);
    const map=source.clone();
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=8;
    map.repeat.set(w,h);
    map.offset.set(x,1-y-h);
    return map;
  },[source]);
  useEffect(()=>()=>portrait.dispose(),[portrait]);
  return h("group",{position,name:"stand-"+index,userData:{centerY:.95,span:.455},rotation:[0,Math.atan2(-position[0],-position[2]),0]},
    h("primitive",{object:model}),
    h("mesh",{position:[0,.948,.025]},
      h("planeGeometry",{args:[.355,.355]}),
      h("meshBasicMaterial",{map:portrait,onBeforeCompile:monochromePortrait,transparent:true,alphaTest:.08,toneMapped:false})));
}

function ThroneSprite({src}) {
  const art = useTexture(src || "assets/monokuma-seated.png");
  React.useLayoutEffect(() => {
    art.colorSpace = THREE.SRGBColorSpace;
    art.anisotropy = 4;
    art.needsUpdate = true;
  }, [art]);
  const bounds = useMemo(() => spriteBounds(art.image), [art]);
  const height = 1.07 / bounds.height;
  const width = height * art.image.width / art.image.height;
  const position = [bounds.x * width, 1.371 + bounds.y * height, -3.67];
  return h("mesh", { position, raycast:()=>null },
    h("planeGeometry", { args:[width,height] }),
    h("meshBasicMaterial", { map:art, transparent:true, alphaTest:.1, toneMapped:false, fog:false }));
}

function Room({ expressive, judgeArt, light, focusIndex, duel, reducedMotion, people, wireframe, onReady }) {
  useEffect(() => { onReady(true); }, [onReady]);
  return h(React.Fragment, null,
    h("color", { attach: "background", args: ["#070910"] }),
    h(CourtLights, { wireframe, still: reducedMotion,
      seats: (duel?.indices ?? [focusIndex]).filter(i => i >= 0 && i < people.length)
        .map(i => playerPosition(i, Math.min(people.length, PLAYER_COUNT))) }),
    h(TrialGroundsModel, { wireframe, duel:duel || light }),
    h(React.Suspense,{fallback:null},h(ThroneSprite,{src:judgeArt})),
    ...people.slice(0, PLAYER_COUNT).map((person, i) =>
      h(React.Suspense,{key:person.id || i,fallback:null},
        h(person.memorial ? Memorial : SpriteCharacter, {
          reduced:reducedMotion||!expressive, person, index:i, count:Math.min(people.length,PLAYER_COUNT)
        }))));
}
const ringTarget = [0, 0.42, 0];
const ringView = [0, 3.35, 2.85];
function CameraRig({ controlsRef, resetSignal }) {
  const { camera, size } = useThree();
  React.useLayoutEffect(() => {
    // Keep the sides of the circle in view on narrow screens.
    const aspect = size.width / size.height;
    camera.fov = 2 * Math.atan(Math.max(0.405, 0.48 / aspect)) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  React.useLayoutEffect(() => {
    camera.position.set(...ringView);
    camera.lookAt(...ringTarget);
    if (controlsRef.current) {
      controlsRef.current.target.set(...ringTarget);
      controlsRef.current.update();
    }
  }, [camera, controlsRef, resetSignal]);
  useFrame(() => {
    const distance = camera.position.length();
    const far = Math.max(80, Math.ceil(distance / 40) * 40 + 20);
    if (far !== camera.far) {
      camera.far = far;
      camera.near = Math.max(0.005, (far - 80) / 1000);
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

function TrialGroundsLoadingScreen() {
  return h("div", { style: { position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", zIndex: 1 } },
    h("div", { className: "trial-loading", style: { position: "relative", inset: "auto", minWidth: 260, minHeight: 180, background: "transparent" } },
      h("div", { className: "trial-loading-ring", "aria-hidden": "true" }),
      h("p", null, "CARREGANDO TRIBUNAL..."),
      h("small", null, "Montando o mapa completo do julgamento")));
}

class SceneErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("Tribunal 3D error", error, info); }
  render() {
    if (this.state.error) {
      return h("div", { className: "trial-loading", role: "alert" },
        h("div", { className: "trial-error-card" },
          h("b", null, "FALHA AO CARREGAR O MAPA 3D"),
          h("p", null, "Não foi possível carregar o mapa. Recarregue a página."),
          h("p", { style: { marginTop: 10, fontSize: 10, color: "#a7aab3" } }, String(this.state.error?.message || this.state.error || "Erro desconhecido"))));
    }
    return this.props.children;
  }
}
// The action is framed at eye level. Pull back before panning across the circle.
function SpeakerCamera({ expressive, performer, voting, judgeActive, reduced, index, count, opening }) {
  const reactions=useRef({});
  const ballot=useRef({progress:0,eye:new THREE.Vector3(),aim:new THREE.Vector3(),target:new THREE.Vector3()});
  const throne=useRef(0);
  const seat=useMemo(()=>({eye:new THREE.Vector3(0,1.37,-1.52),rotation:new THREE.Quaternion()}),[]);
  const { camera, size, scene } = useThree();
  const angle = useRef(null);
  const openingStart=useRef(null);
  const flight=useRef({target:null,speed:0,width:0,slide:0});
  const [x, , z] = playerPosition(index, count);
  const target = Math.atan2(x, z);
  useFrame(({clock}, dt) => {
    if (angle.current == null || reduced) angle.current = target;
    if (opening && !reduced) {
      const t=Math.max(0,(performance.now()-opening.origin)/OPENING_MS);
      if(openingStart.current!==opening.origin){
        openingStart.current=opening.origin;
        angle.current=target<0?target+Math.PI*2:target;
        flight.current={target:null,speed:0,width:0,slide:0};
      }
      if(t<1) {
        // Follow an updated speaker even during the last part of the sweep.
        frameOpening(camera,size.width/size.height,angle.current,t);
        const change=target-angle.current;
        angle.current+=Math.atan2(Math.sin(change),Math.cos(change))*(1-Math.exp(-10*dt));
        return;
      }
    }
    // Cut straight to the next speaker. The ballot keeps its continuous orbit.
    const cut=expressive && !opening && !voting;
    const track = flight.current;
    if (track.target !== target) {
      const delta = Math.atan2(Math.sin(target-angle.current),Math.cos(target-angle.current));
      const span = Math.abs(delta);
      track.from = angle.current;
      track.arc = delta;
      track.start = clock.elapsedTime;
      track.duration = cut || reduced || (track.target===null && openingStart.current===null) || span<.001 ? 0 : (.52 + .53*Math.sqrt(span/Math.PI));
      track.velocity = Math.sign(delta)===Math.sign(track.speed)
        ? Math.sign(delta)*Math.min(Math.abs(track.speed*track.duration),2*span) : 0;
      track.target=target;
      track.initialWidth=track.width;
      track.initialSlide=track.slide;
    }
    const t = track.duration ? Math.min(1,(clock.elapsedTime-track.start)/track.duration) : 1;
    const ease=t*t*(3-2*t);
    angle.current=track.from+track.arc*ease+track.velocity*t*(1-t)*(1-t);
    track.speed=t<1?(6*track.arc*t*(1-t)+track.velocity*(1-4*t+3*t*t))/track.duration:0;
    const cue=performer?.trialProfile?.expression || "idle";
    const sweep=Math.sin(Math.PI*t)**2;
    const power=Math.min(1,Math.abs(track.arc)*1.15);
    track.width=track.initialWidth*(1-ease)+sweep*(.48+.85*power);
    track.slide=track.initialSlide*(1-ease)+Math.sign(track.arc)*sweep*(.068+.11*power);
    const yaw=angle.current, x=Math.sin(yaw), z=Math.cos(yaw);
    const aim=.986-track.width*.147;
    const dolly=track.slide+throneOffset(yaw);
    camera.position.set(-z*dolly,.947+track.width*.066,x*dolly);
    camera.lookAt(x*SEAT_RADIUS,aim,z*SEAT_RADIUS);
    let fov=2*Math.atan(Math.max(.222+track.width*.122,(.217+track.width*.038)*size.height/size.width)*1.41/SEAT_RADIUS)*180/Math.PI;
    // Match the world-space height of the portrait to the HUD square.
    // Keep the same camera and shortest-arc motion used in the debate.
    const shot=ballot.current;
    const stepTime=Math.min(.1,dt);
    shot.progress=reduced?Number(!!voting):THREE.MathUtils.clamp(shot.progress+(voting?1:-1)*stepTime/.8,0,1);
    if(shot.progress>0){
      const framing=scene.getObjectByName("stand-"+index)?.userData;
      const damp=(a,b)=>reduced||a==null?b:THREE.MathUtils.damp(a,b,8,stepTime);
      shot.center=damp(shot.center,framing?.centerY??1.07);
      shot.span=damp(shot.span,framing?.span??.31);
      const frame=Math.min(.59,.69*size.width/size.height);
      const height=shot.span/frame;
      const mid=shot.center-height*.15;
      const k=THREE.MathUtils.smootherstep(shot.progress,0,1)*(1-.86*sweep);
      const advance=.26;
      camera.position.lerp(shot.eye.set(x*advance,mid,z*advance),k);
      shot.aim.set(x*SEAT_RADIUS,aim,z*SEAT_RADIUS).lerp(shot.target.set(x*SEAT_RADIUS,mid,z*SEAT_RADIUS),k);
      camera.lookAt(shot.aim);
      const lens=2*Math.atan(height/(2*(SEAT_RADIUS-advance)))*180/Math.PI;
      fov=THREE.MathUtils.lerp(fov,lens,k);
    }
    // Use the same direct cut for the host during debate.
    const step=Math.min(dt,.1)/1.08;
    throne.current=cut||reduced?Number(!!judgeActive):THREE.MathUtils.clamp(throne.current+(judgeActive?step:-step),0,1);
    if(throne.current>0){
      const k=THREE.MathUtils.smootherstep(throne.current,0,1);
      camera.position.lerp(seat.eye,k);
      camera.position.y+=.86*Math.sin(Math.PI*k);
      camera.quaternion.slerp(seat.rotation,k);
      fov=THREE.MathUtils.lerp(fov,Math.max(39,2*Math.atan(.31*size.height/size.width)*180/Math.PI),k);
    }
    // Apply a bounded local move over the speaker path. The base pose is
    // rebuilt every frame, so a reaction cannot accumulate camera drift.
    const move=reaction(reactions.current,performer?.id,cue,seatNumber(index,count),
      clock.elapsedTime,expressive && !reduced && !opening && !performer?.memorial &&
      !judgeActive && !voting,performer?.cue);
    if(move){
      const gain=(1-throne.current)*(1-shot.progress);
      const tight=Math.max(0,move.push)*gain;
      const arc=move.arc*gain, lift=move.lift*gain;
      camera.translateX(arc);
      camera.translateY(lift);
      camera.rotateY(Math.atan2(arc,SEAT_RADIUS));
      camera.rotateX(-Math.atan2(lift,SEAT_RADIUS));
      camera.translateX(move.pan*gain);
      camera.translateY(move.tilt*gain+tight*.215);
      camera.rotateZ(move.roll*gain);
      fov*=1-move.push*gain;
    }
    if (Math.abs(camera.fov - fov)>.001) { camera.fov=fov;camera.updateProjectionMatrix(); }
  }, -1);
  return null;
}

// Two views of the same world and renderer. Each half follows its own podium.
function DuelCamera({reduced,duel,count}) {
  const lens = useMemo(()=>new THREE.PerspectiveCamera(34,1,.005,80),[]);
  const ratio = useRef(.5);
  useFrame(({scene,gl,size,clock},dt)=>{
    const {width,height}=size;
    ratio.current = reduced ? duel.split : THREE.MathUtils.damp(ratio.current,duel.split,13,dt);
    const boundary=Math.round(width*ratio.current);
    const ui=gl.domElement.closest(".trial-arena");
    ui?.style.setProperty("--duel-x",boundary+"px");
    gl.setScissorTest(true);
    try{
      duel.indices.forEach((index,i)=>{
        const [x,,z]=playerPosition(index,count);
        const w=i?width-boundary:boundary;
        if(!w)return;
        const shift=reduced?0:Math.sin(clock.elapsedTime*.65+i*Math.PI)*.04;
        lens.aspect=w/height;
        lens.fov=Math.atan(Math.max(.316+shift,.145/lens.aspect)*1.41/SEAT_RADIUS)*360/Math.PI;
        const offset=throneOffset(Math.atan2(x,z))/SEAT_RADIUS;
        lens.position.set(-z*offset,.93,x*offset);
        lens.lookAt(x,.883-shift,z);
        lens.updateProjectionMatrix();
        gl.setViewport(i?boundary:0,0,w,height);
        gl.setScissor(i?boundary:0,0,w,height);
        gl.render(scene,lens);
      });
    } finally {
      gl.setScissorTest(false);
      gl.setViewport(0,0,width,height);
    }
  },1);
  return null;
}

function useDisplay() {
  const [prefs,update] = useState(()=>{
    try { return JSON.parse(localStorage.getItem("dsrf.display")) || {}; }
    catch { return {}; }
  });
  const [saved,setSaved]=useState(true);
  function change(patch){
    const next={...prefs,...patch};
    update(next);
    try { localStorage.setItem("dsrf.display",JSON.stringify(next));setSaved(true); }
    catch { setSaved(false); }
  }
  return {light:!!prefs.light,reduced:prefs.reduced===true,change,saved};
}

// Fall back to native canvas AA if the HDR framebuffer cannot use MSAA.
function CourtEffects() {
  const gl=useThree(state=>state.gl);
  const samples=useMemo(()=>{
    const ctx=gl.getContext();
    if (!gl.extensions.has("EXT_color_buffer_float")) return 0;
    const supported=ctx.getInternalformatParameter(ctx.RENDERBUFFER,ctx.RGBA16F,ctx.SAMPLES);
    return Math.max(0,...Array.from(supported||[]).filter(n=>n<=4));
  },[gl]);
  return samples ? h(EffectComposer,{multisampling:samples},
    h(Bloom,{intensity:.31,luminanceThreshold:.79,luminanceSmoothing:.28,mipmapBlur:true})) : null;
}

function useCourtResolution(){
  const measure=()=>Math.min(2,Math.max(1,Math.min(1920/window.innerWidth,1080/window.innerHeight)));
  const [ratio,setRatio]=useState(measure);
  useEffect(()=>{const resize=()=>setRatio(measure());window.addEventListener("resize",resize);return ()=>window.removeEventListener("resize",resize)},[]);
  return ratio;
}

function Arena({ expressive, voting, judgeArt, judgeActive, display={}, people, wireframe, autoRotate, resetSignal, focusIndex, duel, opening }) {
  const dpr=useCourtResolution()*(display.light?2/3:1);
  const reducedMotion=display.reduced;
  const controlsRef = useRef(null);

  const [ready, setReady] = useState(false);
  return h(React.Fragment, null, !ready && h(TrialGroundsLoadingScreen), h(Canvas, { dpr, shadows: true, camera: { position: ringView, fov: 43, near: 0.005, far: 80 }, gl: { antialias: true, powerPreference: "high-performance", alpha: false }, frameloop: (focusIndex < 0 && reducedMotion && !autoRotate) ? "demand" : "always", onCreated: ({ gl }) => { gl.setClearColor("#070910", 1); } },
    h(React.Suspense, { fallback: null },
      duel ? h(DuelCamera,{reduced:reducedMotion,duel,count:people.length}) : focusIndex >= 0 ? h(SpeakerCamera, { expressive, performer:people[focusIndex], voting, judgeActive, reduced:reducedMotion, key: resetSignal, opening, index: focusIndex, count: Math.max(1,people.length) }) : h(CameraRig, { controlsRef, resetSignal }),
      h(Room, { expressive:expressive&&!opening&&!duel, judgeArt, light:display.light, focusIndex, duel, reducedMotion, people, wireframe, onReady: setReady }),
      focusIndex < 0 && h(OrbitControls, { ref: controlsRef, makeDefault: true, target: ringTarget, enablePan: false, enableZoom:false, minPolarAngle: 0.25, maxPolarAngle: 1.48, dampingFactor: 0.08, enableDamping: true, autoRotate: !!autoRotate && !reducedMotion, autoRotateSpeed: 0.55 }),
      !duel && !display.light && h(CourtEffects))));
}

function App() {
  const display=useDisplay();
  const [user, setUser] = useState(null), [gm, setGm] = useState(false), [campaign, setCampaign] = useState(null), [session, setSession] = useState(null);
  const [choice,setChoice]=useState(null);
  const [panel, setPanel] = useState("");
  const [closeUp, setCloseUp] = useState(true);
  const [watchId, setWatchId] = useState("");
  const [voiceNow,tickVoice]=useState(Date.now);
  const voiceQueue=useRef(Promise.resolve());

  useEffect(() => {
    const escape = e => { if (e.key === "Escape") setPanel(""); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const [autoRotate, setAutoRotate] = useState(true), [wireframe, setWireframe] = useState(false), [resetSignal, setResetSignal] = useState(0);
  const [people, setPeople] = useState([]), [votes, setVotes] = useState([]), [myVote, setMyVote] = useState(null);
  const [loading, setLoading] = useState(true), [error, setCurrentError] = useState(""), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const [notices,setNotices]=useState([]);
  const [seen,setSeen]=useState(0);
  const serial=useRef(0);
  const setError=React.useCallback(text=>{
    setCurrentError(text);
    if(!text)return;
    const item={text,id:++serial.current,time:Date.now(),count:1};
    setNotices(rows=>{
      const last=rows[0];
      if(last?.text===text && item.time-last.time<10000)
        return [{...item,count:last.count+1},...rows.slice(1)];
      return [item,...rows.slice(0,39)];
    });
  },[]);
  useEffect(()=>{setNotices([])},[user?.uid,campaignId,sessionId]);
  const isMaster = !!user && !!campaign && campaign.ownerUid === user.uid && gm;
  const [npcId,setNpcId]=useState("");
  const [presence, setPresence] = useState({}), [spritePack, setSpritePack] = useState({}), [profileDraft, setProfileDraft] = useState({}), [myCards, setMyCards] = useState([]), [baseCardId, setSelectedCardId] = useState(""), [spriteBusy, setSpriteBusy] = useState(false), [spriteNote, setSpriteNote] = useState("");
  // Stand-ins occupy only visual slots. Only real accounts participate in readiness and cast votes.
  const seats=people.slice(0,PLAYER_COUNT);
  const testsEnabled=session?.testsEnabled!==false;
  const ring=testsEnabled ? Array(PLAYER_COUNT).fill(null) : seats;
  if(testsEnabled)seats.forEach((p,i)=>{ring[seatNumber(i,seats.length)]=p});
  const extras=[];
  ring.forEach((person,slot)=>{
    if(person)return;
    const pose=session?.["testPose"+slot];
    ring[slot]={id:"test-seat-"+slot,slot,name:"Boneco teste "+String(slot+1).padStart(2,"0"),
      trialProfile:{expression:EXPRESSIONS.includes(pose)?pose:"idle"}};
    extras.push(ring[slot]);
  });
  const watched=ring.find(p=>p.id===watchId);
  useEffect(()=>{
    if(watchId && !watched)setWatchId("");
  },[watchId,watched?.id]);
  const dummy=isMaster ? extras.find(p=>p.id===npcId) : null;
  const activeNpc=isMaster && npcId && myCards.some(c=>c.id===npcId)
    && people.slice(0,PLAYER_COUNT).some(p=>p.id===npcId && p.ownerUid===user.uid && !p.memorial) ? npcId : "";
  const selectedCardId=activeNpc || baseCardId;
  useEffect(()=>{if(npcId && !activeNpc && !dummy)setNpcId("")},[npcId,activeNpc,dummy?.id]);
  useEffect(()=>{
    if(!session?.judgePulse && !session?.testPulse && !Object.values(presence).some(p=>p.speaking || p.queueAt))return;
    tickVoice(Date.now());
    const timer=setInterval(()=>tickVoice(Date.now()),2000);
    return ()=>clearInterval(timer);
  },[presence,session?.judgePulse,session?.testPulse]);
  const bottom = useRef(null);
  const feeds=useRef(new Map());
  useEffect(()=>()=>{feeds.current.forEach(off=>off());feeds.current.clear()},[user,!!session]);
  const [cast,setCast]=useState(null);
  useEffect(()=>{
    let generation=0;
    const stop=watchAuth(async account=>{
      const index=++generation;
      setUser(null);setSession(null);setCampaign(null);setGm(false);setCast(null);
      setMyCards([]);setSelectedCardId("");setPeople([]);setPresence({});setError("");
      if(!account){
        setLoading(false);
        if(configured && campaignId && sessionId)location.replace("./?trial="+encodeURIComponent(location.search));
        return;
      }
      setLoading(true);
      const gm=await isGM(account.uid);
      if(generation===index){setGm(gm);setUser({uid:account.uid})}
    });
    return ()=>{generation++;stop?.()};
  },[]);
  useEffect(() => {
    if (!user || !campaignId || !sessionId) return;
    let active = true; const unsubs = [];
    setLoading(true); setError("");
    const campaignRef = doc(db, "campaigns", campaignId), sessionRef = doc(db, "campaigns", campaignId, "tribunals", sessionId);
    getDoc(campaignRef).then(snap => {
      if (!active) return;
      if (!snap.exists()) throw new Error("Esta campanha não existe.");
      const data = { id: snap.id, ...snap.data() };
      if (data.ownerUid !== user.uid && !(data.members || []).includes(user.uid)) throw new Error("Sua conta não participa desta campanha.");
      if (data.ownerUid !== user.uid && !data.tribunalEnabled) throw new Error("O Mestre ainda não liberou o Tribunal.");
      setCampaign(data);
      return Promise.all([
        getDoc(sessionRef),
        getDocs(query(collection(db, "pub"), where("camp", "==", campaignId))).then(rows => rows.docs.map(x => ({ id: x.id, ...x.data() }))),
        getDocs(query(collection(db, "cards"), where("ownerUid", "==", user.uid))).then(rows => rows.docs.map(x => ({ id: x.id, ...x.data() })).filter(card => card.character?.camp === campaignId))
      ]);
    }).then(result => {
      if (!active || !result) return;
      const [sessionSnap, cards, ownCards] = result;
      if (!sessionSnap.exists() || sessionSnap.data().deleting) throw new Error("Esta sala do Tribunal não existe mais.");
      setSession({ id: sessionSnap.id, ...sessionSnap.data() }); setPeople(cards); setMyCards(ownCards);
      const packListeners=new Map();
      unsubs.push(()=>packListeners.forEach(off=>off()));
      unsubs.push(onSnapshot(collection(campaignRef,"cast"),rows=>{
        const assigned=new Map(rows.docs.map(row=>[row.id,row.data().pack]));
        const valid=new Set();
        const refresh=()=>setCast(Object.fromEntries([...assigned].filter(([,id])=>valid.has(id))));
        packListeners.forEach(off=>off());packListeners.clear();
        refresh();
        for(const id of new Set(assigned.values())){
          packListeners.set(id,onSnapshot(doc(db,"spritePacks",id),snap=>{
            if(snap.exists())valid.add(id);else valid.delete(id);
            refresh();
          },err=>setError(err.message)));
        }
      },err=>setError(err.message)));
      const requested=params.get("card");
      if(ownCards.some(card=>card.id===requested))setSelectedCardId(requested);
      unsubs.push(onSnapshot(campaignRef, snap => {
        if (!snap.exists()) { setError("Esta campanha não existe mais."); setSession(null); return; }
        const updated = { id: snap.id, ...snap.data() }; setCampaign(updated);
        if (updated.ownerUid !== user.uid && !updated.tribunalEnabled) { setError("O Mestre encerrou o acesso ao Tribunal."); setSession(null); }
      }, err => setError(err.message || "O acesso à campanha foi encerrado.")));
      unsubs.push(onSnapshot(sessionRef, snap => { if (!snap.exists() || snap.data().deleting) { setError("Esta sala foi encerrada ou removida."); setSession(null); return; } setSession({ id: snap.id, ...snap.data() }); }, err => setError(err.message || "O acesso a esta sala foi encerrado.")));
      unsubs.push(onSnapshot(query(collection(db, "pub"), where("camp", "==", campaignId)), rows => setPeople(rows.docs.map(x => ({ id: x.id, ...x.data() })))));
      unsubs.push(onSnapshot(collection(sessionRef, "presence"), rows => {
        const profiles = Object.fromEntries(rows.docs.map(x => [x.id, x.data()])); setPresence(profiles);
        setSelectedCardId(current => {
          if (current) return current;
          const saved = rows.docs.map(x => x.data()).filter(x => x.uid === user.uid && x.characterId && ownCards.some(card => card.id === x.characterId)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
          return saved?.characterId || ownCards[0]?.id || "";
        });
      }, err => setError(err.message || "Não foi possível sincronizar os personagens.")));
      setLoading(false);
    }).catch(err => {
      if (!active) return;
      const permissionDenied = err?.code === "permission-denied" || /permission-denied|insufficient permissions/i.test(err?.message || "");
      setError(permissionDenied
        ? "Sua conta ainda não tem acesso a esta sala. Entre primeiro na campanha usando o link de convite gerado pelo Mestre e confirme que o Tribunal foi liberado para os jogadores."
        : (err.message || "Não foi possível abrir o Tribunal."));
      setLoading(false);
    });
    return () => { active = false; unsubs.forEach(off => off()); };
  }, [user]);
  useEffect(() => {
    if (!user || !session || !cast)return;
    const active=feeds.current;
    const needed=new Set();
    for(const {id,memorial} of people){
      const pack=cast[id];
      const poses=memorial && pack?["dead","idle"]:id===selectedCardId?[...EXPRESSIONS]:["idle",presence[id]?.expression||"idle"];
      if(pack && !memorial)poses.push("interrupt","point");
      for(const pose of new Set(poses)){
        if(!EXPRESSIONS.includes(pose) && !(pose==="interrupt" && pack) && !(pose==="dead" && memorial && pack))continue;
        const key=JSON.stringify([id,pack,pose]);
        needed.add(key);
        if(active.has(key))continue;
        const ref=pack?doc(db,"spritePacks",pack,"frames",pose):
          doc(db,"campaigns",campaignId,"tribunals",sessionId,"sprites",id+"--"+pose);
        active.set(key,onSnapshot(ref,snap=>{
          if(!active.has(key))return;
          setSpritePack(old=>({...old,[id]:{...old[id],[pose]:snap.data()?.dataUrl}}));
        },err=>setError(err.message)));
      }
    }
    for(const [key,off] of active)if(!needed.has(key)){
      off();active.delete(key);
      const [id,,pose]=JSON.parse(key);
      setSpritePack(old=>{
        const next={...old,[id]:{...old[id]}};
        delete next[id][pose];return next;
      });
    }
  },[user,!!session,cast,people,presence,selectedCardId]);
  useEffect(() => {
    if (!user || !session) return;
    const votesRef = collection(db, "campaigns", campaignId, "tribunals", sessionId, "votes");
    const isOwner = campaign?.ownerUid === user.uid && gm;
    if (session.phase === "votacao" && isOwner) getDoc(doc(votesRef,user.uid)).then(s=>setMyVote(s.data()||null)).catch(()=>setMyVote(null));
    if (isOwner || session.phase === "encerrado") return onSnapshot(votesRef, snap => setVotes(snap.docs.map(x => x.data())), err => console.warn("tribunal-votes", err));
    setVotes([]);
    if (session.phase === "votacao") getDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "votes", user.uid)).then(s => setMyVote(s.exists() ? s.data() : null)).catch(() => setMyVote(null));
    else setMyVote(null);
  }, [user, session?.phase, campaign?.ownerUid, gm]);
  useEffect(() => { setSpritePack({}); }, [user?.uid]);
  const colorFor = uid => palette[Math.abs(String(uid || "").split("").reduce((n, c) => n + c.charCodeAt(0), 0)) % palette.length];
  const selectedCard = myCards.find(card => card.id === selectedCardId);
  const spectator=selectedCard
    ? ["Morto","Executado"].includes(selectedCard.extra?.st) || !!people.find(p=>p.id===selectedCard.id)?.memorial
    : !isMaster || myCards.length>0;
  const court=useCourt({spectator,user,campaign,seats:people.slice(0,PLAYER_COUNT),session,campaignId,sessionId,selectedCard,isMaster,setError,busy,setBusy});
  const intro=useOpening(session,court.duel);
  const opening=display.reduced?null:intro;
  useEffect(()=>{
    if(!opening)return;
    setPanel("");setWatchId("");setCloseUp(true);setAutoRotate(false);
    setResetSignal(n=>n+1);
  },[opening]);
  useEffect(()=>{
    if (!user || !session)return;
    const owned=query(collection(db,"cards"),where("ownerUid","==",user.uid));
    return onSnapshot(owned,rows=>{
      const cards=rows.docs.map(row=>({...row.data(),id:row.id})).filter(c=>c.character?.camp===campaignId);
      setMyCards(cards);
      setSelectedCardId(current=>current && !cards.some(c=>c.id===current)?cards[0]?.id||"":current);
    },err=>setError(err.message));
  },[user,!!session]);
  useEffect(()=>{
    setChoice(null);
    setPanel(["votacao","encerrado"].includes(session?.phase)?"vote":"");
    setWatchId("");
  },[session?.phase,court.duel]);
  const selectedCharacter = selectedCard?.character || {};
  const selectedPublicCard = people.find(card => card.id === selectedCardId);
  const myProfile = presence[selectedCardId] || {};
  const myExpression = myProfile.expression || "idle";
  const displayProfile = {
    name: selectedCharacter.name || "Ficha sem nome",
    player: selectedCard?.ownerName || selectedPublicCard?.player || user?.name || "Jogador",
    ultimate: selectedCharacter.ultimate?.name || "",
    color: profileDraft.color ?? myProfile.color ?? colorFor(user?.uid),
  };
  const persistPresence = async (changes = {}) => {
    if (spectator || !user || !selectedCard) return;
    const value = { uid: user.uid, characterId: selectedCard.id, name: String(selectedCharacter.name || "").slice(0, 80), ultimate: String(selectedCharacter.ultimate?.name || "").slice(0, 128), color: displayProfile.color, expression: myExpression, ...(myProfile.characterId ? {} : {speaking:false}), updatedAt: Date.now(), ...changes };
    setPresence(old => ({ ...old, [selectedCard.id]: { ...(old[selectedCard.id] || {}), ...value } }));
    try { await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "presence", selectedCard.id), value, { merge: true }); }
    catch (err) { setError(err.message || "Não foi possível atualizar seu personagem."); }
  };
  const chooseCard = async event => {
    const id = event.target.value, card = myCards.find(item => item.id === id);
    if (!card || !user) return;
    if(isMaster)controlNpc("");
    setSelectedCardId(id); setProfileDraft({});
    if(["Morto","Executado"].includes(card.extra?.st))return;
    const existing = presence[id] || {}, character = card.character || {};
    const value = { uid: user.uid, characterId: id, name: String(character.name || ""), ultimate: String(character.ultimate?.name || ""), color: existing.color || colorFor(user.uid), expression: existing.expression || "idle", speaking: false, updatedAt: Date.now() };
    setPresence(old => ({ ...old, [id]: { ...existing, ...value } }));
    try { await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "presence", id), value, { merge: true }); }
    catch (err) { setError(err.message || "Não foi possível selecionar esta ficha."); }
  };
  useEffect(() => {
    if (spectator || !user || !selectedCard || !selectedCardId) return;
    if (myProfile.characterId === selectedCardId && myProfile.name === displayProfile.name && myProfile.ultimate === displayProfile.ultimate) return;
    persistPresence();
  }, [spectator, user?.uid, selectedCardId, selectedCard, myProfile.characterId, myProfile.name, myProfile.ultimate]);
  const poseDeadline=useRef(0);
  const [poseLocked,setPoseLocked]=useState(false);
  useEffect(()=>{
    if(!poseLocked)return;
    const timer=setTimeout(()=>setPoseLocked(false),Math.ceil(poseDeadline.current-performance.now()));
    return ()=>clearTimeout(timer);
  },[poseLocked]);
  function takePose(){
    if(poseLocked || performance.now()<poseDeadline.current)return false;
    poseDeadline.current=performance.now()+1000;
    setPoseLocked(true);
    return true;
  }
  const changeExpression = expression => {
    if(!EXPRESSIONS.includes(expression) || expression===(dummy?.trialProfile.expression||myExpression) || !takePose())return;
    if(dummy)return judgeUpdate({["testPose"+dummy.slot]:expression,
      testReaction:dummy.id,testReactionAt:serverTimestamp()});
    return persistPresence({expression});
  };
  function writeVoice(fields){
    if(spectator || !selectedCard || !user)return;
    const id=selectedCard.id;
    const ref=doc(db,"campaigns",campaignId,"tribunals",sessionId,"presence",id);
    const patch={uid:user.uid,characterId:id,asNpc:!!activeNpc,name:selectedCharacter.name||"",ultimate:selectedCharacter.ultimate?.name||"",updatedAt:Date.now(),...fields};
    voiceQueue.current=voiceQueue.current.then(()=>setDoc(ref,patch,{merge:true})).catch(()=>setError("Não foi possível sincronizar a fala."));
  }
  const speech = session?.phase==="debate" ? speakerFor(people.slice(0,PLAYER_COUNT).filter(p=>!p.memorial),presence,session,voiceNow) : {};
  const [packs,setPacks]=useState([]);
  const [judgeFrames,setJudgeFrames]=useState({});
  const judgePack=typeof session?.judgePack==="string" && !session.judgePack.includes("/")?session.judgePack:"";
  const judgePose=EXPRESSIONS.includes(session?.judgeExpression)?session.judgeExpression:"idle";
  const masterTalking=!!speech.active && !presence[speech.active]?.asNpc && people.some(p=>p.id===speech.active && p.ownerUid===campaign?.ownerUid);
  const pulse=session?.judgePulse?.toMillis?.() || 0;
  const testPulse=session?.testPulse?.toMillis?.()||0;
  const testVoice=session?.phase==="debate" && !court.duel && testPulse>0 &&
    testPulse>=(session.debateOpenedAt?.toMillis?.()||0) && voiceNow-testPulse<24000 &&
    extras.find(p=>p.id===session.testSpeaker);
  // A silent reaction is a short camera cue only. It never grants voice or a turn.
  const [cutaway,setCutaway]=useState(null);
  const reactionAt=session?.testReactionAt?.toMillis?.();
  const seenCue=useRef();
  useEffect(()=>{
    if(!session)return;
    const previous=seenCue.current;
    seenCue.current=reactionAt||0;
    setCutaway(null);
    if(!reactionAt||!session.testReaction||previous===undefined||previous===reactionAt||
       session.phase!=="debate"||court.duel||speech.active||testVoice)return;
    setCutaway({id:session.testReaction,at:reactionAt});
    const timer=setTimeout(()=>setCutaway(null),2100);
    return ()=>clearTimeout(timer);
  },[!!session,reactionAt,session?.testReaction,session?.phase,court.duel,speech.active,testVoice?.id]);
  const judgeSpeaking=!testVoice && session?.phase==="debate" && !court.duel &&
    (masterTalking || (pulse>=(session.debateOpenedAt?.toMillis?.()||0) && voiceNow-pulse<24000 && pulse>0));
  const judgeActive=!watched && judgeSpeaking;
  // Local camera selection and the last speaker do not grant a speaking turn.
  const turnId=court.duel ? null : testVoice?.id || (judgeSpeaking?"judge":speech.active);
  const pose=testVoice?.trialProfile?.expression || (judgeSpeaking?judgePose:presence[turnId]?.expression || "idle");
  const previousPose=useRef({});
  useEffect(()=>{
    const sound=window.DsrfSound;
    const before=previousPose.current;
    previousPose.current={turnId,pose};
    if(turnId!==before.turnId || pose!==before.pose)sound.stop("pose");
    if(turnId && turnId===before.turnId && before.pose && pose!==before.pose && poseSounds[pose])
      sound.play(poseSounds[pose],"pose");
  },[turnId,pose]);
  const judgeUpdate=patch=>{
    if(!isMaster || (patch.judgeExpression && !takePose()))return;
    return updateDoc(doc(db,"campaigns",campaignId,"tribunals",sessionId),patch)
      .catch(()=>setError("Não foi possível atualizar o personagem."));
  };
  useEffect(()=>{
    if(isMaster)return onSnapshot(collection(db,"spritePacks"),rows=>
      setPacks(rows.docs.map(d=>({id:d.id,name:d.data().name}))),e=>setError(e.message));
  },[isMaster]);
  // Keep the two automatic poses resident while a player watches a manual expression.
  const watchPose=pose=>onSnapshot(doc(db,"spritePacks",judgePack,"frames",pose),snap=>{
    setJudgeFrames(prev=>({...prev,[pose]:snap.data()?.dataUrl}));
  },e=>setError(e.message));
  useEffect(()=>{
    setJudgeFrames({});
    if(!user || !judgePack)return;
    const off=(isMaster?EXPRESSIONS:["idle","talking"]).map(watchPose);
    return ()=>off.forEach(stop=>stop());
  },[user,judgePack,isMaster]);
  useEffect(()=>{
    if(user && judgePack && !isMaster && !["idle","talking"].includes(judgePose))
      return watchPose(judgePose);
  },[user,judgePack,isMaster,judgePose]);
  const judgeArt=(judgeActive && judgePose==="idle" && judgeFrames.talking) ||
    judgeFrames[judgePose] || judgeFrames.idle || "assets/monokuma-seated.png";
  const queued=!!speech.requests?.includes(selectedCardId);
  const myTurn=queued && speech.active===selectedCardId;
  const leaveLine=()=>writeVoice({queueAt:null,queuePulse:null,speaking:false});
  function controlNpc(id){
    if(!isMaster || (id && !extras.some(p=>p.id===id) && !myCards.some(c=>c.id===id)))return;
    if(id!==npcId){
      if(queued || myProfile.speaking)leaveLine();
      setNpcId(id);
      setProfileDraft({});
      setWatchId("");
      setCloseUp(true);
      setMessage("");
    }
    setPanel("");
  }
  const requestTurn=(interrupt=false)=>{
    if(interrupt && (!speech.active || speech.active===selectedCardId))
      return setError("Espere outro jogador começar a falar para interromper.");
    if(!selectedCard)return setError("Selecione uma ficha antes de falar.");
    setError("");setWatchId("");
    writeVoice({queueAt:serverTimestamp(),queuePulse:serverTimestamp(),speaking:false,
      ...(interrupt?{interruptAt:serverTimestamp()}: {})});
  };
  const voiceWriter=useRef();
  voiceWriter.current=writeVoice;
  useEffect(()=>{
    if(!queued || court.duel)return;
    const pulse=setInterval(()=>voiceWriter.current({queuePulse:serverTimestamp()}),8000);
    return ()=>clearInterval(pulse);
  },[queued,selectedCardId,court.duel]);
  const publishVoice = (speaking,heartbeat=false)=>{
    if(dummy){
      voiceQueue.current=voiceQueue.current.then(()=>judgeUpdate({
        testReaction:null,testReactionAt:null,testSpeaker:speaking?dummy.id:null,testPulse:speaking?serverTimestamp():null
      }));
      return;
    }
    if(isMaster && !selectedCard){
      voiceQueue.current=voiceQueue.current.then(()=>judgeUpdate({judgePulse:speaking?serverTimestamp():null}));
      return;
    }
    if(!speaking && myTurn)return leaveLine();
    const patch={speaking};
    if(speaking){
      patch.voicePulse=serverTimestamp();
      if(!heartbeat)patch.speechAt=serverTimestamp();
    } else patch.speechEndedAt=serverTimestamp();
    writeVoice(patch);
  };
  const uploadSprites = async event => {
    const files = Array.from(event.target.files || []); event.target.value = "";
    const selected = files.map(file => ({ file, expression: expressionFromFile(file.name) })).filter(x => x.expression && fileLooksLikeImage(x.file));
    if (!selected.length) { setSpriteNote("Use arquivos com nomes como idle.png, talking.png, point.png ou feliz.png."); return; }
    setSpriteBusy(true); setSpriteNote(""); setError("");
    try {
      for (const { file, expression } of selected.slice(0, EXPRESSIONS.length)) {
        const dataUrl = await toOptimizedSprite(file);
        await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", selectedCardId + "--" + expression), { uid: user.uid, characterId: selectedCardId, expression, dataUrl, updatedAt: Date.now() });
      }
      setSpriteNote(selected.length > EXPRESSIONS.length ? "Limite de expressões atingido." : selected.length + " expressão(ões) sincronizada(s) com a sala.");
    } catch (err) { setError(err.message || "Falha ao enviar os sprites."); }
    finally { setSpriteBusy(false); }
  };
  const removeSprite = async expression => {
    try { await deleteDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", selectedCardId + "--" + expression)); setSpriteNote(EXPRESSION_LABELS[expression] + " removida. O personagem usará o boneco de teste."); }
    catch (err) { setError(err.message || "Não foi possível remover o sprite."); }
  };
  useEffect(() => { if (panel === "activity") bottom.current?.scrollIntoView({ block: "end" }); }, [session?.messages?.length, panel]);
  const chatLock=useRef(false);
  const [chatBusy,setChatBusy]=useState(false),[chatError,setChatError]=useState("");
  const send = async event => {
    event?.preventDefault();
    const body=message.trim();
    if(dummy || spectator || !body || session?.phase!=="debate" || chatLock.current)return;
    if(session.messages?.length>=300)return setChatError("O histórico desta sala atingiu 300 mensagens.");
    chatLock.current=true;
    setChatBusy(true);
    setChatError("");
    const post={uid:user.uid,text:body.slice(0,500),createdAt:Date.now(),channel:"chat"};
    if(court.duel && selectedCard && ![court.stage.actor,court.stage.target].includes(selectedCard.id)){
      post.duel=court.stage.at.toMillis();
      if(court.choice==="left" || court.choice==="right")post.side=court.choice;
    }
    if(selectedCard)post.characterId=selectedCard.id;
    try{
      await updateDoc(doc(db,"campaigns",campaignId,"tribunals",sessionId),{messages:arrayUnion(post)});
      setMessage(current=>current===message?"":current);
    }catch(err){
      setChatError("Falha no envio. Tente novamente.");
      setError(err.message || "Falha ao enviar mensagem.");
    }finally{
      setTimeout(()=>{chatLock.current=false;setChatBusy(false)},Math.max(0,1000-(Date.now()-post.createdAt)));
    }
  };
  const setPhase = court.phase;
  const setCurrentSpeaker = async uid => {
    if (!isMaster || busy) return;
    setBusy(true); setError("");
    try { await updateDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId), { currentSpeakerId: uid, speakerSetAt:serverTimestamp(), updatedAt: Date.now() }); }
    catch (err) { setError(err.message || "Falha ao atualizar a fala em pauta."); } finally { setBusy(false); }
  };
  const castVote = async suspectId => {
    if (spectator || !selectedCard || !user || !session || session.phase !== "votacao" || busy) return;
    setBusy(true); setError("");
    try { const ballot = { uid: user.uid, characterId:selectedCardId, suspectId, createdAt: Date.now() }; await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "votes", user.uid), ballot); setMyVote(ballot); }
    catch (err) { setError(err.message || "Falha ao registrar voto."); } finally { setBusy(false); }
  };
  const voteStart=court.stage?.voteStart?.toMillis()||0;
  const counts = useMemo(() => votes.filter(v=>v.createdAt>=voteStart).reduce((out, vote) => ({ ...out, [vote.suspectId]: (out[vote.suspectId] || 0) + 1 }), {}), [votes,voteStart]);
  const backUrl = campaignId ? "./?v=20261212-7#campanha-" + encodeURIComponent(campaignId) : "./";
  if (!configured) return h("main", { className: "trial-gate" }, h("h1", null, "Tribunal indisponível"), h("p", null, "A configuração do Firebase não foi carregada."));
  if (loading) return h("main", { className: "trial-gate" }, h("div", { className: "trial-loader" }), h("p", null, "Preparando a sala do Tribunal…"));
  if (!user) return h("main",{className:"trial-gate"},h("a",{href:backUrl},"Voltar às fichas"));
  if (!campaignId || !sessionId) return h("main", { className: "trial-gate" }, h("h1", null, "Sala não selecionada"), h("p", null, "Abra o Tribunal a partir da campanha ou da ficha do jogador."), h("a", { className: "trial-button bright", href: backUrl }, "Voltar ao sistema de fichas"));
  if (error && (!campaign || !session)) return h("main", { className: "trial-gate" }, h("h1", null, "Acesso ao Tribunal"), h("p", { className: "trial-error" }, error), h("a", { className: "trial-button", href: backUrl }, "Voltar à campanha"));
  const voting=panel==="vote" && ring.length>0;
  const savedVote=myVote?.createdAt>=voteStart?myVote:null;
  const leader=session.phase==="encerrado" && ring.length
    ? ring.reduce((a,b)=>(counts[b.id]||0)>(counts[a.id]||0)?b:a):null;
  const candidate=ring.find(p=>p.id===choice) || leader || ring.find(p=>p.id===savedVote?.suspectId) || ring[0];
  const pair = court.duel ? [court.stage.actor,court.stage.target].map(id=>ring.findIndex(p=>p.id===id && seats.includes(p))) : [];
  const leftVotes=court.duel?court.count("left"):0, rightVotes=court.duel?court.count("right"):0;
  const duelView = pair.length && pair.every(i=>i>=0) ? {indices:pair,split:.5+.15*(leftVotes-rightVotes)/Math.max(1,leftVotes+rightVotes)} : null;
  const latest = session?.messages?.findLast(m=>!m.channel);
  const last = latest && Date.now()-latest.createdAt<15000 && latest.createdAt>=(court.stage?.start?.toMillis()||0) ? latest : null;
  const turn = session?.currentSpeakerId ?? session?.currentSpeakerUid;
  const hasSprite = p => !!(spritePack[p.id]?.idle || spritePack[p.id]?.[presence[p.id]?.expression]);
  const preferred = session.phase==="debate" ? seats.find(p=>!p.memorial) : seats.find(p => p.id === selectedCardId && hasSprite(p)) || seats.find(hasSprite);
  const speaker=speech;
  const focus = voting ? seats.indexOf(candidate) : [watchId, speaker.id, turn, last?.characterId, last?.uid, preferred?.id, selectedCardId]
    .filter(Boolean).map(id => {
      const exact = seats.findIndex(p => p.id === id && (!p.memorial || watchId===id));
      return exact >= 0 ? exact : seats.findIndex(p => !p.memorial && p.ownerUid === id);
    }).find(i => i >= 0) ?? 0;
  const focusedDummy=!voting && !court.duel && (watched
    ? extras.find(p=>p===watched)
    : session.phase==="debate" && (testVoice || (!speaker.active && !judgeActive && extras.find(p=>p.id===cutaway?.id))));
  const cameraSeat=voting?ring.indexOf(candidate):focusedDummy?focusedDummy.slot:Math.max(0,ring.indexOf(seats[focus]));
  return h("main", { className: "tribunal-app", "data-still":display.reduced },
    h("div", { className: "trial-layout" },
      h("section", { className: "trial-arena" },
        h(SceneErrorBoundary, null,
          h(Arena, { expressive:session.phase==="debate", voting, judgeArt, judgeActive, display, opening, duel:duelView, people: (court.duel&&!duelView?[]:ring).map(p => { if(extras.includes(p))return p.id===cutaway?.id?{...p,cue:cutaway.at}:p; const ownerUid = p.ownerUid || p.id, trialProfile = presence[p.id]?.characterId === p.id ? presence[p.id] : {}; return { ...p, ownerUid, name: trialProfile.name || p.name || p.player || "Estudante", trialProfile: {...trialProfile,speaking:speaker.active===p.id}, spritePack: spritePack[p.id] || {} }; }), wireframe, autoRotate, resetSignal, focusIndex: court.duel?0:(judgeActive||ring.length && (voting||opening||closeUp)) ? cameraSeat : -1 })),
        h(TrialHUD, { npcId:dummy?.id||activeNpc,ring,testsEnabled,extras,dummy,focusedDummy,poseLocked,controlNpc,candidate,setChoice,spectator, judgeActive, judgeArt, judgeFrames, judgeUpdate, packs, judgePose, display, publishVoice,interrupt:()=>requestTurn(true),
          canTransmit:dummy || !selectedCard
            ? isMaster && !speech.active && !turn
            : myTurn || (!speech.active && turn===selectedCardId),
          line:{queued,toggle:queued?leaveLine:()=>requestTurn(),label:myTurn?"Encerrar fala":queued?"Sair da fila · "+(speech.waiting.indexOf(selectedCardId)+1)+"º":"Entrar na fila"},
          voiceTurn:speaker.turn,activeVoice:testVoice?.id||speaker.active,opening, saveArt: async file=>{
            if(!isMaster)return;
            const preparationArt=file?await toOptimizedSprite(file,1920,1080):"";
            await updateDoc(doc(db,"campaigns",campaignId,"tribunals",sessionId),{preparationArt});
          }, duelView, court, uid:user.uid, counts, myVote:savedVote, castVote, busy, chatBusy, chatError, send, message, setMessage,
          interruptPortrait:id=>spritePack[id]?.interrupt||spritePack[id]?.point||spritePack[id]?.idle||playerSprite(null,"point"),
          portrait:p=>playerSprite(spritePack[p.id],p.memorial?"dead":presence[p.id]?.expression), seats, focus, presence, session, phase: phaseName(session?.phase), backUrl, selectedCard, myExpression,
          expressions: EXPRESSIONS, labels: EXPRESSION_LABELS, changeExpression, panel, setPanel, isMaster, error, notices, seen, setSeen, clearNotices:()=>setNotices([]),
          watchId, setWatchId, closeUp, setCloseUp, autoRotate, setAutoRotate, wireframe, setWireframe,
          reset: () => setResetSignal(n => n + 1), sprites: spritePack[selectedCardId], sessionId, campaignId }),
      ),
      h("aside", { className: "trial-side", "data-panel": panel, hidden: !isMaster || !["profile","activity","master"].includes(panel) },
        h("button", { className: "hud-close", onClick: () => setPanel(""), "aria-label": "Fechar" }, "×"),
        h("div", { className: "trial-room-head" }, h("span", { className: "trial-kicker" }, "SESSÃO AO VIVO"), h("h1", null, session?.title || "Tribunal"), h("p", null, campaign?.name || "")),
        h("section", { className: "trial-character-controls" },
        h("div", { className: "trial-section-head" }, h("h2", null, "Sua ficha no Tribunal"), h("span", null, selectedCard && spritePack[selectedCardId]?.[myExpression] ? "EXPRESSÃO ATIVA" : "BONECO TESTE")),
          h("div", { className: "trial-profile-fields" },
            h("label", { className: "trial-card-select" }, "Ficha ativa", h("select", { value: selectedCardId, onChange: chooseCard, disabled: !myCards.length }, myCards.length ? myCards.map(card => h("option", { key: card.id, value: card.id }, (card.ownerName || "Jogador") + " · " + (card.character?.name || "Ficha sem nome"))) : h("option", { value: "" }, "Nenhuma ficha nesta campanha"))),
            h("label", null, "Personagem", h("input", { value: displayProfile.name, readOnly: true, title: "Nome lido da ficha" })),
            h("label", null, "Ultimate", h("input", { value: displayProfile.ultimate || "—", readOnly: true, title: "Ultimate lido da ficha" })),
            h("label", { className: "trial-player-field" }, "Jogador", h("input", { value: displayProfile.player, readOnly: true, title: "Nome da conta que criou a ficha" })),
            h("label", { className: "trial-color-field" }, "Cor", h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(displayProfile.color) ? displayProfile.color : "#32d4d7", onChange: e => setProfileDraft(old => ({ ...old, color: e.target.value })) })),
          ),
          h("div", { className: "trial-expression-grid", "aria-label": "Expressão do personagem" }, ...EXPRESSIONS.map(expression => h("button", { key: expression, type: "button", disabled: poseLocked || !selectedCard, className: "trial-expression" + (myExpression === expression ? " active" : "") + (spritePack[selectedCardId]?.[expression] ? " has-sprite" : ""), onClick: () => changeExpression(expression), title: spritePack[selectedCardId]?.[expression] ? "Sprite personalizado" : "Usar boneco de teste" }, h("span", null, EXPRESSION_LABELS[expression]), h("small", null, spritePack[selectedCardId]?.[expression] ? "●" : "○")))),
          h("div", { className: "trial-sprite-actions" },
          !cast?.[selectedCardId] && h("label", { className: "trial-upload-button" }, spriteBusy ? "Otimizando sprites…" : "Enviar pasta de expressões", h("input", { type: "file", accept: "image/*", multiple: true, ref: input => { if (input) input.webkitdirectory = true; }, disabled: spriteBusy || !selectedCard, onChange: uploadSprites, "aria-label": "Selecionar pasta de expressões" })),
            h("button", { type: "button", className: "trial-save-profile", disabled: !selectedCard, onClick: () => persistPresence() }, "Salvar perfil"),
          ),
          !myCards.length && h("p", { className: "trial-hint" }, "Esta conta ainda não tem uma ficha própria nesta campanha. Entre em uma ficha ou crie uma para aparecer como personagem no cenário."),
          h("p", { className: "trial-hint" }, cast?.[selectedCardId]?"Pacote de sprites definido pelo Mestre da campanha.":"Nomeie as imagens com a expressão correspondente, como parado.png ou feliz.png."),
          spriteNote && h("p", { className: "trial-hint trial-sprite-note" }, spriteNote),
          !cast?.[selectedCardId] && spritePack[selectedCardId]?.[myExpression] && h("button", { className: "trial-remove-sprite", type: "button", onClick: () => removeSprite(myExpression) }, "Remover sprite “" + EXPRESSION_LABELS[myExpression] + "”"),
        ),
        isMaster && h("section", { className: "trial-host-controls" }, h("button",{className:"master-back",onClick:()=>setPanel("settings")},"‹ Menu do mestre"),h("h2",null,"Etapas e fala"),
          h("label", { className: "trial-turn-field" }, "FALA EM PAUTA", h("select", { value: session?.currentSpeakerId || session?.currentSpeakerUid || "", disabled: busy, onChange: e => setCurrentSpeaker(e.target.value) }, h("option", { value: "" }, "Sem turno fixo"), ...people.filter(p=>!p.memorial).map(p => h("option", { key: p.id, value: p.id }, p.name || p.player || "Estudante")))),
          h("div",{className:"control-summary"},
            h("span",null,phaseName(session.phase)),h("span",null,court.readyCount+" / "+court.roster.length+" prontos")),
          h("div", { className: "trial-phase-actions" },
            h("button",{disabled:busy,onClick:()=>setPhase("preparacao")},"Preparação"),
            court.duel && h("button",{disabled:busy,onClick:court.finish},"Finalizar duelo"),
            h("button", { disabled: busy || !court.canStart, title:court.canStart?"Iniciar debate":"Todos devem confirmar na preparação", className: session?.phase === "debate" ? "selected" : "", onClick: () => setPhase("debate") }, "Abrir debate"),
            h("button", { disabled: busy, className: session?.phase === "votacao" ? "selected" : "", onClick: () => setPhase("votacao") }, "Abrir votação"),
            h("button", { disabled: busy, className: session?.phase === "encerrado" ? "selected" : "", onClick: () => setPhase("encerrado") }, "Encerrar"),
          ),h("div",{className:"control-links"},...[["npcs","NPCs"],["judge","Monokuma"],["camera","Câmera"]].map(([id,name])=>h("button",{key:id,onClick:()=>setPanel(id)},name)))),
        h("section", { className: "trial-activity" }, h("div", { className: "trial-section-head" }, h("h2", null, session?.phase === "votacao" ? "Votação" : session?.phase === "encerrado" ? "Resultado" : "Debate"), h("span", null, String(session?.messages?.filter(m=>!m.duel).length || 0) + " mensagens")),
          h("div", { className: "trial-messages" }, ...(session?.messages || []).filter(m=>!m.duel).slice(-80).map((item, i) => {
            const person = people.find(p => item.characterId ? p.id === item.characterId : (p.ownerUid || p.id) === item.uid);
            return h("article", { className: "trial-message", key: item.createdAt + "-" + i, style: { "--message-accent": colorFor(item.uid) } },
              h("b", null, person?.name || person?.player || "Participante"),
              h("p", null, item.text),
              h("time", null, new Date(item.createdAt || Date.now()).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })));
          }), h("div", { ref: bottom })),
          !spectator && session?.phase === "debate" && h("form", { className: "trial-compose", onSubmit: send }, h("textarea", { maxLength: 500, value: message, onChange: e => setMessage(e.target.value), placeholder: "Escreva seu argumento…", "aria-label": "Argumento do debate" }), h("button", { disabled: busy || !message.trim() }, busy ? "Enviando…" : "Enviar")),
          !spectator && session?.phase === "votacao" && h("div", { className: "trial-ballot" }, h("h3", null, "Quem você considera culpado?"), ...ring.map(p => {
            const id = p.id, voted = myVote?.suspectId === id;
            return h("button", { key: id, className: "trial-candidate" + (voted ? " voted" : ""), disabled: busy, onClick: () => castVote(id) }, h("span", null, h("b", null, p.name || p.player), h("small", null, p.player || "Estudante")), h("strong", null, voted ? "SEU VOTO" : "VOTAR"));
          })),
          (session?.phase === "encerrado" || isMaster) && h("div", { className: "trial-results" }, h("h3", null, session?.phase === "encerrado" ? "Votação encerrada" : "Votos recebidos"), ...(ring.map(p => ({ p, n: counts[p.id] || 0 })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).map(({ p, n }) => h("div", { key: p.id }, h("span", null, p.name || p.player), h("b", null, n + " voto(s)")))), votes.length === 0 && h("p", null, session?.phase === "encerrado" ? "Nenhum voto registrado." : "Os votos dos jogadores ficam ocultos durante a votação.")),
        error && h("p", { className: "trial-error" }, error),
        h("footer", { className: "trial-foot" }, h("span", null, "SALA PROTEGIDA PELA CAMPANHA"), h("a",{href:backUrl},"Voltar à campanha")),
      ),
    ),
    ),
  );
}

const root = createRoot(document.getElementById("tribunal-root"));
root.render(h(App));
