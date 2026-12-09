/**
 * cinematic.js — "Sutradara" Phase 3. Merangkai Phase 1 + Phase 2 + modul
 * animasi menjadi satu perjalanan sinematik, tanpa mengubah file Phase 1/2.
 *
 *  1. SaturnScene (Phase 1)      -> renderer, loop, Saturnus, Titan, bintang
 *  2. loadSpacecraft (Phase 2)   -> model kapal + createSpaceLighting
 *  3. createTitanSurface         -> stage permukaan Titan (scene terpisah)
 *  4. GSAP timeline              -> state
 *  5. tiap frame (onFrame)       -> state diterapkan ke kapal, kamera, efek
 */
import * as THREE from 'three';
import { SaturnScene, isWebGLAvailable } from './saturn-scene.js';
import { loadSpacecraft } from './spacecraft/loader.js';
import { createSpaceLighting } from './spacecraft/lighting.js';
import { createTitanSurface } from './titan/titan-surface.js';
import { TITAN_POSITION, T_SWITCH, DURATION, PARTICLES, SCENES } from './animation/storyboard.js';
import { createState, createCinematicTimeline, sceneAt } from './animation/cinematic-timeline.js';
import { createShipMotion } from './animation/spacecraft-movement.js';
import { createCameraSequence } from './animation/camera-sequence.js';
import { createGearAnimator } from './animation/landing-gear.js';
import { createEngineEffects } from './animation/engine-effects.js';
import { createAtmosphereEffects } from './animation/atmosphere-effects.js';
import { compressionAt, shakeAt, createLandingDust } from './animation/landing-effects.js';

const DEG = Math.PI / 180;

/**
 * @param {object}   o
 * @param {Element}  o.container    elemen tempat canvas dipasang
 * @param {Element}  [o.overlayEl]  lapisan kabut 2D
 * @param {Function} [o.onUpdate]   ({ time, playing, scene, ended })
 * @param {Function} [o.onReady]
 * @param {Function[]} [o.extraTracks] fn(timeline, state) -> tambah tween setelah Phase 3 (dipakai Phase 4)
 * @param {number}   [o.endTime]    akhir timeline (default DURATION Phase 3)
 * @param {number}   [o.startAt]    mulai dari detik ini (default 0, atau endTime jika reduced motion)
 * @param {object}   [o.skyAnchor]  { landscape:[x,y], portrait:[x,y] } posisi layar (NDC) Saturnus di langit Titan pada frame akhir
 */
