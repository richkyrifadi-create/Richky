/**
 * saturn-scene.js — Entry point / "sutradara" scene Saturnus (Phase 1).
 *
 * Tanggung jawab file ini:
 *   - Cek dukungan WebGL & siapkan renderer
 *   - Muat tekstur (dengan fallback jika gagal)
 *   - Rakit scene: starfield, Saturnus + cincin, Titan
 *   - Animation loop (requestAnimationFrame), resize, reduced-motion
 *   - Menyediakan hook untuk Phase berikutnya (onFrame, setCameraMode, dispose)
 *
 * Modul detail ada di js/scene/*.js.
 */
import * as THREE from 'three';
import { SATURN, SUN_DIRECTION, TEXTURE_PATH, PALETTE } from './scene/config.js';
import { pickTier, FrameMonitor } from './scene/quality.js';
import { createStarfield } from './scene/starfield.js';
import { createSaturn } from './scene/saturn.js';
import { createTitan } from './scene/titan.js';
import { CameraRig } from './scene/camera-rig.js';

export function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

function loadTexture(loader, url, { srgb = true } = {}) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => {
        console.warn('[SaturnScene] Gagal memuat tekstur, pakai warna polos:', url);
        const fallback = new THREE.DataTexture(new Uint8Array([200, 164, 107, 255]), 1, 1);
        fallback.colorSpace = THREE.SRGBColorSpace;
        fallback.needsUpdate = true;
        resolve(fallback);
      }
    );
  });
}

export class SaturnScene {
  /**
   * @param {HTMLElement} container elemen tempat canvas dipasang
   * @param {object} [options]
   * @param {string} [options.basePath] prefix path aset (default './')
   */
  constructor(container, options = {}) {
    this.container = container;
    this.basePath = options.basePath ?? './';
    this.quality = pickTier();
    this.frameCallbacks = new Set();
    this.running = false;
    this.elapsed = 0;
    this._raf = 0;
    this._lastTime = 0;
    this.minFrameMs = 0;           // 0 = ikut refresh rate layar
    this._listeners = [];
    this._needsResize = true;
  }

