import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const h = React.createElement;
const tau = 2 * Math.PI;
// Original OBJ has eight paired sconce planes, slightly offset from the axes.
const sconces = Array.from({length:8}, (_, i) => {
  const angle = i * tau / 8 + .017;
  return [6.4 * Math.sin(angle), 1.71, 6.4 * Math.cos(angle)];
});

export function finishMaterial(mat) {
  if (mat.name === "Material__32") {
    mat.emissiveMap = mat.map;
    mat.emissive.setRGB(1.8, .85, .35);
  }
  if (["Material__36", "Material__37", "Material__38", "Material__40"].includes(mat.name)) {
    mat.specular.setRGB(.62, .31, .074);
    mat.shininess = 26;
    mat.color.setScalar(.54);
  }
  if (mat.name === "Material__33") {
    mat.specular.setRGB(.09, .075, .085);
    mat.shininess = 18;
  }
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
    h("pointLight",{position:[0,1.63,1.08],color:"#ffba66",intensity:6,distance:2.65}),
    h("sprite",{position:[0,1.04,1.94],scale:[1.8,2.45,1],renderOrder:-2,raycast:ignorePointer},
      h("spriteMaterial",{...additive,map:glow,color:"#ff7535",opacity:.17})));
}

export function CourtLights({seats, still, wireframe}) {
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
    h("hemisphereLight",{color:"#c5d7ff",groundColor:"#633044",intensity:1.12}),
    h("directionalLight",{position:[-3,8,4],intensity:1.55,color:"#ffdeaf",castShadow:true,
      "shadow-camera-left":-5,"shadow-camera-right":5,"shadow-camera-top":5,"shadow-camera-bottom":-5,
      "shadow-camera-far":19,"shadow-normalBias":.008,"shadow-mapSize-width":1024,"shadow-mapSize-height":1024}),
    h("pointLight",{position:[0,3.45,0],color:"#ffe6c4",intensity:26,distance:5.5}),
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
