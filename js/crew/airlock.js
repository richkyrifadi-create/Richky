/**
 * airlock.js — modul airlock + tangga untuk TES-01 (scene astronot keluar).
 *
 * Kapal Phase 2 hanya punya hatch kecil dekoratif, terlalu kecil untuk orang.
 * Jadi ditambahkan SATU modul airlock yang "dibaut" ke sisi kiri (port, +x lokal)
 * kapal, tanpa mengubah geometri kapal sama sekali:
 *
 *   - rumah airlock (kotak berbingkai) yang menempel ke lambung
 *   - pintu berengsel di bawah: membuka ke luar lalu jadi platform
 *   - interior bercahaya hangat (plane emissive + PointLight kecil)
 *   - tangga lipat yang memanjang dari ujung platform ke tanah
 *
 * Semua koordinat dalam meter, ruang LOKAL kapal (child dari ship.object),
 * jadi ikut posisi/rotasi/peredam kejut kapal secara otomatis.
 */
import * as THREE from 'three';

// Ukuran & posisi (dipilih dari pengukuran lambung: x lambung ±2.3 m di z 1.6)
export const AIRLOCK = {
  z: 1.6,            // posisi sepanjang kapal (depan = +z)
  floorY: -0.2,      // lantai airlock (lokal), tepat di atas sirip graphite lambung (y -0.42..-0.27)
  height: 1.95,      // tinggi bukaan
  width: 1.25,       // lebar bukaan (arah z)
  innerX: 2.36,      // dinding belakang interior: tepat di luar lambung (x lambung maks 2.32 di sini)
  outerX: 3.05,      // muka luar airlock (menonjol ±0.7 m, cukup untuk astronot berdiri)
};
const STEPS = 14;

/**
 * @param {object} o
 * @param {object} o.materials  material kapal (coating, graphite, silver, orange, lightAmber...)
 * @param {number} o.groundY    tinggi tanah dalam koordinat lokal kapal
 */
