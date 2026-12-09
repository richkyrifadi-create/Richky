/**
 * starfield.js — Bintang latar sebagai satu THREE.Points (1 draw call).
 *
 * Setiap bintang punya atribut sendiri: ukuran, warna (suhu bintang),
 * kecerahan, dan fase kedip. Semua animasi kedip dihitung di GPU
 * (vertex shader) sehingga loop JavaScript tidak membuat objek baru.
 */
import * as THREE from 'three';
import { additiveLight } from './shaders.js';

const vertexShader = /* glsl */`
  attribute float aSize;
  attribute float aBright;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkle;   // 0 = tanpa kedip (reduced motion)
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // Kedip halus: hanya bintang terang yang terlihat berkedip jelas
    float tw = 1.0 + uTwinkle * 0.28 * sin(uTime * (0.6 + aPhase * 1.7) + aPhase * 40.0) * aBright;
    gl_PointSize = aSize * uPixelRatio;
    vColor = aColor;
    vAlpha = aBright * tw;
  }
`;

const fragmentShader = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    // Titik bulat lembut (gaussian), bukan kotak
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    float core = exp(-d * 5.0);
    gl_FragColor = vec4(vColor * vAlpha * core, 1.0);
    #include <colorspace_fragment>
  }
`;

// Warna bintang (dari biru-putih sampai oranye pucat), dalam linear RGB
const STAR_TINTS = ['#AFC6FF', '#D6E0FF', '#F4F6FF', '#FFF4E3', '#FFE2BF', '#FFC9A0'].map(
  (h) => new THREE.Color(h)
);

function randomOnSphere(out) {
  const u = Math.random() * 2 - 1;
  const t = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(t), u, s * Math.sin(t));
}

export function createStarfield({ count, radius = 1400 }) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const bright = new Float32Array(count);
  const phase = new Float32Array(count);

  const v = new THREE.Vector3();
  // Bidang "galaksi" samar: ~35% bintang dikumpulkan di sekitar satu lingkaran besar
  const bandNormal = new THREE.Vector3(0.35, 0.82, -0.45).normalize();

  for (let i = 0; i < count; i++) {
    randomOnSphere(v);
    if (Math.random() < 0.35) {
      // tarik ke arah bidang galaksi
      const off = v.dot(bandNormal);
      v.addScaledVector(bandNormal, -off * (0.75 + Math.random() * 0.2)).normalize();
    }
    v.multiplyScalar(radius);
    positions.set([v.x, v.y, v.z], i * 3);

    // Distribusi power-law: kebanyakan redup & kecil, sedikit yang terang
    const r = Math.random();
    const mag = Math.pow(r, 6);                 // 0..1, condong ke 0
    sizes[i] = 1.1 + mag * 3.6;
    bright[i] = 0.18 + Math.pow(Math.random(), 2.2) * 0.5 + mag * 0.6;

    const c = STAR_TINTS[(Math.random() * STAR_TINTS.length) | 0];
    colors.set([c.r, c.g, c.b], i * 3);
    phase[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aBright', new THREE.BufferAttribute(bright, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uTwinkle: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    ...additiveLight,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Starfield';
  points.frustumCulled = false;
  points.renderOrder = -10;

  return {
    object: points,
    setPixelRatio(pr) { material.uniforms.uPixelRatio.value = pr; },
    setTwinkle(on) { material.uniforms.uTwinkle.value = on ? 1 : 0; },
    update(time) { material.uniforms.uTime.value = time; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
