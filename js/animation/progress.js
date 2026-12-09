/**
 * progress.js — Mengubah "profil kecepatan" menjadi posisi di jalur (0..1).
 *
 * Kenapa tidak langsung pakai easing? Karena jalur dibagi ke beberapa scene,
 * dan easing per segmen membuat kecepatan "patah" di sambungan. Di sini
 * kecepatan diinterpolasi halus (cosine) lalu diintegrasikan -> momentum
 * terasa kontinu dari scene ke scene.
 */
export function createProgress(speedKeys, samples = 600) {
  const t0 = speedKeys[0][0];
  const t1 = speedKeys[speedKeys.length - 1][0];
  const speedAt = (t) => {
    if (t <= t0) return speedKeys[0][1];
    for (let i = 1; i < speedKeys.length; i++) {
      const [ta, va] = speedKeys[i - 1];
      const [tb, vb] = speedKeys[i];
      if (t <= tb) {
        const k = (t - ta) / (tb - ta);
        const s = 0.5 - 0.5 * Math.cos(k * Math.PI); // ease in-out
        return va + (vb - va) * s;
      }
    }
    return speedKeys[speedKeys.length - 1][1];
  };
  // integrasi trapesium
  const dt = (t1 - t0) / samples;
  const acc = new Float32Array(samples + 1);
  for (let i = 1; i <= samples; i++) {
    acc[i] = acc[i - 1] + 0.5 * (speedAt(t0 + (i - 1) * dt) + speedAt(t0 + i * dt)) * dt;
  }
  const total = acc[samples];
  return {
    start: t0,
    end: t1,
    /** posisi 0..1 pada waktu t */
    at(t) {
      if (t <= t0) return 0;
      if (t >= t1) return 1;
      const f = (t - t0) / dt;
      const i = Math.floor(f);
      return (acc[i] + (acc[i + 1] - acc[i]) * (f - i)) / total;
    },
    /** kecepatan relatif (0..1 dari puncak) */
    speed(t) { return speedAt(Math.min(Math.max(t, t0), t1)) / Math.max(...speedKeys.map((k) => k[1])); },
    /** turunan posisi terhadap waktu (per detik, dalam satuan 0..1) */
    rate(t) { return speedAt(Math.min(Math.max(t, t0), t1)) / total; },
  };
}
