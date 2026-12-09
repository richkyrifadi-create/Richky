/**
 * landing-gear.js — LandingGear: 3 kaki (tricycle) + pintu bay (GearDetails).
 *
 * Struktur tiap kaki (contoh GearFront):
 *
 *   GearFront            <- pivot di engsel badan. Putar ini untuk melipat kaki.
 *   ├── (mesh strut, brace, pipa hidrolik)
 *   └── GearFront_Shock  <- peredam kejut. Geser sepanjang sumbu strut untuk
 *       │                   efek tertekan saat menyentuh tanah.
 *       └── GearFront_Foot <- footpad. Bisa dimiringkan mengikuti permukaan.
 *
 * Pose deploy/retract disimpan di userData (deployedRotation / retractedRotation)
 * sehingga Phase 3 cukup meng-interpolasi rotasi -> animasi.
 */
import * as THREE from 'three';
import { PartBuilder, latheZ, rod, pipe, v3, mat } from '../builder.js';

export const GROUND_Y = -4.0; // dasar footpad saat kaki terbuka (koordinat model)

const FOOT_PROFILE = [[0.0, 0.0], [0.4, 0.0], [0.45, 0.05], [0.32, 0.15], [0.12, 0.2], [0.0, 0.2]];

function footpad(materials, name, q) {
  const foot = new THREE.Group();
  foot.name = name;
  const b = new PartBuilder(name, materials);
  // dish footpad (diputar dari sumbu Z ke sumbu Y)
  const pad = latheZ(FOOT_PROFILE.map(([r, y]) => [r, y]), Math.round(q.radial * 0.6));
  pad.rotateX(-Math.PI / 2);
  b.add(pad, 'titanium', mat([0, -0.25, 0]));
  b.add(new THREE.SphereGeometry(0.1, 12, 8), 'silver');           // ball joint
  b.add(new THREE.CylinderGeometry(0.06, 0.09, 0.2, 10), 'graphite', mat([0, -0.12, 0]));
  return b.build(foot);
}

/**
 * Bangun satu kaki.
 * @param hinge   posisi engsel di badan
 * @param dir     arah strut (ke bawah, sedikit miring)
 * @param braces  titik tempel brace di badan (lokal terhadap engsel)
 */
function buildLeg(materials, q, { name, hinge, dir, braces, retracted }) {
  const leg = new THREE.Group();
  leg.name = name;
  leg.position.copy(hinge);
  const d = dir.clone().normalize();
  // panjang strut supaya dasar footpad tepat di GROUND_Y
  const L = (hinge.y - GROUND_Y - 0.25) / -d.y;
  const at = (t) => d.clone().multiplyScalar(L * t);

  const b = new PartBuilder(name, materials);
  // Trunnion engsel (poros melintang) + bracket
  b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), 'titanium', mat([0, 0, 0], [0, 0, Math.PI / 2]));
  b.add(new THREE.BoxGeometry(0.12, 0.22, 0.28), 'graphite', mat([0.22, 0.05, 0]));
  b.add(new THREE.BoxGeometry(0.12, 0.22, 0.28), 'graphite', mat([-0.22, 0.05, 0]));
  // Silinder luar strut
  b.add(rod(v3(0, 0, 0), at(0.6), 0.095, 14), 'titanium');
  b.add(rod(at(0.56), at(0.6), 0.115, 14), 'graphite');           // seal ring
  // Brace (penyangga) dengan aktuator
  for (const p of braces) {
    const mid = at(0.48);
    b.add(rod(p, p.clone().lerp(mid, 0.55), 0.05, 8), 'titanium');
    b.add(rod(p.clone().lerp(mid, 0.5), mid, 0.032, 8), 'silver');
    b.add(new THREE.SphereGeometry(0.065, 10, 6), 'silver', mat([p.x, p.y, p.z]));
    b.add(new THREE.SphereGeometry(0.06, 10, 6), 'silver', mat([mid.x, mid.y, mid.z]));
  }
  // Saluran hidrolik di sepanjang strut
  const side = v3(0.13, 0, 0.04);
  b.add(pipe([v3(0.1, 0.05, 0.05), at(0.2).add(side), at(0.45).add(side), at(0.62).add(side)], 0.016, 16, 5), 'graphite');
  // Lampu inspeksi kecil di engsel (menyinari kaki)
  b.add(new THREE.CircleGeometry(0.05, 10), 'lightWhite', mat([0, -0.12, 0.16], [Math.PI / 2, 0, 0]));
  b.build(leg);

  // Peredam kejut (bisa digeser sepanjang strut)
  const shock = new THREE.Group();
  shock.name = `${name}_Shock`;
  shock.position.copy(at(0.58));
  const s = new PartBuilder(shock.name, materials);
  const rest = L * 0.42;
  s.add(rod(v3(0, 0, 0), d.clone().multiplyScalar(rest), 0.06, 12), 'silver');
  // torque link (dua lengan kecil)
  const n = v3(0, 0, 1).cross(d).normalize().multiplyScalar(0.09);
  if (n.lengthSq() < 1e-6) n.set(0.09, 0, 0);
  s.add(rod(n.clone(), d.clone().multiplyScalar(rest * 0.35).add(n.clone().multiplyScalar(1.8)), 0.025, 6), 'graphite');
  s.add(rod(d.clone().multiplyScalar(rest * 0.35).add(n.clone().multiplyScalar(1.8)), d.clone().multiplyScalar(rest * 0.72).add(n), 0.025, 6), 'graphite');
  s.build(shock);
  shock.userData.axis = d.clone();       // arah gerak kompresi
  shock.userData.travel = 0.35;          // meter
  leg.add(shock);

  const foot = footpad(materials, `${name}_Foot`, q);
  foot.position.copy(d.clone().multiplyScalar(rest));
  shock.add(foot);

  leg.userData.deployedRotation = new THREE.Euler(0, 0, 0);
  leg.userData.retractedRotation = retracted;
  return leg;
}

