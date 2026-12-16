/**
 * cinematic-timeline.js — SATU timeline GSAP yang mengendalikan semuanya.
 *
 * GSAP tidak langsung menggerakkan objek Three.js. GSAP hanya mengubah
 * angka di objek `state` (sudut kamera, daya mesin, bukaan gear, kabut...).
 * Setiap frame, modul-modul membaca `state` dan menerapkannya ke scene.
 *
 * Timeline dibuat `paused` dan dimajukan manual dari render loop Phase 1
 * (timeline.time(t)). Jadi hanya ada SATU loop requestAnimationFrame:
 * tidak ada konflik GSAP vs render loop, dan play/pause/replay/scrub mudah.
 */
import { gsap } from 'gsap';
import { SCENES, DURATION, SHORT } from './storyboard.js';
import { shortTracks } from './short-tracks.js';
import { cameraTracks } from './camera-sequence.js';
import { engineTracks } from './engine-effects.js';
import { gearTracks } from './landing-gear.js';
import { atmosphereTracks } from './atmosphere-effects.js';
import { landingTracks } from './landing-effects.js';

export function createState() {
  return {
    // C. kamera
    camAz: 180, camEl: 9, camDist: 1.6, camFov: 38, lookAhead: 2.2, lookUp: 0, lookSaturn: 0, lookTitan: 0, frameSaturn: 0,
    // lens shift komposisi (NDC): landscape & portrait — dipakai hero Phase 4
    lensX: 0, lensY: 0, pLensX: 0, pLensY: 0,
    // B. rotasi tambahan kapal
    roll: 0, pitch: 0, roll2: 0,
    // D. mesin & lampu
    engineMain: 0, engineSide: 0, nav: 0,
    // E. landing gear
    gearDoors: 0, gearFront: 0, gearMain: 0,
    // F. atmosfer
    streaks: 0, haze: 0, fog: 1, hazeParticles: 0, drift: 0,
  };
}

export function createCinematicTimeline(state) {
  const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });
  if (SHORT) {
    shortTracks(tl, state);              // opening 10 detik (hero index.html)
  } else {
    cameraTracks(tl, state);
    engineTracks(tl, state);
    gearTracks(tl, state);
    atmosphereTracks(tl, state);
    landingTracks(tl, state);
  }
  // label per scene -> bisa lompat: tl.seek('landing')
  for (const sc of SCENES) tl.addLabel(sc.id, sc.start);
  // pastikan panjang timeline = DURATION (final scene diam di akhir)
  tl.set({}, {}, DURATION);
  return tl;
}

export function sceneAt(t) {
  let idx = 0;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i].start) idx = i;
  return { index: idx, ...SCENES[idx] };
}