export function createAirlock({ materials: m, groundY }) {
  const A = AIRLOCK;
  const group = new THREE.Group();
  group.name = 'CrewAirlock';

  const shell = m.coating || new THREE.MeshStandardMaterial({ color: '#D9D6CF', roughness: 0.7 });
  const frameMat = m.titanium || m.silver || shell;
  const dark = m.graphite || new THREE.MeshStandardMaterial({ color: '#2A2F38', roughness: 0.7 });
  const accent = m.orange || dark;
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB46B').multiplyScalar(1.25), transparent: true, opacity: 0 });
  const whiteStrip = new THREE.MeshBasicMaterial({ color: new THREE.Color('#F4F1EA').multiplyScalar(1.15), transparent: true, opacity: 0 });

  const box = (w, h, d, mat, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // ---- Rumah airlock: atap, sisi kiri/kanan, ambang bawah (bukaan di tengah) ----
  const depth = A.outerX - A.innerX;
  const cx = (A.outerX + A.innerX) / 2;
  const top = A.floorY + A.height;
  const t = 0.16;                                   // tebal bingkai
  box(depth, t, A.width + 2 * t, shell, cx, top + t / 2, A.z);
  box(depth, A.height + t, t, shell, cx, A.floorY + (A.height + t) / 2 - t / 2, A.z - A.width / 2 - t / 2);
  box(depth, A.height + t, t, shell, cx, A.floorY + (A.height + t) / 2 - t / 2, A.z + A.width / 2 + t / 2);
  box(depth, t, A.width + 2 * t, shell, cx, A.floorY - t / 2, A.z);
  // bingkai luar titanium + garis aksen oranye
  box(0.05, 0.05, A.width + 2 * t + 0.06, frameMat, A.outerX + 0.02, top + t, A.z);
  box(0.05, 0.05, A.width + 2 * t + 0.06, frameMat, A.outerX + 0.02, A.floorY - t, A.z);
  box(0.04, 0.08, A.width * 0.6, accent, A.outerX + 0.03, top + t + 0.14, A.z);

  // ---- Interior: dinding belakang bercahaya + strip lampu di sisi ----
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#3a2a1e'); grad.addColorStop(0.35, '#a8714a'); grad.addColorStop(0.7, '#6b4a33'); grad.addColorStop(1, '#2a1d14');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 128);
  g.fillStyle = 'rgba(255,220,180,.55)'; g.fillRect(6, 10, 52, 4); g.fillRect(6, 112, 52, 3);
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 6; i++) g.fillRect(10 + i * 8, 24, 2, 80);
  const interiorTex = new THREE.CanvasTexture(canvas);
  interiorTex.colorSpace = THREE.SRGBColorSpace;
  const interiorMat = new THREE.MeshBasicMaterial({ map: interiorTex, color: new THREE.Color(0, 0, 0) });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.height), interiorMat);
  back.rotation.y = Math.PI / 2;
  back.position.set(A.innerX + 0.02, A.floorY + A.height / 2, A.z);
  group.add(back);
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(depth * 0.8, 0.035), whiteStrip);
    strip.position.set(cx, top - 0.06, A.z + s * (A.width / 2 - 0.01));
    strip.rotation.y = s > 0 ? Math.PI : 0;
    group.add(strip);
  }

  // Cahaya interior yang tumpah ke luar (hangat, jangkauan pendek -> murah)
  const light = new THREE.PointLight('#FFB070', 0, 9, 1.6);
  light.position.set(A.outerX - 0.15, A.floorY + A.height * 0.65, A.z);
  group.add(light);

  // ---- Pintu: berengsel di tepi bawah luar, membuka ke luar jadi platform ----
  const doorPivot = new THREE.Group();
  doorPivot.position.set(A.outerX, A.floorY, A.z);
  group.add(doorPivot);
  const door = new THREE.Group();
  doorPivot.add(door);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.09, A.height, A.width), shell);
  panel.position.set(0.045, A.height / 2, 0);
  panel.castShadow = true; panel.receiveShadow = true;
  door.add(panel);
  // detail pintu: jendela kecil, garis panel, pegangan
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), m.glass || dark);
  win.rotation.y = Math.PI / 2; win.position.set(0.095, A.height * 0.74, 0);
  door.add(win);
  for (const y of [0.35, 1.25]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, A.width * 0.86), dark);
    line.position.set(0.095, y, 0); door.add(line);
  }
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), accent);
  grip.position.set(0.11, A.height * 0.5, A.width * 0.36); door.add(grip);
  // lampu di sisi dalam pintu (menyala sebagai lampu jalur saat jadi platform)
  for (const s of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.03, A.height * 0.9), stripMat);
    pl.rotation.y = -Math.PI / 2;
    pl.position.set(-0.001, A.height / 2, s * (A.width / 2 - 0.08));
    door.add(pl);
  }

  // ---- Tangga: dari ujung platform (x = outerX + height) ke tanah ----
  const topX = A.outerX + A.height;
  const drop = A.floorY - groundY;                 // tinggi turun (meter)
  const run = drop * 1.0;                          // kemiringan ±45°
  const len = Math.hypot(run, drop);
  const stairPivot = new THREE.Group();
  stairPivot.position.set(topX, A.floorY, A.z);
  stairPivot.rotation.z = -Math.atan2(drop, run); // turun ke arah +x
  group.add(stairPivot);
  const stair = new THREE.Group();                 // panjang 0..len (di-scale saat deploy)
  stairPivot.add(stair);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.06), frameMat);
    rail.position.set(len / 2, 0.02, s * (A.width / 2 - 0.05));
    rail.castShadow = true; stair.add(rail);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(len * 0.92, 0.03, 0.02), stripMat);
    glow.position.set(len / 2, 0.11, s * (A.width / 2 - 0.05));
    stair.add(glow);
    // pegangan tangan
    const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 6), m.silver || frameMat);
    hand.rotation.z = Math.PI / 2; hand.position.set(len / 2, 0.9, s * (A.width / 2 - 0.02));
    stair.add(hand);
    for (let i = 1; i < 4; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5), m.silver || frameMat);
      post.position.set((len * i) / 4, 0.45, s * (A.width / 2 - 0.02)); stair.add(post);
    }
  }
  // anak tangga: horizontal di dunia (kompensasi rotasi tangga)
  const stepAngle = Math.atan2(drop, run);
  for (let i = 0; i < STEPS; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, A.width - 0.16), dark);
    tread.position.set(((i + 0.6) / STEPS) * len, 0.03, 0);
    tread.rotation.z = stepAngle;
    tread.receiveShadow = true; tread.castShadow = true;
    stair.add(tread);
  }
  // kaki penyangga di bawah tangga
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, A.width + 0.1), dark);
  foot.position.set(len, -0.02, 0); foot.rotation.z = stepAngle; stair.add(foot);

  const path = {
    insideX: A.innerX + 0.35,
    platformEndX: topX - 0.2,
    stairTopX: topX,
    stairBottomX: topX + run,
    floorY: A.floorY,
    groundY,
    z: A.z,
  };

  const smooth = (x) => x * x * (3 - 2 * x);
  return {
    object: group,
    path,
    /**
     * @param {number} hatch 0 tertutup .. 1 terbuka penuh (pintu jadi platform)
     * @param {number} ramp  0 terlipat .. 1 tangga menyentuh tanah
     * @param {number} glow  0..1 lampu interior
     */
    apply(hatch, ramp, glow) {
      // pintu: sedikit "unlatch" (geser keluar) lalu berayun 90° ke luar
      const h = THREE.MathUtils.clamp(hatch, 0, 1);
      const unlatch = smooth(Math.min(1, h / 0.15));
      const swing = smooth(THREE.MathUtils.clamp((h - 0.15) / 0.85, 0, 1));
      door.position.x = 0.04 * unlatch;
      doorPivot.rotation.z = -swing * Math.PI / 2;
      const r = THREE.MathUtils.clamp(ramp, 0, 1);
      stair.visible = r > 0.001;
      stair.scale.set(Math.max(0.001, smooth(r)), 1, 1);
      const gl = THREE.MathUtils.clamp(glow, 0, 1);
      interiorMat.color.setScalar(0.15 + gl * 1.05);
      light.intensity = gl * 14;
      stripMat.opacity = gl * Math.min(1, h * 1.4);
      whiteStrip.opacity = gl;
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      interiorTex.dispose(); interiorMat.dispose(); stripMat.dispose(); whiteStrip.dispose();
    },
  };
}
