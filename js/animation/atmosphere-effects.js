/**
 * atmosphere-effects.js — (F) efek atmosfer & kedalaman ruang:
 *  - space dust streaks : garis tipis yang melintas -> rasa kecepatan (stage space)
 *  - haze overlay       : lapisan kabut oranye 2D (CSS) saat menembus atmosfer Titan
 *  - haze particles     : gumpalan kabut 3D yang dilewati kapal saat turun
 *  - surface drift      : butiran halus terbawa angin di dekat tanah
 */
import * as THREE from 'three';
import { additiveLight } from '../scene/shaders.js';
import { createPointCloud, seeded, wrap } from './particles.js';

/* ---------------------------------------------------- SPACE STREAKS ---- */
function createStreaks(count) {
  const rnd = seeded(7);
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) base[i] = rnd() - 0.5;
  const pos = new Float32Array(count * 6);
  const alpha = new Float32Array(count * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    vertexShader: `attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor * vA, 1.0); }`,
    uniforms: { uColor: { value: new THREE.Color('#C9D4EA') } },
    transparent: true, depthWrite: false, ...additiveLight,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'SpaceDustStreaks';
  lines.frustumCulled = false;
  const _d = new THREE.Vector3();
  return {
    object: lines,
    /** box: ukuran kotak (world), velocity: kecepatan kapal (world/s) */
    update(camPos, velocity, box, intensity) {
      lines.visible = intensity > 0.01;
      if (!lines.visible) return;
      const speed = velocity.length();
      _d.copy(velocity).normalize();
      const len = Math.min(box * 0.12, speed * 0.035);
      for (let i = 0; i < count; i++) {
        const x = camPos.x + wrap(base[i * 3] * box - camPos.x, box);
        const y = camPos.y + wrap(base[i * 3 + 1] * box - camPos.y, box);
        const z = camPos.z + wrap(base[i * 3 + 2] * box - camPos.z, box);
        const o = i * 6;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
        pos[o + 3] = x - _d.x * len; pos[o + 4] = y - _d.y * len; pos[o + 5] = z - _d.z * len;
        // pudar di dekat tepi kotak supaya wrap tidak terlihat "pop"
        const dx = (x - camPos.x) / box, dy = (y - camPos.y) / box, dz = (z - camPos.z) / box;
        const edge = 1 - Math.min(1, Math.sqrt(dx * dx + dy * dy + dz * dz) * 2.1);
        const a = edge * edge * intensity * 0.55;
        alpha[i * 2] = a; alpha[i * 2 + 1] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); lines.removeFromParent(); },
  };
}

/* ----------------------------------------------------- HAZE (3D) ------- */
function createHaze(count) {
  const cloud = createPointCloud({ count, color: '#B07A48', soft: 1.6, name: 'TitanHazeParticles' });
  const rnd = seeded(21);
  const base = Array.from({ length: count }, () => [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, 18 + rnd() * 30]);
  const BOX = 220;
  return {
    object: cloud.object,
    cloud,
    update(t, camPos, intensity) {
      cloud.object.visible = intensity > 0.01;
      if (!cloud.object.visible) return;
      for (let i = 0; i < count; i++) {
        const [bx, by, bz, size] = base[i];
        // gumpalan diam di udara + angin pelan; kapal yang turun membuatnya "naik"
        const wx = bx * BOX + t * 4.0, wy = by * BOX, wz = bz * BOX + t * 1.5;
        const x = camPos.x + wrap(wx - camPos.x, BOX);
        const y = camPos.y + wrap(wy - camPos.y, BOX);
        const z = camPos.z + wrap(wz - camPos.z, BOX);
        cloud.position[i * 3] = x; cloud.position[i * 3 + 1] = Math.max(y, 3); cloud.position[i * 3 + 2] = z;
        const dx = (x - camPos.x) / BOX, dy = (y - camPos.y) / BOX, dz = (z - camPos.z) / BOX;
        const edge = 1 - Math.min(1, Math.sqrt(dx * dx + dy * dy + dz * dz) * 2.1);
        cloud.alpha[i] = edge * intensity * 0.16;
        cloud.size[i] = size;
      }
      cloud.commit();
    },
    dispose: () => cloud.dispose(),
  };
}

