/**
 * hull.js — MainBody (badan utama) dan Cockpit.
 *
 * Badan dibuat dari LatheGeometry (profil diputar 360°) lalu dipipihkan
 * vertikal (FLATTEN) -> bentuk "lifting body": aerodinamis untuk masuk
 * atmosfer tebal Titan, perut lebar untuk ubin pelindung panas.
 */
import * as THREE from 'three';
import { PartBuilder, latheZ, extrudeShape, rod, pipe, v3, mat } from '../builder.js';

export const FLATTEN = 0.78;

// Profil badan [radius, z] dari ekor (-Z) ke hidung (+Z), dalam meter
const HULL_KEYS = [
  [1.15, -11.0], [1.6, -10.85], [1.95, -10.2], [2.2, -8.8], [2.38, -6.5], [2.45, -3.0],
  [2.38, 0.5], [2.18, 3.5], [1.85, 6.0], [1.45, 8.2], [1.05, 9.9], [0.62, 11.1], [0.3, 11.75], [0.0, 12.0],
];

/** Profil halus (spline) — dipakai ulang oleh part lain untuk "menempel" ke badan */
export function hullProfile(samples = 72) {
  const curve = new THREE.SplineCurve(HULL_KEYS.map(([r, z]) => new THREE.Vector2(r, z)));
  return curve.getSpacedPoints(samples).map((p) => [p.x, p.y]);
}

/** Radius badan pada posisi z tertentu (interpolasi profil) */
export function hullRadiusAt(z, profile = hullProfile(200)) {
  for (let i = 1; i < profile.length; i++) {
    const [r0, z0] = profile[i - 1];
    const [r1, z1] = profile[i];
    if (z >= z0 && z <= z1) return r0 + ((z - z0) / (z1 - z0)) * (r1 - r0);
  }
  return 0;
}

/** Potongan profil antara zMin..zMax (ujung diinterpolasi supaya selalu valid) */
function slice(profile, zMin, zMax, grow) {
  const inner = profile.filter(([, z]) => z > zMin && z < zMax);
  const pts = [[hullRadiusAt(zMin, profile), zMin], ...inner, [hullRadiusAt(zMax, profile), zMax]];
  return pts.map(([r, z]) => [r * grow, z]);
}

