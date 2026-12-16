/**
 * pacing.js — tempo putar opening (jam dinding -> jam timeline).
 *
 * Koreografi Phase 3/4 tetap ditulis dalam "detik timeline" (0–33,4 dtk) di
 * storyboard.js, camera-sequence.js, dst. File ini hanya mengatur SEBERAPA CEPAT
 * timeline itu diputar: tiap shot dapat jatah waktu nyata sendiri, jadi shot
 * penting (Saturn reveal) tidak ikut terlalu ngebut, sementara transisi lain
 * dipadatkan. Kurva dibuat halus (monotone cubic) supaya tidak ada sentakan
 * kecepatan di batas antar shot.
 *
 * Ubah angka di INTRO_PACING untuk mempercepat/memperlambat opening.
 */

/** [detik nyata, detik timeline] — titik batas antar shot */
export const INTRO_PACING = [
  [0.0, 0],      // Mission Departure
  [1.2, 4],      // Deep Space Journey
  [2.5, 9],      // Saturn Encounter (paling lama: momen utama)
  [4.3, 13],     // Approaching Titan
  [5.6, 17],     // Atmospheric Descent (pindah ke permukaan Titan)
  [6.8, 21],     // Landing on Titan
  [8.2, 25],     // Titan Surface
  [8.8, 29],     // pullback kamera + UI portfolio muncul
  [10.0, 33.4],  // hero selesai
];

/**
 * @param {Array<[number, number]>} keys titik [nyata, timeline], naik monoton
 * @returns {{ duration: number, end: number, toTimeline(w:number):number, toWall(t:number):number }}
 */
export function createPacing(keys) {
  const n = keys.length;
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  // Fritsch–Carlson: tangen yang menjaga kurva tetap monoton (waktu tidak pernah mundur)
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
    const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }

  function toTimeline(w) {
    if (w <= x[0]) return y[0];
    if (w >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (w > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const s = (w - x[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
  }

  function toWall(t) {
    if (t <= y[0]) return x[0];
    if (t >= y[n - 1]) return x[n - 1];
    let lo = x[0], hi = x[n - 1];
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (toTimeline(mid) < t) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  return { duration: x[n - 1], end: y[n - 1], toTimeline, toWall };
}
