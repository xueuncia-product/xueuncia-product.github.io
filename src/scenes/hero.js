// The static layer is present from first paint. Only the visible homepage
// requests the WebGL bundle. There is one frame owner and one GL context.
const hero = document.querySelector('#hero');
const stage = hero.querySelector('.stage');
const canvas = stage.querySelector('canvas');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 760px)');
const root = document.documentElement;
const pointer = { x: 0, y: 0, scroll: 0 };
let visible = false;
let suspended = false;
let failed = false;
let engine;
let loading;
let generation = 0;
let frame = 0;
let last = 0;
let sceneKey = '';

function active() {
  return visible && !motion.matches && !suspended && !document.hidden && !failed;
}

function pause() {
  cancelAnimationFrame(frame);
  last = frame = 0;
}

function fallback() {
  pause();
  stage.removeAttribute('data-live');
  canvas.style.opacity = canvas.style.filter = '';
  stage.parentElement.style.removeProperty('--leaf');
  sceneKey = '';
  generation++;
}

function stop() {
  failed = true;
  fallback();
  engine?.dispose();
  loading = engine = undefined;
}

function tick(now) {
  frame = 0;
  // The preference can change between scheduling the frame and drawing it.
  if (motion.matches) return fallback();
  if (!active()) return;
  try {
    engine.draw(Math.min((now - (last || now)) / 1000, .125), pointer);
    last = now;
    if (!stage.hasAttribute('data-live')) stage.dataset.live = root.dataset.theme;
    frame = requestAnimationFrame(tick);
  } catch {
    stop();
  }
}

async function sync() {
  if (motion.matches) { fallback(); return; }
  if (!active()) {
    // A tab can be hidden between uploading the textures and presenting frame one.
    if (stage.hasAttribute('data-live')) pause();
    else fallback();
    return;
  }
  const theme = root.dataset.theme;
  const phase = theme === 'sky' ? root.dataset.phase : '';
  if (!canvas.clientWidth || !canvas.clientHeight) return fallback();
  const portrait = compact.matches;
  const aspect = (canvas.clientHeight / canvas.clientWidth).toFixed(3);
  const key = [theme, phase, portrait, aspect].join('-');
  if (sceneKey === key) {
    if (engine && stage.hasAttribute('data-live') && !frame) frame = requestAnimationFrame(tick);
    return;
  }
  fallback();
  const version = generation;
  sceneKey = key;
  try {
    if (!loading) {
      const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
      if (!context) return stop();
      loading = import('./stage.js').then(module => module.createStage(canvas, context));
    }
    engine = await loading;
    if (version !== generation) return;
    const built = await engine.load(theme, phase, portrait);
    if (version !== generation) { built.dispose(); return; }
    engine.use(built);
    if (active()) frame = requestAnimationFrame(tick);
    else sceneKey = '';
  } catch {
    if (version === generation) stop();
  }
}

function scroll() {
  const rect = hero.getBoundingClientRect();
  pointer.scroll = Math.min(1, Math.max(0, -rect.top / rect.height));
}
hero.addEventListener('pointermove', event => {
  if (!active() || event.pointerType === 'touch') return;
  const rect = hero.getBoundingClientRect();
  pointer.x = 2 * (event.clientX - rect.left) / rect.width - 1;
  pointer.y = 1 - 2 * (event.clientY - rect.top) / rect.height;
});
hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; });
addEventListener('scroll', () => { if (active()) scroll(); }, { passive: true });
addEventListener('uncia:theme', viewport);
addEventListener('pagehide', () => { suspended = true; pause(); });
addEventListener('pageshow', () => { suspended = false; sync(); });
document.addEventListener('visibilitychange', sync);
motion.addEventListener('change', event => {
  if (event.matches) fallback();
  else sync();
});

canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); stop(); });
canvas.addEventListener('webglcontextrestored', () => { failed = false; sync(); });

// A window can temporarily collapse to zero width during rotation or capture.
// Use the restored box, not an older IntersectionObserver entry from that layout.
function viewport() {
  const rect = hero.getBoundingClientRect();
  visible = rect.width > 1 && rect.height > 1 && rect.bottom > 0 && rect.top < innerHeight;
  if (visible) scroll();
  sync();
}
new IntersectionObserver(viewport, {threshold:[0, .01]}).observe(hero);
new ResizeObserver(() => {
  if (canvas.clientWidth && canvas.clientHeight) engine?.resize();
  viewport();
}).observe(stage);
addEventListener('resize', viewport);
