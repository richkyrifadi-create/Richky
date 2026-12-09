# TES-01 Titan Exploration Spacecraft — Phase 2

Spacecraft 3D untuk cinematic opening. File Phase 1 (`saturn-test.html`, `js/saturn-scene.js`, `js/scene/*`, `css/saturn-scene.css`) **tidak diubah**. `index.html` juga tidak diubah.

| Halaman | Isi |
|---|---|
| `spacecraft-preview.html` | Inspeksi model: 5 sudut kamera, putar/zoom (OrbitControls), tombol gear turun/naik, statistik, struktur model |
| `spacecraft-scene.html` | Spacecraft di dalam scene Saturnus Phase 1 |

Parameter tes: `spacecraft-preview.html?detail=low|high`.

## 1. Desain yang dipilih

**TES-01** adalah *lifting body*: badan pipih dengan perut lebar, bukan roket silinder.

Alasannya diambil dari misinya. Titan punya atmosfer nitrogen yang **lebih tebal dari Bumi** (tekanan permukaan ±1,5 bar), jadi kendaraan yang mendarat di sana butuh:

- **Badan aerodinamis + perut berlapis ubin panas** (gelap) untuk masuk atmosfer, mirip Space Shuttle atau X-37B.
- **Strake/chine** di samping badan untuk gaya angkat dan kestabilan, plus **sirip ekor ganda** yang dimiringkan.
- **Hidung karbon-karbon** (graphite) karena di situlah titik terpanas.
- **3 mesin**: 1 mesin utama vakum (nozzle besar) + 2 mesin nacelle di bawah strake untuk manuver dan pendaratan.
- **Landing gear tricycle** dengan footpad lebar (bukan roda), karena permukaan Titan berupa pasir hidrokarbon dan es.
- **High-gain antenna** di punggung untuk komunikasi jarak jauh ke Bumi (±1,3 miliar km).
- **Modul foil emas (MLI)** dan **panel radiator** untuk pengaturan suhu misi jangka panjang.

Palet: badan off-white, struktur titanium, perut graphite gelap; aksen garis muted orange, foil warm gold (sama dengan `#C8A46B` Saturnus), lampu amber redup.

**Ukuran**: panjang ±26,4 m (termasuk nozzle), lebar strake ±9,8 m, sekitar ukuran pesawat jet bisnis.

> Jujur soal kualitas: ini **model prosedural** yang dibangun dari geometry Three.js (lathe, extrude, tube, box) + normal map buatan sendiri. Detailnya jauh di atas model low-poly sederhana, tapi **bukan model photorealistic** setara hasil Blender/artist profesional. Lihat bagian 9 untuk jalur upgrade ke GLB.

## 2. File yang dibuat

```
spacecraft-preview.html              halaman inspeksi model
spacecraft-scene.html                spacecraft di scene Saturnus
css/spacecraft-preview.css           UI halaman preview
js/spacecraft-preview.js             logika preview (kamera, view, statistik)
js/spacecraft-scene.js               menempelkan spacecraft ke SaturnScene (Phase 1)
js/spacecraft/
  loader.js                          satu pintu memuat model (prosedural / GLB)
  spacecraft.js                      merakit hierarchy + API (gear, lampu, stats, dispose)
  materials.js                       11 material PBR bersama + tekstur
  lighting.js                        sun light, saturnshine, ambient, env map, shadow
  builder.js                         PartBuilder (merge geometry per material) + helper
  parts/hull.js                      MainBody + Cockpit
  parts/engines.js                   EngineSystem (Main, Left, Right, Details)
  parts/landing-gear.js              LandingGear + GearDetails + setGearExtension()
  parts/details.js                   Antenna, NavigationLights, ExteriorDetails
js/vendor/addons/                    addon resmi Three.js r187 (OrbitControls, BufferGeometryUtils, GLTFLoader, SkeletonUtils)
assets/textures/spacecraft/          7 tekstur detail (normal, roughness, albedo)
tools/generate-spacecraft-textures.py  pembuat tekstur di atas
docs/spacecraft-phase2.md            dokumen ini
```

`spacecraft.glb` **tidak dibuat** karena modelnya prosedural (dibangun oleh kode saat halaman dibuka). Di container ini tidak ada Blender.

## 3. Struktur model (hierarchy)

