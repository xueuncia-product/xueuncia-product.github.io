import * as THREE from 'three';
import { sky } from './sky.js';
import { observatory } from './cosmos.js';
import { album } from './ink.js';
import { noiseVolume } from './atmosphere.js';

const builders = { sky, cosmos: observatory, ink: album };

export function createStage(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  // All the custom materials return display-referred colors.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const cache = new Map();
  const lattice = noiseVolume();
  const loader = new THREE.TextureLoader();
  const texture = path => {
    if (!cache.has(path)) cache.set(path, loader.loadAsync(import.meta.env.BASE_URL + path));
    return cache.get(path);
  };
  let current;
  let frameSeconds = 0, samples = 0;
  let x = 0, y = 0, scroll = 0, time = 0;
  function resize() {
    const native = Math.min(window.devicePixelRatio,2);
    const budget = Math.sqrt(2160000 / Math.max(1,canvas.clientWidth * canvas.clientHeight));
    renderer.setPixelRatio(Math.min(native,budget) * Math.pow(current?.quality ?? 1,.32));
    renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  }
  return {
    resize,
    async load(theme, phase, mobile) {
      const view = composition(mobile, canvas, lattice);
      try {
        view.animate = await builders[theme](view, texture, phase);
        return view;
      } catch (error) {
        view.dispose();
        throw error;
      }
    },
    use(next) {
      current?.dispose();
      current = next;
      time = samples = frameSeconds = 0;
      resize();
    },
    draw(dt, target) {
      // Ignore first-frame shader compilation. Use hysteresis so we never
      // oscillate between two drawing-buffer sizes on a slow device.
      if (time > .65 && dt > 0) {
        samples++;
        frameSeconds += dt;
        if (samples === 36) {
          const average = frameSeconds / samples;
          const previous = current.quality;
          if (average > .033) current.quality = Math.max(.55,previous*.76);
          if (average < .0175) current.quality = Math.min(1,previous*1.08);
          if (previous !== current.quality) resize();
          frameSeconds = samples = 0;
        }
      }
      time += Math.min(.06, dt);
      // Damping uses real elapsed time even on battery-throttled displays.
      const ease = 1 - Math.exp(-dt * 5.8);
      x += (target.x - x) * ease;
      y += (target.y - y) * ease;
      scroll += (target.scroll - scroll) * (1 - Math.exp(-dt * 7.2));
      const { camera, distance, width, height, mobile } = current;
      const yaw = x * .151, pitch = y * .081 - scroll * .115;
      const radius = distance * (1 - scroll * (mobile ? .12 : .195));
      camera.position.set(radius * Math.sin(yaw) * Math.cos(pitch),
        radius * Math.sin(pitch), radius * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(width * x * .016, height * (y * .012 - scroll * .052), 0);
      camera.rotateZ(-x * .012);
      camera.updateMatrixWorld();
      current.air.clock.value = time;
      current.animate(time,x,y,scroll);
      current.before?.(renderer);
      renderer.render(current.scene,camera);
      const fade = Math.max(0,(scroll-.23)/.77);
      if (fade || canvas.style.opacity) {
        canvas.style.opacity = fade ? String(1-.77*fade*fade) : '';
        canvas.style.filter = fade > .3 ? 'blur('+((fade-.3)*5).toFixed(2)+'px)' : '';
      }
    },
    dispose() {
      current?.dispose();
      lattice.dispose();
      cache.forEach(promise => promise.then(map => map.dispose()).catch(() => {}));
      renderer.dispose();
    },
  };
}

function composition(mobile, canvas, lattice) {
  const width = mobile ? 420 : 1440;
  const height = width * canvas.clientHeight / canvas.clientWidth;
  const distance = width * (mobile ? 1.54 : 1.07);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(.5 * height / distance) * 180 / Math.PI, width / height, 1, distance * 9);
  const scaleAt = z => 1 - z / distance;
  function place(obj, cx, cy, z) {
    const k = scaleAt(z);
    obj.position.set((cx - width / 2) * k, (height / 2 - cy) * k, z);
    obj.scale.setScalar(k);
    scene.add(obj);
    return obj;
  }
  const cleanup = [];
  const air = { clock: {value:0}, lattice:{value:lattice} };
  function dispose() {
    cleanup.forEach(fn => fn());
    scene.traverse(node => {
      node.geometry?.dispose();
      node.material?.dispose();
    });
    scene.clear();
  }
  return { quality:1, width, height, distance, mobile, camera, scene, place, dispose, scaleAt, canvas, air, cleanup };
}
