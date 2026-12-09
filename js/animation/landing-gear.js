/**
 * landing-gear.js — (E) animasi landing gear memakai hierarchy Phase 2.
 *
 * Phase 2 sudah menyimpan pose di userData:
 *   leg.userData.retractedRotation / deployedRotation
 *   door.userData.axis / openAngle
 *   shock.userData.axis / travel
 * Modul ini hanya MEMBACA data itu dan menggerakkan tiap bagian secara
 * independen: pintu dulu, lalu kaki depan, lalu kaki utama (bertahap).
 */
import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;

export function createGearAnimator(ship) {
  const lg = ship.parts.landingGear;
  const legs = {
    front: ship.parts.gearFront,
    left: ship.parts.gearLeft,
    right: ship.parts.gearRight,
  };
  const doors = ship.parts.gearDetails.children;
  const shocks = Object.values(legs).map((leg) => {
    const shock = leg.getObjectByName(`${leg.name}_Shock`);
    return { shock, base: shock.position.clone(), axis: shock.userData.axis.clone() };
  });

  function poseLeg(leg, k) {
    const d = leg.userData;
    leg.rotation.set(
      lerp(d.retractedRotation.x, d.deployedRotation.x, k),
      lerp(d.retractedRotation.y, d.deployedRotation.y, k),
      lerp(d.retractedRotation.z, d.deployedRotation.z, k)
    );
    // Kaki yang masih di dalam bay disembunyikan (tidak menembus kulit badan)
    leg.visible = k > 0.04;
  }

  return {
    /**
     * @param doorsOpen 0..1  pintu bay
     * @param front     0..1  kaki depan
     * @param mains     0..1  dua kaki utama
     * @param compression meter, peredam tertekan (kapal turun, kaki tetap di tanah)
     */
    apply({ gearDoors, gearFront, gearMain }, compression = 0) {
      for (const door of doors) door.rotation[door.userData.axis] = door.userData.openAngle * gearDoors;
      poseLeg(legs.front, gearFront);
      poseLeg(legs.left, gearMain);
      poseLeg(legs.right, gearMain);
      // Peredam: geser ke atas sejauh compression / |axis.y| agar footpad tetap diam
      for (const { shock, base, axis } of shocks) {
        const s = Math.min(compression / Math.abs(axis.y), shock.userData.travel);
        shock.position.copy(base).addScaledVector(axis, -s);
      }
      lg.updateMatrixWorld(true);
    },
  };
}

/** Track GSAP: pintu -> kaki depan -> kaki utama, dengan sedikit "lock" di akhir */
export function gearTracks(tl, s) {
  tl.to(s, { gearDoors: 1, duration: 0.7, ease: 'power2.inOut' }, 18.5)
    .to(s, { gearFront: 1, duration: 1.5, ease: 'back.out(1.15)' }, 19.0)
    .to(s, { gearMain: 1, duration: 1.6, ease: 'back.out(1.15)' }, 19.25);
}
