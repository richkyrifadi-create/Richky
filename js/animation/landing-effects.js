/**
 * landing-effects.js — (G) simulasi pendaratan:
 *  - compressionAt(t): peredam kejut sebagai pegas teredam (bobot & momentum)
 *  - shakeAt(t)      : guncangan kamera saat kontak + getaran mesin
 *  - debu            : tersapu mesin saat rendah + semburan saat touchdown
 */
import { createPointCloud, seeded } from './particles.js';
import { T_TOUCHDOWN, T_WASH } from './storyboard.js';

const OMEGA = 7.5;      // frekuensi pegas (rad/s)
const ZETA = 0.38;      // redaman
const STATIC = 0.09;    // tertekan permanen karena berat kapal (m)

/**
 * Pegas teredam: kapal datang dengan kecepatan v0, peredam tertekan lalu
 * memantul kecil beberapa kali sampai diam di kompresi statis.
 */
export function compressionAt(t, v0) {
  const tau = t - T_TOUCHDOWN;
  if (tau <= 0) return 0;
  const wd = OMEGA * Math.sqrt(1 - ZETA * ZETA);
  const dyn = (v0 / wd) * Math.exp(-ZETA * OMEGA * tau) * Math.sin(wd * tau);
  const settle = STATIC * (1 - Math.exp(-4 * tau));
  return Math.max(0, dyn + settle);
}

/** amplitudo guncangan (relatif panjang kapal) */
export function shakeAt(t, state) {
  const tau = t - T_TOUCHDOWN;
  const impact = tau > 0 ? Math.exp(-tau * 5.5) * 0.012 : 0;
  const rumble = (state.engineMain * 0.6 + state.engineSide * 0.4) * 0.0012;
  return impact + rumble;
}

export function createLandingDust({ scene, count, heightAt }) {
  const cloud = createPointCloud({ count, color: '#8E6A46', soft: 1.8, name: 'LandingDust' });
  scene.add(cloud.object);
  const rnd = seeded(99);
  const washCount = Math.floor(count * 0.55);
  const p = Array.from({ length: count }, (_, i) => {
    const burst = i >= washCount;
    return {
      burst,
      birth: burst ? T_TOUCHDOWN + rnd() * 0.35 : T_WASH + rnd() * (T_TOUCHDOWN + 0.6 - T_WASH),
      angle: rnd() * Math.PI * 2,
      speed: burst ? 7 + rnd() * 16 : 5 + rnd() * 10,
      rise: burst ? 1.5 + rnd() * 4.5 : 0.8 + rnd() * 2.5,
      life: 2.6 + rnd() * 2.6,
      size: burst ? 2.2 + rnd() * 3 : 1.6 + rnd() * 2.4,
      r0: 1.5 + rnd() * 3,
    };
  });

  return {
    object: cloud.object,
    /** engine: daya mesin 0..1, altitude: tinggi kapal (m) */
    update(t, engine, altitude) {
      const active = t > T_WASH - 0.1 && t < T_TOUCHDOWN + 8;
      cloud.object.visible = active;
      if (!active) return;
      const altFactor = Math.max(0, 1 - altitude / 28);
      for (let i = 0; i < count; i++) {
        const q = p[i];
        const age = t - q.birth;
        if (age < 0 || age > q.life) { cloud.alpha[i] = 0; continue; }
        const k = age / q.life;
        const r = q.r0 + (q.speed * (1 - Math.exp(-1.4 * age))) / 1.4;   // melambat karena gesekan udara tebal
        const x = Math.cos(q.angle) * r, z = Math.sin(q.angle) * r;
        cloud.position[i * 3] = x;
        cloud.position[i * 3 + 1] = heightAt(x, z) + 0.2 + q.rise * (1 - Math.exp(-2.5 * age)) * (1 - 0.35 * k);
        cloud.position[i * 3 + 2] = z;
        const strength = q.burst ? 1 : altFactor * Math.min(1, engine * 1.6 + 0.2);
        cloud.alpha[i] = Math.min(1, age * 4) * (1 - k) * (1 - k) * 0.24 * strength;
        cloud.size[i] = q.size * 0.75 * (1 + k * 1.6);
      }
      cloud.commit();
    },
    setViewportHeight: (px) => cloud.setViewportHeight(px),
    dispose: () => cloud.dispose(),
  };
}

/** Track GSAP orientasi saat mendarat (pitch flare & roll), dipakai spacecraft-movement */
export function landingTracks(tl, s) {
  // stage space: bank saat berbelok menuju Titan
  tl.to(s, { roll: -14, duration: 3, ease: 'sine.inOut' }, 9.5)
    .to(s, { roll: 6, duration: 3, ease: 'sine.inOut' }, 13)
    // stage permukaan: hidung sedikit turun saat meluncur, lalu "flare" naik saat mengerem, lalu rata
    .set(s, { pitch: -6, roll2: 4 }, 17.0)
    .to(s, { pitch: 9, roll2: -2, duration: 2.6, ease: 'sine.inOut' }, 18.2)
    .to(s, { pitch: 0, roll2: 0, duration: 1.8, ease: 'sine.inOut' }, 20.8);
}
