import * as T from "three";

// Contact shading for the first-person school view. Reconstruct short vectors
// from the resolved depth so even movable items shade their surroundings.
export function contactPass(renderer) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const minSize = new T.Vector2(1, 1),
    size = new T.Vector2(),
    lens = new T.Vector4();
  // Resolve to sRGB to preserve shadow precision in the 8-bit colour buffer.
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(renderer.capabilities.maxSamples, 2),
  });
  const mat = new T.ShaderMaterial({
    uniforms: {
      frame: { value: target.texture },
      depths: { value: target.depthTexture },
      size: { value: size },
      lens: { value: lens },
    },
    depthTest: true,
    depthFunc: T.AlwaysDepth,
    depthWrite: true,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D frame,depths;
      uniform vec2 size;
      uniform vec4 lens;
      float linearZ(float z) { return lens.z*lens.w/(lens.w-z*(lens.w-lens.z)); }
      vec3 offsetAt(vec2 pix, vec3 origin){
        vec2 uv=coord+pix/size;
        float z=linearZ(texture2D(depths,uv).r);
        return vec3((uv*2.-1.)*lens.xy,-1.)*z-origin;
      }
      vec3 tangent(vec2 dir, vec3 p){
        vec3 a=offsetAt(dir,p), b=offsetAt(-dir,p);
        return dot(a,a)<dot(b,b)?a:-b;
      }
      void main(){
        vec4 c=texture2D(frame,coord);
        float z=texture2D(depths,coord).r;
        float d=linearZ(z);
        // Preserve scene occlusion for the separate selection outline.
        gl_FragDepth=z;
        if(d<11. && c.a>.99){
          vec3 p=vec3((coord*2.-1.)*lens.xy,-1.)*d;
          vec3 n=normalize(cross(tangent(vec2(1.,0.),p),tangent(vec2(0.,1.),p)));
          float radius=clamp(.075*size.y/(lens.y*d),4.,58.);
          float occ=0.;
          vec2 dir=vec2(.7071,.7071);
          for(int i=0;i<16;i++){
            float t=(float(i)+.9)/16.;
            vec3 delta=offsetAt(round(dir*(1.4+radius*t*t)),p);
            float len=max(length(delta),.0001);
            float facing=max(0.,(dot(n,delta)-.0009)/len-.073);
            occ+=facing*(1.-smoothstep(.025,.19,len));
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          float weight=min(.61,occ*.18)*(1.-smoothstep(5.,11.,d));
          c.rgb*=1.-weight*vec3(1.,.98,.86);
        }
        gl_FragColor=c;
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
  return {
    render(world, view) {
      renderer.getDrawingBufferSize(size);
      // Do not allocate a supersampled colour+depth target at high DPI.
      // Retain native Full HD and keep the contact pass below 4 MP.
      const scale = Math.min(1, Math.sqrt(4_000_000 / (size.x * size.y)));
      size.multiplyScalar(scale).floor().max(minSize);
      target.setSize(size.x, size.y);
      const e = view.projectionMatrix.elements;
      lens.set(1 / e[0], 1 / e[5], view.near, view.far);
      renderer.setRenderTarget(target);
      renderer.render(world, view);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    release() {
      target.setSize(1, 1);
    },
  };
}
