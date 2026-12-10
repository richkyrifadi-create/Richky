/**
 * main.js — entry point halaman portfolio (index.html).
 *
 * Satu halaman, satu canvas, satu render loop:
 *   (aset dimuat di background) -> opening sinematik (Phase 1–3) -> pullback kamera -> hero portfolio.
 *
 * Prinsip: portfolio TIDAK PERNAH bergantung pada 3D. Kalau WebGL tidak ada,
 * aset gagal, GPU error, atau loading terlalu lama, halaman tetap terbuka
 * dengan gambar latar statis.
 */
import { initNavigation } from './portfolio/navigation.js';
import { initPortfolioUI } from './portfolio/portfolio-ui.js';
import { createLandingTransition, heroTracks, HERO_END, SKY_ANCHOR } from './transition/landing-transition.js';
import { createSpaceAudio } from './audio/space-audio.js';
import { T_SWITCH } from './animation/storyboard.js';
import { CREW_START, CREW_END, CREW_SCENE, crewTracks, createCrewReveal } from './crew/crew-timeline.js';

window.__portfolioBoot = true;           // memberi tahu pengaman di <head> bahwa JS berjalan

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const hero = $('hero');
const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
const LOAD_TIMEOUT = 15000;              // lebih dari ini: buka portfolio, 3D menyusul

initNavigation();
initPortfolioUI();

const transition = createLandingTransition({ root, hero, captionNum: $('introNum'), captionName: $('introName') });
// Scene Crew Exit: identity reveal (gambar konsep) + judul. Gambar diunduh di background.
const crewReveal = createCrewReveal(document.querySelector('.crew-reveal'));
const crewScene = (e) => (e.time >= CREW_START && e.time < CREW_END ? { ...e, scene: CREW_SCENE } : e);
const intro = root.classList.contains('intro');
let cine = null;

/* ------------------------------------------------------------ loading */
// Tidak ada loading screen visual: aset 3D dimuat di background sementara
// pengunjung melihat latar bintang ringan (CSS, .hero-boot). Progres NYATA tetap
// dicatat (window.portfolioLoad + data-load di #hero) untuk debugging & QA.
const loader = {
  parts: { import: 0, saturn: 0, saturnTotal: 3, ship: 0, shipTotal: 7, mission: 0, done: 0 },
  stage: 'start', lastError: null,
  set(stage, info = {}) {
    const p = this.parts;
    if (stage === 'import') p.import = 1;
    if (stage === 'saturn') { p.saturn = info.loaded; p.saturnTotal = info.total; }
    if (stage === 'ship') { p.ship = info.loaded; p.shipTotal = info.total; }
    if (stage === 'mission') { p.saturn = p.saturnTotal; p.ship = p.shipTotal; }
    if (stage === 'done') { p.mission = 1; p.done = 1; }
    this.stage = stage;
    this.total = 1 + p.saturnTotal + p.shipTotal + 2;
    this.done = p.import + p.saturn + p.ship + p.mission + p.done;
    hero.dataset.load = `${this.done}/${this.total}`;
  },
  error(msg) { this.lastError = msg; console.warn('[Portfolio]', msg); },
  hide() { root.classList.add('loaded'); },
};
window.portfolioLoad = loader;

/* -------------------------------------------------------------- audio */
const audio = createSpaceAudio();
const soundBtn = $('soundToggle');
if (audio && !root.classList.contains('no-webgl')) {
  soundBtn.hidden = false;
  soundBtn.addEventListener('click', () => {
    audio.setEnabled(!audio.enabled);
    soundBtn.setAttribute('aria-pressed', String(audio.enabled));
    soundBtn.setAttribute('aria-label', audio.enabled ? 'Matikan suara' : 'Nyalakan suara');
  });
}

/* ---------------------------------------------------------- skip intro */
function jumpToHero() {
  if (!cine) return;
  cine.pause();                          // hentikan jam timeline (tidak ada tween GSAP lain yang jalan)
  cine.seek(HERO_END);                   // seluruh state = kondisi akhir yang benar
  audio?.jump(HERO_END);
}
function skipIntro() {
  if (!root.classList.contains('intro')) return;
  const ran = transition.skip({ jump: jumpToHero, instant: reducedMq.matches || !cine });
  if (ran) {
    loader.hide();
    hero.focus({ preventScroll: true });   // fokus tidak hilang setelah tombol disembunyikan
  }
}
$('skipIntro').addEventListener('click', skipIntro);
const SCROLL_KEYS = ['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar'];
document.addEventListener('keydown', (e) => {
  if (!root.classList.contains('intro-lock')) return;
  if (e.key === 'Escape') skipIntro();
  // Pengunjung mencoba scroll pakai keyboard: anggap ingin langsung ke portfolio
  else if (SCROLL_KEYS.includes(e.key) && !e.target.closest?.('button, a, input, textarea')) { e.preventDefault(); skipIntro(); }
});
// Scroll (mouse wheel / trackpad / swipe ke atas) selama opening = Skip Intro.
// Jadi halaman tidak pernah terasa "macet"; opening tetap bisa ditonton tanpa menyentuh apa pun.
let touchY = null;
const scrollIntent = () => { if (root.classList.contains('intro-lock')) skipIntro(); };
window.addEventListener('wheel', (e) => { if (e.deltaY > 8) scrollIntent(); }, { passive: true });
window.addEventListener('touchstart', (e) => { touchY = e.touches[0]?.clientY ?? null; }, { passive: true });
window.addEventListener('touchmove', (e) => {
  const y = e.touches[0]?.clientY;
  if (touchY != null && y != null && touchY - y > 40) { touchY = null; scrollIntent(); }
}, { passive: true });

