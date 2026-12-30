// The west entrance runs along Z. Intersect the aim ray with its opening.
export function facingFacultyDoor(door, x, y, dir) {
  if (Math.abs(dir.x) < 0.001) return false;
  const distance = (door.x - x) / dir.x;
  return (
    distance >= 0 && Math.abs(y + distance * dir.z - door.y) < door.w / 2 + 1
  );
}

// Use floor coordinates for interaction distances even on transformed tables.
function faculty(model, settings, actions) {
  const camera = model.getObjectByName("Docentes_camera"),
    base = camera.rotation.y;
  const screen = model.getObjectByName("BroadcastStaff");
  const pair = ["L", "R"].map((side, i) => ({
    mesh: model.getObjectByName("Drape20" + side),
    pivot: (908 - 909 + (i ? 1 : -1) * 53 * 1.25) * 0.04,
  }));
  return (x, y, time, reduced, options, dir, approach, dt) => {
    const inside = x > 750 && x < 1055 && y > 160 && y < 463 && y < x - 403;
    function control(id, tx, ty, range, off, on) {
      const active = !!actions.values[id];
      const dx = tx - x,
        dy = ty - y,
        d = Math.hypot(dx, dy);
      if (inside && d < range && (d < 7 || dx * dir.x + dy * dir.z > d * 0.45))
        options.unshift({ id, on: active, label: active ? on : off });
      return Number(active);
    }
    screen.visible = !!control(
      "staffTV",
      794,
      192,
      52,
      "Ligar TV",
      "Desligar TV",
    );
    const lamp = control(
      "staffLamp",
      754,
      294,
      25,
      "Apagar luz",
      "Acender luz",
    );
    const target = control(
      "staffShade",
      Math.min(969, Math.max(847, x)),
      169,
      50,
      "Fechar cortina",
      "Abrir cortina",
    );
    settings.y = approach(settings.y, lamp, dt * 2);
    settings.x = approach(settings.x, target, dt * 0.51);
    const t = settings.x * settings.x * (3 - 2 * settings.x);
    for (const { mesh, pivot } of pair) {
      mesh.scale.x = 0.245 + 0.755 * t;
      mesh.position.x = pivot * (1 - mesh.scale.x);
    }
    camera.rotation.y =
      base + (reduced ? 0 : Math.sin(time * 0.00058 + 0.65) * 0.49);
  };
}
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
  const updateFaculty = faculty(model, uniforms.staff.value, actions);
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
    updateFaculty(u, y, time, reduced, options, dir, approach, dt);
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
vec3 broadcast(vec2 uv,float clock){
   float mark=abs(uv.x)+abs(uv.y)*.78;
   vec3 color=mix(vec3(.02,.036,.099),vec3(.72,.023,.136),band(mark-2.6,.5,.14));
   color+=vec3(.95,.68,.24)*(band(uv.y,.12,.12)*smoothstep(3.5,4.2,abs(uv.x))+band(mark,.9,.13));
   return color*(1.+.19*sin(uv.y*17.))+.067*band(mod(uv.y-clock*3.,15.)-7.,.1,.62);
}

