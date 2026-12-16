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
 *
 * Versi short (index.html, 10 dtk): pendaratan selesai 8,4 dtk, hero selesai 10 dtk.
 */
import { DURATION, SHORT } from '../animation/storyboard.js';

export const HERO_START = DURATION;              // = akhir pendaratan (29 penuh / 8,4 short)
export const HERO_END = SHORT ? 10 : 33.4;       // kamera sampai di komposisi hero

/**
 * Posisi Saturnus di langit Titan pada komposisi HERO (koordinat layar -1..1).
 * Landscape: kanan-atas, di belakang kapal. Portrait: kanan-tengah, di bawah teks.
 */
export const SKY_ANCHOR = { landscape: [0.5, 0.52], portrait: [0.6, 0.5] };

/** Urutan reveal (detik timeline). Kunci = nilai atribut data-reveal di HTML. */
export const REVEAL = SHORT ? [
  ['brand', 8.7], ['nav', 8.95], ['title', 9.1], ['intro', 9.35], ['cta', 9.6], ['decor', 9.85],
] : [
  ['brand', 29.7],   // logo / nama di navbar
  ['nav', 30.2],     // link navbar
  ['title', 30.6],   // nama besar
  ['intro', 31.1],   // tagline + deskripsi
  ['cta', 31.6],     // tombol
  ['decor', 32.2],   // status & petunjuk scroll
];
const UNLOCK_AT = REVEAL[1][1];    // scroll halaman dibuka bersamaan dengan navbar

/** Kamera: pullback dari final landing -> komposisi hero (kapal di kanan) */
export function heroTracks(tl, s) {
  tl.to(s, {
    camAz: 64, camEl: 7, camDist: 3.8, lookUp: 0.12, lookAhead: 0, camFov: 36,
    // landscape: kapal digeser ke kanan; portrait: kapal digeser ke bawah
    lensX: 0.46, lensY: 0.06, pLensX: 0.0, pLensY: -0.6,
    duration: HERO_END - HERO_START, ease: 'power2.inOut',
  }, HERO_START);
  // atmosfer tetap hidup tapi tipis supaya teks terbaca
  tl.to(s, { drift: 0.6, hazeParticles: 0.18, duration: SHORT ? 1.5 : 3, ease: 'sine.inOut' }, HERO_START + (SHORT ? 0.2 : 0.5));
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
  // konten di bawah hero tidak boleh terfokus (Tab) selama opening -> halaman tidak "loncat"
  const lockables = [...document.querySelectorAll('#home > section:not(#hero), footer, #backToTop, .skip-link')];
  let lastScene = -1;
  let finished = false;
  let skipping = false;
  let locked = null;
  const doneFns = [];

  function setLocked(on) {
    if (on === locked) return;
    locked = on;
    root.classList.toggle('intro-lock', on);
    for (const el of lockables) el.inert = on;
  }

  function apply(time) {
    for (const g of groups) for (const el of g.els) el.classList.toggle('is-in', time >= g.t);
    hero.classList.toggle('is-cinema', time < HERO_START);
    hero.classList.toggle('is-revealed', time >= HERO_START);
    if (root.classList.contains('intro')) setLocked(time < UNLOCK_AT);
    if (time >= HERO_END && !finished) {
      finished = true;
      setLocked(false);
      hero.setAttribute('aria-busy', 'false');
      doneFns.forEach((fn) => fn());
    }
  }
  if (root.classList.contains('intro')) setLocked(true);

  return {
    /** dipanggil dari onUpdate cinematic tiap frame selama timeline berjalan */
    update({ time, scene }) {
      if (skipping) return;                 // skip sedang berjalan: abaikan frame lama
      apply(time);
      if (scene && scene.index !== lastScene && captionNum) {
        lastScene = scene.index;
        captionNum.textContent = String(scene.index + 1).padStart(2, '0');
        captionName.textContent = scene.label;
      }
    },
    /** langsung ke kondisi akhir (reduced motion, deep link, atau intro dilewati) */
    complete() { apply(HERO_END); },
    /**
     * Skip Intro. Aman dipanggil kapan saja dan berkali-kali:
     * hanya jalan sekali, dan tidak melakukan apa-apa kalau hero sudah selesai.
     * @param {object} o
     * @param {Function} [o.jump]  memindahkan scene ke HERO_END (null kalau 3D belum siap)
     * @param {boolean} [o.instant] tanpa tirai (reduced motion)
     * @returns {boolean} true kalau skip benar-benar dijalankan
     */
    skip({ jump, instant = false } = {}) {
      if (finished || skipping) return false;
      skipping = true;
      root.classList.add('skipped');
      hero.classList.add('is-skipping');
      const finish = () => {
        jump?.();                          // kamera, kapal, gear, mesin -> kondisi akhir yang benar
        skipping = false;
        apply(HERO_END);
        hero.classList.remove('is-skipping');
        hero.classList.add('is-skip-done');
      };
      if (instant) finish(); else setTimeout(finish, 360);
      return true;
    },
    /** WebGL gagal: tampilkan portfolio lengkap dengan latar statis */
    fallback() {
      root.classList.remove('intro');
      root.classList.add('cine-failed');
      setLocked(false);
      apply(HERO_END);
    },
    onDone(fn) { if (finished) fn(); else doneFns.push(fn); },
    get finished() { return finished; },
    get skipping() { return skipping; },
  };
}