```
Spacecraft
├── MainBody            badan, strake, winglet, sirip ekor, ubin panas, hidung, garis oranye
├── Cockpit             kanopi kaca gelap reflektif + rangka + sensor depan
├── EngineSystem
│   ├── EngineMain      mesin utama: rangka dorong, ruang bakar, turbopump, nozzle, aktuator gimbal
│   ├── EngineLeft      nacelle kiri (port, +X) + nozzle + pylon
│   ├── EngineRight     nacelle kanan (starboard, -X)
│   └── EngineDetails   pipa propelan, pelindung panas, chevron
├── LandingGear
│   ├── GearFront       engsel, strut, brace, pipa hidrolik, lampu inspeksi
│   │   └── GearFront_Shock   peredam kejut (piston + torque link)
│   │       └── GearFront_Foot  footpad + ball joint
│   ├── GearLeft  (…_Shock → …_Foot)
│   ├── GearRight (…_Shock → …_Foot)
│   └── GearDetails     4 pintu bay (GearDoor_Front_L/R, GearDoor_Left/Right)
├── Antenna
│   └── HighGainDish    piringan parabola (bisa diarahkan terpisah)
├── NavigationLights    NavLight_PortTip, _StarboardTip, _TailLeft, _TailRight, _Belly
└── ExteriorDetails     modul foil emas, radiator, 4 cluster RCS, hatch, turret sensor, handrail, lampu inspeksi
```

Di dalam tiap group, potongan kecil **digabung per material** (`PartBuilder`), jadi satu group = 1–5 mesh saja. Mesh diberi nama `NamaPart_material`, misalnya `GearLeft_titanium`.

## 4. Fungsi komponen

| Komponen | Fungsi di misi |
|---|---|
| Ubin panas (perut) | Melindungi saat masuk atmosfer Titan |
| Strake + sirip | Gaya angkat & kestabilan di atmosfer tebal |
| Kanopi | Pusat kendali; kaca gelap supaya tidak silau di dekat matahari |
| Mesin utama | Perjalanan antarplanet (nozzle vakum besar) |
| Mesin nacelle | Manuver, pengereman, pendaratan |
| RCS | Mengatur arah hadap kapal (attitude) di luar angkasa |
| High-gain antenna | Komunikasi ke Bumi |
| Foil emas / radiator | Menjaga suhu peralatan |
| Landing gear | Pendaratan di permukaan Titan |
| Lampu navigasi / inspeksi | Penanda posisi & penerangan permukaan |

## 5. Cara model dimuat di Three.js

```js
import { loadSpacecraft } from './js/spacecraft/loader.js';
const ship = await loadSpacecraft({ detail: 'high' }); // atau 'low' untuk HP
scene.add(ship.object);
```

Alurnya:

1. `loader.js` memanggil `createSpacecraft()`.
2. `materials.js` membuat 11 material dan memuat 7 tekstur.
3. Tiap file di `parts/` membangun group-nya masing-masing.
4. `spacecraft.js` menyusunnya menjadi hierarchy di atas.
5. `loader.js` menunggu tekstur selesai dimuat (`ship.ready`) supaya model tidak muncul dulu tanpa tekstur.

Model butuh cahaya Three.js karena memakai `MeshStandardMaterial` (PBR). Cahayanya disiapkan `lighting.js`:

- `SunLight`: arahnya sama dengan `SUN_DIRECTION` Phase 1, jadi pencahayaan kapal konsisten dengan Saturnus.
- `SaturnShine`: cahaya hangat redup dari arah Saturnus, seperti pantulan planet.
- `AmbientFill`: hemisphere light sangat redup supaya sisi gelap tidak hitam total.
- `scene.environment`: env map prosedural (PMREM), sehingga logam & kaca punya pantulan.
- Shadow: aktif di desktop (1 shadow map 1024–2048), mati di HP.

Shader Phase 1 tidak membaca lampu Three.js, jadi lampu ini **tidak mengubah** tampilan Saturnus/Titan.

## 6. Mengakses bagian model

```js
ship.parts.gearFront            // objek GearFront
ship.parts.engineMain           // objek EngineMain
ship.object.getObjectByName('GearLeft_Shock')
ship.object.getObjectByName('NavLight_PortTip')
ship.parts.highGainDish.rotation.x = -0.6   // arahkan antena
```

## 7. Mengubah posisi & rotasi

Konvensi koordinat model: **1 unit = 1 meter, hidung = +Z, atas = +Y, kiri pilot = +X**.

