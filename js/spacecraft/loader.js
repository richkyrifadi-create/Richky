/**
 * loader.js — Satu pintu untuk memuat spacecraft, terpisah dari scene utama.
 *
 *   const ship = await loadSpacecraft();                       // model prosedural (default)
 *   const ship = await loadSpacecraft({ source: 'glb', url }); // nanti: model GLB/Blender
 *
 * Kedua sumber mengembalikan bentuk API yang sama ({ object, parts, ... }),
 * jadi kode animasi Phase 3 tidak perlu tahu modelnya dari mana — selama
 * nama objek di file GLB sama (MainBody, GearFront, dst.).
 */
import { createSpacecraft } from './spacecraft.js';

export async function loadSpacecraft(options = {}) {
  const { source = 'procedural' } = options;

  if (source === 'glb') {
    // Dimuat dinamis -> GLTFLoader tidak ikut diunduh kalau tidak dipakai
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(options.url);
    const root = gltf.scene;
    root.name = 'Spacecraft';
    const get = (n) => root.getObjectByName(n);
    return {
      object: root,
      parts: {
        mainBody: get('MainBody'), cockpit: get('Cockpit'), engineSystem: get('EngineSystem'),
        landingGear: get('LandingGear'), gearFront: get('GearFront'), gearLeft: get('GearLeft'), gearRight: get('GearRight'),
        antenna: get('Antenna'), navigationLights: get('NavigationLights'), exteriorDetails: get('ExteriorDetails'),
      },
      ready: Promise.resolve(),
      dispose() { root.traverse((o) => { o.geometry?.dispose(); }); root.removeFromParent(); },
    };
  }

  const ship = createSpacecraft(options);
  await ship.ready; // tunggu tekstur supaya tidak "pop-in"
  return ship;
}
