import { classrooms, roomShader, facingFacultyDoor } from "./academy-rooms.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// A second collision island on the same board keeps saved 1F poses unchanged.
const offset = 1900;
const uv = ([x, y]) => [(x + offset - 909) / 1708, (y - 630.5) / 1708];
let files;
function load() {
  const path = new URL("../assets/school/2F", import.meta.url);
  return (files ??= Promise.all([
    new GLTFLoader().loadAsync(path + ".glb?v=faculty1"),
    fetch(path + ".json?v=faculty1").then((r) => r.json()),
  ]).catch((e) => {
    files = null;
    throw e;
  }));
}
function lighting({ lights, walls }) {
  const c = document.createElement("canvas");
  c.width = 1800;
  c.height = 1150;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#514763";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, z] of lights) {
    const r = z > 90 ? 115 : 79;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(
      0,
      z === 47
        ? "#e07724"
        : x < 670
          ? "#ac8859"
          : y > 875
            ? "#5598b0"
            : "#919eaa",
    );
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = "source-over";
  for (const width of [20, 10, 5]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = "#14091c36";
    ctx.beginPath();
    for (const [a, b] of walls) {
      ctx.moveTo(...a);
      ctx.lineTo(...b);
    }
    ctx.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.flipY = false;
  return map;
}
export function academy(actions, invalidate, warp, notify) {
  let retryAfter = 0;
  let updateRooms,
    model,
    layout,
    root,
    previous,
    barriers,
    entries,
    atlas,
    loading = false;
  const p = new T.Vector3(),
    dir = new T.Vector3(),
    clock = { value: 0 },
    glitch = { value: 0 };
  function install(target) {
    root = target;
    const sign = document.createElement("canvas");
    sign.width = 512;
    sign.height = 84;
    const ctx = sign.getContext("2d");
    ctx.fillStyle = "#151224";
    ctx.fillRect(0, 0, 512, 84);
    ctx.font = "bold 44px Arial";
    ctx.fillStyle = "#ffca66";
    ctx.textAlign = "center";
    ctx.fillText("ALA ACADÊMICA", 256, 62);
    const plate = new T.Mesh(
      new T.PlaneGeometry(2, 0.345),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(sign) }),
    );
    plate.position.set((1200 - 909) * 0.04, 4.8, (669 - 630.5) * 0.04);
    root.add(plate);
  }
  function prepare() {
    if (loading || model || performance.now() < retryAfter) return;
    loading = true;
    load()
      .then(([asset, data]) => {
        layout = data;
        atlas = lighting(data);
        barriers = data.walls.map((line) => line.map(uv));
        model = asset.scene.clone();
        model.position.x = offset * 0.04;
        const materials = new Map();
        const roomUniforms = {
          staff: { value: new T.Vector2() },
          shadesA: { value: new T.Vector4(0, 0, 0, 0) },
          shadesB: { value: new T.Vector4(0, 0, 0, 0) },
        };
        updateRooms = classrooms(model, roomUniforms, actions, invalidate);
        model.traverse((o) => {
          if (!o.isMesh) return;
          const map = o.material.map;
          if (!materials.has(map)) {
            map.anisotropy = 4;
            materials.set(
              map,
              new T.ShaderMaterial({
                side: T.DoubleSide,
                vertexColors: true,
                uniforms: {
                  ...roomUniforms,
                  brushed: { value: o.material.name.includes("141_19") },
                  surface: { value: map },
                  lighting: { value: atlas },
                  inv: { value: model.matrixWorld.clone() },
                  clock,
                  glitch,
                },
                vertexShader: `uniform mat4 inv; varying vec2 tc; varying vec3 tint,pos;
           void main(){vec4 q=modelMatrix*vec4(position,1.);vec3 v=(inv*q).xyz;
           pos=vec3(v.x*25.+909.,v.z*25.+630.5,v.y*25.);
           tint=color.rgb;tc=uv;gl_Position=projectionMatrix*viewMatrix*q;}`,
                fragmentShader: `uniform bool brushed;uniform sampler2D surface,lighting;uniform float clock,glitch;
           varying vec2 tc;varying vec3 tint,pos;
           ${roomShader}
           void main(){
           vec2 cleanUV=brushed?.055+.89*abs(fract(tc*.5)*2.-1.):tc;
           vec3 albedo=texture2D(surface,cleanUV).rgb*tint;
           vec3 l=texture2D(lighting,pos.xy/vec2(1800.,1150.)).rgb;
           float edge=smoothstep(0.,20.,pos.z);
           vec3 lit=albedo*(.34+1.2*l*l)*mix(.88,1.13,edge);
           if(pos.z>80. && tint.r>.98 && tint.g>.98 && tint.b>.98)lit*=vec3(.48,.47,.56);
           else if(pos.z>70. && tint.r>.8 && tint.g>.8)lit+=vec3(.83,.9,1.);
           if(pos.z>27. && pos.z<61. && tint.r>.92 && tint.g>.5 && tint.b<.35)lit+=vec3(.36,.17,.04);
           if(tint.b>.75 && tint.g>.6 && tint.r<.6)lit=mix(tint,vec3(.38,.7,1.),.27);
           if(pos.x>1098. && pos.x<1582. && pos.y>910. && pos.y<1075. && pos.z<1.){
             float wave=sin(pos.y*.6+sin(pos.x*.14+clock))+cos(pos.x*.22+sin(pos.y*.17+clock));
             lit+=vec3(.015,.19,.26)*(.5+.6*pow(abs(wave)*.5,6.));
           }
           if(pos.x>1055. && pos.x<1745. && pos.y>160. && pos.y<580.) lit=aula(lit,albedo,pos,tint,clock);
           else if(pos.x>750. && pos.x<1055. && pos.y>160. && pos.y<463. && pos.y<pos.x-403.) lit=facultyLight(pos,tint,lit,albedo,clock);
           lit*=mix(vec3(1.),vec3(1.26,.38,.52),glitch);
           gl_FragColor=vec4(lit,1.);
           #include <colorspace_fragment>
           }`,
              }),
            );
          }
          o.material = materials.get(map);
          o.raycast = () => {};
        });
        entries = data.doors.map(([x, y, r, w], i) => {
          const axis = [Math.cos(r), Math.sin(r)];
          const ends = [-1, 1].map((k) =>
            uv([x + (k * axis[0] * w) / 2, y + (k * axis[1] * w) / 2]),
          );
          const leaves = ["L", "R"].map((s) =>
            model.getObjectByName("Slide" + String(i).padStart(2, "0") + s),
          );
          return {
            x,
            y,
            w,
            axis,
            ends,
            leaves,
            id: "door" + (47 + i),
            amount: 0,
          };
        });
        model.userData.materials = [...materials.values()];
        invalidate();
      })
      .catch((e) => {
        console.error(e);
        model = null;
        retryAfter = performance.now() + 15000;
        notify("Falha ao carregar o segundo andar.");
      })
      .finally(() => (loading = false));
  }
  function frame(camera, inverse, time, reduced, level) {
    if (!root) return;
    p.copy(camera.position).applyMatrix4(inverse);
    const x = p.x * 25 + 909,
      y = p.z * 25 + 630.5,
      up = x > offset,
      inside = camera.isPerspectiveCamera;
    const landing = Math.abs(x - 1200) < 39 && y < 711 && y > 662;
    if (up || landing || Math.hypot(x - 1260, y - 680) < 180 || !inside)
      prepare();
    function go(ascend) {
      const pt = new T.Vector3(
        ((ascend ? offset + 1290 : 1200) - 909) * 0.04,
        0,
        ((ascend ? 793 : 688) - 630.5) * 0.04,
      ).applyMatrix4(root.matrixWorld);
      dir.set(0, 0, ascend ? -1 : 1).transformDirection(root.matrixWorld);
      const spot = new T.Vector3(
        ((ascend ? offset + 1324 : 1177) - 909) * 0.04,
        0,
        ((ascend ? 804 : 689) - 630.5) * 0.04,
      ).applyMatrix4(root.matrixWorld);
      warp(pt, Math.atan2(dir.x, -dir.z), spot);
    }
    const climb =
      inside && landing
        ? [
            {
              id: "up2",
              label: model ? "Subir ao 2º andar" : "Carregando 2º andar…",
              run: () => model && go(true),
            },
          ]
        : undefined;
    if (!model) return climb;
    if (model.parent !== root) root.add(model);
    model.visible = up || !inside;
    model.updateWorldMatrix(true, false);
    for (const mat of model.userData.materials)
      mat.uniforms.inv.value.copy(model.matrixWorld).invert();
    actions.closed.push(...barriers);
    const dt =
      previous === undefined || reduced
        ? 1
        : Math.min(1, (time - previous) / 480);
    previous = time;
    clock.value = reduced ? 0 : time * 0.001;
    glitch.value = level / 100;
    if (!inside || up)
      model.traverse((o) => {
        if (o.name.startsWith("Roof_")) o.visible = inside;
      });
    camera.getWorldDirection(dir).transformDirection(inverse);
    const u = x - offset;
    let options = [];
    for (const d of entries) {
      const on = !!actions.values[d.id],
        target = Number(on);
      d.amount +=
        Math.sign(target - d.amount) *
        Math.min(dt, Math.abs(target - d.amount));
      if (d.amount !== target) invalidate();
      d.leaves.forEach((o, i) => {
        const v = (i ? 1 : -1) * d.amount * d.w * 0.02;
        o.position.set(v * d.axis[0], 0, v * d.axis[1]);
      });
      if (!on || d.amount < 0.8) actions.closed.push(d.ends);
      const distance = Math.hypot(u - d.x, y - d.y);
      // Avoid offering the faculty door while looking at the intercom or into the room.
      if (d.id === "door50" && !facingFacultyDoor(d, u, y, dir)) continue;
      if (distance < 48)
        options.push({
          id: d.id,
          on,
          label: on ? "Fechar porta" : "Abrir porta",
        });
    }
    updateRooms(u, y, dt, time, reduced, options, dir);
    if (inside && up) {
      if (Math.hypot(u - 1290, y - 859) < 47)
        options = [
          { id: "down1", label: "Descer ao 1º andar", run: () => go(false) },
        ];
      if (Math.hypot(u - 670, y - 977) < 72)
        options = [
          {
            id: "locked3",
            label: "3º andar · Bloqueado",
            run: () => notify("O terceiro andar está bloqueado."),
          },
        ];
      return options;
    }
    return climb;
  }
  return {
    install,
    frame,
    reset() {
      root = null;
      model?.removeFromParent();
    },
  };
}
