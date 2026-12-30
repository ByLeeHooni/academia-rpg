// Each classroom faces north. Local X runs from its outside wall to the bookcase.
export function classrooms(model, uniforms, actions, invalidate) {
  const rooms = [0, 1].map((i) => {
    const side = i ? -1 : 1,
      x = 1227.5 + 345 * i;
    const name = i ? "B" : "A";
    const camera = model.getObjectByName("Sala2" + name + "_camera");
    const base = camera.rotation.y;
    const cloth = [0, 1, 2].map((j) =>
      ["L", "R"].map((k, n) => ({
        mesh: model.getObjectByName("Drape" + i + j + k),
        anchor: (257 + 117 * j + (n ? -53 : 53) * side - 630.5) * 0.04,
      })),
    );
    const screen = model.getObjectByName("Broadcast" + name);
    return {
      x,
      side,
      camera,
      base,
      screen,
      cloth,
      shades: uniforms["shades" + name].value,
    };
  });
  let first = true;
  return (u, y, dt, time, reduced, options, dir) => {
    const approach = (v, target, step) => {
      if (first || reduced || Math.abs(v - target) <= step) return target;
      invalidate();
      return v + Math.sign(target - v) * step;
    };
    rooms.forEach(({ x, side, camera, base, screen, cloth, shades }, i) => {
      const dx = (u - x) * side;
      const inside = dx > -172.5 && dx < 172.5 && y > 160 && y < 579;
      const aiming = (x0, y0, range) => {
        const vx = x0 - dx,
          vy = y0 - y,
          d = Math.hypot(vx, vy);
        return (
          d < range && (d < 7 || vx * dir.x * side + vy * dir.z > d * 0.38)
        );
      };
      const use = (id, near, off, on) => {
        const active = !!actions.values[id];
        if (inside && near)
          options.unshift({ id, on: active, label: active ? on : off });
        return Number(active);
      };
      const lamp = use(
        "aulaLuz" + i,
        Math.abs(dx) > 126 && aiming(Math.sign(dx) * 137, 576, 26),
        "Apagar luz",
        "Acender luz",
      );
      shades.w = approach(shades.w, lamp, dt * 2);
      screen.visible = !!use(
        "aulaTV" + i,
        aiming(-138, 195, 49),
        "Ligar TV",
        "Desligar TV",
      );
      camera.rotation.y =
        base + (reduced ? 0 : Math.sin(time * 0.00048 + i * 2) * 0.42);
      cloth.forEach((pair, j) => {
        const close = use(
          "cortina" + (i * 3 + j),
          dx < -113 &&
            Math.abs(y - 257 - 117 * j) < 55 &&
            aiming(-165, 257 + 117 * j, 70) &&
            !(j === 0 && y < 239 && dir.z < -0.24),
          "Fechar cortina",
          "Abrir cortina",
        );
        const amount = approach(shades.getComponent(j), close, dt * 0.56);
        shades.setComponent(j, amount);
        const span = 0.276 + 0.724 * amount * amount * (3 - 2 * amount);
        for (const { mesh, anchor } of pair) {
          mesh.scale.z = span;
          mesh.position.z = anchor * (1 - span);
        }
      });
    });
    first = false;
  };
}

