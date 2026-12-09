/**
 * storyboard.js — Semua angka "sutradara" Phase 3 dikumpulkan di sini.
 * Ubah waktu scene, jalur, atau sudut kamera di file ini saja.
 *
 * Dua "panggung" (stage) dengan skala berbeda:
 *  - SPACE   : scene Phase 1 (Saturnus radius 10 unit). Kapal diperkecil
 *              jadi 0,12 unit supaya Saturnus & Titan terasa raksasa.
 *  - SURFACE : permukaan Titan dalam meter (kapal skala asli 26 m).
 * Perpindahan terjadi saat layar tertutup kabut atmosfer Titan (T_SWITCH).
 */
import * as THREE from 'three';

export const SCENES = [
  { id: 'departure', label: 'Mission Departure', start: 0, end: 4 },
  { id: 'journey', label: 'Deep Space Journey', start: 4, end: 9 },
  { id: 'encounter', label: 'Saturn Encounter', start: 9, end: 13 },
  { id: 'approach', label: 'Approaching Titan', start: 13, end: 17 },
  { id: 'descent', label: 'Atmospheric Descent', start: 17, end: 21 },
  { id: 'landing', label: 'Landing on Titan', start: 21, end: 25 },
  { id: 'final', label: 'Titan Surface', start: 25, end: 29 },
];

export const DURATION = 29;          // detik total
export const T_SWITCH = 17.0;        // pindah SPACE -> SURFACE (puncak kabut)
export const T_TOUCHDOWN = 22.6;     // footpad menyentuh tanah
export const T_WASH = 21.4;          // debu mulai tersapu mesin (ketinggian rendah)

/* ------------------------------------------------------------ SPACE ---- */
export const SHIP_LENGTH_SPACE = 0.12;               // panjang kapal di stage space (unit)
export const TITAN_POSITION = new THREE.Vector3(-40, 3, -46);

// Jalur kapal (world). Kapal lewat di sisi Saturnus yang terkena matahari
// (matahari dari arah -x) dengan jarak >= 30 unit -> tidak menembus cincin.
export const SPACE_PATH = [
  [-150, 20, 70], [-110, 18, 58], [-68, 16, 45], [-42, 15, 28], [-33, 12, 5], [-36, 7, -22],
].map((p) => new THREE.Vector3(...p));
// Titik terakhir: masuk atmosfer Titan (dihitung dari arah datang)
{
  const last = SPACE_PATH[SPACE_PATH.length - 1];
  const entry = last.clone().sub(TITAN_POSITION).normalize().multiplyScalar(2.02).add(TITAN_POSITION);
  SPACE_PATH.push(entry);
}

// Profil kecepatan relatif [waktu, kecepatan] -> diintegrasikan jadi posisi
export const SPACE_SPEED = [[0, 0], [1.0, 0], [4, 0.28], [7, 1], [11.5, 1], [14.5, 0.55], [17, 0.32]];

/* ---------------------------------------------------------- SURFACE ---- */
export const SHIP_REST_Y = 4.0;                       // tinggi root kapal saat kaki di tanah (= -groundY)
export const SURFACE_PATH = [
  [-150, 235, 215], [-75, 130, 108], [-22, 48, 31], [-3, 14, 4], [0, SHIP_REST_Y, 0],
].map((p) => new THREE.Vector3(...p));
export const SURFACE_SPEED = [[T_SWITCH, 1], [19, 0.62], [20.6, 0.3], [21.8, 0.09], [22.3, 0.03], [T_TOUCHDOWN, 0.012]];

/* --------------------------------------------------------- EFEK -------- */
export const PARTICLES = {
  high: { streaks: 320, exhaustMain: 56, exhaustSide: 28, haze: 130, dust: 520, drift: 260 },
  medium: { streaks: 180, exhaustMain: 36, exhaustSide: 18, haze: 80, dust: 300, drift: 140 },
  low: { streaks: 110, exhaustMain: 24, exhaustSide: 12, haze: 50, dust: 180, drift: 80 },
};
