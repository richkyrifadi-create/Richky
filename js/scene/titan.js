/**
 * titan.js — Titan, bulan terbesar Saturnus.
 *
 * Ciri khas Titan: atmosfer nitrogen tebal berkabut oranye-cokelat yang
 * menutupi permukaan. Jadi tampilannya dibuat dari 3 lapisan:
 *   1. Permukaan bertekstur samar (titan-1k.jpg)
 *   2. Kabut tebal di shader planet (uHazeAmount tinggi)
 *   3. Cangkang atmosfer tebal yang tetap bercahaya saat backlit
 */
import * as THREE from 'three';
import { TITAN } from './config.js';
import { planetVertex, planetFragment, atmosphereVertex, atmosphereFragment, additiveLight } from './shaders.js';

export function createTitan({ textures, sunDir, quality }) {
  const group = new THREE.Group();
  group.name = 'TitanSystem';

  const [ws, hs] = quality.sphereSegments;
  const geo = new THREE.SphereGeometry(1, Math.round(ws / 2), Math.round(hs / 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    uniforms: {
      uMap: { value: textures.titan },
      uSunDir: sunDir,
      uSunIntensity: { value: 1.4 },
      uAmbient: { value: 0.01 },
      uHazeColor: { value: new THREE.Color(TITAN.hazeColor) },
      uHazeAmount: { value: 0.5 },
      uRimStrength: { value: 0.55 },
      uLimbDarkening: { value: 0.25 },
    },
  });
  const body = new THREE.Mesh(geo, mat);
  body.name = 'Titan';
  body.scale.setScalar(TITAN.radius);
  group.add(body);

  const atm = TITAN.atmosphere;
  const shellRadius = 1 + atm.thickness * 5;
  const atmGeo = new THREE.SphereGeometry(shellRadius, 48, 24);
  const atmMat = new THREE.ShaderMaterial({
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    uniforms: {
      uSunDir: sunDir,
      uColor: { value: new THREE.Color(atm.color) },
      uThickness: { value: atm.thickness },
      uIntensity: { value: atm.intensity },
      uShellRadius: { value: shellRadius },
      uForward: { value: 1.2 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    ...additiveLight,
  });
  const atmosphere = new THREE.Mesh(atmGeo, atmMat);
  atmosphere.name = 'TitanAtmosphere';
  body.add(atmosphere);

  return {
    object: group,
    body,
    radius: TITAN.radius,
    update(time, dt, animate) {
      if (animate) body.rotation.y += TITAN.spinSpeed * dt;
    },
    dispose() {
      geo.dispose(); mat.dispose();
      atmGeo.dispose(); atmMat.dispose();
    },
  };
}
