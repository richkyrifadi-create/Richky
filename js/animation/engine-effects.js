/**
 * engine-effects.js — (D) efek mesin: glow nozzle, plume tipis, partikel
 * exhaust, dan satu PointLight dari mesin utama.
 *
 * Gaya: mesin vakum, bukan roket peluncur. Plume dibuat tipis & hangat,
 * tidak ada bola api. Semua efek ditempel di `exhaustAnchor` dari Phase 2,
 * jadi ikut bergerak/berskala bersama kapal secara otomatis.
 */
import * as THREE from 'three';
import { additiveLight } from '../scene/shaders.js';

const plumeVertex = /* glsl */`
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vAlong = clamp(-position.z, 0.0, 1.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const plumeFragment = /* glsl */`
  uniform float uThrottle;
  uniform float uTime;
  uniform vec3 uHot;
  uniform vec3 uWarm;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float fade = pow(1.0 - vAlong, 1.8);
    float flicker = 0.88 + 0.12 * sin(uTime * 47.0 + vAlong * 23.0) * sin(uTime * 31.0);
    float a = fade * pow(facing, 1.4) * uThrottle * flicker;
    vec3 col = mix(uHot, uWarm, smoothstep(0.0, 0.6, vAlong));
    gl_FragColor = vec4(col * a, 1.0);
    #include <colorspace_fragment>
  }
`;
const discFragment = /* glsl */`
  uniform float uThrottle;
  uniform vec3 uHot;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = (1.0 - smoothstep(0.0, 1.0, r)) * uThrottle;
    gl_FragColor = vec4(uHot * a * 1.4, 1.0);
    #include <colorspace_fragment>
  }
`;
const discVertex = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const particleVertex = /* glsl */`
  attribute float aAlpha;
  uniform float uSize;
  uniform float uHalfH;   // setengah tinggi drawing buffer (pixel)
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // ukuran dalam satuan dunia -> pixel (perspektif)
    gl_PointSize = uSize * uHalfH * projectionMatrix[1][1] / -mv.z;
    vAlpha = aAlpha;
  }
`;
const particleFragment = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    gl_FragColor = vec4(uColor * vAlpha * exp(-d * 3.0), 1.0);
    #include <colorspace_fragment>
  }
`;

const HOT = new THREE.Color('#FFE2B8');
const WARM = new THREE.Color('#C9824D');

