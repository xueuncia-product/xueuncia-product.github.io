import * as THREE from 'three';
import { random } from './particles.js';

// A periodic 3D lattice. One trilinear texture lookup interpolates eight cells.
// The same small volume feeds the sky, interstellar dust and mountain mist.
export function noiseVolume() {
  const randomValue = random(44105);
  const field = Uint8Array.from({length:64**3},()=>255*randomValue());
  const data = new Uint8Array(field.length * 2);
  // Store the low-frequency octaves prefiltered in G. The small-scale erosion
  // and animated domain warp are still evaluated per sample along each ray.
  function octave(x,y,z,n) {
    const X=x*n/64,Y=y*n/64,Z=z*n/64, mask=n-1;
    const i=Math.floor(X), j=Math.floor(Y), k=Math.floor(Z);
    const a=X-i, b=Y-j, c=Z-k;
    const row=(t,h)=>{
      const start=((t&mask)+64*(h&mask))*64;
      return field[start+i]*(1-a)+field[start+((i+1)&mask)]*a;
    };
    return (row(j,k)*(1-b)+row(j+1,k)*b)*(1-c)+(row(j,k+1)*(1-b)+row(j+1,k+1)*b)*c;
  }
  for(let i=0;i<field.length;i++){
    const x=i&63, y=(i>>6)&63, z=i>>12;
    data[2*i]=field[i];
    data[2*i+1]=.53*octave(x,y,z,8)+.265*octave(y,z,x,16)+.135*octave(z,x,y,32)+.07*field[i];
  }
  const tex = new THREE.Data3DTexture(data,64,64,64);
  tex.format = THREE.RGFormat;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export const noiseGLSL = `
  uniform highp sampler3D lattice;
  uniform float clock;
  float noise3(vec3 p) {
    vec3 a = fract(p);
    return texture(lattice, (floor(p) + a*a*(3.-2.*a) + .5)/64.).r;
  }
  float cloudNoise(vec3 p) {
    return texture(lattice, p*.125).g;
  }
  float fbm(vec3 p) {
    mat3 rot = mat3(0.,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
    float n = .53*noise3(p);
    p = rot*p*2.04 + 7.2;
    n += .265*noise3(p);
    p = rot*p*2.08 - 9.7;
    n += .135*noise3(p);
    return n + .07*noise3(rot*p*2.12);
  }
  float grain(vec2 v) {
    return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))))-.5;
  }
`;

export const vertex = `
  varying vec3 world;
  varying vec2 st;
  varying vec3 surface;
  void main(){
    st=uv;
    world=(modelMatrix*vec4(position,1.)).xyz;
    surface=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`;

export function color(hex) {
  return new THREE.Color(hex).convertLinearToSRGB();
}

// The sky has its own, lower pixel budget. Fine geometry is rendered at
// the main drawing-buffer resolution and type stays in the DOM.
export function skyPass(view, fragment, uniforms = {}, maxPixels = 920000) {
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{ ...view.air, ...uniforms, inverseProjection:{value:view.camera.projectionMatrixInverse} },
    vertexShader:`
      uniform mat4 inverseProjection;
      varying vec3 ray;
      void main(){
        ray=transpose(mat3(viewMatrix))*(inverseProjection*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader: noiseGLSL + '\nvarying vec3 ray;\n' + fragment
  }));
  quad.frustumCulled = false;
  scene.add(quad);
  const target = new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
  view.scene.background = target.texture;
  view.before = renderer => {
    const { width, height } = view.canvas;
    const k = Math.min(1,Math.sqrt(maxPixels*view.quality/(width*height)));
    target.setSize(Math.round(width*k),Math.round(height*k));
    renderer.setRenderTarget(target);
    renderer.render(scene,view.camera);
    renderer.setRenderTarget(null);
  };
  view.cleanup.push(() => {
    target.dispose();
    quad.geometry.dispose();
    quad.material.dispose();
  });
}
