/**
 * crew-timeline.js — scene "Crew Exit": astronot keluar dari kapal di Titan (±10 dtk).
 *
 * Disisipkan di antara akhir pendaratan (Phase 3, detik 29) dan transisi ke hero
 * portfolio (Phase 4, sekarang mulai detik 39). Tidak ada renderer, scene, atau
 * loop baru: semuanya ikut timeline GSAP + render loop yang sudah ada.
 *
 *   29 ── 31   Scene 1  kapal sudah mendarat, kamera mendekat perlahan
 *   31 ── 33.6 Scene 2  airlock: pintu membuka jadi platform, lampu interior, tangga turun
 *   33.6 ─ 36.6 Scene 3 astronot (3D prosedural) keluar & menuruni tangga
 *   36.2 ─ 39  Scene 4  identity reveal: gambar konsep (push-in pelan ke wajah)
 *   37.8 ─ 39  Scene 5  judul "RICHKY RIFADI · PERSONAL EXPLORATION LOG"
 *   39 ──▶            reveal memudar, kamera pullback ke komposisi hero (Phase 4)
 *
 * Gambar konsep adalah satu-satunya aset baru (JPG ±200 KB) dan opsional:
 * kalau gagal/belum termuat, kamera 3D tetap mendorong ke astronot dan judul
 * tampil di atas scene 3D.
 */

export const CREW_START = 29;
export const CREW_END = 39;
export const CREW_SCENE = { index: 7, id: 'crew', label: 'Crew Exit', start: CREW_START, end: CREW_END };

export const T = {
  glow: 30.6, hatch: 31.0, ramp: 32.4,
  walkOut: [33.5, 34.7], stairs: [34.7, 37.5], ground: [37.5, 38.4], turn: [38.0, 39.2],
  revealIn: [36.2, 37.0], titleIn: [37.8, 38.6], revealOut: [39.0, 40.2],
};

/** Track GSAP: pintu, tangga, lampu, dan kamera (rig yang sama dengan Phase 3) */
export function crewTracks(tl, s) {
  Object.assign(s, { hatch: 0, ramp: 0, crewGlow: 0 });   // properti baru di state (sebelum di-tween)
  tl.to(s, { crewGlow: 1, duration: 1.0, ease: 'sine.in' }, T.glow);
  tl.to(s, { hatch: 1, duration: 1.7, ease: 'power2.inOut' }, T.hatch);
  tl.to(s, { ramp: 1, duration: 1.2, ease: 'power2.out' }, T.ramp);
  // Scene 1: dari final wide Phase 3 mendekat perlahan ke sisi kiri kapal (airlock)
  tl.to(s, { camAz: 62, camEl: 5, camDist: 1.55, lookUp: 0.0, lookAhead: 0.06, camFov: 34, duration: 3.6, ease: 'sine.inOut' }, CREW_START);
  // Scene 2–3: sejajar airlock, lensa lebih panjang, fokus ke pintu & tangga
  tl.to(s, { camAz: 84, camEl: 3, camDist: 0.8, lookUp: -0.035, lookAhead: 0.06, camFov: 28, duration: 3.8, ease: 'power1.inOut' }, 32.4);
  // Scene 4: push-in ke astronot di kaki tangga (terlihat kalau gambar reveal tidak ada)
  tl.to(s, { camAz: 79, camEl: 1.2, camDist: 0.52, lookUp: -0.085, lookAhead: 0.07, camFov: 24, duration: 3.0, ease: 'sine.inOut' }, 36.2);
  // atmosfer: partikel kabut sedikit lebih tebal -> kesan sunyi & luas
  tl.to(s, { hazeParticles: 0.32, duration: 3, ease: 'sine.inOut' }, CREW_START);
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const span = (t, [a, b]) => clamp01((t - a) / (b - a));

/**
 * Bagian 2D: identity reveal (gambar konsep) + judul film.
 * Semua dihitung dari jam timeline -> seek, Skip Intro, dan replay selalu konsisten.
 * @param {HTMLElement} el  .crew-reveal
 */
export function createCrewReveal(el) {
  if (!el) return { apply() {}, load() {} };
  const img = el.querySelector('img');
  const title = el.querySelector('.crew-title');
  const hero = el.closest('.hero');
  let hasPhoto = false;
  let last = -1;
  return {
    /** mulai unduh gambar di background (tidak memblokir apa pun) */
    load(src) {
      if (!img) return;
      img.decoding = 'async';
      img.addEventListener('load', () => { hasPhoto = img.naturalWidth > 0; el.classList.toggle('has-photo', hasPhoto); }, { once: true });
      img.addEventListener('error', () => { hasPhoto = false; el.classList.remove('has-photo'); }, { once: true });
      img.src = src;
    },
    apply(time) {
      if (Math.abs(time - last) < 1e-3) return;
      last = time;
      const inK = smooth(span(time, T.revealIn));
      const outK = smooth(span(time, T.revealOut));
      // tanpa foto: hanya gradasi + judul (scene 3D tetap terlihat)
      const o = hasPhoto ? inK * (1 - outK) : smooth(span(time, [37.4, 38.2])) * (1 - outK);
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
      hero?.classList.toggle('crew-revealing', hasPhoto && o > 0.05);   // sembunyikan caption scene
      if (img && hasPhoto && o > 0) {
        const k = clamp01((time - T.revealIn[0]) / (T.revealOut[1] - T.revealIn[0]));
        img.style.transform = `scale(${(1.04 + 0.1 * smooth(k)).toFixed(4)})`;
      }
      if (title) {
        const ti = smooth(span(time, T.titleIn));
        title.style.opacity = (ti * (1 - outK)).toFixed(3);
        title.style.letterSpacing = '';
        title.style.transform = `translateY(${((1 - ti) * 10).toFixed(1)}px)`;
      }
    },
  };
}