/** Pintu bay: panel tipis dengan engsel; userData menyimpan sudut buka/tutup */
function door(materials, name, { pos, size, axis, openAngle }) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.copy(pos);
  const b = new PartBuilder(name, materials);
  const [w, l] = size;
  // panel berada di sisi +/- dari engsel tergantung arah buka
  b.add(new THREE.BoxGeometry(w, 0.04, l), 'tiles', mat([axis === 'z' ? -Math.sign(openAngle) * w / 2 : 0, 0, axis === 'x' ? l / 2 : 0]));
  b.add(new THREE.BoxGeometry(w * 0.9, 0.03, 0.05), 'titanium', mat([axis === 'z' ? -Math.sign(openAngle) * w / 2 : 0, 0.03, axis === 'x' ? l * 0.2 : 0]));
  b.build(pivot);
  pivot.userData.axis = axis;
  pivot.userData.openAngle = openAngle;
  pivot.rotation[axis] = openAngle;
  return pivot;
}

export function buildLandingGear(materials, q) {
  const gear = new THREE.Group();
  gear.name = 'LandingGear';

  gear.add(buildLeg(materials, q, {
    name: 'GearFront',
    hinge: v3(0, -1.25, 6.4),
    dir: v3(0, -1, 0.1),
    braces: [v3(0, -0.02, -1.1)],
    retracted: new THREE.Euler(Math.PI * 0.5, 0, 0),     // lipat ke belakang
  }));
  for (const side of [1, -1]) {
    gear.add(buildLeg(materials, q, {
      name: side > 0 ? 'GearLeft' : 'GearRight',
      hinge: v3(1.45 * side, -1.15, -5.0),
      dir: v3(0.32 * side, -1, 0),
      braces: [v3(-0.8 * side, -0.05, 0), v3(0, -0.05, 1.0)],
      retracted: new THREE.Euler(0, 0, -Math.PI * 0.5 * side), // lipat ke dalam
    }));
  }

  // GearDetails: pintu bay (terbuka saat kaki turun)
  const details = new THREE.Group();
  details.name = 'GearDetails';
  details.add(door(materials, 'GearDoor_Front_L', { pos: v3(0.42, -1.33, 5.4), size: [0.4, 1.7], axis: 'z', openAngle: -1.35 }));
  details.add(door(materials, 'GearDoor_Front_R', { pos: v3(-0.42, -1.33, 5.4), size: [0.4, 1.7], axis: 'z', openAngle: 1.35 }));
  details.add(door(materials, 'GearDoor_Left', { pos: v3(0.65, -1.62, -5.85), size: [0.75, 1.7], axis: 'z', openAngle: 1.45 }));
  details.add(door(materials, 'GearDoor_Right', { pos: v3(-0.65, -1.62, -5.85), size: [0.75, 1.7], axis: 'z', openAngle: -1.45 }));
  gear.add(details);
  return gear;
}

/**
 * Atur pose landing gear: 1 = terbuka (siap mendarat), 0 = terlipat.
 * Ini bukan animasi — hanya mengatur pose. Phase 3 tinggal memanggil fungsi
 * ini tiap frame dengan nilai 0..1 hasil easing.
 */
export function setGearExtension(landingGear, t) {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  for (const leg of landingGear.children) {
    const d = leg.userData;
    if (d.retractedRotation) {
      leg.rotation.set(
        THREE.MathUtils.lerp(d.retractedRotation.x, d.deployedRotation.x, k),
        THREE.MathUtils.lerp(d.retractedRotation.y, d.deployedRotation.y, k),
        THREE.MathUtils.lerp(d.retractedRotation.z, d.deployedRotation.z, k)
      );
      leg.visible = k > 0.02;
    }
  }
  const details = landingGear.getObjectByName('GearDetails');
  for (const door of details.children) {
    door.rotation[door.userData.axis] = door.userData.openAngle * Math.min(1, k * 1.5);
  }
}
