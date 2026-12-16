/**
 * pacing.js — "editing" opening di hero (jam nyata -> jam timeline).
 *
 * Koreografi Phase 3/4 tetap ditulis dalam "detik timeline" (0–33,4 dtk) di
 * storyboard.js, camera-sequence.js, dst. Supaya opening jadi ±10 detik TANPA
 * terasa seperti video dipercepat, kita tidak memutar semuanya lebih cepat.
 * Kita memotong: hanya potongan terbaik tiap shot yang diputar, dengan
 * kecepatan hampir normal (±1,3x), lalu hard cut ke potongan berikutnya,
 * seperti trailer film.
 *
 * Ubah INTRO_CUTS untuk memilih potongan lain atau mengatur durasi.
 */

/** [from, to] dalam detik timeline, wall = lama diputar (detik nyata) */
export const INTRO_CUTS = [
  { from: 5.0, to: 7.0, wall: 1.6 },     // kapal melaju, Saturnus di depan
  { from: 9.6, to: 12.6, wall: 2.3 },    // Saturn reveal (wide)
  { from: 14.6, to: 17.6, wall: 2.3 },   // menuju Titan -> tembus kabut atmosfer
  { from: 20.6, to: 23.6, wall: 2.3 },   // mendarat (touchdown 22,6)
  { from: 31.0, to: 33.4, wall: 1.8 },   // pullback kamera + UI portfolio muncul
];

/**
 * @param {Array<{from:number,to:number,wall:number}>} cuts urut naik, tidak tumpang tindih
 * @returns {{ duration: number, end: number, toTimeline(w:number):number, toWall(t:number):number }}
 */
export function createPacing(cuts) {
  const segs = [];
  let w = 0;
  for (const c of cuts) { segs.push({ ...c, w0: w, w1: w + c.wall }); w += c.wall; }
  const last = segs[segs.length - 1];

  function toTimeline(wall) {
    if (wall <= 0) return segs[0].from;
    for (const s of segs) {
      if (wall < s.w1) return s.from + ((wall - s.w0) / s.wall) * (s.to - s.from);
    }
    return last.to;
  }

  /** detik timeline -> detik nyata (dipakai seek). Di luar potongan: lompat ke potongan berikutnya. */
  function toWall(t) {
    for (const s of segs) {
      if (t < s.from) return s.w0;
      if (t < s.to) return s.w0 + ((t - s.from) / (s.to - s.from)) * s.wall;
    }
    return last.w1;
  }

  return { duration: last.w1, end: last.to, toTimeline, toWall };
}