export async function bootCinematic({
  container, overlayEl, onUpdate, onReady,
  extraTracks = [], endTime = DURATION, startAt = null, skyAnchor = null,
}) {
  if (!isWebGLAvailable()) throw new Error('WebGL tidak tersedia');

  /* ---- Phase 1 ---- */
  const world = new SaturnScene(container);
  await world.init();
  world.setCameraMode('manual');           // kamera diambil alih timeline
  const spaceScene = world.scene;
  const reduced = world.reducedMotion;
  const tier = world.quality.name;
  const counts = PARTICLES[tier] || PARTICLES.medium;

  /* ---- Phase 2 ---- */
  const ship = await loadSpacecraft({
    detail: tier === 'high' ? 'high' : 'low',
    anisotropy: Math.min(4, world.renderer.capabilities.getMaxAnisotropy()),
  });
  const saturnDir = new THREE.Vector3();
  const spaceLight = createSpaceLighting({
    renderer: world.renderer, scene: spaceScene, sunDir: world.sunDir.value, saturnDir,
    shadows: tier === 'high', shadowMapSize: 1024,
  });
  spaceScene.add(ship.object);

  /* ---- Stage permukaan Titan ---- */
  const surface = createTitanSurface({ renderer: world.renderer, quality: tier });

  /* ---- Modul animasi ---- */
  const state = createState();
  const timeline = createCinematicTimeline(state);
  for (const fn of extraTracks) fn(timeline, state);
  const END = Math.max(DURATION, endTime);
  timeline.set({}, {}, END);
  const motion = createShipMotion(ship);
  const cam = createCameraSequence(world.camera);
  const gear = createGearAnimator(ship);
  const engines = createEngineEffects(ship, { counts });
  const atmosphere = createAtmosphereEffects({ spaceScene, surfaceScene: surface.scene, heightAt: surface.heightAt, counts, overlayEl });
  const dust = createLandingDust({ scene: surface.scene, count: counts.dust, heightAt: surface.heightAt });

  // Saturnus di langit Titan: diletakkan di kiri-atas komposisi FINAL.
  // Arah dihitung dari kamera final (unproject titik layar), jadi tetap terlihat
  // di desktop maupun portrait. Dihitung ulang hanya saat rasio layar berubah.
  const _sky = new THREE.Vector3();
  const finalCam = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 };
  let skyAspect = 0;
  function placeSkySaturn() {
    const aspect = world.camera.aspect;
    if (Math.abs(aspect - skyAspect) < 1e-3) return;
    skyAspect = aspect;
    const keep = timeline.time();
    timeline.time(END, false);
    const info = motion.apply(END, state, 0);
    cam.apply(state, info, { aspect }, { time: END, reduced, shake: shakeAt(END, state), heightAt: surface.heightAt });
    finalCam.position.copy(cam.out.position); finalCam.target.copy(cam.out.target); finalCam.fov = cam.out.fov;
    const portrait = aspect < 1;
    const [ax, ay] = (skyAnchor && (portrait ? skyAnchor.portrait : skyAnchor.landscape)) || (portrait ? [-0.3, 0.66] : [-0.5, 0.58]);
    _sky.set(ax, ay, 0.5).unproject(world.camera).sub(world.camera.position);
    surface.setSaturnDirection(_sky);
    timeline.time(keep, false);
  }
  placeSkySaturn();
  timeline.time(0);

  // Kompilasi shader kedua stage di awal (hindari patah-patah saat berpindah)
  surface.scene.add(ship.object);
  world.renderer.compile(surface.scene, world.camera);
  spaceScene.add(ship.object);
  world.renderer.compile(spaceScene, world.camera);

  /* ---- Playback ---- */
  // reduced motion: mulai diam di komposisi akhir
  let time = Math.min(END, Math.max(0, startAt ?? (reduced ? END : 0)));
  let playing = !reduced && time < END;
  let idle = 0;                      // waktu "hidup" setelah timeline selesai (kabut tipis, lampu, handheld)
  let stage = 'space';
  let lastH = 0;
  const v0 = motion.touchdownSpeed;
  const shipCenter = new THREE.Vector3();

  function setStage(next) {
    if (next === stage) return;
    stage = next;
    if (stage === 'surface') {
      surface.scene.add(ship.object);
      world.scene = surface.scene;     // SaturnScene merender scene ini
    } else {
      spaceScene.add(ship.object);
      world.scene = spaceScene;
    }
  }

  world.onFrame(({ dt }) => {
    if (playing) {
      time = Math.min(END, time + Math.max(0, dt));   // frame pertama rAF bisa memberi dt negatif
      if (time >= END) { playing = false; onUpdate?.({ time, playing, scene: sceneAt(time), ended: true }); }
    } else if (time >= END && !reduced) {
      idle += Math.max(0, dt);
    }
    const fx = time + idle;          // jam untuk efek ambient (tidak memengaruhi timeline)
    placeSkySaturn();
    timeline.time(time, false);

    setStage(time < T_SWITCH ? 'space' : 'surface');

    // Titan Phase 1 diletakkan di posisi tetap (bukan posisi komposisi layar)
    world.titan.object.position.copy(TITAN_POSITION);

    const c = compressionAt(time, v0);
    const info = motion.apply(time, state, c);
    gear.apply(state, c);

    const h = world.renderer.domElement.height;
    if (h !== lastH) {
      lastH = h;
      engines.setViewportHeight?.(h);
      atmosphere.setViewportHeight(h);
      dust.setViewportHeight(h);
    }

    cam.apply(state, info, { aspect: world.camera.aspect }, {
      time: fx, reduced, shake: shakeAt(time, state), heightAt: stage === 'surface' ? surface.heightAt : null,
    });

    engines.update(time, state, info.scale, stage);
    // lampu navigasi: amber menyala tetap, putih berkedip (strobe)
    const [amber, white] = ship.parts.navigationLights.userData.spriteMaterials;
    const strobe = (fx % 1.6) < 0.09 ? 1 : 0.15;
    amber.opacity = 0.55 * state.nav;
    if (white) white.opacity = 0.7 * state.nav * strobe;

    atmosphere.update(fx, state, { camera: world.camera, shipInfo: info, stage });
    if (stage === 'surface') {
      dust.update(time, Math.max(state.engineMain, state.engineSide), info.altitude);
      ship.object.getWorldPosition(shipCenter);
      surface.followShadow(shipCenter, 24);
    } else {
      saturnDir.copy(world.saturn.object.position).sub(info.position).normalize();
      spaceLight.fitTo(ship.object, (ship.size.length() / 2) * info.scale);
    }

    if (playing) onUpdate?.({ time, playing, scene: sceneAt(time) });
  });

  world.start();
  onReady?.();

  const api = {
    world, ship, state, timeline, surface,
    get time() { return time; },
    get playing() { return playing; },
    duration: END,
    /** nyalakan/matikan render loop (mis. saat hero tidak terlihat di layar) */
    setActive(on) { if (on) world.start(); else world.stop(); },
    get active() { return world.running; },
    scenes: SCENES,
    play() { if (time >= END) time = 0; idle = 0; playing = true; emit(); },
    pause() { playing = false; emit(); },
    replay() { time = 0; idle = 0; playing = true; emit(); },
    seek(t) { idle = 0; time = Math.min(END, Math.max(0, typeof t === 'string' ? timeline.labels[t] ?? 0 : t)); emit(); if (!world.running) world.renderOnce(); },
    /**
     * Posisi kamera final -> titik awal Phase 4 (transisi ke hero portfolio).
     * Koordinat dalam stage permukaan Titan (meter).
     */
    /** Bersihkan semua: timeline, efek, kapal, stage permukaan, lalu scene Phase 1 */
    dispose() {
      playing = false;
      timeline.kill();
      setStage('space');
      engines.dispose(); atmosphere.dispose(); dust.dispose();
      ship.object.removeFromParent(); ship.dispose();
      spaceLight.dispose(); surface.dispose();
      world.dispose();
    },
    get finalCamera() {
      placeSkySaturn();
      return { position: finalCam.position.clone(), target: finalCam.target.clone(), fov: finalCam.fov, stage: 'surface' };
    },
  };
  function emit() { onUpdate?.({ time, playing, scene: sceneAt(time) }); }
  emit();
  return api;
}