function makeEngineFx(group, { exitRadius, plumeLength, particleCount, worldScale }) {
  const anchor = group.userData.exhaustAnchor;
  const fx = new THREE.Group();
  fx.name = `${group.name}_FX`;
  fx.position.copy(anchor);
  group.add(fx);

  const uniforms = { uThrottle: { value: 0 }, uTime: { value: 0 }, uHot: { value: HOT }, uWarm: { value: WARM } };

  // Plume: kerucut terpotong mengarah ke -Z, panjang 1 lalu di-scale
  const plumeGeo = new THREE.CylinderGeometry(exitRadius * 0.92, exitRadius * 0.45, 1, 24, 1, true);
  plumeGeo.translate(0, -0.5, 0);
  plumeGeo.rotateX(Math.PI / 2);   // sumbu Y -> -Z
  const plumeMat = new THREE.ShaderMaterial({
    vertexShader: plumeVertex, fragmentShader: plumeFragment, uniforms,
    transparent: true, depthWrite: false, ...additiveLight,
  });
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.name = `${group.name}_Plume`;
  plume.frustumCulled = false;
  fx.add(plume);

  // Cakram glow di mulut nozzle (bagian dalam bel menyala)
  const discGeo = new THREE.CircleGeometry(exitRadius * 0.96, 32);
  const discMat = new THREE.ShaderMaterial({
    vertexShader: discVertex, fragmentShader: discFragment, uniforms,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...additiveLight,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.z = 0.05;
  fx.add(disc);

  // Partikel exhaust halus (posisi dihitung deterministik dari waktu)
  const n = particleCount;
  const pos = new Float32Array(n * 3);
  const alpha = new Float32Array(n);
  const seeds = Array.from({ length: n }, () => [Math.random(), Math.random() * Math.PI * 2, Math.random()]);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.ShaderMaterial({
    vertexShader: particleVertex, fragmentShader: particleFragment,
    uniforms: { uSize: { value: exitRadius * 0.55 * worldScale }, uHalfH: { value: 400 }, uColor: { value: new THREE.Color('#E6A56A') } },
    transparent: true, depthWrite: false, ...additiveLight,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  fx.add(points);

  return {
    fx, uniforms, plume, pMat,
    update(t, throttle, scale) {
      uniforms.uThrottle.value = throttle;
      uniforms.uTime.value = t;
      plume.visible = disc.visible = points.visible = throttle > 0.01;
      if (!plume.visible) return;
      plume.scale.set(1, 1, plumeLength * (0.35 + 0.65 * throttle));
      pMat.uniforms.uSize.value = exitRadius * 0.5 * scale;
      for (let i = 0; i < n; i++) {
        const [s0, ang, s2] = seeds[i];
        const age = (t * (1.6 + s2) + s0) % 1;            // 0..1 siklus hidup
        const r = exitRadius * 0.6 * Math.sqrt(s2) * (1 + age * 1.5);
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = Math.sin(ang) * r;
        pos[i * 3 + 2] = -age * plumeLength * 1.6 * (0.4 + throttle);
        alpha[i] = (1 - age) * (1 - age) * throttle * 0.55;
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aAlpha.needsUpdate = true;
    },
    dispose() { plumeGeo.dispose(); plumeMat.dispose(); discGeo.dispose(); discMat.dispose(); pGeo.dispose(); pMat.dispose(); fx.removeFromParent(); },
  };
}

export function createEngineEffects(ship, { counts }) {
  const main = makeEngineFx(ship.parts.engineMain, { exitRadius: 1.22, plumeLength: 7, particleCount: counts.exhaustMain, worldScale: 1 });
  const left = makeEngineFx(ship.parts.engineLeft, { exitRadius: 0.58, plumeLength: 3.6, particleCount: counts.exhaustSide, worldScale: 1 });
  const right = makeEngineFx(ship.parts.engineRight, { exitRadius: 0.58, plumeLength: 3.6, particleCount: counts.exhaustSide, worldScale: 1 });

  // Cahaya mesin: menerangi nozzle & (di Titan) tanah di bawah kapal
  const light = new THREE.PointLight('#FFC58A', 0, 0, 2);
  light.name = 'EngineLight';
  light.position.set(0, -1.5, -3.5);
  main.fx.add(light);

  return {
    /** throttle 0..1 ; scale = skala world kapal (untuk intensitas cahaya) */
    update(t, { engineMain, engineSide }, scale, stage) {
      main.update(t, engineMain, scale);
      left.update(t, engineSide, scale);
      right.update(t, engineSide, scale);
      // intensitas cahaya titik ~ jarak^2 -> ikut skala kapal
      const base = stage === 'surface' ? 2600 : 900;
      light.intensity = base * Math.max(engineMain, engineSide * 0.8) * scale * scale;
    },
    setViewportHeight(px) { [main, left, right].forEach((e) => { e.pMat.uniforms.uHalfH.value = px / 2; }); },
    dispose() { main.dispose(); left.dispose(); right.dispose(); },
  };
}

/** Track GSAP mesin: ignition bertahap, cruise, pengereman, hover, shutdown */
export function engineTracks(tl, s) {
  tl.to(s, { nav: 1, duration: 0.5, ease: 'power1.out' }, 0.2)
    .to(s, { engineMain: 0.35, engineSide: 0.15, duration: 1.0, ease: 'power2.in' }, 0.5)   // pre-ignition
    .to(s, { engineMain: 0.72, engineSide: 0.28, duration: 1.6, ease: 'power2.inOut' }, 1.6)  // ignition penuh
    .to(s, { engineMain: 0.9, duration: 3, ease: 'sine.inOut' }, 4.5)
    .to(s, { engineMain: 0.32, engineSide: 0.6, duration: 2.5, ease: 'sine.inOut' }, 12.6)  // mulai mengerem
    .set(s, { engineMain: 0.18, engineSide: 0.55 }, 17.0)
    .to(s, { engineSide: 0.78, engineMain: 0.26, duration: 3, ease: 'sine.inOut' }, 19.4)    // hover/landing thrust
    .to(s, { engineMain: 0, engineSide: 0, duration: 1.9, ease: 'power2.inOut' }, 22.75)      // shutdown bertahap
    .to(s, { nav: 0.6, duration: 2, ease: 'sine.inOut' }, 25);
}
