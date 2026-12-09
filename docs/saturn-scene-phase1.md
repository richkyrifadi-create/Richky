# Saturn System — Prototype Phase 1

Prototype scene 3D sistem Saturnus untuk opening portfolio. Halaman ini **terpisah** dari portfolio utama: `index.html` tidak diubah sama sekali.

Buka: `saturn-test.html` (lokal: jalankan `python3 -m http.server` di folder repo, lalu buka `http://localhost:8000/saturn-test.html`; tidak bisa dibuka langsung via `file://` karena ES module).

Parameter tes: `saturn-test.html?quality=low|medium|high` untuk memaksa tier kualitas.

---

## 1. File yang dibuat

```
Richky/
├── index.html                      (TIDAK diubah)
├── saturn-test.html                halaman prototype
├── css/
│   └── saturn-scene.css            latar, vignette, UI, loader, fallback
├── js/
│   ├── saturn-scene.js             entry point: renderer, loop, resize, dispose
│   ├── scene/
│   │   ├── config.js               semua angka desain (warna, skala, komposisi)
│   │   ├── quality.js              deteksi perangkat + adaptive pixel ratio
│   │   ├── shaders.js              GLSL planet, atmosfer, cincin
│   │   ├── starfield.js            bintang latar
│   │   ├── saturn.js               planet + atmosfer + cincin
│   │   ├── titan.js                Titan + kabut atmosfer
│   │   └── camera-rig.js           kamera, komposisi responsif, drift
│   └── vendor/
│       └── three.module.min.js     Three.js r187 (MIT), di-bundle & minify
├── assets/
│   ├── saturn-fallback.jpg         gambar statis jika WebGL tidak ada
│   └── textures/
│       ├── saturn/ saturn-2k.jpg, saturn-1k.jpg, rings.png
│       └── titan/  titan-1k.jpg
├── tools/
│   └── generate-textures.py        pembuat semua tekstur di atas
└── docs/
    └── saturn-scene-phase1.md      dokumen ini
```

Total unduhan halaman ±1 MB sebelum kompresi; Three.js ±190 KB setelah gzip (GitHub Pages otomatis gzip), tekstur ±230 KB.

## 2. Kenapa strukturnya begini (sedikit menyimpang dari brief)

- `js/saturn-scene.js` tetap ada sesuai brief, tapi isinya dipecah ke `js/scene/*.js` supaya tiap file punya satu tugas. Phase 2 (roket) tinggal menambah `js/scene/rocket.js` tanpa membongkar file lain.
- **Three.js di-vendor** (disimpan di repo) dan dipanggil lewat `importmap`, bukan dari CDN. Alasan: versi terkunci, tidak tergantung server pihak ketiga, dan nanti addon seperti `GLTFLoader` (untuk model roket) bisa `import 'three'` tanpa build tool. Portfolio sekarang juga tanpa build tool, jadi tetap konsisten: HTML + CSS + Vanilla JS, tanpa framework baru.
- Ditambah `tools/` dan `docs/` untuk generator tekstur & dokumentasi.

## 3. Bagaimana Three.js membangun scene

Tiga komponen wajib Three.js:

1. **Scene** — "panggung" berisi semua objek (`this.scene`).
2. **Camera** — `PerspectiveCamera`, mata penonton.
3. **Renderer** — `WebGLRenderer`, menggambar scene dari sudut kamera ke `<canvas>` setiap frame.

Alur di `SaturnScene.init()` (`js/saturn-scene.js`):

1. Buat renderer (`alpha: true` → latar transparan, gradient luar angkasa datang dari CSS = pendekatan hybrid 2D + 3D).
2. Batasi `devicePixelRatio` sesuai tier (`maxDpr` di config) supaya layar retina tidak merender 9× pixel.
3. Muat 3 tekstur paralel (`Promise.all`). Kalau satu gagal, diganti warna polos supaya scene tetap jalan.
4. Buat objek: starfield, Saturnus, Titan → `scene.add(...)`.
5. Buat `CameraRig`, pasang listener (resize, mouse, visibility, reduced-motion).
6. `renderer.compile()` — kompilasi shader di awal agar frame pertama tidak patah-patah.

Lalu `start()` menjalankan **animation loop** dengan `requestAnimationFrame`. Setiap frame (`_step`): update kamera → bintang → Saturnus → Titan → callback tambahan → `renderer.render()`. Tidak ada `new` di dalam loop; vektor sementara dipakai ulang (`_v`, `_w`, `_ndc`) supaya tidak membebani garbage collector.

## 4. Saturnus & cincinnya (`js/scene/saturn.js`)

Struktur objek:

```
SaturnSystem (Group)  ← dimiringkan 0.2 rad (axialTilt) supaya cincin diagonal
├── Saturn (Mesh)     ← SphereGeometry radius 1, di-scale (10, 9.02, 10) → pepat 9,8% seperti aslinya
│   └── Atmosphere    ← bola sedikit lebih besar, glow tipis
└── SaturnRings       ← RingGeometry 11,1 → 23,3 unit
```

