/**
 * main.js — entry point halaman portfolio (index.html), Phase 4.
 *
 * Satu halaman, satu canvas, satu render loop:
 *   opening sinematik (Phase 1+2+3) -> pullback kamera -> hero portfolio.
 *
 * Urutan:
 *  1. Navigasi & UI portfolio langsung aktif (tidak menunggu 3D).
 *  2. Scene 3D di-boot di dalam section hero.
 *  3. Jam timeline yang sama menggerakkan kamera DAN kemunculan UI.
 *  4. Setelah hero selesai, render loop hanya jalan saat hero terlihat.
 *  Jika WebGL/3D gagal, portfolio tetap tampil dengan latar statis.
 */
import { initNavigation } from './portfolio/navigation.js';
import { initPortfolioUI } from './portfolio/portfolio-ui.js';
import { createLandingTransition, heroTracks, HERO_END, SKY_ANCHOR } from './transition/landing-transition.js';

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const hero = $('hero');

initNavigation();
initPortfolioUI();

const transition = createLandingTransition({ root, hero, captionNum: $('introNum'), captionName: $('introName') });

async function boot() {
  if (root.classList.contains('no-webgl')) { transition.fallback(); return; }
  const playIntro = root.classList.contains('intro');
  if (playIntro) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }

  let cine;
  try {
    // import dinamis: kalau three.js gagal dimuat, portfolio tetap jalan
    const { bootCinematic } = await import('./cinematic.js');
    cine = await bootCinematic({
      container: $('cosmos'),
      overlayEl: $('haze'),
      extraTracks: [heroTracks],
      endTime: HERO_END,
      startAt: playIntro ? 0 : HERO_END,
      skyAnchor: SKY_ANCHOR,
      onUpdate: (e) => transition.update(e),
    });
  } catch (err) {
    console.error('[Portfolio] Scene 3D tidak bisa dimuat, pakai latar statis.', err);
    transition.fallback();
    return;
  }

  root.classList.add('cine-ready');
  window.cinematic = cine;               // untuk debugging di console

  // Pengaman di <head> sudah membatalkan intro (3D terlalu lama dimuat)?
  if (!root.classList.contains('intro') || cine.world.reducedMotion) {
    cine.seek(HERO_END);
    transition.complete();
  }

  // Render hanya saat hero terlihat & tab aktif. Reduced motion: render statis.
  let heroVisible = true;
  const sync = () => {
    const live = heroVisible && !cine.world.reducedMotion;
    if (live !== cine.active) cine.setActive(live);
    if (!live) cine.world.renderOnce();
  };
  new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; if (transition.finished) sync(); }).observe(hero);
  transition.onDone(sync);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    if (cine.world.reducedMotion && !transition.finished) { cine.seek(HERO_END); transition.complete(); }
    sync();
  });
}

boot();
