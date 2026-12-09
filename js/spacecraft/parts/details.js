/**
 * details.js — Antenna, NavigationLights, ExteriorDetails.
 * Detail secukupnya: tiap elemen punya fungsi yang masuk akal di misi nyata.
 */
import * as THREE from 'three';
import { PartBuilder, latheZ, rod, pipe, extrudeShape, v3, mat } from '../builder.js';
import { additiveLight } from '../../scene/shaders.js';

/* ------------------------------------------------------------- ANTENNA -- */
export function buildAntenna(materials, q) {
  const group = new THREE.Group();
  group.name = 'Antenna';
  const b = new PartBuilder('Antenna', materials);

  // High-gain antenna (piringan) pada boom di punggung — komunikasi ke Bumi
  const base = v3(0, 1.62, -3.2);
  const head = v3(0, 2.55, -3.6);
  b.add(new THREE.CylinderGeometry(0.22, 0.3, 0.18, 14), 'graphite', mat([base.x, base.y, base.z]));
  b.add(rod(base, head, 0.07, 10), 'titanium');
  b.add(new THREE.SphereGeometry(0.12, 12, 8), 'silver', mat([head.x, head.y, head.z]));   // gimbal

  // Piringan parabola (depan putih, belakang foil emas)
  const dish = new THREE.Group();
  dish.name = 'HighGainDish';
  dish.position.copy(head);
  dish.rotation.set(-0.9, 0.0, 0);     // menghadap ke belakang-atas
  const d = new PartBuilder('HighGainDish', materials);
  const prof = [];
  for (let i = 0; i <= 10; i++) { const r = (i / 10) * 0.95; prof.push([r, (r * r) / (4 * 0.62)]); }
  const front = latheZ(prof.slice().reverse().map(([r, z]) => [r, z]), Math.round(q.radial * 0.75));
  d.add(front.clone(), 'coating', mat([0, 0, 0.18]));
  d.add(latheZ(prof.map(([r, z]) => [r * 1.01, z - 0.03]), Math.round(q.radial * 0.75)), 'gold', mat([0, 0, 0.18]));
  d.add(new THREE.TorusGeometry(0.95, 0.025, 6, 48), 'silver', mat([0, 0, 0.18 + (0.95 * 0.95) / 2.48]));
  // Tripod feed horn
  const focus = v3(0, 0, 0.18 + 0.62);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    d.add(rod(v3(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.18 + 0.33), focus, 0.012, 5), 'silver');
  }
  d.add(new THREE.ConeGeometry(0.07, 0.18, 10), 'graphite', mat([focus.x, focus.y, focus.z - 0.06], [-Math.PI / 2, 0, 0]));
  d.add(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), 'titanium', mat([0, 0, 0.12], [Math.PI / 2, 0, 0]));
  d.build(dish);
  group.add(dish);

  // Antena cambuk (whip) & blade antenna
  b.add(rod(v3(0.35, 1.45, 3.4), v3(0.42, 2.25, 3.1), 0.012, 5), 'silver');
  b.add(rod(v3(-0.35, 1.45, 3.4), v3(-0.42, 2.0, 3.15), 0.012, 5), 'silver');
  const blade = extrudeShape([[0, 0], [0.5, 0], [0.15, 0.35], [0, 0.35]], 0.04, 0.01);
  blade.rotateY(-Math.PI / 2);
  b.add(blade, 'graphite', mat([0, -1.62, 2.0], [Math.PI, 0, 0]));
  b.build(group);
  return group;
}

/* --------------------------------------------------- NAVIGATION LIGHTS -- */
let glowTexture = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.15, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

export function disposeGlowTexture() {
  glowTexture?.dispose();
  glowTexture = null;
}

export function buildNavigationLights(materials) {
  const group = new THREE.Group();
  group.name = 'NavigationLights';
  const lights = [
    { name: 'NavLight_PortTip', pos: [4.62, -0.05, -7.95], key: 'lightAmber', color: '#FFB35C' },
    { name: 'NavLight_StarboardTip', pos: [-4.62, -0.05, -7.95], key: 'lightAmber', color: '#FFB35C' },
    { name: 'NavLight_TailLeft', pos: [1.55, 3.42, -10.85], key: 'lightWhite', color: '#FFF4E0' },
    { name: 'NavLight_TailRight', pos: [-1.55, 3.42, -10.85], key: 'lightWhite', color: '#FFF4E0' },
    { name: 'NavLight_Belly', pos: [0, -1.75, -1.5], key: 'lightAmber', color: '#FFB35C' },
  ];
  const spriteMats = new Map();
  for (const L of lights) {
    const holder = new THREE.Group();
    holder.name = L.name;
    holder.position.set(...L.pos);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), materials[L.key]);
    bulb.name = `${L.name}_Bulb`;
    holder.add(bulb);
    if (!spriteMats.has(L.color)) {
      spriteMats.set(L.color, new THREE.SpriteMaterial({
        map: getGlowTexture(), color: L.color, transparent: true, depthWrite: false, opacity: 0.55, ...additiveLight,
      }));
    }
    const glow = new THREE.Sprite(spriteMats.get(L.color));
    glow.name = `${L.name}_Glow`;
    glow.scale.setScalar(0.38);
    holder.add(glow);
    group.add(holder);
  }
  group.userData.spriteMaterials = [...spriteMats.values()];
  return group;
}

