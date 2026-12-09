/**
 * spacecraft-preview.js — Halaman inspeksi spacecraft (Phase 2).
 * Bukan bagian dari opening; dipakai untuk memeriksa model dari 5 sudut,
 * memutar dengan mouse/jari, dan melihat statistik performa.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStarfield } from './scene/starfield.js';
import { loadSpacecraft } from './spacecraft/loader.js';
import { createSpaceLighting } from './spacecraft/lighting.js';

// Sudut presentasi (koordinat model, meter). target = titik yang dilihat.
export const VIEWS = {
  threeQuarter: { label: 'Three-quarter', pos: [30, 13, 27], target: [0, -0.6, -0.5] },
  front: { label: 'Depan', pos: [0, 2.4, 31], target: [0, -0.8, 0] },
  side: { label: 'Samping', pos: [44, 1.2, 0.2], target: [0, -0.8, 0] },
  rear: { label: 'Belakang', pos: [9, 5.5, -36], target: [0, -0.6, -4] },
  gear: { label: 'Landing gear', pos: [21, -2.1, 23], target: [0, -2.3, 0], ground: true },
};

const isWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

export async function bootPreview({ container, ui }) {
  if (!isWebGL) { ui.stage.dataset.state = 'fallback'; return null; }
  const coarse = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 768;
  const detail = new URLSearchParams(location.search).get('detail') || (coarse ? 'low' : 'high');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 14;
  controls.maxDistance = 110;

  const stars = createStarfield({ count: coarse ? 1800 : 3500, radius: 1500 });
  stars.setPixelRatio(renderer.getPixelRatio());
  stars.setTwinkle(!reduced);
  scene.add(stars.object);

  // Preview = "studio": cahaya kunci dari depan-atas kamera supaya detail
  // terlihat. Di scene Saturnus arah cahaya mengikuti matahari Phase 1.
  const sunDir = new THREE.Vector3(0.62, 0.55, 0.55).normalize();
  // Bayangan hanya di desktop (di HP: hemat draw call & GPU)
  const lighting = createSpaceLighting({
    renderer, scene, sunDir, saturnDir: new THREE.Vector3(0.5, -0.3, -0.8), shadows: !coarse, shadowMapSize: 2048,
  });

  const t0 = performance.now();
  const ship = await loadSpacecraft({ detail, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const loadMs = performance.now() - t0;
  scene.add(ship.object);
  lighting.fitTo(ship.object, 16);

  // Bidang referensi tanah (hanya bayangan) untuk melihat pijakan landing gear
  const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.ShadowMaterial({ opacity: 0.45 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = ship.groundY - 0.005;
  ground.receiveShadow = true;
  ground.visible = false;
  scene.add(ground);

  /* ---- View switching (transisi UI singkat, bukan animasi sinematik) ---- */
  let tween = null;
  function setView(key) {
    const v = VIEWS[key];
    const toPos = new THREE.Vector3(...v.pos);
    const toTarget = new THREE.Vector3(...v.target);
    ground.visible = !!v.ground;
    ui.setActiveView(key);
    if (reduced) { camera.position.copy(toPos); controls.target.copy(toTarget); tween = null; return; }
    tween = { fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos, toTarget, t: 0 };
  }

  /* ---- Resize ---- */
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Di layar sempit (portrait) mundurkan kamera lewat FOV supaya kapal muat
    camera.fov = w / h < 1 ? 30 * Math.min(1.6, 0.95 / (w / h)) : 30;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  camera.position.set(...VIEWS.threeQuarter.pos);
  controls.target.set(...VIEWS.threeQuarter.target);
  setView('threeQuarter');

  /* ---- Loop ---- */
  const timer = new THREE.Timer();
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.9);
      const e = 1 - Math.pow(1 - tween.t, 3);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (tween.t >= 1) tween = null;
    }
    controls.update();
    if (!reduced) stars.update(timer.getElapsed());
    renderer.render(scene, camera);
  });

  // Statistik diambil setelah beberapa frame (draw call baru terhitung setelah render)
  setTimeout(() => ui.setStats({
    ...ship.stats(),
    drawCalls: renderer.info.render.calls,
    loadMs: Math.round(loadMs),
    detail,
    shadows: !coarse,
    size: ship.size,
  }), 400);
  ui.setHierarchy(ship.object);
  ui.stage.dataset.state = 'ready';

  return {
    renderer, scene, camera, controls, ship, lighting, setView,
    setGear(on) { ship.setGearExtension(on ? 1 : 0); },
    stats: () => ({ ...ship.stats(), drawCalls: renderer.info.render.calls }),
  };
}
