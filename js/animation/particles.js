/**
 * particles.js — Sistem partikel ringan yang dipakai bersama.
 *
 * Satu THREE.Points = satu draw call. Posisi dihitung di CPU dari WAKTU
 * (deterministik), bukan disimulasikan frame demi frame. Keuntungannya:
 * timeline bisa di-pause, di-scrub, dan di-replay dengan hasil identik,
 * dan tidak ada objek baru yang dibuat di dalam loop.
 */
import * as THREE from 'three';
import { additiveLight } from '../scene/shaders.js';

const vertex = /* glsl */`
  attribute float aAlpha;
  attribute float aSize;
  uniform float uHalfH;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uHalfH * projectionMatrix[1][1] / max(-mv.z, 0.001), 0.0, 512.0);
    vAlpha = aAlpha;
  }
`;
const fragment = /* glsl */`
  uniform vec3 uColor;
  uniform float uSoft;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0 || vAlpha < 0.002) discard;
    float a = exp(-d * uSoft) * vAlpha;
    #ifdef ADDITIVE
      gl_FragColor = vec4(uColor * a, 1.0);
    #else
      gl_FragColor = vec4(uColor, a);
    #endif
    #include <colorspace_fragment>
  }
`;

/**
 * @param {object} o
 * @param {number} o.count
 * @param {string} o.color
 * @param {boolean} [o.additive]
 * @param {number} [o.soft]  makin besar makin lembut tepinya
 */
export function createPointCloud({ count, color, additive = false, soft = 2.5, name = 'Particles' }) {
  const position = new Float32Array(count * 3);
  const alpha = new Float32Array(count);
  const size = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    defines: additive ? { ADDITIVE: '' } : {},
    uniforms: { uHalfH: { value: 400 }, uColor: { value: new THREE.Color(color) }, uSoft: { value: soft } },
    transparent: true,
    depthWrite: false,
    ...(additive ? additiveLight : {}),
  });
  const points = new THREE.Points(geometry, material);
  points.name = name;
  points.frustumCulled = false;
  return {
    object: points, position, alpha, size, count, material,
    commit() {
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;
    },
    setViewportHeight(px) { material.uniforms.uHalfH.value = px / 2; },
    dispose() { geometry.dispose(); material.dispose(); points.removeFromParent(); },
  };
}

/** angka acak deterministik dari seed (supaya replay identik) */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** posisi dibungkus (wrap) di dalam kotak di sekitar kamera */
export const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;
