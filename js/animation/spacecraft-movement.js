/**
 * spacecraft-movement.js — (A) gerak & (B) rotasi spacecraft.
 *
 * Posisi kapal = titik pada kurva CatmullRom (jalur halus melewati waypoint)
 * yang dimajukan oleh profil kecepatan (progress.js) -> akselerasi/deselerasi
 * terasa punya momentum. Orientasi dihitung dari arah kurva (tangent) +
 * bank otomatis saat berbelok + parameter roll/pitch dari timeline GSAP.
 */
import * as THREE from 'three';
import { createProgress } from './progress.js';
import {
  SPACE_PATH, SPACE_SPEED, SURFACE_PATH, SURFACE_SPEED, SHIP_LENGTH_SPACE, SHIP_REST_Y, T_SWITCH, T_TOUCHDOWN,
} from './storyboard.js';

const DEG = Math.PI / 180;
const _t = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _z = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

export function createShipMotion(ship) {
  const spaceCurve = new THREE.CatmullRomCurve3(SPACE_PATH, false, 'centripetal');
  const surfCurve = new THREE.CatmullRomCurve3(SURFACE_PATH, false, 'centripetal');
  const spaceProg = createProgress(SPACE_SPEED);
  const surfProg = createProgress(SURFACE_SPEED);
  const spaceLen = spaceCurve.getLength();
  const surfLen = surfCurve.getLength();
  const spaceScale = SHIP_LENGTH_SPACE / ship.size.z;

  // Arah hadap (yaw) di permukaan: arah datang jalur turun (horizontal)
  const a = SURFACE_PATH[0], b = SURFACE_PATH[SURFACE_PATH.length - 1];
  const surfYaw = Math.atan2(b.x - a.x, b.z - a.z);

  const info = {
    stage: 'space',
    position: new THREE.Vector3(),
    forward: new THREE.Vector3(0, 0, 1),     // arah hadap horizontal-ish (untuk kamera)
    velocity: new THREE.Vector3(),           // world units / detik
    speed: 0,                                // 0..1 relatif puncak
    length: SHIP_LENGTH_SPACE,               // panjang kapal di world stage aktif
    scale: spaceScale,
    altitude: 0,                             // meter di atas tanah (surface)
  };

  function applySpace(t, s) {
    const u = spaceProg.at(t);
    spaceCurve.getPointAt(u, info.position);
    spaceCurve.getTangentAt(u, _t);
    spaceCurve.getTangentAt(Math.min(1, u + 0.01), _t2);
    // bank otomatis: belok kiri -> miring kiri (seperti pesawat)
    const turn = _t.x * _t2.z - _t.z * _t2.x;
    const autoRoll = THREE.MathUtils.clamp(-turn * 40, -0.5, 0.5);

    // "mengapung" pelan sebelum mesin menyala
    const idle = Math.max(0, 1 - t / 2.5);
    info.position.y += Math.sin(t * 1.3) * 0.004 * idle;

    _m.lookAt(_t2.copy(info.position).add(_t), info.position, UP);
    ship.object.quaternion.setFromRotationMatrix(_m);
    const wobble = Math.sin(t * 0.9) * 0.6 * DEG;
    _q.setFromAxisAngle(_z, autoRoll + s.roll * DEG + wobble);
    ship.object.quaternion.multiply(_q);
    ship.object.position.copy(info.position);
    ship.object.scale.setScalar(spaceScale);

    info.forward.copy(_t);
    info.velocity.copy(_t).multiplyScalar(spaceLen * spaceProg.rate(t));
    info.speed = spaceProg.speed(t);
    info.length = SHIP_LENGTH_SPACE;
    info.scale = spaceScale;
  }

  function applySurface(t, s, compression) {
    const u = surfProg.at(t);
    surfCurve.getPointAt(u, info.position);
    surfCurve.getTangentAt(u, _t);
    if (t >= T_TOUCHDOWN) info.position.set(0, SHIP_REST_Y, 0);
    info.position.y -= compression;             // kapal "duduk" di peredam kejut

    const settle = THREE.MathUtils.clamp((T_TOUCHDOWN - t) / 3, 0, 1);
    const sway = Math.sin(t * 1.7) * 0.8 * DEG * settle;   // goyangan halus saat turun
    _e.set(-s.pitch * DEG, surfYaw, s.roll2 * DEG + sway);
    ship.object.quaternion.setFromEuler(_e);
    ship.object.position.copy(info.position);
    ship.object.scale.setScalar(1);

    info.forward.set(Math.sin(surfYaw), 0, Math.cos(surfYaw));
    const v = t < T_TOUCHDOWN ? surfLen * surfProg.rate(t) : 0;
    info.velocity.copy(_t).multiplyScalar(v);
    info.speed = t < T_TOUCHDOWN ? surfProg.speed(t) : 0;
    info.length = ship.size.z;
    info.scale = 1;
    info.altitude = info.position.y - SHIP_REST_Y;
  }

  return {
    info,
    spaceCurve,
    surfaceCurve: surfCurve,
    /** kecepatan turun (m/s) tepat saat touchdown -> dipakai simulasi peredam */
    touchdownSpeed: surfLen * surfProg.rate(T_TOUCHDOWN - 0.001) * Math.abs(surfCurve.getTangentAt(0.999).y),
    apply(t, state, compression = 0) {
      info.stage = t < T_SWITCH ? 'space' : 'surface';
      if (info.stage === 'space') applySpace(t, state);
      else applySurface(t, state, compression);
      ship.object.updateMatrixWorld(true);
      return info;
    },
  };
}
