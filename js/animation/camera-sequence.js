/**
 * camera-sequence.js — (C) koreografi kamera.
 *
 * Kamera tidak diberi koordinat acak. Posisinya selalu dihitung dari
 * "rig" sinematik di sekitar kapal:
 *
 *   camAz   : sudut horizontal (0 = depan kapal, 90 = sisi kiri/port, 180 = belakang)
 *   camEl   : sudut vertikal (+ = dari atas, - = dari bawah)
 *   camDist : jarak dalam satuan PANJANG KAPAL (sama di stage space & surface)
 *   look*   : ke mana kamera melihat (kapal, sedikit di depan, Saturnus, Titan)
 *   camFov  : focal length (field of view)
 *
 * GSAP meng-animasikan angka-angka ini dengan easing -> gerakan selalu halus,
 * kamera mengorbit kapal (tidak menembusnya) dan konsisten antar shot.
 */
import * as THREE from 'three';
import { TITAN_POSITION } from './storyboard.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3();
const _p = new THREE.Vector3();
const _off = new THREE.Vector3();
const _look = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const SATURN_CENTER = new THREE.Vector3(0, 0, 0);
const _dirA = new THREE.Vector3();
const _dirB = new THREE.Vector3();

/** noise halus deterministik (jumlah sinus) untuk handheld / getaran */
const wobble = (t, seed) => Math.sin(t * 1.7 + seed) * 0.6 + Math.sin(t * 3.1 + seed * 2.3) * 0.3 + Math.sin(t * 7.3 + seed * 5.1) * 0.1;

export function createCameraSequence(camera) {
  const out = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 };

  return {
    out,
    /**
     * @param state   nilai dari timeline
     * @param ship    info dari spacecraft-movement (position, forward, length, stage)
     * @param view    { aspect }
     * @param opts    { shake: number (meter-relatif), heightAt?: fn, reduced }
     */
    apply(state, ship, view, opts = {}) {
      const L = ship.length;
      const portrait = view.aspect < 1;
      // Layar portrait: mundur sedikit & FOV lebih lebar supaya kapal tidak terpotong
      const distMul = portrait ? 1 + (1 - view.aspect) * 1.6 : 1;
      // Portrait: target pandang lebih dekat ke kapal (layar sempit secara horizontal)
      const lookMul = portrait ? Math.max(0.35, view.aspect) : 1;
      const fov = portrait ? Math.min(72, state.camFov * (1 + (1 - view.aspect) * 0.55)) : state.camFov;

      // Rangka horizontal kapal (kamera tidak ikut "roll" bersama kapal)
      _f.copy(ship.forward).setY(0);
      if (_f.lengthSq() < 1e-6) _f.set(0, 0, 1);
      _f.normalize();
      const port = _tmp.crossVectors(UP, _f).normalize();

      const az = state.camAz * DEG, el = state.camEl * DEG;
      const d = state.camDist * L * distMul;
      _off.set(0, 0, 0)
        .addScaledVector(_f, Math.cos(az) * Math.cos(el) * d)
        .addScaledVector(port, Math.sin(az) * Math.cos(el) * d)
        .addScaledVector(UP, Math.sin(el) * d);
      // frameSaturn: geser kamera ke garis Saturnus->kapal (over-the-shoulder),
      // sehingga kapal kecil tampil di depan sisi Saturnus yang terang.
      if (ship.stage === 'space' && state.frameSaturn > 0) {
        _dirB.copy(ship.position).sub(SATURN_CENTER).normalize();
        _dirA.set(0, 0, 0)
          .addScaledVector(_dirB, 0.9 * d)
          .addScaledVector(UP, 0.5 * d)
          .addScaledVector(_f, -0.35 * d);
        _off.lerp(_dirA, state.frameSaturn);
      }
      _p.copy(ship.position).add(_off);

      // Target pandang: kapal (+ sedikit ke depan/atas), lalu dicampur ke Saturnus/Titan
      _look.copy(ship.position).addScaledVector(_f, state.lookAhead * lookMul * L).addScaledVector(UP, state.lookUp * L);
      if (ship.stage === 'space' && (state.lookSaturn > 0 || state.lookTitan > 0)) {
        // Campur ARAH pandang (bukan titik), supaya objek jauh tidak "menarik"
        // kamera berlebihan: 0.3 = berputar 30% dari arah kapal ke arah Saturnus.
        const dist = _look.distanceTo(_p);
        _dirA.copy(_look).sub(_p).normalize();
        if (state.lookSaturn > 0) _dirA.lerp(_dirB.copy(SATURN_CENTER).sub(_p).normalize(), state.lookSaturn * lookMul).normalize();
        if (state.lookTitan > 0) _dirA.lerp(_dirB.copy(TITAN_POSITION).sub(_p).normalize(), state.lookTitan * lookMul).normalize();
        _look.copy(_p).addScaledVector(_dirA, dist);
      }

      // Getaran: handheld halus + guncangan pendaratan / mesin
      const t = opts.time || 0;
      const sh = (opts.reduced ? 0 : 1) * (0.0035 + (opts.shake || 0)) * L;
      _p.x += wobble(t, 1.1) * sh;
      _p.y += wobble(t, 2.7) * sh;
      _p.z += wobble(t, 4.2) * sh;

      // Jangan menembus tanah di permukaan Titan
      if (ship.stage === 'surface' && opts.heightAt) {
        const ground = opts.heightAt(_p.x, _p.z) + 1.6;
        if (_p.y < ground) _p.y = ground;
      }

      out.position.copy(_p);
      out.target.copy(_look);
      out.fov = fov;

      camera.position.copy(_p);
      camera.lookAt(_look);
      camera.fov = fov;
      camera.near = ship.stage === 'space' ? 0.004 : 0.2;
      camera.far = ship.stage === 'space' ? 4000 : 6000;
      // Lens shift (geser komposisi tanpa memutar kamera). Phase 3 = 0 -> tanpa shift.
      // Dipakai hero Phase 4: kapal di kanan (landscape) / di bawah (portrait).
      const lx = portrait ? state.pLensX || 0 : state.lensX || 0;
      const ly = portrait ? state.pLensY || 0 : state.lensY || 0;
      if (lx || ly) {
        const H = 1000, W = H * view.aspect;
        camera.setViewOffset(W, H, -lx * W * 0.5, ly * H * 0.5, W, H);
      } else {
        camera.clearViewOffset();     // matikan lens-shift komposisi Phase 1
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return out;
    },
  };
}

