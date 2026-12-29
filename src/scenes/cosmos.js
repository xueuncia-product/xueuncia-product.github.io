import * as THREE from 'three';
import { particles } from './particles.js';

function heavens(view, cx, cy) {
  const {scene, width:w, height:h, mobile, distance:d, scaleAt, sheet} = view;
  // Distant glow and the diagonal band of the Milky Way.
  const glow = sheet(null,-w*.16,-h*.16,w*1.32,h*1.32,-d*.89,{
    fragment: `vec2 q = vec2(p.x,1.-p.y)*1.32-.16;
      vec2 center = q-vec2(${(cx/w).toFixed(4)},${(cy/h).toFixed(4)});
      float lane = q.y+q.x*.82-1.;
      vec2 snow = q-vec2(.43,.81);
      vec3 sky = vec3(.016,.043,.104)
        + vec3(.061,.207,.368)*exp(-dot(center,center)*10.)
        + vec3(.056,.118,.216)*exp(-lane*lane*59.)
        + vec3(.215,.285,.403)*exp(-dot(snow,snow)*54.);
      sky += .005*sin(dot(gl_FragCoord.xy,vec2(11.75,47.16)));
      c = vec4(sky,1.);`,
  });
  glow.renderOrder = -5000;
  const stars = particles(view, mobile ? 3600 : 10100, (i,r,g) => {
    const u = r()*1.24-.12;
    const v = i%2 ? r()*1.24-.12 : .98-u*.83+g()*.075;
    const z = -(.18+r()*.7)*d;
    const flash = i < (mobile ? 35 : 81);
    const size = flash ? (mobile ? 10 : 15)*(1+r()*1.5) : (.52 + 2.45*r()**6);
    const lum = flash ? .98 : .07 + .52*r();
    return [(u-.5)*w*scaleAt(z), (.5-v)*h*scaleAt(z), z, size,
      lum*.78, lum*.9, lum];
  }, -4000);
  scene.add(stars);

  if (!mobile) {
    const paths = [
      [[43,129],[141,184],[190,155],[288,169],[358,249],[435,202],[370,160],[288,169]],
      [[1173,602],[1154,544],[1262,488],[1331,515],[1368,479],[1348,440],[1262,488]],
      [[400,622],[466,541],[559,527],[570,474],[661,451]],
    ];
    const nodes = paths.flat();
    for (const points of paths) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(([x,y]) =>
        new THREE.Vector3(x-w/2,h/2-y,0))), new THREE.LineBasicMaterial({
        color:0x9ec3ee, transparent:true, opacity:.33, depthWrite:false,
      }));
      line.renderOrder = -3800;
      view.place(line,w/2,h/2,-d*.29);
    }
    const constellation = particles(view,nodes.length,i => {
      const [x,y] = nodes[i];
      return [x-w/2,h/2-y,0,14,.8,.9,1];
    },-3750);
    view.place(constellation,w/2,h/2,-d*.29);
  }
  return time => { stars.material.uniforms.clock.value = time; };
}

// The engraved reticle is a single transparent texture on the reference
// plane. The ecliptic and equator are separate, inclined 3D circles.
function reticle(mobile) {
  const surface = document.createElement('canvas');
  const res = mobile ? 1024 : 1800;
  surface.width = surface.height = res;
  const c = surface.getContext('2d');
  c.translate(res/2,res/2);
  c.scale(res/760,res/760);
  function line(a,b,color,width) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(0,-a); c.lineTo(0,-b); c.stroke();
  }
  for (const radius of [308,291,284,271,255,235,217,187,156,145,116]) {
    c.lineWidth = mobile ? 1.5 : 1;
    c.strokeStyle = [235,255,156].includes(radius) ? '#efcf9785' : '#a7cffb66';
    c.setLineDash([156,187,255].includes(radius) ? [2,6] : []);
    c.beginPath(); c.arc(0,0,radius,0,Math.PI*2); c.stroke();
  }
  c.setLineDash([]);
  for (let i=0;i<360;i++) {
    const major = i%5 === 0;
    if (major || !mobile || i%2 === 0) line(290,290-(i%30===0 ? 18 : major ? 10 : 4),major ? '#f2d295' : '#abcefa98',mobile ? 1.8 : .95);
    if (i%30===0) line(308,324,'#98bcea99',1.1);
    if (i%45===0) line(265,13,'#89baff48',.95);
    c.rotate(Math.PI/180);
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i=0;i<12;i++) {
    const angle = i*Math.PI/6;
    const cardinal = i%3===0;
    c.fillStyle = cardinal ? '#f7d194' : '#d3e5fb';
    c.font = (mobile ? (cardinal ? 22 : 18) : (cardinal ? 14 : 12))+'px "JetBrains Mono",monospace';
    c.fillText(cardinal ? 'NESW'[i/3] : String(i*30).padStart(3,'0')+'°',Math.sin(angle)*339,-Math.cos(angle)*339);
  }
  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(760,760),new THREE.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,
  }));
  dial.renderOrder = -1050;
  return dial;
}

function orbit(parent, radius, tilt, roll, alpha) {
  const axes = new THREE.Group();
  axes.rotation.order = 'ZXY';
  axes.rotation.set(tilt,0,roll);
  const path = new THREE.EllipseCurve(0,0,radius,radius).getPoints(288);
  const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(path),
    new THREE.LineBasicMaterial({color:0xa6ccff, transparent:true, opacity:alpha, depthWrite:false}));
  ring.renderOrder = -800;
  axes.add(ring);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3.6,16,10),new THREE.MeshBasicMaterial({
    color:0xffdc9c, transparent:true, depthWrite:false,
  }));
  moon.renderOrder = -780;
  axes.add(moon);
  parent.add(axes);
  return (t,x,y) => {
    axes.rotation.z = roll + .12*Math.sin(t*.08);
    axes.rotation.x = tilt + .055*Math.sin(t*.13) + .045*y;
    axes.rotation.y = .16*Math.sin(.06*t)+.06*x;
    moon.position.set(radius*Math.cos(t+roll),radius*Math.sin(t+roll),0);
  };
}