/* ---------------------------------------------------- SURFACE DRIFT ---- */
function createDrift(count, heightAt) {
  const cloud = createPointCloud({ count, color: '#9C7048', soft: 2.2, name: 'SurfaceDrift' });
  const rnd = seeded(33);
  const base = Array.from({ length: count }, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd(), rnd()]);
  const R = 140;
  return {
    object: cloud.object,
    cloud,
    update(t, intensity) {
      cloud.object.visible = intensity > 0.01;
      if (!cloud.object.visible) return;
      for (let i = 0; i < count; i++) {
        const [bx, bz, h, ph] = base[i];
        const x = wrap(bx * R + t * (2.2 + ph * 1.5), R * 2);
        const z = bz * R + Math.sin(t * 0.7 + ph * 6) * 1.5;
        cloud.position[i * 3] = x;
        cloud.position[i * 3 + 1] = heightAt(x, z) + 0.15 + h * 1.6 + Math.sin(t * 2 + ph * 9) * 0.15;
        cloud.position[i * 3 + 2] = z;
        cloud.alpha[i] = intensity * (0.25 + 0.35 * ph) * (1 - Math.abs(x) / R);
        cloud.size[i] = 0.12 + h * 0.25;
      }
      cloud.commit();
    },
    dispose: () => cloud.dispose(),
  };
}

export function createAtmosphereEffects({ spaceScene, surfaceScene, heightAt, counts, overlayEl }) {
  const streaks = createStreaks(counts.streaks);
  const haze = createHaze(counts.haze);
  const drift = createDrift(counts.drift, heightAt);
  spaceScene.add(streaks.object);
  surfaceScene.add(haze.object, drift.object);
  const baseDensity = surfaceScene.fog.density;

  return {
    update(t, state, { camera, shipInfo, stage }) {
      if (stage === 'space') {
        streaks.update(camera.position, shipInfo.velocity, shipInfo.length * 9, state.streaks * Math.min(1, shipInfo.speed * 1.4));
      } else {
        haze.update(t, camera.position, state.hazeParticles);
        drift.update(t, state.drift);
        surfaceScene.fog.density = baseDensity * state.fog;
      }
      // Kabut 2D di atas canvas: menutupi perpindahan stage
      overlayEl.style.opacity = state.haze.toFixed(3);
    },
    setViewportHeight(px) { haze.cloud.setViewportHeight(px); drift.cloud.setViewportHeight(px); },
    dispose() { streaks.dispose(); haze.dispose(); drift.dispose(); },
  };
}

/** Track GSAP atmosfer */
export function atmosphereTracks(tl, s) {
  tl.to(s, { streaks: 1, duration: 3, ease: 'sine.in' }, 2.0)
    .to(s, { streaks: 0.5, duration: 2, ease: 'sine.inOut' }, 9.5)
    .to(s, { streaks: 0.9, duration: 2, ease: 'sine.inOut' }, 13)
    // masuk atmosfer: layar tertutup kabut, lalu terbuka di stage permukaan
    .to(s, { haze: 1, duration: 1.15, ease: 'power2.in' }, 15.85)
    .set(s, { fog: 3.2, hazeParticles: 1 }, 17.0)
    .to(s, { haze: 0, duration: 1.7, ease: 'power2.out' }, 17.0)
    .to(s, { fog: 1, duration: 4.5, ease: 'sine.out' }, 17.0)
    .to(s, { hazeParticles: 0.35, duration: 4, ease: 'sine.inOut' }, 20.5)
    .to(s, { drift: 1, duration: 3, ease: 'sine.inOut' }, 21.5);
}
