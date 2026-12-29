import * as THREE from 'three';

// Seeded distributions keep the atlas and its static first frame aligned.
export function random(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// All points in a cloud share a draw call. Size and scintillation are per star.
export function particles(view, count, sample, order, additive = true) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const radii = new Float32Array(count);
  const rand = random(34913 + count);
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(Math.PI * 2 * rand());
  for (let i = 0; i < count; i++) {
    const [x,y,z,size,r,g,b] = sample(i, rand, gaussian);
    positions.set([x,y,z],i*3);
    colors.set([r,g,b],i*3);
    radii[i] = size;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('power', new THREE.BufferAttribute(colors,3));
  geometry.setAttribute('diameter', new THREE.BufferAttribute(radii,1));
  const material = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 }, pixels: { value: 1 } },
    vertexShader: `attribute vec3 power;
      attribute float diameter;
      uniform float clock, pixels;
      varying vec3 light;
      varying float spikes;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * eye;
        float apparent = diameter * pixels / max(1., -eye.z);
        gl_PointSize = max(1.,apparent);
        light = power * min(1.,apparent) * (.88+.12*sin(clock*(.65+fract(position.y))+position.x));
        spikes = step(12.,diameter);
      }`,
    fragmentShader: `varying vec3 light;
      varying float spikes;
      void main(){
        vec2 p = abs(gl_PointCoord * 2. - 1.);
        float r = dot(p,p);
        float intensity = (1.-smoothstep(.02,1.,r));
        if(spikes > .5){
          intensity = exp(-r*180.) + .17*exp(-r*6.)
                    + .62*exp(-min(p.x,p.y)*56.)*(1.-smoothstep(.0,1.,r));
        }
        gl_FragColor = vec4(light, intensity);
      }`,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthTest: false, depthWrite: false, transparent: true,
  });
  const cloud = new THREE.Points(geometry,material);
  cloud.renderOrder = order;
  cloud.onBeforeRender = () => { material.uniforms.pixels.value = view.canvas.width / view.width * view.distance; };
  return cloud;
}

export function dust(view, count, strength) {
  const { scene, width, height, distance, scaleAt } = view;
  const motes = particles(view, count, (_,rand) => {
    const z = (rand() - .45) * distance;
    const magnitude = (.07 + rand() ** 2 * .78) * strength;
    return [(rand() - .5)*width*1.25*scaleAt(z), (rand() - .5)*height*1.25*scaleAt(z),
      z, 1 + 3*rand(), magnitude, magnitude*.97, magnitude*.8];
  }, 5000);
  scene.add(motes);
  return time => {
    motes.material.uniforms.clock.value = time;
    motes.position.set(19*Math.sin(time*.09), 26*Math.sin(time*.12), 0);
    motes.rotation.z = .035*Math.sin(time*.14);
  };
}
