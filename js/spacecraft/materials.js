/**
 * materials.js — Material PBR bersama untuk spacecraft.
 *
 * Semua part memakai daftar material yang SAMA (±11 material) supaya:
 *  - jumlah shader yang dikompilasi sedikit,
 *  - geometry per material bisa digabung (merge) -> draw call rendah.
 *
 * Palet (brief Phase 2): metallic silver, titanium grey, dark graphite,
 * off-white aerospace coating; aksen muted orange, warm gold, amber.
 */
import * as THREE from 'three';

export const SHIP_COLORS = {
  coating: '#D9D7D0',     // off-white aerospace coating
  titanium: '#8A8D91',    // titanium grey
  silver: '#C9CCD1',      // metallic silver
  graphite: '#2A2C30',    // dark graphite
  tiles: '#232427',       // ubin pelindung panas
  orange: '#B8683A',      // muted orange (stripe & marking)
  gold: '#C8A46B',        // warm gold (foil MLI) — sama dengan Saturn gold
  amber: '#FFB35C',       // lampu navigasi amber
  glass: '#0C1118',
};

function loadTex(loader, url, { srgb = false, repeat = [1, 1], aniso = 4 } = {}) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * @param {object} o
 * @param {string} o.texturePath  folder tekstur spacecraft
 * @param {number} o.anisotropy
 * @param {Function} [o.onProgress] (loaded, total) tiap tekstur selesai/gagal
 * @returns {{ materials: Record<string, THREE.Material>, textures: THREE.Texture[], ready: Promise<void> }}
 */
export function createShipMaterials({ texturePath, anisotropy = 4, onProgress }) {
  const manager = new THREE.LoadingManager();
  // progres nyata (jumlah tekstur selesai / total) untuk loading screen Phase 5
  if (onProgress) manager.onProgress = (url, loaded, total) => onProgress(loaded, total);
  const ready = new Promise((resolve) => {
    manager.onLoad = resolve;
    manager.onError = (url) => { console.warn('[Spacecraft] tekstur gagal dimuat:', url); };
  });
  const loader = new THREE.TextureLoader(manager);
  const p = texturePath;
  const a = anisotropy;

  const hullAlbedo = loadTex(loader, p + 'hull-albedo.jpg', { srgb: true, repeat: [2, 3], aniso: a });
  const hullNormal = loadTex(loader, p + 'hull-normal.png', { repeat: [2, 3], aniso: a });
  const hullRough = loadTex(loader, p + 'hull-rough.jpg', { repeat: [2, 3], aniso: a });
  const tilesAlbedo = loadTex(loader, p + 'tiles-albedo.jpg', { srgb: true, repeat: [6, 6], aniso: a });
  const tilesNormal = loadTex(loader, p + 'tiles-normal.png', { repeat: [6, 6], aniso: a });
  const foilNormal = loadTex(loader, p + 'foil-normal.jpg', { repeat: [2, 2], aniso: a });
  const bellNormal = loadTex(loader, p + 'bell-normal.png', { repeat: [1, 1], aniso: a });
  const textures = [hullAlbedo, hullNormal, hullRough, tilesAlbedo, tilesNormal, foilNormal, bellNormal];

  const C = SHIP_COLORS;
  const materials = {
    // Badan utama: cat putih tulang, sedikit metalik, panel terlihat lewat normal map
    coating: new THREE.MeshStandardMaterial({
      name: 'M_Coating', color: C.coating, map: hullAlbedo, normalMap: hullNormal,
      normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: hullRough, roughness: 1.0, metalness: 0.08,
    }),
    // Struktur & strut: titanium (metal kusam)
    titanium: new THREE.MeshStandardMaterial({
      name: 'M_Titanium', color: C.titanium, roughness: 0.38, metalness: 0.9,
    }),
    // Piston, sambungan, antena: perak mengilap
    silver: new THREE.MeshStandardMaterial({
      name: 'M_Silver', color: C.silver, roughness: 0.18, metalness: 1.0,
    }),
    // Panel gelap, rangka kokpit, nacelle bawah
    graphite: new THREE.MeshStandardMaterial({
      name: 'M_Graphite', color: C.graphite, map: hullAlbedo, normalMap: hullNormal,
      normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.62, metalness: 0.35,
    }),
    // Ubin pelindung panas di perut (untuk masuk atmosfer Titan)
    tiles: new THREE.MeshStandardMaterial({
      name: 'M_ThermalTiles', color: C.tiles, map: tilesAlbedo, normalMap: tilesNormal,
      normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.85, metalness: 0.0,
    }),
    // Garis aksen oranye pudar
    orange: new THREE.MeshStandardMaterial({
      name: 'M_AccentOrange', color: C.orange, roughness: 0.55, metalness: 0.15,
    }),
    // Foil emas (multi-layer insulation) di modul peralatan
    gold: new THREE.MeshStandardMaterial({
      name: 'M_GoldFoil', color: C.gold, normalMap: foilNormal, normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.32, metalness: 1.0,
    }),
    // Kaca kokpit: gelap, reflektif (clearcoat), tidak transparan -> murah & tidak mencolok
    glass: new THREE.MeshPhysicalMaterial({
      name: 'M_CockpitGlass', color: C.glass, roughness: 0.06, metalness: 0.2,
      clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.6,
    }),
    // Bagian dalam nozzle: logam gelap terbakar + kanal pendingin
    engineInner: new THREE.MeshStandardMaterial({
      name: 'M_EngineInner', color: '#3A3430', normalMap: bellNormal, normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.45, metalness: 0.85, side: THREE.DoubleSide,
    }),
    // Lampu (emissive): tidak butuh cahaya untuk terlihat di ruang gelap
    lightAmber: new THREE.MeshBasicMaterial({ name: 'M_LightAmber', color: new THREE.Color(C.amber).multiplyScalar(1.15) }),
    lightWhite: new THREE.MeshBasicMaterial({ name: 'M_LightWhite', color: new THREE.Color('#F4F1EA').multiplyScalar(1.1) }),
  };

  return { materials, textures, ready };
}
