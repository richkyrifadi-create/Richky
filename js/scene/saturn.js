/**
 * saturn.js — Membangun sistem Saturnus:
 *
 *   saturnSystem (Group)       <- dimiringkan (axial tilt), posisi di world
 *   ├── planet (Mesh)          <- bola radius 1, di-scale jadi pepat, berputar
 *   │   └── atmosphere (Mesh)  <- cangkang pendar tipis
 *   └── rings (Mesh)           <- RingGeometry, tidak ikut berputar
 *
 * Cincin dipisah dari planet agar rotasi planet tidak memutar tekstur cincin,
 * dan agar nanti di Phase 2 bisa dianimasikan / di-fade secara terpisah.
 */
import * as THREE from 'three';
import { SATURN } from './config.js';
import {
  planetVertex, planetFragment,
  atmosphereVertex, atmosphereFragment,
  ringVertex, ringFragment, additiveLight,
} from './shaders.js';

export function createSaturn({ textures, sunDir, quality }) {
  const R = SATURN.radius;
  const group = new THREE.Group();
  group.name = 'SaturnSystem';
  group.rotation.z = SATURN.axialTilt;

  const ringInner = SATURN.ringInner * R;
  const ringOuter = SATURN.ringOuter * R;
  const ringNormal = new THREE.Vector3();   // diisi di update() (world space)
  const ringCenter = new THREE.Vector3();

  /* ---- Planet ---- */
  const [ws, hs] = quality.sphereSegments;
  const planetGeo = new THREE.SphereGeometry(1, ws, hs);
  const planetMat = new THREE.ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    defines: { RING_SHADOW: '' },
    uniforms: {
      uMap: { value: textures.saturn },
      uSunDir: sunDir,                       // uniform dibagi bersama (objek yang sama)
      uSunIntensity: { value: 1.45 },
      uAmbient: { value: 0.012 },
      uHazeColor: { value: new THREE.Color(SATURN.atmosphere.color) },
      uHazeAmount: { value: 0.06 },
      uRimStrength: { value: 0.22 },
      uLimbDarkening: { value: 0.42 },
      uRingTex: { value: textures.rings },
      uRingInner: { value: ringInner },
      uRingOuter: { value: ringOuter },
      uRingCenter: { value: ringCenter },
      uRingNormal: { value: ringNormal },
    },
  });
  const planet = new THREE.Mesh(planetGeo, planetMat);
  planet.name = 'Saturn';
  planet.scale.set(R, R * (1 - SATURN.flattening), R);
  group.add(planet);

  /* ---- Atmosphere ---- */
  const atm = SATURN.atmosphere;
  const shellRadius = 1 + atm.thickness * 6;
  const atmGeo = new THREE.SphereGeometry(shellRadius, 96, 48);
  const atmMat = new THREE.ShaderMaterial({
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    uniforms: {
      uSunDir: sunDir,
      uColor: { value: new THREE.Color(atm.color) },
      uThickness: { value: atm.thickness },
      uIntensity: { value: atm.intensity },
      uShellRadius: { value: shellRadius },
      uForward: { value: 0.3 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    ...additiveLight,
  });
  const atmosphere = new THREE.Mesh(atmGeo, atmMat);
  atmosphere.name = 'SaturnAtmosphere';
  atmosphere.renderOrder = 1;
  planet.add(atmosphere);

  /* ---- Rings ---- */
  const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, quality.ringSegments, 1);
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: ringVertex,
    fragmentShader: ringFragment,
    uniforms: {
      uRingTex: { value: textures.rings },
      uInner: { value: ringInner },
      uOuter: { value: ringOuter },
      uSunDir: sunDir,
      uNormal: { value: ringNormal },
      uPlanetCenter: { value: ringCenter },
      uPlanetRadius: { value: R },
      uSunIntensity: { value: 1.35 },
      uOpacity: { value: 1 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const rings = new THREE.Mesh(ringGeo, ringMat);
  rings.name = 'SaturnRings';
  rings.rotation.x = -Math.PI / 2;   // RingGeometry dibuat di bidang XY -> putar ke XZ
  rings.renderOrder = 2;
  group.add(rings);

  const _up = new THREE.Vector3(0, 1, 0);

  return {
    object: group,
    planet,
    rings,
    atmosphere,
    radius: R,
    ringOuterRadius: ringOuter,
    /** dipanggil tiap frame */
    update(time, dt, animate) {
      if (animate) planet.rotation.y += SATURN.spinSpeed * dt;
      // Normal & pusat cincin dalam world space (berubah jika group dianimasikan)
      group.updateMatrixWorld();
      ringNormal.copy(_up).applyQuaternion(group.getWorldQuaternion(_q)).normalize();
      group.getWorldPosition(ringCenter);
    },
    dispose() {
      planetGeo.dispose(); planetMat.dispose();
      atmGeo.dispose(); atmMat.dispose();
      ringGeo.dispose(); ringMat.dispose();
    },
  };
}

const _q = new THREE.Quaternion();