**Permukaan planet** memakai shader sendiri (`planetFragment` di `shaders.js`):
- Warna dari `saturn-2k.jpg` (pita krem, emas, cokelat; kutub keabu-biruan).
- *Diffuse lighting*: terang = `dot(normal, arahMatahari)`. Ada sedikit pelembut di garis terminator (batas siang/malam).
- *Limb darkening*: tepi planet sedikit lebih gelap, seperti foto asli.
- *Rim scattering*: pendar keemasan tipis di tepi sisi siang.
- **Bayangan cincin di planet**: untuk tiap pixel, ditarik garis ke arah matahari; kalau garis itu menembus bidang cincin, ambil tingkat transparansi cincin di titik itu → pixel digelapkan. Itu garis gelap tipis yang melintang di planet.

**Cincin**:
- Geometri: `RingGeometry(inner, outer, 256 segmen)`, diputar −90° agar rebah di bidang XZ.
- Tekstur `rings.png` adalah strip 1 dimensi (2048 × 4 px): posisi horizontal = jarak dari pusat. Di shader, jarak tiap pixel ke pusat dihitung (`length(vLocal)`) lalu dipetakan ke tekstur. Jadi pola cincin selalu konsentris sempurna.
- Profilnya meniru struktur nyata (dalam km): D ring tipis, C ring redup (74.658–92.000), **B ring** paling padat (92.000–117.580), **Cassini Division** gelap (117.580–122.170), A ring (122.170–136.775) dengan **Encke Gap**, dan F ring tipis di 140.180 km. Ditambah noise halus untuk ribuan "ringlet".
- Shader cincin: sisi yang terkena matahari memantulkan cahaya; kalau dilihat dari sisi belakang, bagian tipis justru tembus cahaya. **Bayangan planet di cincin** dihitung dengan tes sinar–bola (apakah garis ke matahari terhalang planet).
- `depthWrite: false` + `transparent` → cincin tembus pandang tapi tetap tertutup planet di bagian belakang (depth test).
- Tanpa anisotropic filtering secara sengaja (lihat komentar di kode) — kalau dinyalakan, muncul pola moiré.

**Atmosfer glow** (`atmosphereFragment`): bola `BackSide` sedikit lebih besar. Untuk tiap pixel dihitung jarak terdekat garis pandang ke pusat planet; kecerahan = `exp(−(jarak−1)/tebal)`. Hasilnya pendar tipis yang memudar keluar dari tepi, hanya di sisi siang. Blending-nya additive khusus (`additiveLight`) yang tidak mengubah alpha canvas, supaya tidak muncul "piringan hitam" di atas latar CSS.

## 5. Titan (`js/scene/titan.js`)

- Bola radius 1,9 unit. **Catatan jujur soal skala**: Saturnus & cincin memakai proporsi asli, tapi Titan diperbesar ±2,5× dan jaraknya diperpendek. Pada skala asli Titan hanya titik kecil sejauh 20 radius Saturnus — tidak akan terlihat dalam satu frame.
- Tampilan "bukan sekadar bola oranye" dibuat dari 3 lapis: tekstur permukaan samar → kabut tebal di shader (`uHazeAmount 0.5`, makin ke tepi makin tertutup) → cangkang atmosfer tebal yang tetap bercahaya saat dilihat melawan cahaya (`uForward`), seperti foto Cassini.
- **Penempatan**: Titan tidak diberi koordinat tetap. Setiap resize, posisinya dihitung dari **posisi layar** (`titanScreen` di config, mis. kanan-bawah di desktop) dan kedalaman 1,25× jarak kamera–Saturnus (`CameraRig.screenToWorld`). Karena itu Titan tidak pernah terpotong di layar mana pun. Di layar ultrawide, Titan otomatis digeser agar tidak menumpuk dengan cincin (`titanMinGap`).

## 6. Kamera & pencahayaan

**Cahaya**: satu sumber utama = arah matahari (`SUN_DIRECTION` di config), disimpan sebagai **satu uniform yang dibagi** ke semua shader. Ubah satu nilai → seluruh scene (planet, cincin, bayangan, Titan, glow) konsisten. Tidak memakai `DirectionalLight` karena semua material memakai shader sendiri.

**Kamera** (`js/scene/camera-rig.js`):
- Kamera mengorbit pusat Saturnus dengan koordinat bola: `distance`, `elevation` (sedikit di atas bidang cincin agar cincin terlihat sebagai elips), `azimuth`.
- **Jarak dihitung otomatis** dari ukuran layar: lebar cincin = `ringWidthFraction` × lebar layar (66% desktop, 88% portrait), dibatasi juga oleh tinggi (`maxHeightFraction`). Jadi responsif tanpa angka khusus per perangkat.
- **Lens shift** dengan `camera.setViewOffset`: kamera tetap menatap lurus ke Saturnus, tapi gambarnya digeser sehingga Saturnus ada di sepertiga kiri (desktop) atau sedikit di atas tengah (mobile). Ruang kanan-atas dibiarkan kosong untuk jalur roket Phase 2.
- Gerak: drift sangat pelan (±1,4° per 48 detik) + parallax mouse kecil. Mati otomatis jika `prefers-reduced-motion`.

