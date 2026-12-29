import * as THREE from 'three';
import { dust, particles } from './particles.js';

const light = {
  dawn: ['#254d94','#658bd4','#ffd2b0', [1.04,.96,.94]],
  day: ['#105dc4','#368aee','#a7d9ff', [1,1,1]],
  dusk: ['#263776','#896faf','#ffab77', [1,.88,.84]],
  night: ['#081836','#224878','#709ace', [.57,.68,.88]],
};

function dome(view, colors) {
  const { distance, scene, width, height } = view;
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(distance*2.6, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color(colors[0]).convertLinearToSRGB() },
      middle: { value: new THREE.Color(colors[1]).convertLinearToSRGB() },
      haze: { value: new THREE.Color(colors[2]).convertLinearToSRGB() },
      slope: { value: new THREE.Vector2(distance/width, distance/height) },
    },
    vertexShader: `varying vec3 ray;
      void main(){
        ray = (modelMatrix*vec4(position,1.)).xyz - cameraPosition;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 ray;
      uniform vec3 zenith, middle, haze;
      uniform vec2 slope;
      void main(){
        vec2 p = ray.xy / -ray.z * slope + .5;
        float h = .74*(1.-p.y) + .26*p.x;
        vec3 color = mix(zenith,middle,clamp(h/.41,0.,1.));
        color = mix(color,haze,clamp((h-.41)/.34,0.,1.));
        color += .0019*sin(dot(gl_FragCoord.xy,vec2(12.53,31.7)));
        gl_FragColor = vec4(color,1.);
      }`,
  }));
  scene.add(sphere);
}

export async function sky(view, texture, phase) {
  const [a,b,leo] = await Promise.all(['clouds_a.webp','clouds_b.webp','leo_sit.webp'].map(texture));
  const { width:w, height:h, distance:d, sheet, mobile, scene } = view;
  const colors = light[phase] ?? light.day;
  const tint = colors[3];
  dome(view, colors);
  if (phase === 'night') {
    const stars = particles(view, 880, (_,r) => {
      const v = r()*.6;
      return [(r()-.5)*w*1.7, (r()-.35)*h*1.7, -d*.65, 1+r()*2.2, v,v,v*1.2];
    }, -3000);
    scene.add(stars);
  }

  // Cloud crests overlap behind the paws and pass in front of the tail.
  const layers = [];
  function clouds(map, x, y, width, z, opacity, flip, mask, speed, breeze, gain=1) {
    const layer = sheet(map,x,y,width,width*2/3,d*z,{
      opacity, flip, tint: tint.map(value => value * gain),
      fragment: `c.a *= ${mask};`,
    });
    layers.push({layer, x:layer.position.x, y:layer.position.y, speed, breeze});
  }
  const fadeLeft = 'smoothstep(0.,.32,p.x)';
  const fadeBoth = 'smoothstep(.16,.54,p.x) * (1.-smoothstep(.86,1.,p.x))';
  const fadeRight = '1.-smoothstep(.85,1.,p.x)';
  const size = mobile ? Math.min(261,h*.42) : 394;
  const cx = mobile ? w*.5 : 1006;
  const bottom = mobile ? h*.854 : 557;
  if (mobile) {
    clouds(a,-256,h*.7-158,696,-.43,.68,true,fadeLeft,.095,22);
    clouds(b,22,h*.66-157,689,-.24,.83,false,fadeLeft,.12,19);
    clouds(b,cx-511,bottom-205,640,-.04,.96,false,fadeBoth,.14,5);
  } else {
    clouds(a,-498,182,1220,-.43,.71,true,fadeLeft,.095,49);
    clouds(b,389,30,1310,-.24,.88,false,fadeLeft,.12,40);
    clouds(b,182,148,1110,-.04,1,false,fadeBoth,.14,10);
  }
  sheet(leo,cx-size*.65,bottom-size*.18,size*1.3,size*.23,.045*d,{
    fragment: 'c = vec4(.115,.20,.37,.5*(1.-smoothstep(.02,1.,length((p-.5)*2.))));',
  });
  const pet = sheet(leo,cx-size/2,bottom-size,size,size,d*.075,{
    flip:true, tint: phase === 'night' ? [.89,.92,1] : [1,1,1],
    fragment: 'c.a *= smoothstep(.015,.12,p.y);',
  });
  const baseY = pet.position.y;
  const baseScale = pet.scale.y;
  if (mobile) clouds(b,cx-554,bottom-227,700,.18,1,false,fadeRight,.18,12,1.075);
  else clouds(b,-209,144,1540,.18,1,false,fadeRight,.18,22,1.075);
  const drift = dust(view,mobile ? 72 : 155,.58);

  return time => {
    for (const {layer,x,y,speed,breeze} of layers) {
      layer.position.x = x + breeze * Math.sin(speed*time);
      layer.position.y = y + 3.6 * Math.sin(speed*time*1.25);
    }
    const breath = .011 * Math.sin(time*1.75);
    pet.scale.y = baseScale * (1 + breath);
    pet.position.y = baseY + size * baseScale * breath * .44;
    pet.rotation.z = .007 * Math.sin(time*.9);
    drift(time);
  };
}
