import * as THREE from 'three';
import { sky } from './sky.js';
import { observatory } from './cosmos.js';
import { album } from './ink.js';

const builders = { sky, cosmos: observatory, ink: album };

export function createStage(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const cache = new Map();
  const loader = new THREE.TextureLoader();
  const texture = path => {
    if (!cache.has(path)) cache.set(path, loader.loadAsync(import.meta.env.BASE_URL + path));
    return cache.get(path);
  };
  let current;
  let x = 0, y = 0, scroll = 0, time = 0;
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  }

  return {
    resize,
    async load(theme, phase, mobile) {
      const view = composition(theme, mobile, canvas);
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
      x = y = scroll = time = 0;
      resize();
    },
    draw(dt, target) {
      time += dt;
      const ease = 1 - Math.exp(-dt * 5.4);
      x += (target.x - x) * ease;
      y += (target.y - y) * ease;
      scroll += (target.scroll - scroll) * ease;
      const { camera, distance, width, height } = current;
      camera.position.set(x * width * .024, (y * .037 - scroll * .13) * height, distance);
      camera.lookAt(0, 0, 0);
      current.animate(time, x, y, scroll);
      renderer.render(current.scene, camera);
    },
    dispose() {
      current?.dispose();
      cache.forEach(promise => promise.then(map => map.dispose()).catch(() => {}));
      renderer.dispose();
    },
  };
}

// Project the artboard onto planes perpendicular to the optical axis.
// At rest, one design unit projects to the same place at every depth.
function composition(theme, mobile, canvas) {
  const ink = theme === 'ink';
  const width = ink ? 1000 : mobile ? 420 : 1440;
  const height = ink ? 1000 : mobile ? 420 * canvas.clientHeight / canvas.clientWidth : theme === 'sky' ? 746 : 861;
  const distance = width * (mobile && !ink ? 2.5 : 1.6);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(.5 * height / distance) * 180 / Math.PI, width / height, 1, distance * 5);
  const scaleAt = z => 1 - z / distance;
  function place(obj, cx, cy, z) {
    const k = scaleAt(z);
    obj.position.set((cx - width / 2) * k, (height / 2 - cy) * k, z);
    obj.scale.setScalar(k);
    scene.add(obj);
    return obj;
  }
  function sheet(map, x, y, w, h, z, options = {}) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        image: { value: map },
        opacity: { value: options.opacity ?? 1 },
        clock: { value: 0 },
        tint: { value: new THREE.Vector3(...(options.tint ?? [1,1,1])) },
      },
      vertexShader: `varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `uniform sampler2D image;
        uniform float opacity, clock;
        uniform vec3 tint;
        varying vec2 vUv;
        void main(){
          vec2 p = vUv;
          vec4 c = texture2D(image,p);
          ${options.fragment ?? ''}
          gl_FragColor = vec4(c.rgb*tint, c.a*opacity);
        }`,
      transparent: true, depthWrite: false, depthTest: !!options.occlude,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), material);
    place(mesh, x + w/2, y + h/2, z);
    mesh.renderOrder = options.order ?? z;
    if (options.flip) mesh.scale.x *= -1;
    return mesh;
  }
  function dispose() {
    scene.traverse(node => {
      node.geometry?.dispose();
      if (node.material?.map?.isCanvasTexture) node.material.map.dispose();
      node.material?.dispose();
    });
    scene.clear();
  }
  return { width, height, distance, mobile, camera, scene, place, sheet, dispose, scaleAt, canvas };
}