function galaxy(view, parent, size) {
  const count = view.mobile ? 17400 : 49000;
  const disc = new THREE.Group();
  parent.add(disc);
  const arms = particles(view,count,(i,r,g) => {
    const warm = i%2;
    const t = r()**.84;
    const angle = warm*Math.PI - 2.9 + 5.05*t**.76;
    const radius = 7 + t*190;
    const spread = (g()*19 + Math.sin(17*t)*5)*Math.sin(t*2.9);
    const x = Math.cos(angle)*(radius+.79*spread)+g()*4;
    const y = -Math.sin(angle)*(radius+spread)+g()*7;
    const z = g()*(4+8*(1-t));
    const magnitude = (.15+.9*r())*(1-t*.91)*(view.mobile ? .72 : .91);
    const temp = r()*.3;
    const diameter = (1.04 + 1.34*r()**3) * (view.mobile ? .78 : 1);
    return [x,y,z,diameter, (warm ? 1 : .28+temp)*magnitude,
      (.57+temp)*magnitude, (warm ? .32+temp : 1)*magnitude];
  }, -670);
  disc.add(arms);
  const jewels = [[0,0,90],[106,61,34],[-183,-77,31],[64,-139,19]];
  const core = particles(view,jewels.length,i => {
    const [x,y,s] = jewels[i];
    return [x,y,0,s*size,1.5,1.32,1.1];
  }, -655);
  disc.add(core);
  return (t,x,y) => {
    arms.material.uniforms.clock.value = t;
    disc.rotation.x = .32 + .12*y;
    disc.rotation.y = .18 + .12*x;
    disc.rotation.z = t*.048;
  };
}

function planets(parent) {
  return [[-.89,235,7],[-2.48,291,4],[1.88,217,5],[3.04,145,3],[.37,284,4],[-1.78,187,3]].map(([a,r,s],i) => {
    const body = new THREE.Group();
    const halo = new THREE.Mesh(new THREE.RingGeometry(s+5,s+6.2,48),new THREE.MeshBasicMaterial({
      color:0xf7d194,transparent:true,opacity:.79,depthWrite:false,
    }));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(s,20,12), new THREE.MeshBasicMaterial({
      color:0xffdc88,transparent:true,depthWrite:false,
    }));
    const bloom = new THREE.Mesh(new THREE.PlaneGeometry(58,58),new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(1.,.73,.33,.45*exp(-dot(p,p)*25.));}',
    }));
    for (const part of [halo,ball,bloom]) { part.renderOrder = -600; body.add(part); }
    parent.add(body);
    return t => {
      const angle = -a + t*(.012+i*.003);
      body.position.set(Math.cos(angle)*r,Math.sin(angle)*r,8);
    };
  });
}

export async function observatory(view, texture) {
  const { mobile, width:w, height:h, distance:d, sheet } = view;
  const [ridge, leo] = await Promise.all(['ridge.webp','leo_sit.webp'].map(texture));
  const cx = mobile ? w*.52 : 960, cy = mobile ? h*.621 : 394;
  const size = mobile ? Math.min(w/790,h*.242/339) : 1;
  const twinkle = heavens(view,cx,cy);
  const system = view.place(new THREE.Group(),cx,cy,0);
  system.scale.setScalar(size);
  system.add(reticle(mobile));
  const rings = [
    orbit(system,417,1.24,.49,.66),
    orbit(system,427,1.24,.49,.31),
    orbit(system,332,1.05,-.91,.4),
  ];
  const markers = planets(system);
  const rotate = galaxy(view,system,size);

  const peaks = mobile ? h*.885 : 676;
  const rw = mobile ? w*1.54 : 1504;
  const rh = mobile ? h*.39 : 630;
  const left = mobile ? -.32*rw+.165*w : (w-rw)/2;
  const snow = 'c.rgb = mix(vec3(dot(c.rgb,vec3(.3,.59,.11))),c.rgb,.64);';
  sheet(ridge,-w*.09,peaks-rh*.58,w*1.18,rh*.98,d*.074,{
    opacity:.46, tint:[.38,.52,.71], flip:true, fragment:snow,
  });
  sheet(ridge,left,peaks-rh*.514,rw,rh,d*.127,{
    tint:[.81,.81,.81], fragment:snow,
  });
  const s = mobile ? 68 : 121;
  const pet = sheet(leo,left+rw*.35-s/2,peaks-s*.91,s,s,d*.132,{
    tint:[.77,.83,.91],fragment:snow,
  });
  const baseY = pet.position.y, baseScale = pet.scale.y;
  return (time,x,y,scroll) => {
    twinkle(time);
    system.rotation.y = x*.061;
    system.rotation.x = -y*.045 + scroll*.12;
    rings.forEach((fn,i) => fn(time*[.18,.184,-.125][i],x,y));
    markers.forEach(fn => fn(time));
    rotate(time,x,y);
    const breath = .012*Math.sin(time*1.8);
    pet.scale.y = baseScale * (1+breath);
    pet.position.y = baseY + breath*s*.43;
  };
}
