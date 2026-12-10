/**
 * crew-exit.js — bagian 3D scene Crew Exit: airlock + astronot ditempel ke kapal.
 * Dimuat dinamis (butuh three.js), jadwalnya ada di crew-timeline.js.
 */
import * as THREE from 'three';
import { createAirlock } from './airlock.js';
import { createAstronaut } from './astronaut.js';
import { T, smooth, span } from './crew-timeline.js';

/**
 * Bagian 3D: airlock + astronot, ditempel ke kapal.
 * @param {object} o
 * @param {object} o.ship     hasil loadSpacecraft (object, materials)
 * @param {object} o.renderer renderer yang sudah ada (untuk pre-compile shader)
 * @param {THREE.Scene} o.surfaceScene
 * @param {THREE.Camera} o.camera
 */
export function createCrewExit({ ship, renderer, surfaceScene, camera, groundY = -3.9 }) {
  const airlock = createAirlock({ materials: ship.materials, groundY });
  ship.object.add(airlock.object);
  const astro = createAstronaut();
  ship.object.add(astro.object);
  const P = airlock.path;
  const startX = P.insideX + 0.05;
  const outEndX = P.platformEndX;
  const stairLen = Math.hypot(P.stairBottomX - outEndX, P.floorY - P.groundY);
  const groundEndX = P.stairBottomX + 1.15;
  const STRIDE = 1.25;                               // meter per siklus langkah (2 langkah)

  // pre-compile shader airlock & astronot (hindari patah-patah saat pertama muncul)
  try { renderer.compile(surfaceScene, camera); } catch { /* tidak fatal */ }

  return {
    /** dipanggil tiap frame setelah timeline di-set */
    update(time, state, fx = time) {
      airlock.apply(state.hatch ?? 0, state.ramp ?? 0, state.crewGlow ?? 0);

      const visible = time >= T.hatch - 0.2;
      astro.object.visible = visible;
      if (!visible) return;

      let x = startX, y = P.floorY, dist = 0, amount = 0, stairs = 0;
      const wo = span(time, T.walkOut), st = span(time, T.stairs), gr = span(time, T.ground);
      if (time < T.walkOut[0]) {
        x = startX;
      } else if (time < T.stairs[0]) {
        x = THREE.MathUtils.lerp(startX, outEndX, smooth(wo) * 0.15 + wo * 0.85);
        dist = x - startX; amount = Math.min(1, wo * 4);
      } else if (time < T.ground[0]) {
        x = THREE.MathUtils.lerp(outEndX, P.stairBottomX, st);
        y = THREE.MathUtils.lerp(P.floorY, P.groundY, st);
        dist = (outEndX - startX) + st * stairLen; amount = 1; stairs = Math.sin(Math.PI * Math.min(1, st * 1.1)) ** 0.5;
      } else {
        const e = 1 - (1 - gr) * (1 - gr);           // melambat sampai berhenti
        x = THREE.MathUtils.lerp(P.stairBottomX, groundEndX, e);
        y = P.groundY;
        dist = (outEndX - startX) + stairLen + (x - P.stairBottomX);
        amount = 1 - smooth(gr);
      }
      astro.object.position.set(x, y, P.z);
      // menghadap keluar (+x lokal), lalu berbalik sedikit ke arah kamera
      const turn = smooth(span(time, T.turn));
      astro.object.rotation.y = THREE.MathUtils.lerp(Math.PI / 2, 1.2, turn);
      astro.pose((dist / STRIDE) * Math.PI * 2, amount, stairs, fx);
    },
    dispose() { airlock.dispose(); astro.dispose(); },
  };
}

