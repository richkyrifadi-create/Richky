/**
 * engines.js — EngineSystem: mesin utama di tengah + dua mesin nacelle.
 *
 * Phase 2: model visual saja (tanpa api / exhaust). Setiap mesin adalah
 * Group terpisah dengan titik pivot di "gimbal" (leher nozzle), sehingga di
 * Phase 3 bisa diarahkan (thrust vectoring) atau diberi efek exhaust yang
 * ditempel di `userData.exhaustAnchor`.
 */
import * as THREE from 'three';
import { PartBuilder, latheZ, rod, pipe, v3, mat } from '../builder.js';

/** Profil nozzle berbentuk bel: cepat melebar lalu hampir lurus */
function bellProfile(throatR, exitR, z0, length, steps = 18) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([throatR + (exitR - throatR) * Math.pow(t, 0.55), z0 - t * length]);
  }
  return pts.reverse(); // lathe dari belakang ke depan
}

function addRing(b, radius, tube, z, key, seg, y = 0, x = 0) {
  const g = new THREE.TorusGeometry(radius, tube, 8, seg);
  b.add(g, key, mat([x, y, z]));
}

function buildEngineMain(materials, q) {
  const group = new THREE.Group();
  group.name = 'EngineMain';
  group.position.set(0, 0, -11.0);            // pivot = sekat belakang
  const b = new PartBuilder('EngineMain', materials);
  const seg = q.radial;

  // Rangka dorong (thrust structure): batang-batang dari sekat ke ruang bakar
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const a2 = a + Math.PI / 8;
    b.add(rod(v3(Math.cos(a) * 0.95, Math.sin(a) * 0.72, 0), v3(Math.cos(a2) * 0.5, Math.sin(a2) * 0.5, -0.75), 0.035, 6), 'titanium');
  }
  addRing(b, 0.5, 0.05, -0.75, 'titanium', seg);
  // Ruang bakar + turbopump
  b.add(latheZ([[0.34, -1.25], [0.5, -1.0], [0.52, -0.7], [0.45, -0.45], [0.2, -0.3]], seg), 'silver');
  b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 12), 'titanium', mat([0.48, 0.25, -0.6], [Math.PI / 2, 0, 0]));
  b.add(pipe([v3(0.48, 0.25, -0.88), v3(0.45, 0.1, -1.05), v3(0.3, 0, -1.15)], 0.05, 12, 6), 'silver');
  // Bel nozzle (dinding tabung pendingin -> normal map garis)
  b.add(latheZ(bellProfile(0.34, 1.22, -1.25, 2.1), seg), 'engineInner');
  addRing(b, 1.22, 0.04, -3.35, 'silver', seg);
  addRing(b, 0.92, 0.028, -2.25, 'titanium', seg);
  // Aktuator gimbal (2 buah)
  for (const [x, y] of [[0.85, 0], [0, 0.65]]) {
    b.add(rod(v3(x, y, -0.02), v3(x * 0.72, y * 0.72, -1.15), 0.06, 8), 'titanium');
    b.add(rod(v3(x * 0.72, y * 0.72, -1.15), v3(x * 0.62, y * 0.62, -1.75), 0.035, 8), 'silver');
  }
  b.build(group);
  group.userData.exhaustAnchor = new THREE.Vector3(0, 0, -3.35);
  return group;
}

function buildNacelle(materials, q, side) {
  const group = new THREE.Group();
  group.name = side > 0 ? 'EngineLeft' : 'EngineRight';
  group.position.set(2.75 * side, -1.3, -10.0);   // pivot = leher nozzle
  const b = new PartBuilder(group.name, materials);
  const seg = Math.round(q.radial * 0.75);

  // Badan nacelle (koordinat lokal: 0 = leher nozzle, depan = +z)
  b.add(latheZ([[0.5, 0.0], [0.72, 0.4], [0.78, 2.0], [0.78, 4.5], [0.7, 5.7], [0.48, 6.4], [0.0, 6.7]], seg), 'coating');
  b.add(latheZ([[0.79, 0.35], [0.8, 0.6], [0.8, 1.1], [0.79, 1.3]], seg), 'graphite');
  // Saluran masuk (intake) di depan
  addRing(b, 0.42, 0.05, 6.35, 'graphite', seg);
  // Pylon ke strake
  b.add(new THREE.BoxGeometry(0.22, 0.4, 4.2), 'titanium', mat([0, 0.8, 3.1]));
  // Nozzle kecil
  b.add(latheZ(bellProfile(0.26, 0.58, 0.0, 1.25, 14), seg), 'engineInner');
  addRing(b, 0.58, 0.03, -1.25, 'silver', seg);
  b.add(rod(v3(0, 0.45, 0.1), v3(0, 0.33, -0.6), 0.035, 6), 'silver');
  b.build(group);
  group.userData.exhaustAnchor = new THREE.Vector3(0, 0, -1.25);
  return group;
}

function buildEngineDetails(materials, q) {
  const b = new PartBuilder('EngineDetails', materials);
  // Pipa propelan dari badan ke nacelle
  for (const side of [1, -1]) {
    b.add(pipe([v3(1.3 * side, -0.55, -8.6), v3(2.0 * side, -0.95, -8.4), v3(2.4 * side, -1.05, -8.0)], 0.06, 16, 6), 'silver');
    b.add(pipe([v3(1.3 * side, -0.35, -9.4), v3(2.0 * side, -0.8, -9.3), v3(2.45 * side, -0.95, -9.0)], 0.04, 16, 6), 'graphite');
  }
  // Pelat pelindung panas di sekeliling mesin utama
  const shield = new THREE.RingGeometry(1.0, 1.35, q.radial, 1);
  b.add(shield, 'graphite', mat([0, 0, -11.05], [0, Math.PI, 0], [1, 0.78, 1]));
  // Penanda chevron oranye di dekat nozzle (peringatan zona panas)
  for (const side of [1, -1]) {
    b.add(new THREE.BoxGeometry(0.04, 0.12, 0.5), 'orange', mat([1.62 * side, 0.55, -9.9], [0, 0, -0.5 * side]));
  }
  return b.build();
}

export function buildEngineSystem(materials, q) {
  const system = new THREE.Group();
  system.name = 'EngineSystem';
  system.add(buildEngineMain(materials, q));
  system.add(buildNacelle(materials, q, 1));
  system.add(buildNacelle(materials, q, -1));
  system.add(buildEngineDetails(materials, q));
  return system;
}
