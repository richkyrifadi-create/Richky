/**
 * main.js — entry point halaman portfolio (index.html).
 *
 * Satu halaman, satu canvas, satu render loop:
 *   loading screen -> opening sinematik (Phase 1–3) -> pullback kamera -> hero portfolio.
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

window.__portfolioBoot = true;           // memberi tahu pengaman di <head> bahwa JS berjalan

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const hero = $('hero');
const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
const LOAD_TIMEOUT = 20000;              // lebih dari ini: buka portfolio, 3D menyusul

initNavigation();
initPortfolioUI();

const transition = createLandingTransition({ root, hero, captionNum: $('introNum'), captionName: $('introName') });
const intro = root.classList.contains('intro');
let cine = null;

/* ------------------------------------------------------------ loading */
const loader = {
  el: $('loader'), status: $('loaderStatus'), bar: $('loaderBar'), count: $('loaderCount'),
  parts: { import: 0, saturn: 0, saturnTotal: 3, ship: 0, shipTotal: 7, mission: 0, done: 0 },
  labels: {
    import: 'Initializing space environment…',
    space: 'Initializing space environment…',
    saturn: 'Loading Saturn system…',
    ship: 'Loading spacecraft…',
    mission: 'Preparing mission…',
    done: 'Mission ready',
  },
  set(stage, info = {}) {
    const p = this.parts;
    if (stage === 'import') p.import = 1;
    if (stage === 'saturn') { p.saturn = info.loaded; p.saturnTotal = info.total; }
    if (stage === 'ship') { p.ship = info.loaded; p.shipTotal = info.total; }
    if (stage === 'mission') { p.saturn = p.saturnTotal; p.ship = p.shipTotal; }
    if (stage === 'done') { p.mission = 1; p.done = 1; }
    const total = 1 + p.saturnTotal + p.shipTotal + 2;
    const done = p.import + p.saturn + p.ship + p.mission + p.done;
    if (this.labels[stage]) this.status.textContent = this.labels[stage];
    this.bar.style.transform = `scaleX(${(done / total).toFixed(3)})`;
    this.count.textContent = `${done} / ${total} langkah`;
  },
  error(msg) { this.el.classList.add('is-error'); this.status.textContent = msg; },
  hide() { root.classList.add('loaded'); },
};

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
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && root.classList.contains('intro-lock')) skipIntro();
});

/* ---------------------------------------------------------------- boot */
async function boot() {
  if (root.classList.contains('no-webgl')) { transition.fallback(); return; }
  if (intro) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }

  const slow = setTimeout(() => {
    if (cine) return;
    loader.error('Koneksi lambat — membuka portfolio…');
    setTimeout(skipIntro, 900);
  }, LOAD_TIMEOUT);

  try {
    // import dinamis: kalau three.js gagal dimuat, portfolio tetap jalan
    const { bootCinematic } = await import('./cinematic.js');
    loader.set('import');
    const started = !intro || root.classList.contains('skipped');
    cine = await bootCinematic({
      container: $('cosmos'),
      overlayEl: $('haze'),
      extraTracks: [heroTracks],
      endTime: HERO_END,
      startAt: started ? HERO_END : 0,
      autoplay: false,                   // diputar setelah loading screen menghilang
      skyAnchor: SKY_ANCHOR,
      onProgress: (stage, info) => loader.set(stage, info),
      onUpdate: (e) => transition.update(e),
      onError: () => fail('render'),
    });
  } catch (err) {
    clearTimeout(slow);
    console.error('[Portfolio] Scene 3D tidak bisa dimuat, pakai latar statis.', err);
    loader.error('Scene 3D tidak tersedia — membuka portfolio…');
    setTimeout(() => { loader.hide(); transition.fallback(); }, intro ? 1100 : 0);
    return;
  }
  clearTimeout(slow);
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
    setTimeout(() => { if (!transition.skipping && !root.classList.contains('skipped')) cine.play(); }, 650);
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
