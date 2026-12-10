/**
 * astronaut.js — astronot prosedural low-poly (tanpa file model).
 *
 * Proyek ini tidak punya model astronot ber-rig, dan container build tidak punya
 * Blender. Jadi astronot dibangun dari primitif Three.js dengan "rig" sederhana:
 * pinggul -> paha -> lutut -> betis, bahu -> lengan atas -> siku -> lengan bawah.
 * Cukup untuk langkah berjalan yang wajar dari jarak sinematik (±6–25 m).
 * Wajah TIDAK dimodelkan: visor emas tertutup. Identitas ditampilkan lewat
 * reveal gambar konsep (lihat crew-exit.js), bukan dengan memalsukan wajah 3D.
 *
 * Satuan meter, titik asal di telapak kaki, menghadap +z lokal.
 */
import * as THREE from 'three';

export function createAstronaut() {
  const suit = new THREE.MeshStandardMaterial({ name: 'M_Suit', color: '#E7E3DA', roughness: 0.82, metalness: 0.02 });
  const soft = new THREE.MeshStandardMaterial({ name: 'M_SuitJoint', color: '#B9B4AA', roughness: 0.9, metalness: 0 });
  const dark = new THREE.MeshStandardMaterial({ name: 'M_SuitDark', color: '#2B2F36', roughness: 0.7, metalness: 0.2 });
  const metal = new THREE.MeshStandardMaterial({ name: 'M_SuitMetal', color: '#C9CDD2', roughness: 0.35, metalness: 0.85 });
  const visor = new THREE.MeshStandardMaterial({ name: 'M_Visor', color: '#C9A66B', roughness: 0.12, metalness: 1.0, emissive: '#2a1a08', emissiveIntensity: 0.4 });
  const patch = new THREE.MeshStandardMaterial({ name: 'M_Patch', color: '#C9824D', roughness: 0.6 });
  const mats = [suit, soft, dark, metal, visor, patch];

  const root = new THREE.Group();
  root.name = 'CrewAstronaut';
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    if (s) m.scale.set(...s);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

  // badan (bisa naik-turun sedikit saat jalan)
  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);
  add(body, cap(0.2, 0.34), suit, 0, 0.33, 0, 0, 0, 0, [1.18, 1, 0.82]);           // torso
  add(body, new THREE.BoxGeometry(0.3, 0.2, 0.1), soft, 0, 0.36, 0.17);              // modul dada
  add(body, new THREE.BoxGeometry(0.12, 0.06, 0.02), dark, -0.04, 0.4, 0.225);       // tombol kontrol
  add(body, new THREE.BoxGeometry(0.44, 0.58, 0.22), suit, 0, 0.36, -0.25);          // backpack (PLSS)
  add(body, new THREE.BoxGeometry(0.4, 0.06, 0.2), dark, 0, 0.12, -0.25);
  add(body, new THREE.CylinderGeometry(0.2, 0.22, 0.12, 14), soft, 0, 0.02, 0, 0, 0, 0, [1.15, 1, 0.85]); // pinggang
  add(body, new THREE.BoxGeometry(0.46, 0.05, 0.36), dark, 0, 0.08, 0);              // sabuk
  add(body, new THREE.CircleGeometry(0.045, 12), patch, 0.16, 0.5, 0.135, 0, 0.5, 0); // emblem misi (bahu)
  // leher + helm
  add(body, new THREE.TorusGeometry(0.13, 0.03, 8, 20), metal, 0, 0.66, 0.0, Math.PI / 2);
  const head = new THREE.Group();
  head.position.set(0, 0.8, 0.01);
  body.add(head);
  add(head, new THREE.SphereGeometry(0.175, 20, 14), suit);
  add(head, new THREE.SphereGeometry(0.178, 20, 12, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.26, Math.PI * 0.4), visor);
  add(head, new THREE.BoxGeometry(0.05, 0.04, 0.05), dark, 0.16, 0.06, -0.02);       // lampu helm
  add(head, new THREE.BoxGeometry(0.05, 0.04, 0.05), dark, -0.16, 0.06, -0.02);

  // lengan
  const arms = [];
  for (const s of [1, -1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.27 * s, 0.53, 0);
    body.add(shoulder);
    add(shoulder, new THREE.SphereGeometry(0.1, 12, 8), suit);
    add(shoulder, cap(0.075, 0.2), suit, 0.02 * s, -0.16, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0.02 * s, -0.31, 0);
    shoulder.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.07, 10, 8), soft);
    add(elbow, cap(0.068, 0.18), suit, 0, -0.14, 0);
    add(elbow, new THREE.CylinderGeometry(0.074, 0.074, 0.05, 10), dark, 0, -0.25, 0);
    add(elbow, new THREE.SphereGeometry(0.07, 10, 8), dark, 0, -0.32, 0.01, 0, 0, 0, [0.9, 1.15, 0.8]); // sarung tangan
    shoulder.rotation.z = 0.12 * s;
    arms.push({ shoulder, elbow, s });
  }

  // kaki
  const legs = [];
  for (const s of [1, -1]) {
    const hip = new THREE.Group();
    hip.position.set(0.11 * s, 0.95, 0);
    root.add(hip);
    add(hip, cap(0.1, 0.24), suit, 0, -0.2, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);
    add(knee, new THREE.SphereGeometry(0.085, 10, 8), soft);
    add(knee, cap(0.088, 0.24), suit, 0, -0.2, 0);
    add(knee, new THREE.BoxGeometry(0.17, 0.12, 0.3), dark, 0, -0.44, 0.04);        // sepatu
    add(knee, new THREE.BoxGeometry(0.18, 0.03, 0.31), metal, 0, -0.5, 0.04);
    legs.push({ hip, knee, s });
  }

  root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });

  return {
    object: root,
    /**
     * Pose berjalan prosedural.
     * @param {number} phase  fase langkah (radian, naik seiring jarak tempuh)
     * @param {number} amount 0 = diam, 1 = jalan penuh
     * @param {number} stairs 0 = tanah datar, 1 = menuruni tangga (lutut lebih menekuk)
     * @param {number} breathe waktu (detik) untuk napas halus saat diam
     */
    pose(phase, amount, stairs = 0, breathe = 0) {
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      for (const { hip, knee, s } of legs) {
        const p = phase + (s > 0 ? 0 : Math.PI);
        hip.rotation.x = -Math.sin(p) * (0.42 - stairs * 0.1) * a;
        knee.rotation.x = Math.max(0, Math.sin(p + 1.2)) * (0.55 + stairs * 0.35) * a + stairs * 0.08 * a;
      }
      for (const { shoulder, elbow, s } of arms) {
        const p = phase + (s > 0 ? Math.PI : 0);
        shoulder.rotation.x = -Math.sin(p) * 0.32 * a;
        elbow.rotation.x = -0.25 - Math.max(0, Math.sin(p)) * 0.25 * a;
      }
      body.position.y = 0.95 - Math.abs(Math.cos(phase)) * 0.025 * a + Math.sin(breathe * 1.6) * 0.004 * (1 - a);
      body.rotation.x = 0.05 * a + stairs * 0.06 * a;
      head.rotation.x = -0.04 * a + stairs * 0.12;
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      mats.forEach((m) => m.dispose());
    },
  };
}
