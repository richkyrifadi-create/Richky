/**
 * camera-rig.js — Mengatur kamera & komposisi.
 *
 * Ide utama: kamera selalu "melihat" pusat Saturnus, lalu frustum digeser
 * dengan camera.setViewOffset (seperti lens shift kamera film). Hasilnya
 * Saturnus bisa diletakkan di sepertiga kiri layar tanpa perspektifnya miring.
 *
 * Jarak kamera dihitung dari ukuran layar supaya lebar cincin selalu
 * menempati porsi layar yang sama -> responsif di desktop maupun mobile.
 *
 * mode 'auto'   : drift sinematik pelan + parallax mouse (Phase 1)
 * mode 'manual' : rig tidak menyentuh kamera, Phase 2 (animasi roket) bebas
 *                 menggerakkan kamera sendiri.
 */
import * as THREE from 'three';
import { LAYOUTS, CAMERA_MOTION } from './config.js';

const DEG = Math.PI / 180;

export class CameraRig {
  constructor(camera, { target, planetRadius, ringRadius, axialTilt }) {
    this.camera = camera;
    this.target = target.clone();
    this.planetRadius = planetRadius;
    this.ringRadius = ringRadius;
    this.axialTilt = axialTilt;
    this.mode = 'auto';
    this.motion = true;
    this.layout = null;
    this.distance = 100;
    this.width = 1;
    this.height = 1;

    this._pointer = new THREE.Vector2();
    this._parallax = new THREE.Vector2();
    this._tmp = new THREE.Vector3();
  }

  /** Pilih preset & hitung jarak kamera berdasarkan ukuran viewport. */
  setViewport(width, height) {
    this.width = width;
    this.height = height;
    const aspect = width / height;
    const L = aspect >= 1.05 ? LAYOUTS.landscape : LAYOUTS.portrait;
    this.layout = L;

    const cam = this.camera;
    cam.fov = L.fov;
    cam.aspect = aspect;

    const tanV = Math.tan((L.fov * DEG) / 2);
    const tanH = tanV * aspect;

    // Lebar: setengah lebar cincin / (porsi layar * tan(setengah FOV horizontal))
    const dWidth = this.ringRadius / (L.ringWidthFraction * tanH);

    // Tinggi: elips cincin yang dimiringkan + planet
    const a = this.ringRadius;
    const b = this.ringRadius * Math.sin(L.elevation);
    const th = this.axialTilt;
    const ellipseHalfH = Math.sqrt(a * a * Math.sin(th) ** 2 + b * b * Math.cos(th) ** 2);
    const halfH = Math.max(ellipseHalfH, this.planetRadius * 1.02);
    const dHeight = halfH / (L.maxHeightFraction * tanV);

    this.distance = Math.max(dWidth, dHeight);
    cam.near = 0.5;
    cam.far = 4000;

    // Lens shift: geser frustum agar Saturnus berada di saturnScreen
    const [sx, sy] = L.saturnScreen;
    cam.setViewOffset(width, height, (-sx * width) / 2, (sy * height) / 2, width, height);
    cam.updateProjectionMatrix();

    this._applyPose(0, 0);
    return L;
  }

  /** Posisi kamera pada orbit di sekitar target (spherical coordinates). */
  _applyPose(dAz, dEl) {
    const L = this.layout;
    const az = L.azimuth + dAz;
    const el = L.elevation + dEl;
    const d = this.distance;
    this.camera.position.set(
      this.target.x + d * Math.cos(el) * Math.sin(az),
      this.target.y + d * Math.sin(el),
      this.target.z + d * Math.cos(el) * Math.cos(az)
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  /**
   * Ubah posisi layar (NDC) + kedalaman menjadi posisi world.
   * Dipakai untuk menaruh Titan supaya tidak terpotong di layar mana pun.
   */
  screenToWorld(ndc, depthFactor, out = new THREE.Vector3()) {
    const cam = this.camera;
    out.set(ndc[0], ndc[1], 0.5).unproject(cam).sub(cam.position).normalize();
    return out.multiplyScalar(this.distance * depthFactor).add(cam.position);
  }

  /** Posisi X (NDC) tepi kanan cincin di layar (perkiraan) */
  ringEdgeNdc(ringRadius) {
    const right = this._tmp.setFromMatrixColumn(this.camera.matrixWorld, 0);
    return right.multiplyScalar(ringRadius).add(this.target).project(this.camera).x;
  }

  setPointer(nx, ny) {
    this._pointer.set(nx, ny);
  }

  update(time) {
    if (this.mode !== 'auto' || !this.layout) return;
    if (!this.motion) { this._applyPose(0, 0); return; }
    const M = CAMERA_MOTION;
    const w = (time / M.driftPeriod) * Math.PI * 2;
    this._parallax.lerp(this._pointer, M.parallaxEase);
    const dAz = Math.sin(w) * M.driftAzimuth + this._parallax.x * M.parallax;
    const dEl = Math.sin(w * 0.7 + 1.3) * M.driftElevation - this._parallax.y * M.parallax * 0.5;
    this._applyPose(dAz, dEl);
  }
}
