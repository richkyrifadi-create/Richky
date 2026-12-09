/**
 * titan-surface.js — Stage permukaan Titan (satuan meter).
 *
 * Isi: terrain bukit pasir (Titan punya bukit pasir memanjang raksasa),
 * area pendaratan datar, kerikil es bulat (seperti foto Huygens 2005),
 * langit kabut oranye dengan Saturnus samar, kabut eksponensial, dan
 * pencahayaan redup-hangat yang tersebar (cahaya matahari di Titan hanya
 * ±0,1% dari Bumi dan tersaring kabut tebal).
 */
import * as THREE from 'three';

/* ---------- noise deterministik ---------- */
function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); f *= 2; a *= 0.5; }
  return s;
}
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** Tinggi tanah (m) di (x, z). Area pendaratan (r < 45 m) rata di 0. */
export function heightAt(x, z) {
  const r = Math.sqrt(x * x + z * z);
  const flat = smooth(45, 170, r);
  const th = 0.42;
  const d = x * Math.cos(th) + z * Math.sin(th);
  const warp = fbm(x / 420, z / 420, 3) * 3.2;
  const dune = 16 * Math.pow(Math.abs(Math.sin(d / 95 + warp)), 2.4);
  const hills = 70 * fbm(x / 1100 + 7, z / 1100 - 3, 4) - 30;
  const micro = 0.18 * fbm(x / 6, z / 6, 2);
  return flat * (dune + Math.max(hills, 0)) + micro * (0.3 + flat);
}