/**
 * Track GSAP kamera — 7 shot:
 * 1 rear tracking, 2 three-quarter, 3 wide Saturn reveal, 4 Titan approach,
 * 5 atmospheric descent, 6 landing close-up, 7 final wide.
 */
export function cameraTracks(tl, s) {
  // 1 — Rear tracking (0–4): dorong masuk perlahan
  tl.to(s, { camDist: 1.35, camEl: 7, duration: 4, ease: 'sine.inOut' }, 0);
  // 2 — Three-quarter (4–9): orbit dari belakang ke 3/4 belakang-samping, cincin mulai jadi fokus
  tl.to(s, { camAz: 140, camEl: 13, camDist: 2.1, lookAhead: 0.6, duration: 5, ease: 'sine.inOut' }, 4);
  tl.to(s, { lookSaturn: 0.12, duration: 4, ease: 'sine.inOut' }, 5);
  // 3 — Wide Saturn reveal (9–13): mundur jauh -> skala kapal vs planet
  tl.to(s, { camDist: 14, frameSaturn: 1, camFov: 44, duration: 3.4, ease: 'power2.inOut' }, 9);
  tl.to(s, { lookSaturn: 0.45, lookAhead: 0, duration: 3.0, ease: 'sine.inOut' }, 9.2);
  // 4 — Titan approach (13–17): kembali ke kapal, Titan di depan; lalu sudut depan-bawah
  tl.to(s, { camDist: 1.7, camAz: 165, camEl: 8, camFov: 40, frameSaturn: 0, lookSaturn: 0, duration: 2.3, ease: 'power3.inOut' }, 12.6);
  tl.to(s, { lookTitan: 0.5, duration: 1.8, ease: 'sine.inOut' }, 13.0);
  tl.to(s, { camAz: 140, camEl: 11, camDist: 2.2, lookTitan: 0.35, duration: 1.9, ease: 'sine.inOut' }, 15.0);
  // 5 — Atmospheric descent (17–21): stage permukaan, belakang-samping atas
  tl.set(s, { camAz: 148, camEl: 13, camDist: 1.65, camFov: 42, lookAhead: 0.35, lookUp: -0.05 }, 17.0);
  tl.to(s, { camAz: 118, camEl: 6, camDist: 1.3, duration: 4, ease: 'sine.inOut' }, 17.0);
  // 6 — Landing close-up (21–24): rendah di samping, fokus ke kaki
  tl.to(s, { camAz: 76, camEl: -1.5, camDist: 0.95, lookAhead: 0, lookUp: -0.07, camFov: 38, duration: 2.6, ease: 'sine.inOut' }, 20.8);
  // 7 — Final wide (24–29): mundur & naik perlahan, Saturnus di langit, lalu berhenti
  tl.to(s, { camAz: 38, camEl: 9, camDist: 3.0, lookUp: 0.5, camFov: 40, duration: 5, ease: 'power2.inOut' }, 24.0);
}