  /** Membuat renderer, memuat aset, dan merakit scene. Resolve saat siap. */
  async init() {
    const q = this.quality;

    /* ---- Renderer ---- */
    this.renderer = new THREE.WebGLRenderer({
      antialias: q.name !== 'low',
      alpha: true,                 // latar gradient dari CSS (hybrid 2D + 3D)
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, q.maxDpr);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.domElement.className = 'saturn-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 4000);

    // Satu sumber cahaya utama: arah matahari, dibagi ke semua shader
    this.sunDir = { value: new THREE.Vector3(...SUN_DIRECTION).normalize() };

    /* ---- Aset ---- */
    const loader = new THREE.TextureLoader();
    const p = this.basePath + TEXTURE_PATH;
    const [saturn, rings, titan] = await Promise.all([
      loadTexture(loader, p + 'saturn/' + q.saturnTexture),
      loadTexture(loader, p + 'saturn/rings.png'),
      loadTexture(loader, p + 'titan/titan-1k.jpg'),
    ]);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    saturn.anisotropy = Math.min(8, maxAniso);
    rings.wrapS = rings.wrapT = THREE.ClampToEdgeWrapping;
    // Catatan: cincin sengaja TANPA anisotropic filtering. Lookup cincin 1D
    // (hanya arah radial), anisotropy akan memilih mip terlalu tajam -> moiré.
    this.textures = { saturn, rings, titan };

    /* ---- Objek ---- */
    this.stars = createStarfield({ count: q.stars });
    this.stars.setPixelRatio(this.pixelRatio);
    this.saturn = createSaturn({ textures: this.textures, sunDir: this.sunDir, quality: q });
    this.titan = createTitan({ textures: this.textures, sunDir: this.sunDir, quality: q });
    this.scene.add(this.stars.object, this.saturn.object, this.titan.object);

    /* ---- Kamera ---- */
    this.rig = new CameraRig(this.camera, {
      target: this.saturn.object.position,
      planetRadius: SATURN.radius,
      ringRadius: this.saturn.ringOuterRadius,
      axialTilt: SATURN.axialTilt,
    });

    /* ---- Preferensi gerak ---- */
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => this.setReducedMotion(mq.matches);
    applyMotion();
    this._on(mq, 'change', applyMotion);

    /* ---- Event ---- */
    this._ro = new ResizeObserver(() => { this._needsResize = true; if (!this.running) this.renderOnce(); });
    this._ro.observe(this.container);
    this._on(window, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.rig.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
    this._on(document, 'visibilitychange', () => {
      if (document.hidden) this._pause();
      else if (this.running) this._resume();
    });

    this.monitor = new FrameMonitor({
      onDowngrade: (avg) => {
        const next = Math.max(1, this.pixelRatio - 0.25);
        if (next === this.pixelRatio) return;
        console.info(`[SaturnScene] frame ${avg.toFixed(1)}ms -> pixelRatio ${next}`);
        this.pixelRatio = next;
        this.renderer.setPixelRatio(next);
        this.stars.setPixelRatio(next);
        this._needsResize = true;
      },
    });

    this._resize();
    // Kompilasi shader di awal supaya frame pertama tidak tersendat
    this.renderer.compile(this.scene, this.camera);
    return this;
  }

  /* ------------------------------------------------------------------ */
  _on(target, type, fn) {
    target.addEventListener(type, fn);
    this._listeners.push(() => target.removeEventListener(type, fn));
  }

  _resize() {
    this._needsResize = false;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.layout = this.rig.setViewport(w, h);
    // Titan ditempatkan berdasarkan posisi layar -> tidak pernah terpotong.
    // Di layar sangat lebar, geser Titan agar tidak menumpuk dengan cincin.
    const L = this.layout;
    const ringRightNdc = this.rig.ringEdgeNdc(this.saturn.ringOuterRadius);
    const titanX = Math.min(0.86, Math.max(L.titanScreen[0], ringRightNdc + L.titanMinGap));
    _ndc[0] = titanX; _ndc[1] = L.titanScreen[1];
    this.rig.screenToWorld(_ndc, L.titanDepth, this.titan.object.position);
  }

  setReducedMotion(reduced) {
    this.reducedMotion = reduced;
    this.rig.motion = !reduced;
    this.stars.setTwinkle(!reduced);
    if (!this.running) this.renderOnce();
  }

  /** 'auto' = drift Phase 1; 'manual' = kamera dikendalikan kode lain (Phase 2) */
  setCameraMode(mode) { this.rig.mode = mode; }

  /** Daftarkan fungsi yang dipanggil tiap frame: fn({ time, dt, scene }) */
  onFrame(fn) { this.frameCallbacks.add(fn); return () => this.frameCallbacks.delete(fn); }

  start() {
    if (this.running) return;
    this.running = true;
    this._resume();
  }

  stop() {
    this.running = false;
    this._pause();
  }

  _resume() {
    cancelAnimationFrame(this._raf);
    this._lastTime = performance.now();
    this._raf = requestAnimationFrame(this._loop);
  }

  _pause() { cancelAnimationFrame(this._raf); }

  _loop = (now) => {
    this._raf = requestAnimationFrame(this._loop);
    // Phase 5: batas FPS opsional (mis. 30 fps saat hero diam) -> hemat GPU/baterai
    if (this.minFrameMs && now - this._lastTime < this.minFrameMs - 1) return;
    const dt = Math.min((now - this._lastTime) / 1000, 0.1); // batasi lonjakan
    this._lastTime = now;
    if (!this.minFrameMs) this.monitor.tick(dt);   // saat dibatasi, frame "lambat" memang disengaja
    this._step(dt);
  };

  _step(dt) {
    if (this._needsResize) this._resize();
    const animate = !this.reducedMotion;
    if (animate) this.elapsed += dt;
    const t = this.elapsed;

    this.rig.update(t);
    this.stars.update(t);
    this.saturn.update(t, dt, animate);
    this.titan.update(t, dt, animate);
    for (const fn of this.frameCallbacks) fn({ time: t, dt, scene: this });
    this.renderer.render(this.scene, this.camera);
  }

  /** Render satu frame (dipakai saat loop berhenti, mis. reduced motion + resize) */
  renderOnce() {
    if (!this.renderer) return;
    this._step(0);
  }

  /** Posisi layar (px) & radius (px) sebuah objek — untuk label HTML */
  projectObject(object3d, radius, out = { x: 0, y: 0, r: 0, visible: false }) {
    object3d.getWorldPosition(_w);
    const v = _v.copy(_w).project(this.camera);
    const w = this.rig.width, h = this.rig.height;
    out.x = (v.x * 0.5 + 0.5) * w;
    out.y = (-v.y * 0.5 + 0.5) * h;
    const dist = this.camera.position.distanceTo(_w);
    out.r = (radius / (dist * Math.tan((this.camera.fov * Math.PI) / 360))) * (h / 2);
    out.visible = v.z < 1;
    return out;
  }

  /** Bersihkan semua resource GPU & listener (penting saat transisi ke hero) */
  dispose() {
    this.stop();
    this._ro?.disconnect();
    this._listeners.forEach((off) => off());
    this._listeners = [];
    this.frameCallbacks.clear();
    this.stars?.dispose();
    this.saturn?.dispose();
    this.titan?.dispose();
    Object.values(this.textures || {}).forEach((t) => t.dispose());
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}

const _v = new THREE.Vector3();
const _ndc = [0, 0];
const _w = new THREE.Vector3();
export { PALETTE };