/* ---------- langit ---------- */
const skyVertex = /* glsl */`
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }
`;
const skyFragment = /* glsl */`
  uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround;
  uniform vec3 uSun; uniform vec3 uSaturn; uniform float uSaturnSize; uniform float uSaturnVis;
  uniform float uRingTilt; uniform float uRingOpen;
  varying vec3 vDir;

  vec3 saturnColor(float y) {
    float b = sin(y * 9.0) * 0.5 + 0.5;
    return mix(vec3(0.80, 0.68, 0.48), vec3(0.93, 0.84, 0.64), b);
  }
  float ringAlpha(float rho) {
    if (rho < 1.24 || rho > 2.27) return 0.0;
    if (rho < 1.53) return 0.22;              // C ring
    if (rho < 1.95) return 0.85;              // B ring
    if (rho < 2.03) return 0.08;              // Cassini Division
    return 0.55;                              // A ring
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 sky = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
    sky = mix(sky, uGround, smoothstep(0.0, -0.25, h));
    // matahari tersebar di balik kabut: hanya pendar lebar
    float s = max(dot(d, normalize(uSun)), 0.0);
    sky += vec3(1.0, 0.78, 0.5) * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.22);

    // Saturnus samar di langit (proyeksi gnomonik di sekitar arah Saturnus)
    vec3 S = normalize(uSaturn);
    float cd = dot(d, S);
    if (cd > 0.0 && uSaturnVis > 0.0) {
      vec3 eR = normalize(cross(S, vec3(0.0, 1.0, 0.0)));
      vec3 eU = cross(eR, S);
      vec2 q = vec2(dot(d, eR), dot(d, eU)) / cd / uSaturnSize;
      float c = cos(uRingTilt), sn = sin(uRingTilt);
      vec2 qr = vec2(c * q.x - sn * q.y, sn * q.x + c * q.y);
      float rp = length(vec2(qr.x, qr.y / 0.9));
      float rho = length(vec2(qr.x, qr.y / uRingOpen));
      float ra = ringAlpha(rho);
      bool front = qr.y < 0.0;                  // separuh cincin di depan planet
      vec3 col = sky; float a = 0.0;
      // cincin belakang (tertutup planet)
      if (ra > 0.0 && !front && rp > 1.0) { col = vec3(0.86, 0.78, 0.62); a = ra; }
      if (rp < 1.0) {
        vec3 n = normalize(qr.x * eR + qr.y * eU - sqrt(1.0 - rp * rp) * S);
        float lam = 0.25 + 0.75 * max(dot(n, normalize(uSun)), 0.0);
        col = saturnColor(qr.y) * lam; a = 1.0;
      }
      if (ra > 0.0 && front) { col = mix(col, vec3(0.86, 0.78, 0.62), ra); a = max(a, ra); }
      sky = mix(sky, col, a * uSaturnVis);
    }
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function groundDetailTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbm(x / 9, y / 9, 3) * 0.6 + hash(x, y) * 0.4;
    const v = 190 + n * 65;
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(260, 260);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createTitanSurface({ renderer, quality = 'high' }) {
  const scene = new THREE.Scene();
  scene.name = 'TitanSurface';
  const FOG = new THREE.Color('#8A5A33');
  scene.fog = new THREE.FogExp2(FOG, 0.0021);

  const seg = quality === 'high' ? 220 : quality === 'medium' ? 150 : 110;
  const SIZE = 4200;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const dark = new THREE.Color('#3E2A1A'), mid = new THREE.Color('#6A4A2E'), light = new THREE.Color('#8C6844');
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const k = Math.min(1, Math.max(0, h / 22));
    col.copy(dark).lerp(mid, Math.min(1, k * 2)).lerp(light, Math.max(0, k * 2 - 1));
    col.multiplyScalar(0.9 + 0.2 * fbm(x / 30, z / 30, 2));
    colors.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const detail = groundDetailTexture();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.97, metalness: 0 });
  const ground = new THREE.Mesh(geo, groundMat);
  ground.name = 'TitanTerrain';
  ground.receiveShadow = true;
  scene.add(ground);

  // Kerikil es bulat di sekitar area pendaratan (Huygens)
  const rockCount = quality === 'high' ? 320 : 160;
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8A7564', roughness: 0.85 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.name = 'IcePebbles';
  rocks.receiveShadow = true;
  rocks.castShadow = quality === 'high';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let placed = 0, seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  while (placed < rockCount) {
    const a = rnd() * Math.PI * 2, r = 9 + Math.pow(rnd(), 0.7) * 70;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const s = 0.08 + Math.pow(rnd(), 3) * 0.45;
    sc.set(s * (1 + rnd() * 0.4), s * 0.6, s * (1 + rnd() * 0.4));
    q.setFromAxisAngle(p.set(0, 1, 0), rnd() * 6.28);
    m.compose(p.set(x, heightAt(x, z) + s * 0.25, z), q, sc);
    rocks.setMatrixAt(placed++, m);
  }
  scene.add(rocks);

  // Langit
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 48, 24),
    new THREE.ShaderMaterial({
      vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#5E3D24') },
        uHorizon: { value: FOG.clone().multiplyScalar(1.05) },
        uGround: { value: new THREE.Color('#4A3020') },
        uSun: { value: new THREE.Vector3(-0.35, 0.75, 0.3).normalize() },
        uSaturn: { value: new THREE.Vector3(0, 0.4, -1).normalize() },
        uSaturnSize: { value: Math.tan(THREE.MathUtils.degToRad(3.4)) },
        uSaturnVis: { value: 0.6 },
        uRingTilt: { value: -0.32 },
        uRingOpen: { value: 0.28 },
      },
    })
  );
  sky.name = 'TitanSky';
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  // Cahaya: diffuse hangat & redup
  const hemi = new THREE.HemisphereLight('#E0A86E', '#3B2616', 1.35);
  const sun = new THREE.DirectionalLight('#FFD6A0', 1.0);
  sun.castShadow = quality === 'high';
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const sunTarget = new THREE.Object3D();
  sun.target = sunTarget;
  scene.add(hemi, sun, sunTarget);

  // Environment map dari langit Titan (untuk pantulan logam kapal)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.7;

  const sunDir = sky.material.uniforms.uSun.value;
  return {
    scene,
    heightAt,
    sky,
    /** arah Saturnus di langit (world, normalized) */
    setSaturnDirection(dir) { sky.material.uniforms.uSaturn.value.copy(dir).normalize(); },
    /** bayangan matahari mengikuti kapal */
    followShadow(target, radius = 22) {
      sunTarget.position.copy(target);
      sun.position.copy(target).addScaledVector(sunDir, radius * 4);
      const c = sun.shadow.camera;
      c.left = c.bottom = -radius; c.right = c.top = radius;
      c.near = radius; c.far = radius * 8;
      c.updateProjectionMatrix();
    },
    dispose() {
      geo.dispose(); groundMat.dispose(); detail.dispose();
      rockGeo.dispose(); rockMat.dispose(); rocks.dispose();
      sky.geometry.dispose(); sky.material.dispose();
      envRT.dispose(); sun.shadow.map?.dispose();
    },
  };
}