**Tone mapping** ACES Filmic memberi kurva warna "film" dan mencegah warna terang pecah.

## 7. Responsif & performa

| Hal | Implementasi |
|---|---|
| Tier kualitas | `quality.js`: high (desktop), medium (layar sentuh/kecil), low (≤2 core / RAM ≤2 GB) — jumlah bintang 5.200 / 2.600 / 1.400, detail bola, DPR max 2 / 1,5 / 1,25 |
| Adaptive | `FrameMonitor`: jika rata-rata frame > 24 ms, pixel ratio diturunkan 0,25 (maks 3 langkah) |
| Draw call | 6 per frame (bintang 1 draw call untuk semua bintang) |
| Loop | `requestAnimationFrame`; berhenti saat tab disembunyikan; delta waktu dibatasi 0,1 s |
| Resize | `ResizeObserver` → hitung ulang kamera & posisi Titan di frame berikutnya |
| Reduced motion | drift, rotasi, kedip bintang & animasi CSS mati |
| Tanpa WebGL | tampil `saturn-fallback.jpg` + pesan; juga untuk `<noscript>` |
| Memory | `dispose()` membersihkan geometry, material, texture, renderer, listener |
| Overflow | `overflow: hidden` + canvas absolut; dicek tidak ada scroll horizontal |

## 8. Mengembangkan ke animasi (Phase 2+)

Hook yang sudah disiapkan:

```js
const s = window.saturnScene;           // instance SaturnScene
s.setCameraMode('manual');              // rig berhenti mengatur kamera
s.onFrame(({ time, dt }) => {           // logika animasi per frame
  rocket.position.z -= 20 * dt;
  s.camera.position.lerp(target, 0.02);
  s.camera.lookAt(s.titan.object.position);
});
s.scene.add(rocket);                    // objek baru masuk scene yang sama
s.dispose();                            // saat transisi ke hero portfolio
```

- Roket: buat `js/scene/rocket.js` (pola sama: `createRocket()` → `{ object, update, dispose }`).
- Perjalanan ke Saturnus: animasikan `rig.distance`/posisi kamera dengan easing, atau GSAP jika nanti dibutuhkan.
- Landing Titan: objek `s.titan.object` sudah tersedia; kabut Titan bisa dipertebal saat kamera mendekat.
- Transisi ke hero: fade canvas lewat CSS (`data-state`), lalu `dispose()` agar GPU bebas.

## 9. Aset eksternal & lisensi

| Aset | Sumber | Lisensi |
|---|---|---|
| Three.js r187 (`js/vendor/three.module.min.js`) | npm `three@0.187.0`, di-bundle dengan esbuild | MIT (header lisensi tetap di file) |
| Font Inter & Geist Mono | Google Fonts (sama dengan portfolio utama) | SIL Open Font License 1.1 |
| Tekstur Saturnus, cincin, Titan | **Dibuat sendiri** dengan `tools/generate-textures.py` (noise + profil warna berdasarkan data struktur Saturnus) | Milik sendiri, tanpa batasan |
| `saturn-fallback.jpg` | Screenshot render prototype ini | Milik sendiri |

Tidak ada foto NASA/tekstur pihak ketiga yang dipakai. Data angka (radius, posisi cincin, diameter Titan) adalah fakta ilmiah publik.

Kalau mau tekstur foto yang lebih realistis, opsi yang lisensinya jelas: Solar System Scope (CC BY 4.0, wajib cantumkan kredit). Tinggal timpa file di `assets/textures/saturn/` dengan nama yang sama.

## 10. Hasil pengujian

Lihat ringkasan di pesan thread. Pengujian dilakukan dengan Chromium headless (Playwright) memakai **SwiftShader (WebGL software/CPU)**, bukan GPU asli.

## 11. Masalah yang belum selesai

- Belum dites di HP fisik & Safari iOS — perlu dicek Richky langsung.
- FPS asli belum terukur di GPU nyata (angka di container memakai CPU rendering, tidak representatif).
- Bayangan planet di cincin berbentuk silinder lurus (benar secara fisika untuk cahaya matahari sejajar) — di beberapa sudut bisa terlihat seperti "potongan". Bisa dihaluskan jika mengganggu.
- Gradient latar CSS bisa sedikit "banding" di monitor 8-bit.
- Tekstur prosedural belum sedetail foto Cassini (tidak ada hexagon kutub utara, badai).
