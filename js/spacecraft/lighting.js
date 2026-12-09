/**
 * lighting.js — Pencahayaan PBR untuk spacecraft, mengikuti matahari Phase 1.
 *
 * Shader Phase 1 (planet, cincin) menghitung cahayanya sendiri dan TIDAK
 * terpengaruh oleh lampu Three.js. Jadi lampu di sini hanya menerangi
 * spacecraft (MeshStandardMaterial) dan tidak mengubah tampilan Saturnus.
 *
 *  - sun        : DirectionalLight dari SUN_DIRECTION yang sama -> konsisten
 *  - saturnshine: cahaya hangat redup dari arah Saturnus (pantulan planet)
 *  - ambient    : HemisphereLight sangat redup supaya sisi gelap tidak hitam pekat
 *  - environment: env map prosedural (PMREM) agar logam punya pantulan
 */
import * as THREE from 'three';

function makeEnvironment(renderer, sunDir, saturnDir) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: sunDir.clone().normalize() },
      uSaturn: { value: saturnDir.clone().normalize() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform vec3 uSaturn; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        // ruang angkasa gelap kebiruan, sedikit lebih terang di "atas"
        vec3 col = mix(vec3(0.004, 0.006, 0.012), vec3(0.018, 0.026, 0.045), d.y * 0.5 + 0.5);
        // matahari: sangat terang & kecil (HDR) -> highlight tajam di logam
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.96, 0.9) * (pow(s, 900.0) * 60.0 + pow(s, 40.0) * 0.35);
        // Saturnus: area hangat lebar & redup
        float p = max(dot(d, uSaturn), 0.0);
        col += vec3(0.85, 0.66, 0.4) * pow(p, 6.0) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.0);
  pmrem.dispose();
  mat.dispose();
  envScene.children[0].geometry.dispose();
  return rt;
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {THREE.Vector3} o.sunDir           arah ke matahari (world)
 * @param {THREE.Vector3} [o.saturnDir]      arah dari kapal ke Saturnus (world)
 * @param {boolean} [o.shadows]
 * @param {number} [o.shadowMapSize]
 */
export function createSpaceLighting({ renderer, scene, sunDir, saturnDir = new THREE.Vector3(-0.6, -0.2, -0.8), shadows = true, shadowMapSize = 2048 }) {
  const group = new THREE.Group();
  group.name = 'SpacecraftLighting';

  const sun = new THREE.DirectionalLight('#FFF3E2', 3.2);
  sun.name = 'SunLight';
  const target = new THREE.Object3D();
  sun.target = target;
  group.add(sun, target);

  const saturnshine = new THREE.DirectionalLight('#D9A86A', 0.35);
  saturnshine.name = 'SaturnShine';
  const target2 = new THREE.Object3D();
  saturnshine.target = target2;
  group.add(saturnshine, target2);

  const ambient = new THREE.HemisphereLight('#22304A', '#0A0806', 0.25);
  ambient.name = 'AmbientFill';
  group.add(ambient);

  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.bias = -0.0004;
  }

  const envRT = makeEnvironment(renderer, sunDir, saturnDir);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;
  scene.add(group);

  const _c = new THREE.Vector3();
  return {
    group, sun, saturnshine, ambient,
    /**
     * Pusatkan arah cahaya & kamera bayangan pada objek (dipanggil saat objek
     * dipindah/diskalakan). radius = jari-jari bounding sphere objek (world).
     */
    fitTo(object, radius) {
      object.getWorldPosition(_c);
      target.position.copy(_c);
      target2.position.copy(_c);
      sun.position.copy(_c).addScaledVector(sunDir, radius * 4);
      saturnshine.position.copy(_c).addScaledVector(saturnDir, radius * 4);
      const cam = sun.shadow.camera;
      cam.left = cam.bottom = -radius * 1.1;
      cam.right = cam.top = radius * 1.1;
      cam.near = radius * 1.5;
      cam.far = radius * 6.5;
      cam.updateProjectionMatrix();
      sun.shadow.normalBias = radius * 0.004;
      sun.shadow.needsUpdate = true;
    },
    dispose() {
      if (scene.environment === envRT.texture) scene.environment = null;
      envRT.dispose();
      sun.shadow.map?.dispose();
      group.removeFromParent();
    },
  };
}
