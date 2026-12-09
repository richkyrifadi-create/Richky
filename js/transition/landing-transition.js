/**
 * landing-transition.js — Phase 4: dari pendaratan (akhir Phase 3) ke hero portfolio.
 *
 * Tidak ada scene baru dan tidak ada reload. Transisi hanyalah LANJUTAN dari
 * timeline GSAP Phase 3:
 *
 *   0 ─────────── 29 dtk ──────────────── 33,4 dtk ──▶ (idle, scene tetap hidup)
 *   perjalanan     │ kamera pullback ke      │
 *   + pendaratan   │ komposisi hero          │ hero selesai
 *                  │ UI portfolio muncul bertahap (logo, navbar, judul, ...)
 *
 * - heroTracks()  : tween tambahan untuk state kamera (dipasang ke timeline yang sama)
 * - REVEAL        : jadwal kemunculan elemen HTML ber-atribut data-reveal
 * - createLandingTransition(): menerapkan jadwal itu dari jam timeline yang sama,
 *   jadi seek/replay/reduced-motion selalu konsisten.
 */
export const HERO_START = 29;      // = DURATION Phase 3 (final landing composition)
export const HERO_END = 33.4;      // kamera sampai di komposisi hero

/**
 * Posisi Saturnus di langit Titan pada komposisi HERO (koordinat layar -1..1).
 * Landscape: kanan-atas, di belakang kapal. Portrait: kanan-tengah, di bawah teks.
 */
export const SKY_ANCHOR = { landscape: [0.5, 0.52], portrait: [0.6, 0.5] };

/** Urutan reveal (detik timeline). Kunci = nilai atribut data-reveal di HTML. */
export const REVEAL = [
  ['brand', 29.7],   // logo / nama di navbar
  ['nav', 30.2],     // link navbar
  ['title', 30.6],   // nama besar
  ['intro', 31.1],   // tagline + deskripsi
  ['cta', 31.6],     // tombol
  ['decor', 32.2],   // status & petunjuk scroll
];
const UNLOCK_AT = 30.2;            // scroll halaman dibuka bersamaan dengan navbar

/** Kamera: pullback dari final landing -> komposisi hero (kapal di kanan) */
export function heroTracks(tl, s) {
  tl.to(s, {
    camAz: 64, camEl: 7, camDist: 3.8, lookUp: 0.12, lookAhead: 0, camFov: 36,
    // landscape: kapal digeser ke kanan; portrait: kapal digeser ke bawah
    lensX: 0.46, lensY: 0.06, pLensX: 0.0, pLensY: -0.6,
    duration: HERO_END - HERO_START, ease: 'power2.inOut',
  }, HERO_START);
  // atmosfer tetap hidup tapi tipis supaya teks terbaca
  tl.to(s, { drift: 0.6, hazeParticles: 0.18, duration: 3, ease: 'sine.inOut' }, HERO_START + 0.5);
}

/**
 * @param {object} o
 * @param {HTMLElement} o.root  <html>
 * @param {HTMLElement} o.hero  section hero
 * @param {HTMLElement} [o.captionNum]  nomor scene di overlay intro
 * @param {HTMLElement} [o.captionName] nama scene di overlay intro
 */
export function createLandingTransition({ root, hero, captionNum, captionName }) {
  const groups = REVEAL.map(([key, t]) => ({ els: [...document.querySelectorAll(`[data-reveal="${key}"]`)], t }));
  let lastScene = -1;
  let finished = false;
  const doneFns = [];

  function apply(time) {
    for (const g of groups) for (const el of g.els) el.classList.toggle('is-in', time >= g.t);
    hero.classList.toggle('is-cinema', time < HERO_START);
    hero.classList.toggle('is-revealed', time >= HERO_START);
    if (root.classList.contains('intro')) root.classList.toggle('intro-lock', time < UNLOCK_AT);
    if (time >= HERO_END && !finished) {
      finished = true;
      root.classList.remove('intro-lock');
      hero.setAttribute('aria-busy', 'false');
      doneFns.forEach((fn) => fn());
    }
  }

  return {
    /** dipanggil dari onUpdate cinematic tiap frame selama timeline berjalan */
    update({ time, scene }) {
      apply(time);
      if (scene && scene.index !== lastScene && captionNum) {
        lastScene = scene.index;
        captionNum.textContent = String(scene.index + 1).padStart(2, '0');
        captionName.textContent = scene.label;
      }
    },
    /** langsung ke kondisi akhir (reduced motion, deep link, atau intro dilewati) */
    complete() { apply(HERO_END); },
    /** WebGL gagal: tampilkan portfolio lengkap dengan latar statis */
    fallback() {
      root.classList.remove('intro', 'intro-lock');
      root.classList.add('cine-failed');
      apply(HERO_END);
    },
    onDone(fn) { if (finished) fn(); else doneFns.push(fn); },
    get finished() { return finished; },
  };
}
