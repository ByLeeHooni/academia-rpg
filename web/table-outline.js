import * as T from "three";

// Only the piece itself writes to this layer. Contact shadows and the floor
// stay in the main render, so transparent parts never get a rectangular rim.
export function createOutline(renderer) {
  const layer = 7;
  const mask = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const pass = new T.Scene();
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      silhouette: { value: mask.texture },
      depths: { value: mask.depthTexture },
      radius: { value: new T.Vector2() },
    },
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D silhouette;
      uniform sampler2D depths;
      uniform vec2 radius;
      void main(){
        if (texture2D(silhouette, coord).a > .35) discard;
        float coverage = 0.;
        float z = 1.;
        for(int i=0; i<16; i++){
          float angle = float(i)*0.39269908;
          vec2 offset = vec2(cos(angle),sin(angle))*radius;
          vec2 sampleAt = coord + offset;
          float alpha = texture2D(silhouette, sampleAt).a;
          if(alpha > .12){
            coverage = max(coverage,alpha);
            z = min(z,texture2D(depths,sampleAt).r);
          }
        }
        if(coverage <= .12) discard;
        gl_FragDepth = z;
        gl_FragColor = vec4(1.,1.,1.,smoothstep(.12,.85,coverage));
      }
    `,
  });
  pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return function outline(scene, camera, pieces, selected, hovered) {
    const targets = [];
    for (const i of new Set([selected, hovered])) {
      const data = pieces[i]?.userData;
      const root = data?.face || data?.model;
      if (root) targets.push(root);
    }
    if (!targets.length) return;
    const { width, height } = renderer.domElement;
    mask.setSize(width, height);
    const px = renderer.getPixelRatio() * 2.3;
    material.uniforms.radius.value.set(px / width, px / height);
    const original = camera.layers.mask;
    for (const target of targets)
      target.traverse((obj) => obj.layers.enable(layer));
    camera.layers.set(layer);
    renderer.setRenderTarget(mask);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.layers.mask = original;
    for (const target of targets)
      target.traverse((obj) => obj.layers.disable(layer));
    // Retain the main depth buffer to hide edges behind scenery.
    renderer.autoClear = false;
    renderer.render(pass, screen);
    renderer.autoClear = true;
  };
}
