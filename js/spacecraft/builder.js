/**
 * builder.js — Alat bantu membangun model prosedural.
 *
 * PartBuilder mengumpulkan banyak potongan geometry kecil, lalu
 * menggabungkannya menjadi SATU mesh per material. Contoh: 40 baut + 6 pipa
 * titanium di landing gear -> 1 draw call, bukan 46.
 *
 * Satuan model: 1 unit = 1 meter. Hidung pesawat menghadap +Z, atas = +Y,
 * sisi kiri pilot (port) = +X. Dengan konvensi ini, ship.lookAt(target)
 * langsung mengarahkan hidung ke target (penting untuk animasi Phase 3).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

export class PartBuilder {
  constructor(name, materials) {
    this.name = name;
    this.materials = materials;
    this.buckets = new Map(); // materialKey -> BufferGeometry[]
  }

  /** Tambahkan geometry (sudah di posisi lokal part) dengan material tertentu */
  add(geometry, materialKey, matrix) {
    if (matrix) geometry.applyMatrix4(matrix);
    // Samakan atribut supaya bisa di-merge (semua butuh position, normal, uv)
    if (!geometry.attributes.uv) {
      const n = geometry.attributes.position.count;
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    for (const key of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
    }
    if (!this.buckets.has(materialKey)) this.buckets.set(materialKey, []);
    this.buckets.get(materialKey).push(g);
    return this;
  }

  /** Gabungkan -> THREE.Group berisi satu Mesh per material */
  build(group = new THREE.Group()) {
    group.name = group.name || this.name;
    for (const [key, list] of this.buckets) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.materials[key]);
      mesh.name = `${this.name}_${key}`;
      const isLight = key.startsWith('light');
      mesh.castShadow = !isLight;
      mesh.receiveShadow = !isLight;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

/** Silinder dari titik a ke titik b (untuk strut, pipa, antena) */
export function rod(a, b, radius, segments = 10, radiusB = radius) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(radiusB, radius, len, segments, 1, false);
  _dir.subVectors(b, a).normalize();
  _q.setFromUnitVectors(_up, _dir);
  _m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
  return g.applyMatrix4(_m);
}

/** Pipa mengikuti kurva titik-titik (saluran hidrolik, bahan bakar) */
export function pipe(points, radius, tubular = 24, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false);
}

/**
 * Lathe sepanjang sumbu Z. profile = [[radius, z], ...] dari belakang ke depan.
 * phiStart/phiLength: sudut 0 = bawah (perut), berputar ke sisi +X.
 */
export function latheZ(profile, segments, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0001), z));
  const g = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  g.rotateX(Math.PI / 2); // sumbu lathe (Y) -> Z ; sudut 0 menghadap -Y (bawah)
  return g;
}

/** Bentuk 2D (titik [x, y]) di-extrude setebal depth, dengan bevel halus */
export function extrudeShape(points, depth, bevel = 0.02) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (pos, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale)
  );