/* ---------------------------------------------------------------- boot */
async function boot() {
  if (root.classList.contains('no-webgl')) { transition.fallback(); return; }
  if (intro) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }

  const slow = setTimeout(() => {
    if (cine) return;
    loader.error('Koneksi lambat — membuka portfolio, scene 3D menyusul');
    skipIntro();
  }, LOAD_TIMEOUT);

  if (intro && !root.classList.contains('skipped')) crewReveal.load('assets/crew/crew-reveal.jpg');
  try {
    // import dinamis: kalau three.js gagal dimuat, portfolio tetap jalan
    const { bootCinematic } = await import('./cinematic.js');
    loader.set('import');
    const started = !intro || root.classList.contains('skipped');
    cine = await bootCinematic({
      container: $('cosmos'),
      overlayEl: $('haze'),
      extraTracks: [crewTracks, heroTracks],   // Crew Exit (29–39) lalu pullback ke hero
      endTime: HERO_END,
      startAt: started ? HERO_END : 0,
      autoplay: false,                   // diputar begitu aset minimum siap (canvas fade-in dari latar bintang)
      skyAnchor: SKY_ANCHOR,
      onProgress: (stage, info) => loader.set(stage, info),
      onUpdate: (e) => { const ev = crewScene(e); transition.update(ev); crewReveal.apply(e.time); },
      onError: () => fail('render'),
    });
  } catch (err) {
    clearTimeout(slow);
    console.error('[Portfolio] Scene 3D tidak bisa dimuat, pakai latar statis.', err);
    soundBtn.hidden = true;
    loader.error('Scene 3D tidak tersedia — membuka portfolio…');
    loader.hide(); transition.fallback();
    return;
  }
  clearTimeout(slow);
  // Airlock + astronot ditempel ke kapal; di-update di loop yang SAMA, setelah timeline
  try {
    const { createCrewExit } = await import('./crew/crew-exit.js');
    const crew = createCrewExit({ ship: cine.ship, renderer: cine.world.renderer, surfaceScene: cine.surface.scene, camera: cine.world.camera });
    cine.world.onFrame(({ time: fx }) => crew.update(cine.time, cine.state, fx));
    crew.update(cine.time, cine.state);
  } catch (err) {
    console.warn('[Portfolio] scene astronot dilewati:', err);   // opening & portfolio tetap jalan
  }
  root.classList.add('cine-ready');
  window.cinematic = cine;               // untuk debugging di console
  window.portfolioAudio = audio;

  const skipped = !intro || root.classList.contains('skipped') || cine.world.reducedMotion;
  if (skipped) {
    jumpToHero();
    transition.complete();
    loader.hide();
  } else {
    loader.hide();
    setTimeout(() => { if (!transition.skipping && !root.classList.contains('skipped')) cine.play(); }, 250);
  }

  // Audio ikut jam timeline yang sama
  if (audio) cine.world.onFrame(() => audio.update(cine.time, cine.state, cine.time < T_SWITCH ? 'space' : 'surface'));

  // Render & audio hanya saat hero terlihat dan tab aktif. Reduced motion: render statis.
  let heroVisible = true;
  const sync = () => {
    if (cine.failed) return;
    const live = heroVisible && !cine.world.reducedMotion;
    if (live !== cine.active) cine.setActive(live);
    if (!live) cine.world.renderOnce();
    audio?.setAudible(heroVisible && !document.hidden);
  };
  new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; if (transition.finished) sync(); else audio?.setAudible(heroVisible && !document.hidden); }).observe(hero);
  document.addEventListener('visibilitychange', () => audio?.setAudible(heroVisible && !document.hidden));
  transition.onDone(() => {
    cine.world.minFrameMs = 1000 / 30;   // hero diam: 30 fps sudah cukup halus, GPU lebih santai
    sync();
  });
  reducedMq.addEventListener('change', () => {
    if (reducedMq.matches && !transition.finished) skipIntro();
    sync();
  });
}

function fail(reason) {
  console.warn('[Portfolio] scene 3D dihentikan:', reason);
  soundBtn.hidden = true;
  audio?.setEnabled(false);
  root.classList.remove('cine-ready');
  loader.hide();
  transition.fallback();
}

boot();
