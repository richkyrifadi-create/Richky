/**
 * spacecraft.js — Merakit TITAN EXPLORATION SPACECRAFT (TES-01).
 *
 *   Spacecraft (Group)
 *   ├── MainBody          badan lifting body, strake, sirip, ubin panas
 *   ├── Cockpit           kanopi kaca gelap + rangka
 *   ├── EngineSystem
 *   │   ├── EngineMain    mesin utama (tengah)
 *   │   ├── EngineLeft    mesin nacelle kiri (port, +X)
 *   │   ├── EngineRight   mesin nacelle kanan (starboard, -X)
 *   │   └── EngineDetails pipa propelan, pelindung panas
 *   ├── LandingGear
 *   │   ├── GearFront / GearLeft / GearRight   (tiap kaki: _Shock -> _Foot)
 *   │   └── GearDetails   pintu bay
 *   ├── Antenna           high-gain dish (HighGainDish bisa diputar), whip, blade
 *   ├── NavigationLights  lampu amber/putih + glow sprite
 *   └── ExteriorDetails   modul foil emas, radiator, RCS, hatch, sensor, handrail
 *
 * Satuan: meter, panjang ±27 m (termasuk nozzle). Hidung = +Z.
 */
import * as THREE from 'three';
import { createShipMaterials } from './materials.js';
import { buildMainBody, buildCockpit } from './parts/hull.js';
import { buildEngineSystem } from './parts/engines.js';
import { buildLandingGear, setGearExtension, GROUND_Y } from './parts/landing-gear.js';
import { buildAntenna, buildNavigationLights, buildExteriorDetails, disposeGlowTexture } from './parts/details.js';

export const DETAIL_LEVELS = {
  high: { radial: 64, profileSamples: 90 },
  low: { radial: 32, profileSamples: 48 },
};

export function createSpacecraft({ detail = 'high', texturePath = 'assets/textures/spacecraft/', anisotropy = 4, onProgress } = {}) {
  const q = DETAIL_LEVELS[detail] || DETAIL_LEVELS.high;
  const { materials, textures, ready } = createShipMaterials({ texturePath, anisotropy, onProgress });

  const root = new THREE.Group();
  root.name = 'Spacecraft';

  const mainBody = buildMainBody(materials, q);
  const cockpit = buildCockpit(materials, q);
  const engineSystem = buildEngineSystem(materials, q);
  const landingGear = buildLandingGear(materials, q);
  const antenna = buildAntenna(materials, q);
  const navigationLights = buildNavigationLights(materials);
  const exteriorDetails = buildExteriorDetails(materials, q);
  root.add(mainBody, cockpit, engineSystem, landingGear, antenna, navigationLights, exteriorDetails);

  const get = (n) => root.getObjectByName(n);
  const parts = {
    mainBody, cockpit, engineSystem, landingGear, antenna, navigationLights, exteriorDetails,
    engineMain: get('EngineMain'), engineLeft: get('EngineLeft'), engineRight: get('EngineRight'),
    engineDetails: get('EngineDetails'),
    gearFront: get('GearFront'), gearLeft: get('GearLeft'), gearRight: get('GearRight'),
    gearDetails: get('GearDetails'), highGainDish: get('HighGainDish'),
  };

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  root.userData = { name: 'TES-01 Titan Exploration Spacecraft', units: 'meter', size, groundY: GROUND_Y };

  return {
    object: root,
    parts,
    materials,
    ready,
    size,
    groundY: GROUND_Y,
    /** 1 = landing gear terbuka, 0 = terlipat (pose, bukan animasi) */
    setGearExtension: (t) => setGearExtension(landingGear, t),
    /** 0..1 kecerahan lampu navigasi */
    setNavLights(intensity) {
      for (const m of navigationLights.userData.spriteMaterials) m.opacity = 0.55 * intensity;
      navigationLights.traverse((o) => { if (o.isMesh) o.visible = intensity > 0; });
    },
    stats() {
      let meshes = 0, triangles = 0;
      const mats = new Set();
      root.traverse((o) => {
        if (o.isMesh) {
          meshes++;
          mats.add(o.material);
          const g = o.geometry;
          triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
        }
      });
      return { meshes, triangles: Math.round(triangles), materials: mats.size, textures: textures.length };
    },
    dispose() {
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      Object.values(materials).forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      navigationLights.userData.spriteMaterials.forEach((m) => m.dispose());
      disposeGlowTexture();
      root.removeFromParent();
    },
  };
}