/* --------------------------------------------------- EXTERIOR DETAILS -- */
function rcsQuad(b, pos, outward) {
  // Satu cluster thruster RCS: blok + 4 nozzle kecil ke arah berbeda
  const o = outward.clone().normalize();
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), o, new THREE.Vector3(0, 1, 0));
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const place = (g, local) => {
    g.applyQuaternion(q);
    g.translate(pos.x + local.x, pos.y + local.y, pos.z + local.z);
    return g;
  };
  b.add(place(new THREE.BoxGeometry(0.34, 0.34, 0.16), v3(0, 0, 0)), 'graphite');
  const dirs = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];
  for (const [x, y] of dirs) {
    const cone = new THREE.CylinderGeometry(0.035, 0.065, 0.12, 8, 1, true);
    cone.rotateZ(x !== 0 ? (-Math.PI / 2) * x : y < 0 ? Math.PI : 0);
    cone.translate(x * 0.2, y * 0.2, 0);
    b.add(place(cone, v3(0, 0, 0)), 'silver');
  }
}

export function buildExteriorDetails(materials, q) {
  const group = new THREE.Group();
  group.name = 'ExteriorDetails';
  const b = new PartBuilder('ExteriorDetails', materials);

  // Modul peralatan berlapis foil emas (MLI) di punggung, di belakang kokpit
  b.add(new THREE.BoxGeometry(1.2, 0.42, 2.3), 'gold', mat([0, 1.58, 1.4]));
  for (const z of [0.6, 1.4, 2.2]) b.add(new THREE.BoxGeometry(1.26, 0.46, 0.07), 'titanium', mat([0, 1.58, z]));
  // Panel radiator (membuang panas) di punggung belakang
  for (const side of [1, -1]) {
    b.add(new THREE.BoxGeometry(1.1, 0.04, 3.2), 'coating', mat([1.05 * side, 1.47, -6.3], [0, 0, -0.34 * side]));
    for (let i = 0; i < 7; i++) {
      b.add(new THREE.BoxGeometry(1.0, 0.03, 0.04), 'graphite', mat([1.05 * side, 1.5 - 0.02, -7.7 + i * 0.47], [0, 0, -0.34 * side]));
    }
  }
  // Thruster RCS (4 cluster: depan kiri/kanan, belakang kiri/kanan)
  rcsQuad(b, v3(1.25, 0.55, 8.2), v3(1, 0.3, 0));
  rcsQuad(b, v3(-1.25, 0.55, 8.2), v3(-1, 0.3, 0));
  rcsQuad(b, v3(1.75, 0.6, -8.6), v3(1, 0.4, 0));
  rcsQuad(b, v3(-1.75, 0.6, -8.6), v3(-1, 0.4, 0));
  // Pintu kru (hatch) di sisi kiri: bingkai + pegangan
  const hatchZ = 3.6;
  b.add(new THREE.TorusGeometry(0.42, 0.03, 6, 32), 'orange', mat([1.62, 0.32, hatchZ], [0, Math.PI / 2 - 0.25, 0], [1, 1.25, 1]));
  b.add(pipe([v3(1.7, 0.9, hatchZ - 0.35), v3(1.76, 0.92, hatchZ), v3(1.7, 0.9, hatchZ + 0.35)], 0.018, 10, 5), 'silver');
  // Turret sensor navigasi di bawah hidung (kamera / lidar pendaratan)
  b.add(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 16), 'graphite', mat([0, -1.05, 8.9]));
  b.add(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'glass', mat([0, -1.12, 8.9]));
  // Lampu inspeksi kecil (menyinari permukaan badan)
  for (const p of [[0.62, 1.3, 4.6], [-0.62, 1.3, 4.6], [0.0, 1.85, -1.5]]) {
    b.add(new THREE.CircleGeometry(0.045, 10), 'lightWhite', mat(p, [-Math.PI / 2, 0, 0]));
  }
  // Pegangan tangan (handrail) di punggung untuk EVA
  for (const side of [1, -1]) {
    b.add(pipe([v3(0.75 * side, 1.4, -0.4), v3(0.8 * side, 1.52, -0.6), v3(0.8 * side, 1.52, -2.0), v3(0.75 * side, 1.38, -2.2)], 0.022, 16, 5), 'silver');
  }
  b.build(group);
  return group;
}
