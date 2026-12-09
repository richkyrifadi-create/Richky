/**
 * shaders.js — Shader GLSL yang dipakai bersama oleh Saturnus dan Titan.
 *
 * Kenapa shader sendiri (bukan MeshStandardMaterial)?
 * - Bisa menghitung bayangan cincin di permukaan planet & bayangan planet di
 *   cincin secara analitik (tanpa shadow map yang berat).
 * - Bisa menambahkan "limb darkening" dan kabut atmosfer yang realistis.
 * - Lebih ringan: tidak ada perhitungan PBR / multi-light yang tidak terpakai.
 */

import * as THREE from 'three';

/**
 * Blending "cahaya tambahan" yang aman untuk canvas transparan:
 * warna ditambahkan (additive), tetapi alpha canvas tidak diubah. Dengan
 * premultiplied alpha, browser tetap menambahkan cahaya ini di atas latar CSS
 * tanpa membuat "piringan hitam" di sekitar planet.
 */
export const additiveLight = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/* ----------------------------------------------------------- PLANET ---- */
export const planetVertex = /* glsl */`
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    // normal matrix dunia (aman untuk skala tidak seragam / planet pepat)
    vNormalW = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const planetFragment = /* glsl */`
  uniform sampler2D uMap;
  uniform vec3 uSunDir;
  uniform float uSunIntensity;
  uniform float uAmbient;
  uniform vec3 uHazeColor;
  uniform float uHazeAmount;     // seberapa tebal kabut menutupi permukaan
  uniform float uRimStrength;    // cahaya hamburan di tepi yang terkena matahari
  uniform float uLimbDarkening;

  #ifdef RING_SHADOW
  uniform sampler2D uRingTex;
  uniform float uRingInner;
  uniform float uRingOuter;
  uniform vec3 uRingCenter;
  uniform vec3 uRingNormal;
  #endif

  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 L = normalize(uSunDir);
    vec3 albedo = texture2D(uMap, vUv).rgb;

    float NdL = dot(N, L);
    float mu = clamp(dot(N, V), 0.0, 1.0);

    // Limb darkening: tepi planet lebih gelap (cahaya menempuh atmosfer lebih tebal)
    albedo *= mix(1.0 - uLimbDarkening, 1.0, pow(mu, 0.5));

    // Kabut atmosfer: makin ke tepi makin tertutup kabut
    float hazeMix = uHazeAmount * (0.55 + 0.45 * pow(1.0 - mu, 1.5));
    albedo = mix(albedo, uHazeColor, clamp(hazeMix, 0.0, 1.0));

    // Diffuse + terminator lembut (hamburan di batas siang/malam)
    float light = max(NdL, 0.0) * 0.93 + 0.07 * smoothstep(-0.18, 0.12, NdL);

    float shadow = 1.0;
    #ifdef RING_SHADOW
    // Tembakkan sinar dari titik permukaan ke arah matahari, cek apakah
    // memotong bidang cincin; jika ya, ambil opacity cincin di titik itu.
    float denom = dot(L, uRingNormal);
    if (abs(denom) > 1e-4) {
      float t = dot(uRingCenter - vWorld, uRingNormal) / denom;
      if (t > 0.0) {
        float r = length(vWorld + L * t - uRingCenter);
        float u = (r - uRingInner) / (uRingOuter - uRingInner);
        if (u > 0.0 && u < 1.0) {
          float a = texture2D(uRingTex, vec2(u, 0.5)).a;
          shadow = 1.0 - a * 0.88;
        }
      }
    }
    #endif

    vec3 color = albedo * light * shadow * uSunIntensity + albedo * uAmbient;

    // Hamburan atmosfer di tepi sisi siang
    float rim = pow(1.0 - mu, 3.5) * smoothstep(-0.15, 0.55, NdL);
    color += uHazeColor * rim * uRimStrength * shadow;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ------------------------------------------------------- ATMOSPHERE ---- */
