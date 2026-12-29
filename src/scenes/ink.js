import * as THREE from 'three';
import { dust } from './particles.js';

// Contours in the source painting: summit, waterfall, pine terrace, shore.
// Each contour adds relief towards the viewer. One continuous triangulation
// preserves brush strokes at occlusion boundaries, even at oblique angles.
const contours = [
  [[0,.12],[.045,.09],[.07,.17],[.155,.12],[.26,.027],[.292,.05],[.298,.17],[.324,.20],[.35,.317],[.38,.267],[.415,.285],[.429,.43],[.50,.537],[.54,.526],[.59,.57],[.65,1.1]],
  [[0,.31],[.13,.26],[.24,.39],[.32,.335],[.39,.36],[.43,.58],[.54,.65],[.8,1.2]],
  [[0,.44],[.1,.5],[.23,.58],[.275,.67],[.37,.66],[.57,.77],[.66,.79],[.70,1.2]],
  [[0,.62],[.13,.65],[.29,.73],[.39,.85],[.52,.88],[.73,.94],[.80,1.2]],
];
function profile(line,x) {
  const i = line.findIndex(p => p[0] >= x);
  if (i < 0) return 1.2;
  if (i === 0) return line[0][1];
  const [a,b] = line[i-1], [c,d] = line[i];
  return b + (d-b)*(x-a)/(c-a);
}

function paintRelief(view, map) {
  const geo = new THREE.PlaneGeometry(1,1,176,176);
  const { position, uv } = geo.attributes;
  for (let i=0; i<position.count; i++) {
    const x = uv.getX(i), y = 1 - uv.getY(i);
    let depth = -.28 + .105 * Math.sin(2.9*y);
    contours.forEach((line,n) => {
      const ridge = profile(line,x);
      depth += [.188,.105,.115,.098][n] * THREE.MathUtils.smoothstep(y, ridge-.055, ridge+.055);
    });
    const z = depth*view.distance, k = view.scaleAt(z);
    position.setXYZ(i, (x-.5)*1054*k, (.5-y)*1054*k, z);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { art: { value: map } },
    vertexShader: `varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D art;
      void main(){ gl_FragColor = texture2D(art,vUv); }`,
  });
  view.scene.add(new THREE.Mesh(geo,material));
}

export async function album(view, texture) {
  const [art, vapour] = await Promise.all(['media/themes/celadon.webp','clouds_a.webp'].map(texture));
  paintRelief(view, art);
  // Depth testing allows the mist to disappear behind nearer ridges.
  const wisps = [
    [235,307,900,258,-.132,.39],
    [60,426,787,219,.028,.32],
    [-247,349,792,248,.127,.28],
    [-252,574,1140,188,.222,.29],
    [156,700,975,138,.307,.18],
  ].map(([x,y,w,h,z,opacity],i) => {
    const plane = view.sheet(vapour,x,y,w,h,view.distance*z,{
      opacity, occlude: true, flip: i%2===0,
      fragment: `float v = p.y+.07*sin(10.*p.x+clock*.21)+.06*sin(16.*p.x-clock*.15);
        vec2 st = vec2(p.x*.74+.11+.08*sin(clock*.11),v);
        vec4 cloud = texture2D(image,st);
        float band = smoothstep(.04,.49,v)*(1.-smoothstep(.49,.72,v));
        float fade = smoothstep(.0,.22,p.x)*(1.-smoothstep(.68,1.,p.x));
        c = vec4(mix(cloud.rgb, vec3(1.,.976,.88),.77), cloud.a*band*fade);`,
    });
    return { plane, left:plane.position.x, top:plane.position.y };
  });
  const motes = dust(view,126,.36);
  return time => {
    wisps.forEach(({plane,left,top},i) => {
      plane.material.uniforms.clock.value = time + i * 7;
      plane.position.x = left + (82+i*14)*Math.sin(time*(.065+i*.013));
      plane.position.y = top + 9*Math.sin(time*.15 + i);
    });
    motes(time);
  };
}
