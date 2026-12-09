/**
 * config.js — Semua angka "desain" scene dikumpulkan di sini.
 * Ubah nilai di file ini untuk mengatur komposisi tanpa menyentuh logika.
 *
 * Satuan: 1 unit = 6.027 km x 1000 (radius Saturnus = 10 unit).
 * Skala Saturnus & cincinnya akurat; Titan diperbesar (sinematik), lihat docs.
 */

export const PALETTE = {
  deepNavy: '#080D18',
  spaceBlack: '#03060B',
  darkBlue: '#111B2C',
  saturnGold: '#C8A46B',
  atmosphericOrange: '#C9824D',
  softWhite: '#E8EAF0',
};

export const SATURN = {
  radius: 10,              // radius equator
  flattening: 0.098,       // Saturnus pepat ~9.8% (kutub lebih pendek)
  ringInner: 1.11,         // radius cincin dalam (kelipatan radius planet), sesuai rings.png
  ringOuter: 2.33,         // radius cincin luar (F ring)
  axialTilt: -0.20,        // kemiringan sumbu (rad) terhadap layar -> cincin miring diagonal
  spinSpeed: 0.012,        // rad/detik (diperlambat agar tenang)
  atmosphere: { color: '#E3C690', thickness: 0.012, intensity: 0.6 },
};

export const TITAN = {
  radius: 1.9,             // diperbesar ~2.5x dari skala asli supaya terbaca
  spinSpeed: 0.02,
  hazeColor: '#C9824D',
  atmosphere: { color: '#D9965A', thickness: 0.07, intensity: 1.0 },
};

// Arah datangnya cahaya matahari (world space, akan dinormalisasi).
// Dari kiri-atas-depan -> sisi kanan Saturnus gelap (terminator) dan
// bayangan planet jatuh di cincin bagian belakang kanan.
export const SUN_DIRECTION = [-1.0, 0.30, 0.28];

/**
 * Komposisi kamera per orientasi layar.
 * saturnScreen / titanScreen = posisi di layar dalam NDC (-1..1, 0 = tengah).
 * ringWidthFraction = lebar cincin dibanding lebar layar.
 */
export const LAYOUTS = {
  landscape: {
    fov: 30,
    elevation: 0.27,          // rad, kamera sedikit di atas bidang cincin
    azimuth: -0.35,
    saturnScreen: [-0.16, 0.04],
    ringWidthFraction: 0.66,
    maxHeightFraction: 0.6,
    titanScreen: [0.66, -0.46],
    titanMinGap: 0.1,         // jarak minimal (NDC) Titan dari tepi kanan cincin
    titanDepth: 1.25,         // kelipatan jarak kamera->Saturnus (di belakang Saturnus)
  },
  portrait: {
    fov: 42,
    elevation: 0.30,
    azimuth: -0.35,
    saturnScreen: [0.0, 0.12],
    ringWidthFraction: 0.88,
    maxHeightFraction: 0.62,
    titanScreen: [0.48, -0.5],
    titanMinGap: -1,          // portrait: Titan di bawah cincin, tidak perlu
    titanDepth: 1.15,
  },
};

export const CAMERA_MOTION = {
  driftAzimuth: 0.025,        // amplitudo drift lambat (rad)
  driftElevation: 0.008,
  driftPeriod: 48,            // detik per siklus
  parallax: 0.018,            // pengaruh posisi mouse (rad)
  parallaxEase: 0.035,
};

export const QUALITY_TIERS = {
  high:   { maxDpr: 2,    stars: 5200, sphereSegments: [160, 96], ringSegments: 256, saturnTexture: 'saturn-2k.jpg' },
  medium: { maxDpr: 1.5,  stars: 2600, sphereSegments: [96, 64],  ringSegments: 192, saturnTexture: 'saturn-2k.jpg' },
  low:    { maxDpr: 1.25, stars: 1400, sphereSegments: [72, 48],  ringSegments: 128, saturnTexture: 'saturn-1k.jpg' },
};

export const TEXTURE_PATH = 'assets/textures/';
