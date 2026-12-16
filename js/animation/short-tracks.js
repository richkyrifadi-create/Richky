/**
 * short-tracks.js — koreografi opening versi 10 detik (hero index.html).
 *
 * Satu perjalanan tanpa cut, diputar kecepatan asli (1 detik timeline = 1 detik nyata):
 *   0–2   Deep Space Journey   : kapal sudah melaju, Saturnus di kejauhan, kamera mengikuti dari belakang
 *   2–5   Approaching Saturn   : kamera mundur & berputar perlahan, Saturnus makin besar
 *   5–7   Atmospheric Descent  : kembali ke kapal, menuju Titan, tembus kabut -> turun di atas permukaan
 *   7–8.4 Landing on Titan     : gear turun, touchdown 8,2 dtk, kapal diam
 *   8.4–10 (landing-transition): kamera mundur pelan ke komposisi hero, nama muncul
 *
 * Semua state sama dengan versi penuh (cinematic-timeline.createState), hanya jadwalnya berbeda.
 * Prinsip: setiap gerakan kamera adalah SATU tween panjang yang tumpang tindih
 * dengan berikutnya -> tidak ada perubahan sudut mendadak.
 */
import { T_SWITCH, T_TOUCHDOWN } from './storyboard.js';

export function shortTracks(tl, s) {
  const S = T_SWITCH;

  /* ---------- kamera ---------- */
  // kondisi awal: sudah dalam perjalanan (bukan dari diam)
  tl.set(s, { camAz: 168, camEl: 9, camDist: 1.75, camFov: 40, lookAhead: 1.2, lookSaturn: 0.1 }, 0);
  // 0–2.4: tracking halus dari belakang, sedikit berputar ke samping
  tl.to(s, { camAz: 150, camEl: 11, camDist: 2.0, lookSaturn: 0.16, duration: 2.6, ease: 'sine.inOut' }, 0);
  // 2–4.6: mundur & membuka frame -> skala kapal vs Saturnus
  tl.to(s, { camDist: 7.5, frameSaturn: 0.75, camFov: 44, lookSaturn: 0.42, lookAhead: 0, duration: 2.8, ease: 'sine.inOut' }, 1.9);
  // 4.4–S: kembali ke kapal, pandangan bergeser ke Titan, lalu kabut
  tl.to(s, { camDist: 1.8, camAz: 158, camEl: 9, camFov: 40, frameSaturn: 0, lookSaturn: 0, duration: S - 4.1 + 0.1, ease: 'sine.inOut' }, 4.1);
  tl.to(s, { lookTitan: 0.55, duration: 1.5, ease: 'sine.inOut' }, 3.9);
  // stage permukaan (di balik kabut): belakang-samping atas -> rendah di samping saat mendarat
  tl.set(s, { camAz: 148, camEl: 12, camDist: 1.6, camFov: 42, lookAhead: 0.3, lookUp: -0.05, lookTitan: 0 }, S);
  tl.to(s, { camAz: 84, camEl: 1.5, camDist: 1.12, camFov: 38, lookAhead: 0, lookUp: -0.06, duration: T_TOUCHDOWN + 0.2 - S, ease: 'sine.inOut' }, S);

  /* ---------- mesin & lampu ---------- */
  tl.set(s, { nav: 1, engineMain: 0.85, engineSide: 0.3 }, 0)
    .to(s, { engineMain: 0.4, engineSide: 0.55, duration: 1.6, ease: 'sine.inOut' }, 3.7)     // mulai mengerem
    .set(s, { engineMain: 0.2, engineSide: 0.55 }, S)
    .to(s, { engineSide: 0.78, engineMain: 0.26, duration: 1.3, ease: 'sine.inOut' }, 6.5)     // hover/landing thrust
    .to(s, { engineMain: 0, engineSide: 0, duration: 1.3, ease: 'power2.inOut' }, T_TOUCHDOWN + 0.1)
    .to(s, { nav: 0.6, duration: 1.5, ease: 'sine.inOut' }, 9);

  /* ---------- landing gear ---------- */
  tl.to(s, { gearDoors: 1, duration: 0.45, ease: 'power2.inOut' }, 6.3)
    .to(s, { gearFront: 1, duration: 0.95, ease: 'back.out(1.15)' }, 6.6)
    .to(s, { gearMain: 1, duration: 1.0, ease: 'back.out(1.15)' }, 6.75);

  /* ---------- atmosfer ---------- */
  tl.set(s, { streaks: 0.8 }, 0)
    .to(s, { streaks: 0.5, duration: 1.5, ease: 'sine.inOut' }, 2.4)
    .to(s, { streaks: 0.9, duration: 1.2, ease: 'sine.inOut' }, 4.2)
    .to(s, { haze: 1, duration: 0.7, ease: 'power2.in' }, S - 0.7)                // masuk atmosfer Titan
    .set(s, { fog: 3.2, hazeParticles: 1 }, S)
    .to(s, { haze: 0, duration: 1.1, ease: 'power2.out' }, S)
    .to(s, { fog: 1, duration: 2.6, ease: 'sine.out' }, S)
    .to(s, { hazeParticles: 0.35, duration: 1.8, ease: 'sine.inOut' }, 7.0)
    .to(s, { drift: 1, duration: 1.6, ease: 'sine.inOut' }, 7.4);

  /* ---------- orientasi kapal ---------- */
  tl.to(s, { roll: -12, duration: 2.0, ease: 'sine.inOut' }, 2.4)
    .to(s, { roll: 5, duration: 1.4, ease: 'sine.inOut' }, 4.4)
    .set(s, { pitch: -6, roll2: 4 }, S)
    .to(s, { pitch: 9, roll2: -2, duration: 1.3, ease: 'sine.inOut' }, 6.4)               // flare saat mengerem
    .to(s, { pitch: 0, roll2: 0, duration: 0.8, ease: 'sine.inOut' }, 7.6);
}