export const roomShader = `
// Window projections, contact shadows and material response in floor-plan space.
uniform vec4 shadesA,shadesB;
float band(float x,float width,float feather){
 return 1.-smoothstep(width,width+feather,abs(x));
}
float hash2(vec2 p){
 return fract(52.982*fract(dot(floor(p),vec2(.06711,.005837))));
}
vec3 aula(vec3 lit,vec3 albedo,vec3 pos,vec3 tint,float clock) {
 bool b=pos.x>1400.;
 vec4 curtains=b?shadesB:shadesA;
 float side=b?-1.:1.;
 vec3 q=vec3(172.5+(pos.x-(b?1572.5:1227.5))*side,pos.yz);
 float j=clamp(floor((q.y-198.5)/117.),0.,2.);
 float win=q.y-257.-j*117.;
 float light=1.-curtains.w;
 vec3 sun=b?vec3(1.45,.84,.53):vec3(1.14,1.34,1.63);
 // Three casements share the same horizon.
 if(q.x>3.48 && q.x<4.05 && abs(win)<50. && q.z>22.9 && q.z<66.1 && tint.b>.48){
    float h=q.z-38.;
    float cloud=sin(.052*q.y+.41*h)+cos(q.y*.16+.75*h)+sin(q.y*.073-.34*h);
    vec3 sky=mix(vec3(1.07,1.16,1.2),b?vec3(.56,.58,.84):vec3(.29,.59,1.15),smoothstep(0.,29.,h));
    vec3 field=mix(vec3(.2,.47,.047),vec3(.63,.92,.235),smoothstep(-17.,0.,h));
    return h<0.?field+hash2(q.yz*9.)*.048:sky+.3*smoothstep(1.,2.35,cloud);
 }
 if(q.x>7. && q.x<13. && abs(win)<55. && q.z>5. && q.z<68.) {
    lit*=1.+.1*sin(q.z*19.)+.055*sin(q.y*12.);
    lit*=1.24;
 }
 float lift=exp(-q.x/114.);
 float daylight=lift*(1.-.84*curtains[int(j)])*band(win,38.,26.);
 float reachY=q.y-(q.x-4.)*.46;
 float wIndex=clamp(floor((reachY-198.5)/117.),0.,2.);
 float through=reachY-257.-117.*wIndex;
 float open=1.-curtains[int(wIndex)];
 float rayZ=q.z+q.x*.388;
 float shaft=band(through,33.*open,4.)*open*band(rayZ-44.,19.,3.);
 shaft*=1.-.84*band(mod(through+12.5,25.)-12.5,.75,1.76);
 shaft*=1.-.87*band(rayZ-54.,.8,1.8);
 float spot=band(q.x-172.,92.,35.)*band(q.y-166.,9.,53.)*band(q.z-54.,19.,25.);
 lit*=mix(vec3(.235,.245,.41),b?vec3(1.2,1.05,1.):vec3(1.03,1.11,1.23),light);
 lit+=albedo*(sun*(.87*daylight+1.17*shaft)+vec3(.91,.82,.61)*spot*light);
 if(q.z>66. && tint.r>.95 && tint.g>.84 && tint.b>.52 && tint.b<.99)
     lit=mix(vec3(.115,.12,.15),vec3(1.42,1.28,.96),light);
 // Lamps and desks cast soft pools and long oblique shadows on the floor.
 if(q.z<.16){
    vec2 v=q.xy-vec2(79.5,279.);
    vec2 d=clamp(floor(v/62.+.5),0.,3.);
    vec2 desk=v-d*62.;
    float ao=band(desk.x,8.,11.)*band(desk.y-4.,8.,16.);
    float feet=band(abs(desk.x)-9.,.6,2.6)*band(abs(desk.y)-5.5,.9,2.4);
    float chair=band(desk.x,4.,5.)*band(desk.y-13.,3.,8.);
    vec2 shadow=v-vec2(50.,23.);
    shadow-=62.*clamp(floor(shadow/62.+.5),0.,3.);
    float occlusion=band(shadow.x,10.,3.)*band(shadow.y,6.,3.);
    float grain=sin(q.y*4.+sin(q.x*.093)*2.+.75*sin(q.x*.262+q.y*.9));
    lit*=1.+.071*grain+.027*sin(q.y*27.+grain*2.);
    lit*=max(.18,1.-.43*ao-.46*feet-.25*chair-.7*occlusion*shaft);
    lit+=sun*shaft*.074*(1.-occlusion);
 } else if(q.z>82.7){
    vec2 grid=abs(fract(q.xy/22.)-.5);
    lit*=1.-.27*smoothstep(.477,.497,max(grid.x,grid.y));
 } else if(q.z>19.1 && q.z<19.47 && tint.r>.55 && tint.g>.2){
    lit*=1.+.081*sin(q.y*10.+sin(q.x*.8));
 } else if(q.y>167.48 && q.y<167.79 && tint.g<.1){
    lit+=vec3(.011,.014,.009)*(.6+.41*hash2(q.xz*8.)+.22*sin(q.z*1.3+sin(q.x*.23))+.28*sin(q.z*.65+q.x*.062));
 }
 // Screen insert and recording lamp are local to the fixtures.
 if(abs(q.x-34.5)<19. && abs(q.y-195.)<18. && q.z>46. && q.z<58. && distance(tint,vec3(.006,.009,.032))<.004){
   vec2 uv=vec2((q.x-34.5)*.8525-(q.y-195.)*.5227,q.z-52.);
   float mark=abs(uv.x)+abs(uv.y)*.78;
   vec3 color=mix(vec3(.02,.036,.099),vec3(.72,.023,.136),band(mark-2.6,.5,.14));
   color+=vec3(.95,.68,.24)*(band(uv.y,.12,.12)*smoothstep(3.5,4.2,abs(uv.x))+band(mark,.9,.13));
   return color*(1.+.19*sin(q.z*17.))+.067*band(mod(q.z-clock*3.,15.)-7.,.1,.62);
 }
 if(q.x>292. && q.y<204. && q.z>58. && tint.r>.32 && tint.b<.1 && tint.g<.04)
    return vec3(1.,.012,.012)*(.72+.28*sin(clock*4.));
 return lit;
}`;