export function buildMainBody(materials, q) {
  const seg = q.radial;
  const profile = hullProfile(q.profileSamples);
  const flat = mat([0, 0, 0], [0, 0, 0], [1, FLATTEN, 1]);
  const b = new PartBuilder('MainBody', materials);

  // Kulit utama (cat putih tulang dengan panel)
  b.add(latheZ(profile, seg), 'coating', flat);

  // Ubin pelindung panas di perut (±64° dari bawah), sedikit menonjol
  const PHI = (64 * Math.PI) / 180;
  b.add(latheZ(slice(profile, -10.4, 11.0, 1.008), seg, -PHI, PHI * 2), 'tiles', flat.clone());

  // Hidung karbon-karbon (graphite) — bagian paling panas saat masuk atmosfer
  b.add(latheZ(slice(profile, 10.7, 12.0, 1.01), seg), 'graphite', flat.clone());

  // Garis aksen oranye melingkar (hanya di sisi atas, tidak di atas ubin)
  b.add(latheZ(slice(profile, -1.35, -0.85, 1.006), seg, PHI, Math.PI * 2 - PHI * 2), 'orange', flat.clone());
  // Pita graphite dekat ekor
  b.add(latheZ(slice(profile, -10.2, -9.5, 1.006), seg), 'graphite', flat.clone());

  // Sekat belakang (aft bulkhead) tempat mesin utama dipasang
  const bulk = new THREE.CircleGeometry(1.2, seg);
  b.add(bulk, 'graphite', mat([0, 0, -10.98], [0, Math.PI, 0], [1, FLATTEN, 1]));

  // Strake / chine samping: sayap rendah yang menyatu dengan badan
  const strake = [[1.4, -9.6], [2.4, -9.3], [4.4, -8.2], [4.7, -7.4], [3.0, 1.5], [1.4, 4.0]];
  for (const side of [1, -1]) {
    const pts = strake.map(([x, z]) => [x * side, z]);
    if (side < 0) pts.reverse();
    const g = extrudeShape(pts, 0.1, 0.03);
    g.rotateX(Math.PI / 2);
    b.add(g, 'coating', mat([0, -0.35, 0]));
    // tepi depan dari graphite (pelindung panas)
    b.add(rod(v3(4.7 * side, -0.35, -7.4), v3(3.0 * side, -0.35, 1.5), 0.075, 8), 'graphite');
    b.add(rod(v3(3.0 * side, -0.35, 1.5), v3(1.5 * side, -0.35, 3.9), 0.075, 8), 'graphite');
    // ujung strake: pelat tegak kecil (winglet)
    const tip = extrudeShape([[-8.3, 0], [-7.2, 0], [-7.9, 0.55], [-8.5, 0.6]], 0.06, 0.015);
    tip.rotateY(-Math.PI / 2);
    b.add(tip, 'graphite', mat([4.55 * side, -0.33, 0]));
  }

  // Sirip ekor ganda yang dimiringkan keluar
  const fin = [[-10.6, 0], [-6.9, 0], [-9.0, 2.2], [-10.85, 2.4]];
  for (const side of [1, -1]) {
    const g = extrudeShape(fin, 0.12, 0.03);
    g.rotateY(-Math.PI / 2);
    b.add(g, 'coating', mat([0.72 * side, 1.25, 0], [0, 0, -0.38 * side]));
    // ujung sirip oranye
    const cap = extrudeShape([[-10.85, 2.15], [-9.17, 2.0], [-9.0, 2.2], [-10.85, 2.4]], 0.14, 0.02);
    cap.rotateY(-Math.PI / 2);
    b.add(cap, 'orange', mat([0.72 * side, 1.25, 0], [0, 0, -0.38 * side]));
  }

  return b.build();
}

/** Kokpit: kanopi kaca gelap reflektif + rangka */
export function buildCockpit(materials, q) {
  const b = new PartBuilder('Cockpit', materials);
  const C = v3(0, 0.98, 7.15);
  const R = v3(0.95, 0.6, 2.3);

  const canopy = new THREE.SphereGeometry(1, q.radial, Math.round(q.radial / 3), 0, Math.PI * 2, 0, Math.PI / 2);
  b.add(canopy, 'glass', mat([C.x, C.y, C.z], [0, 0, 0], [R.x, R.y, R.z]));

  const onCanopy = (x, z, lift = 1.015) => {
    const nx = x / R.x;
    const nz = (z - C.z) / R.z;
    const ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
    return v3(x * lift, C.y + ny * R.y * lift, C.z + (z - C.z) * lift);
  };
  const frameR = 0.032;

  // Bingkai dasar kanopi (cincin elips)
  const rim = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    rim.push(v3(Math.cos(a) * R.x * 1.02, C.y + 0.01, C.z + Math.sin(a) * R.z * 1.02));
  }
  b.add(pipe(rim, 0.05, 96, 6), 'graphite');

  // Rangka memanjang di tengah
  const spine = [];
  for (let i = 0; i <= 16; i++) spine.push(onCanopy(0, C.z - R.z * 0.92 + (i / 16) * R.z * 1.84));
  b.add(pipe(spine, frameR, 32, 6), 'graphite');

  // Rangka melintang (membagi kaca jadi panel seperti kokpit asli)
  for (const dz of [-1.15, 0.05, 1.15]) {
    const z = C.z + dz;
    const f = Math.sqrt(1 - (dz / R.z) ** 2);
    const arc = [];
    for (let i = 0; i <= 16; i++) arc.push(onCanopy(-R.x * f * 0.98 + (i / 16) * R.x * f * 1.96, z));
    b.add(pipe(arc, frameR, 24, 6), 'graphite');
  }
  // Sensor kecil di depan kanopi
  b.add(new THREE.SphereGeometry(0.09, 12, 8), 'silver', mat([0, 1.0, 9.55]));
  return b.build();
}
