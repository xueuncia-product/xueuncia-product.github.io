import * as THREE from 'three';
import { noiseGLSL, vertex } from './atmosphere.js';
import { random } from './particles.js';

const next=random(24116);
const field=Float32Array.from({length:256*256},next);
export function noise2(x,z) {
  const i=Math.floor(x),j=Math.floor(z);
  const a=(i&255)*256,b=((i+1)&255)*256;
  const c=j&255,d=(j+1)&255;
  const u=x-i,v=z-j;
  return (field[a+c]*(1-u)+field[b+c]*u)*(1-v)+(field[a+d]*(1-u)+field[b+d]*u)*v;
}

function alpine(x,z,seed) {
  let h=0,weight=.58;
  for(let i=0;i<7;i++){
    let crest=1-Math.abs(2*noise2(x+seed,z+seed)-1);
    h+=weight*crest*crest;
    weight*=.505;
    [x,z]=[x*1.73-z*1.12,z*1.73+x*1.12];
  }
  return h;
}

export function mountains(view) {
  const {scene,width:w,height:h,distance:d,mobile}=view;
  const passes=mobile ? [[-.08,.855,.12],[.155,.89,.15],[.35,.97,.17]] :
    [[-.18,.778,.15],[.093,.844,.209],[.269,.926,.26],[.452,1.0,.222]];
  passes.forEach(([depth,base,range],index)=>{
    const geo=new THREE.PlaneGeometry(1,1,mobile?184:372,mobile?32:54);
    const {position,uv}=geo.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i)*1.46-.23,v=1-uv.getY(i);
      const z=(depth+.198*(v-.5))*d;
      const k=view.scaleAt(z);
      const ridge=alpine(u*9.4+2.4*index,v*1.44+u,13.732*index+5.3);
      const peak=Math.exp(-(((u-[.69,.35,.09,.951][index])/.094)**2));
      const cross=Math.max(0,1-2*Math.abs(v-.47+.13*Math.sin(15*u+index)));
      const height=(.28*cross+.81*ridge+.58*peak-.39)*cross;
      const y=base-range*height+.144*v*v;
      position.setXYZ(i,(u-.5)*w*k,(.5-y)*h*k,z);
    }
    geo.computeVertexNormals();
    const terrain=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      side:THREE.DoubleSide,
      uniforms:{...view.air,depth:{value:depth},span:{value:w},horizon:{value:h}},
      vertexShader:vertex,
      fragmentShader:noiseGLSL+`
        uniform float depth,span,horizon;
        varying vec3 world,surface;
        varying vec2 st;
        void main(){
          vec3 norm=normalize(surface);
          vec3 p=world/span;
          float strata=fbm(p*vec3(148.,46.,86.)+norm*.32);
          float scree=cloudNoise(p*411.);
          vec3 n=normalize(norm+.44*(strata-.5)+.17*(scree-.5));
          vec3 moon=normalize(vec3(.77,.53,-.39));
          float incident=max(0.,dot(n,moon));
          float rim=pow(1.-abs(dot(normalize(cameraPosition-world),n)),3.);
          float snow=smoothstep(.24,.51,n.y+.4*(strata-.5)+.17*scree+.12*st.y);
          vec3 rock=vec3(.026,.057,.122)+vec3(.128,.177,.26)*strata*incident;
          vec3 frost=mix(vec3(.11,.22,.39),vec3(.91,.952,1.),incident)*(.62+.66*scree);
          vec3 peak=mix(rock,frost,snow*.93);
          peak+=vec3(.33,.50,.77)*rim*(.14+incident*.66)*snow;
          float mist=(1.-smoothstep(-.27,.37,depth))*.68;
          float valley=(1.-st.y)*.33+.14*strata;
          vec3 fog=mix(vec3(.025,.064,.127),vec3(.23,.392,.597),mist+.14);
          peak=mix(peak,fog,clamp(mist+valley,0.,.89));
          peak*=1.-.68*smoothstep(.15,.48,depth);
          gl_FragColor=vec4(peak+grain(gl_FragCoord.xy)*.008,1.);
        }`
    }));
    scene.add(terrain);
  });
}
