/**
 * spacecraft-scene.js — Memasukkan spacecraft ke scene Saturnus Phase 1
 * TANPA mengubah file Phase 1. Semua dilakukan lewat API publik SaturnScene:
 * scene.scene, scene.camera, scene.rig, scene.sunDir, scene.onFrame().
 *
 * Skala: Saturnus di scene = 10 unit untuk 60.268 km. Kapal 26 m pada skala
 * itu hanya 0,000004 unit (tak terlihat). Jadi dipakai "forced perspective":
 * kapal diletakkan dekat kamera dan diskalakan agar tampil ±24% lebar layar,
 * persis seperti trik kamera di film. Lihat docs/spacecraft-phase2.md.
 */
import * as THREE from 'three';
import { loadSpacecraft } from './spacecraft/loader.js';
import { createSpaceLighting } from './spacecraft/lighting.js';

export const SHIP_LAYOUTS = {
  landscape: { screen: [0.42, 0.5], depth: 0.24, widthFraction: 0.26, heading: [-0.8, -0.1, 0.6], bank: -0.38 },
  portrait: { screen: [-0.08, 0.6], depth: 0.24, widthFraction: 0.55, heading: [-0.8, -0.1, 0.6], bank: -0.38 },
};

const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _f = new THREE.Vector3();
const _m = new THREE.Matrix4();

export async function attachSpacecraft(saturnScene) {
  const s = saturnScene;
  const high = s.quality.name === 'high';
  const ship = await loadSpacecraft({
    detail: high ? 'high' : 'low',
    anisotropy: Math.min(4, s.renderer.capabilities.getMaxAnisotropy()),
  });

  const lighting = createSpaceLighting({
    renderer: s.renderer,
    scene: s.scene,
    sunDir: s.sunDir.value,
    shadows: high,
    shadowMapSize: 1024,
  });
  s.scene.add(ship.object);
  ship.setGearExtension(0); // di luar angkasa kaki terlipat

  let lastW = 0, lastH = 0;
  const saturnCenter = new THREE.Vector3();

  function place() {
    const L = s.rig.width / s.rig.height >= 1.05 ? SHIP_LAYOUTS.landscape : SHIP_LAYOUTS.portrait;
    const cam = s.camera;
    // posisi: titik di layar (NDC) pada kedalaman tertentu
    s.rig.screenToWorld(L.screen, L.depth, ship.object.position);
    // skala: panjang kapal = widthFraction x lebar layar pada jarak itu
    const dist = cam.position.distanceTo(ship.object.position);
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect;
    const scale = (L.widthFraction * 2 * dist * tanH) / ship.size.z;
    ship.object.scale.setScalar(scale);
    // orientasi relatif kamera: hidung ke kiri & menjauh, sedikit miring (bank)
    _r.setFromMatrixColumn(cam.matrixWorld, 0);
    _u.setFromMatrixColumn(cam.matrixWorld, 1);
    _f.setFromMatrixColumn(cam.matrixWorld, 2).negate();
    const [hx, hy, hz] = L.heading;
    const fwd = new THREE.Vector3().addScaledVector(_r, hx).addScaledVector(_u, hy).addScaledVector(_f, hz).normalize();
    const up = _u.clone().applyAxisAngle(fwd, L.bank).projectOnPlane(fwd).normalize();
    const port = new THREE.Vector3().crossVectors(up, fwd).normalize();
    _m.makeBasis(port, up, fwd);
    ship.object.quaternion.setFromRotationMatrix(_m);
    ship.object.updateMatrixWorld(true);

    s.saturn.object.getWorldPosition(saturnCenter);
    lighting.saturnshine.position.copy(saturnCenter);
    lighting.fitTo(ship.object, (ship.size.length() / 2) * scale);
  }

  const off = s.onFrame(() => {
    if (s.rig.width !== lastW || s.rig.height !== lastH) {
      lastW = s.rig.width; lastH = s.rig.height;
      place();
    }
  });

  return {
    ship, lighting,
    /** Phase 3: hentikan penempatan otomatis supaya kapal bisa dianimasikan bebas */
    release() { off(); },
    dispose() { off(); ship.dispose(); lighting.dispose(); },
  };
}