```js
ship.object.position.set(x, y, z);
ship.object.rotation.set(pitch, yaw, roll);
ship.object.lookAt(titanPosition);   // hidung langsung mengarah ke Titan
ship.object.scale.setScalar(s);
```

Di `spacecraft-scene.js` kapal ditempatkan relatif terhadap layar: `SHIP_LAYOUTS.screen` (posisi NDC), `depth`, `widthFraction`, `heading`, dan `bank`. Ini **forced perspective**. Di skala Phase 1 (Saturnus 10 unit = 60.268 km), kapal 26 m hanya berukuran 0,000004 unit dan tidak akan terlihat. Jadi kapal diletakkan dekat kamera dan diperbesar supaya tampil ±26% lebar layar (55% di HP), seperti trik kamera di film. Untuk animasi Phase 3, panggil `craft.release()` supaya penempatan otomatis berhenti.

## 8. Animasi landing gear nanti (Phase 3)

Semua sudah disiapkan, tapi **belum ada animasi** sesuai brief:

- `ship.setGearExtension(t)`: `t = 1` terbuka, `0` terlipat. Kaki depan terlipat ke belakang, kaki utama terlipat ke dalam, dan pintu bay ikut menutup. Untuk animasi cukup panggil tiap frame dengan `t` hasil easing.
- Sudut buka/tutup disimpan di `userData.deployedRotation`, `userData.retractedRotation`, dan `userData.openAngle` (pintu).
- Peredam kejut: geser `GearX_Shock.position` sepanjang `userData.axis` sejauh maks `userData.travel` (0,35 m) saat menyentuh tanah.
- Footpad (`GearX_Foot`) bisa dimiringkan mengikuti permukaan.
- Dasar footpad tepat di `ship.groundY` (−4 m) saat terbuka (sudah diverifikasi).
- Mesin punya `userData.exhaustAnchor`, titik untuk menempelkan efek api/exhaust di Phase 3.

## 9. Aset & lisensi

| Aset | Sumber | Lisensi |
|---|---|---|
| Geometry spacecraft | **Dibuat sendiri** (kode di `js/spacecraft/`) | Milik sendiri |
| Tekstur spacecraft | **Dibuat sendiri** (`tools/generate-spacecraft-textures.py`) | Milik sendiri |
| Three.js r187 + addon (OrbitControls, BufferGeometryUtils, GLTFLoader, SkeletonUtils) | npm `three@0.187.0` | MIT |
| Font Inter, Geist Mono | Google Fonts | SIL OFL 1.1 |

Tidak ada model atau tekstur pihak ketiga. Jalur upgrade kalau nanti ingin model hasil Blender: ekspor `assets/models/spacecraft.glb` dengan **nama objek yang sama** (MainBody, GearFront, dst.), lalu `loadSpacecraft({ source: 'glb', url: 'assets/models/spacecraft.glb' })`. Kode animasi Phase 3 tidak perlu diubah. Kalau memakai model orang lain, cek lisensinya (CC0 / CC-BY) dan cantumkan di tabel ini.

## 10. Performa

| | Desktop (detail high) | HP (detail low) |
|---|---|---|
| Segitiga kapal | ±54.400 | ±26.700 |
| Mesh kapal | 79 | 79 |
| Material | 11 | 11 |
| Tekstur | 7 (±580 KB total) | 7 |
| Shadow | ya (1 map) | tidak |
| Draw call scene Saturnus + kapal | ±109 | ±63 |

Tekstur PNG berukuran 256–1024 px. Kapal tidak memakai `PointLight`; lampu navigasi berupa material emissive + sprite glow, jadi ringan.

## 11. Masalah yang belum selesai

- Diuji di Chromium headless dengan **WebGL software (SwiftShader)**. FPS di GPU asli belum terukur; angka frame di container tidak representatif.
- Belum dites di HP fisik / Safari iOS.
- Draw call masih bisa diturunkan lagi (mis. menggabungkan semua part statis jadi satu mesh per material), tapi akibatnya part tidak bisa diakses terpisah. Untuk sekarang modularitas diprioritaskan.
- Saat gear terlipat, kaki disembunyikan, bukan masuk ke ruang bay sungguhan (badan tidak punya rongga bay).
- Model prosedural punya batas: tidak ada bevel halus di semua tepi, tidak ada decal teks, dan detail mikro terbatas pada normal map.
