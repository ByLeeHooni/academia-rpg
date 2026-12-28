import * as T from "three";

// Soft steam on the tea tables. Shared material and distance cutoff keep the
// transparent pass restricted to cups close enough to be seen.
export function teaSteam(tick) {
  const geometry = new T.PlaneGeometry(0.155, 0.31);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { tick },
    vertexShader: `
      varying vec2 v;
      varying float phase;
      void main(){
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec3 origin=modelMatrix[3].xyz;
        phase=origin.x*3.25+origin.z;
        v=uv;
        vec3 point=center.xyz+position.x*vec3(length(modelMatrix[0].xyz),0.,0.)+position.y*modelViewMatrix[1].xyz;
        gl_Position=projectionMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float phase;
      uniform float tick;
      void main(){
        float t=tick*1.26+phase;
        float y=v.y;
        float x=v.x-.5-.12*y*sin(t-y*7.);
        float a=x-.15*sin(y*5.-t)-.058*cos(t*2.-y*13.);
        float b=x+.13*cos(y*7.5-t*1.34);
        float w=.052+y*.157;
        float fog=(exp(-a*a/(w*w))+.7*exp(-b*b/(w*w)))*sin(y*3.14159)*(1.-y);
        gl_FragColor=vec4(.96,.88,.79,.146*fog);
        #include <colorspace_fragment>
      }`,
  });
  const wisps = [];
  return {
    register(o) {
      const lounge = o.userData.fixture === "Solid_lounge";
      if (!lounge && o.userData.fixture !== "Solid_low_table") return;
      for (const x of lounge ? [6.18] : [-18, -8]) {
        const wisp = new T.Mesh(geometry, material);
        wisp.position.set(
          0.04 * x,
          (lounge ? 19.5 : 13.56) * 0.04 + 0.155,
          lounge ? -0.0952 : 0.04,
        );
        wisp.raycast = () => {};
        o.add(wisp);
        wisps.push(wisp);
      }
    },
    update(eye, inside) {
      for (const wisp of wisps) {
        const origin = wisp.parent.position;
        wisp.visible = inside && origin.distanceToSquared(eye) < 9;
      }
    },
    reset() {
      for (const wisp of wisps) wisp.removeFromParent();
      wisps.length = 0;
      geometry.dispose();
      material.dispose();
    },
  };
}

// Local positions of the outlet and basin bottom, in the same 40 mm
// increments as the four Blender fittings. Spray only exists while running.
const outlets = {
  Solid_tub_fitting: [6.86, 3.91, -2.02, 0.48],
  Solid_wash: [-3, 28, 14.86, 0.33],
  Solid_basin: [8.33, 25.3, 20.72, 0.28],
  Solid_shower_set: [13, 50.83, 0.38, 0.096],
};

export function waterFitting(node, tick) {
  const type = node.userData.fixture;
  const spec = outlets[type];
  if (!spec) return;
  const [z, top, bottom, width] = spec;
  const spray = type === "Solid_shower_set";
  const group = new T.Group();
  group.visible = false;
  node.add(group);
  const material = new T.ShaderMaterial({
    uniforms: { tick },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float tick;
      void main(){
        float ribbon=.5+.5*sin(v.x*19.+sin(v.y*12.+tick*6.));
        float pulse=pow(.5+.5*cos(v.y*44.+tick*13.+v.x*2.),4.);
        gl_FragColor=vec4(mix(vec3(.14,.56,.66),vec3(.91,1.,1.),ribbon),.32+.4*pulse+.17*ribbon);
        #include <colorspace_fragment>
      }`,
  });
  const stream = new T.CylinderGeometry(
    width * 0.04,
    width * 0.031,
    (top - bottom) * 0.04,
    8,
  );
  for (let i = 0; i < (spray ? 8 : 1); i++) {
    const theta = (i * Math.PI) / 4;
    const radius = spray ? 2.53 : 0;
    const jet = new T.Mesh(stream, material);
    jet.position.set(
      radius * Math.cos(theta) * 0.04,
      (top + bottom) * 0.02,
      (z + radius * Math.sin(theta)) * 0.04,
    );
    group.add(jet);
  }
  return {
    height: spray ? 29 : top,
    offset: z * 0.04,
    label: () =>
      (group.visible ? "Fechar " : "Abrir ") +
      (spray ? "chuveiro" : "torneira"),
    set(running) {
      group.visible = running;
    },
    dispose() {
      node.remove(group);
      stream.dispose();
      material.dispose();
    },
  };
}