uniform vec2 staff;
float poolOfLight(vec2 offset,vec2 size){
 vec2 p=offset/size;
 return 1./(1.+dot(p,p));
}
vec3 facultyLight(vec3 pos,vec3 tint,vec3 lit,vec3 albedo,float clock){
 vec3 a=pos-vec3(909.,297.,0.);
 float z=a.z,light=1.-staff.y;
 float gap=1.-smoothstep(0.,1.,staff.x);
 if(pos.y>163.55 && pos.y<164.01 && abs(a.x+1.)<62.5 && z>23. && z<66. && tint.b>.48){
    float h=z-38.;
    float cloud=sin(.05*a.x+.51*h)+cos(a.x*.13+.72*h)+sin(a.x*.07-.31*h);
    vec3 sky=mix(vec3(1.07,1.12,1.2),vec3(.27,.59,1.15),smoothstep(0.,29.,h));
    vec3 field=mix(vec3(.2,.47,.047),vec3(.63,.92,.235),smoothstep(-17.,0.,h));
    return h<0.?field+hash2(pos.xz*9.)*.048:sky+.3*smoothstep(1.,2.35,cloud);
 }
 if(abs(pos.x-794.)<18. && abs(pos.y-192.)<17. && z>46. && z<58. && distance(tint,vec3(.006,.009,.032))<.004)
    return broadcast(vec2((pos.x-794.)*.718-(pos.y-192.)*.696,z-52.),clock);
 if(pos.x>753.45 && pos.x<753.75 && abs(pos.y-294.)<.85 && z>30.9 && z<31.6) return mix(vec3(1.,.12,.05),vec3(.15,1.,.65),light);
 if(pos.x>990. && pos.y<198. && z>58. && tint.r>.32 && tint.b<.1 && tint.g<.04)
    return vec3(1.,.012,.012)*(.72+.28*sin(clock*4.));
 vec2 p=vec2(abs(a.x),a.y);
 vec3 warm=vec3(1.21,.77,.42),cool=vec3(.39,.75,1.25);
 float y=pos.y-164.;
 float across=a.x+1.-y*.36;
 float shaft=gap*band(across,49.*gap,3.)*band(z+y*.27-44.,20.5,3.);
 shaft*=1.-.87*band(mod(across+15.625,31.25)-15.625,.66,1.5);
 shaft*=1.-.85*band(z+y*.27-53.,.73,1.8);
 float windowLight=poolOfLight(vec2(a.x,y),vec2(84.,66.))*(.12+gap);
 float pendant=poolOfLight(p-vec2(47.,0.),vec2(43.,47.));
 float task=poolOfLight(p-vec2(40.,0.),vec2(10.,10.))*band(z-21.,6.,7.);
 float lamp=poolOfLight(vec2(pos.x-1031.,abs(a.y)-39.),vec2(21.,16.))*band(z-44.,10.,26.);
 lit*=mix(vec3(.16,.18,.36),vec3(.96,.81,.79),light);
 lit+=albedo*(cool*(windowLight+.95*shaft)+vec3(1.62,1.19,.61)*(task*1.23+lamp*1.87+pendant*.55)*light);
 if(z>78.95 && tint.r>.95 && tint.g>.78 && tint.b>.45 && tint.b<.85)lit+=warm*light;
 if(z>56. && z<64.7 && distance(p,vec2(47.,0.))<10.5 && tint.b>.26 && tint.g>.45)lit+=light*warm*1.68;
 if(pos.x>1026.9 && pos.x<1029.1 && abs(abs(a.y)-39.)<1.14 && z>37. && z<54.)lit+=warm*light;
 if(z>30. && z<34. && abs(p.x-40.)<4.6 && abs(p.y)<2.7)lit+=vec3(.008,.43,.17)*light;
 if(z<.5){
   float floorGrain=sin(pos.y*4.6+sin(a.x*.093)*2.+.74*sin(a.x*.26+a.y*.9));
   if(z<.08)lit*=1.+.093*floorGrain+.04*sin(pos.y*23.+floorGrain*3.);
   else lit*=.97+.074*sin(pos.y*10.)*sin(pos.x*10.);
   float table=band(a.x,76.,11.)*band(a.y,22.,14.);
   vec2 chair=vec2(abs(mod(a.x,38.)-19.),abs(abs(a.y)-33.));
   float contact=band(chair.x,4.,7.)*band(chair.y,4.,7.)*band(a.x,63.,6.);
   lit*=1.-.63*table-.42*contact;
   lit*=1.-.57*band(a.x-26.,77.,6.)*band(a.y-76.,20.,7.)*shaft;
 }else if(z>20.58 && z<21.27 && abs(a.x)<78. && abs(a.y)<22.){
   lit*=.97+.05*sin(a.y*14.+sin(a.x*.22));
   lit+=vec3(.16,.09,.038)*light*task;
 }else if(z>82.7)lit*=vec3(.52,.43,.44);
 else if(abs(a.x+1.)<67. && y<12. && y>3. && z>7. && z<67.)lit*=1.19+.16*sin(z*15.)+.1*sin(pos.x*14.);
 return lit;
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
   return broadcast(uv,clock);
 }
 if(q.x>292. && q.y<204. && q.z>58. && tint.r>.32 && tint.b<.1 && tint.g<.04)
    return vec3(1.,.012,.012)*(.72+.28*sin(clock*4.));
 return lit;
}`;