/*
 * Atmosfer = bola sedikit lebih besar (BackSide, additive). Untuk tiap pixel
 * dihitung jarak terdekat sinar kamera ke pusat planet (di ruang lokal di mana
 * planet = bola radius 1). Cahaya = exp(-(jarak-1)/tebal) -> pendar menipis
 * keluar dari tepi planet, hanya di sisi yang terkena matahari.
 */
export const atmosphereVertex = /* glsl */`
  uniform vec3 uSunDir;
  varying vec3 vLocal;
  varying vec3 vCamLocal;
  varying vec3 vSunLocal;
  void main() {
    vLocal = position;
    mat4 inv = inverse(modelMatrix);
    vCamLocal = (inv * vec4(cameraPosition, 1.0)).xyz;
    vSunLocal = normalize(mat3(inv) * uSunDir);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const atmosphereFragment = /* glsl */`
  uniform vec3 uColor;
  uniform float uThickness;
  uniform float uIntensity;
  uniform float uShellRadius;
  uniform float uForward;       // pendar saat dilihat melawan cahaya (backlit)
  varying vec3 vLocal;
  varying vec3 vCamLocal;
  varying vec3 vSunLocal;

  void main() {
    vec3 ro = vCamLocal;
    vec3 rd = normalize(vLocal - ro);
    float tc = -dot(ro, rd);
    vec3 p = ro + rd * tc;
    float d = length(p);

    float h = max(d - 1.0, 0.0);
    float g = exp(-h / uThickness);
    g *= smoothstep(uShellRadius, mix(1.0, uShellRadius, 0.6), d);

    vec3 n = normalize(p);
    float lit = smoothstep(-0.3, 0.6, dot(n, vSunLocal));
    float back = pow(max(dot(rd, vSunLocal), 0.0), 6.0) * uForward;

    vec3 col = uColor * g * uIntensity * (lit + back);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ------------------------------------------------------------ RINGS ---- */
export const ringVertex = /* glsl */`
  varying vec2 vLocal;
  varying vec3 vWorld;
  void main() {
    vLocal = position.xy;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ringFragment = /* glsl */`
  uniform sampler2D uRingTex;
  uniform float uInner;
  uniform float uOuter;
  uniform vec3 uSunDir;
  uniform vec3 uNormal;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;
  uniform float uSunIntensity;
  uniform float uOpacity;
  varying vec2 vLocal;
  varying vec3 vWorld;

  void main() {
    float r = length(vLocal);
    float u = (r - uInner) / (uOuter - uInner);
    vec4 tex = texture2D(uRingTex, vec2(clamp(u, 0.0, 1.0), 0.5));
    float alpha = tex.a * uOpacity;
    if (alpha < 0.004) discard;

    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 Nr = normalize(uNormal);
    float ldn = dot(L, Nr);
    float vdn = dot(V, Nr);

    // Sisi yang terkena matahari: pantulan. Sisi belakang: cahaya tembus
    // (bagian cincin yang tipis justru lebih terang dari belakang).
    float lit = 0.35 + 0.65 * sqrt(abs(ldn));
    float light = (ldn * vdn > 0.0) ? lit : (1.0 - tex.a) * 0.85 + 0.06;

    // Hamburan ke depan (saat kamera menghadap matahari)
    light += pow(max(dot(-V, L), 0.0), 8.0) * (1.0 - tex.a) * 0.6;

    // Bayangan planet di cincin: apakah sinar ke matahari terhalang planet?
    vec3 ro = vWorld - uPlanetCenter;
    float b = dot(ro, L);
    float shadow = 1.0;
    if (b < 0.0) {
      float d = sqrt(max(dot(ro, ro) - b * b, 0.0));
      shadow = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.0, d);
    }

    vec3 color = tex.rgb * light * mix(0.03, 1.0, shadow) * uSunIntensity;
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
