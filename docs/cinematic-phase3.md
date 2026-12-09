# Phase 3: Animasi Sinematik & Pendaratan di Titan

Prototype terpisah: **`cinematic.html`**. File `index.html`, Phase 1 (`saturn-test.html`) dan Phase 2 (`spacecraft-preview.html`, `spacecraft-scene.html`) **tidak diubah**. Semua file Phase 3 adalah file baru.

Belum termasuk (sesuai brief): Skip Intro, integrasi ke portfolio, navbar, transisi ke hero.

---

## 1. Cara menjalankan

```bash
python3 -m http.server 8765
# buka http://localhost:8765/cinematic.html
```

Perlu server lokal karena memakai ES module + importmap. Tidak ada build step.

Kontrol uji (pojok kanan bawah, khusus prototype):

| Kontrol | Fungsi |
|---|---|
| Play / Pause | jalan / berhenti (tombol `Space` juga bisa) |
| Replay | ulang dari 0 detik |
| Slider | lompat ke detik mana saja (scrub) |
| Indikator kiri bawah | nomor & nama scene yang sedang jalan |

Dari console browser: `cinematic.play()`, `cinematic.pause()`, `cinematic.replay()`, `cinematic.seek(12.5)` atau `cinematic.seek('landing')`, `cinematic.time`, `cinematic.finalCamera`.

---

## 2. Storyboard & timeline (total 29 detik)

| # | Scene | Detik | Shot kamera | Isi |
|---|---|---|---|---|
| 01 | Mission Departure | 0–4 | Rear tracking | Lampu navigasi nyala, mesin ignition, kapal mulai bergerak |
| 02 | Deep Space Journey | 4–9 | Three-quarter | Kapal cruise, star streak, Saturnus mulai terlihat |
| 03 | Saturn Encounter | 9–13 | Wide Saturn reveal | Kamera mundur jauh: kapal kecil di depan sisi terang Saturnus + cincin |
| 04 | Approaching Titan | 13–17 | Titan approach | Kapal belok & mengerem, Titan membesar di depan, masuk kabut |
| 05 | Atmospheric Descent | 17–21 | Descent | Di dalam atmosfer jingga Titan, hidung naik (flare), roda turun |
| 06 | Landing on Titan | 21–25 | Landing close-up | Debu tersapu mesin, touchdown di 22,6 dtk, suspensi menekan, mesin mati |
| 07 | Titan Surface | 25–29 | Final wide | Kamera mundur & naik, Saturnus di langit Titan, lalu diam |

Brief meminta ±20–25 detik untuk 6 scene; ditambah 4 detik untuk final wide (shot ke-7) supaya pendaratan tidak terasa terburu-buru. Semua angka bisa diubah (lihat bagian 9).

Momen penting (di `js/animation/storyboard.js`):

- `T_SWITCH = 17` : pindah dari stage luar angkasa ke stage permukaan (layar sedang tertutup kabut).
- `T_WASH = 21.4` : debu mulai tersapu mesin.
- `T_TOUCHDOWN = 22.6` : kaki menyentuh tanah.
- `DURATION = 29` : akhir animasi.

---

## 3. Struktur modul

```
cinematic.html                 halaman uji + kontrol
css/cinematic.css              letterbox, kabut, panel kontrol, layout mobile
js/cinematic.js                merakit semuanya (bootCinematic)
js/animation/
  storyboard.js                SEMUA angka sutradara: scene, waktu, jalur, kecepatan, jumlah partikel
  cinematic-timeline.js        state + timeline GSAP (paused) + label scene
  progress.js                  profil kecepatan -> posisi di jalur (momentum kontinu)
  spacecraft-movement.js   (A) gerak & rotasi kapal (posisi, belok, bank, pitch)
  camera-sequence.js       (C) rig kamera + 7 shot
  engine-effects.js        (D) plume, glow nozzle, partikel exhaust, lampu mesin
  landing-gear.js          (E) pintu gear, kaki, suspensi
  atmosphere-effects.js    (F) star streak, kabut Titan, partikel atmosfer
  landing-effects.js       (G) debu, guncangan, kompresi suspensi, flare
  particles.js                 helper Points deterministik
js/titan/titan-surface.js      stage permukaan Titan (terrain, langit, kabut, cahaya)
js/vendor/gsap-core.module.min.js   GSAP 3.15.1 (lokal, tanpa CDN)
```

### Cara kerja timeline

- GSAP **hanya** mengubah angka di satu objek `state` (contoh: `camDist`, `engineMain`, `gearFront`, `haze`).
- Timeline dibuat **paused**. Setiap frame, `cinematic.js` memanggil `timeline.time(t)`, lalu setiap modul membaca `state` dan menerapkannya ke objek 3D.
- Hasilnya: hanya ada satu loop `requestAnimationFrame` (milik SaturnScene Phase 1), dan seek/replay/scrub selalu memberi gambar yang sama di detik yang sama (deterministik).
- Partikel juga dihitung sebagai fungsi waktu (bukan simulasi bertahap), jadi bisa di-scrub mundur.

### Dua stage (kenapa ada perpindahan scene)

Skala luar angkasa dan permukaan terlalu jauh berbeda untuk satu scene:

- **SPACE** = scene Phase 1 (radius Saturnus 10 unit). Kapal diperkecil jadi 0,12 unit supaya Saturnus & Titan terasa raksasa.
- **SURFACE** = scene Titan dalam meter (kapal ukuran asli ±26 m).

Di detik 17, layar tertutup kabut jingga (overlay CSS), lalu `world.scene` ditukar ke scene permukaan. Penonton melihatnya sebagai satu gerakan menembus atmosfer.

---

## 4. Gerak kapal (`spacecraft-movement.js`)

- Jalur memakai kurva CatmullRom (centripetal) dari titik-titik di `SPACE_PATH` dan `SURFACE_PATH`.
- Kecepatan memakai profil `SPACE_SPEED` / `SURFACE_SPEED` (pasangan `[detik, kecepatan relatif]`). Profil ini diintegrasikan, jadi kapal mempercepat & melambat dengan halus tanpa "patah" di sambungan scene.
- Di luar angkasa kapal menghadap arah gerak, otomatis miring (bank) saat belok, plus goyangan halus.
- Jalur luar angkasa lewat sisi Saturnus yang terkena matahari (matahari datang dari arah −x) dengan jarak minimal ±34 unit, jadi tidak menembus cincin.
- Di permukaan: hidung sedikit turun saat meluncur, lalu flare naik saat mengerem (`landingTracks`), lalu rata sebelum menyentuh tanah.

## 5. Kamera (`camera-sequence.js`)

Kamera tidak memakai koordinat acak. Posisinya dihitung dari rig di sekitar kapal:

| Parameter | Arti |
|---|---|
| `camAz` | sudut horizontal (0 = depan, 90 = samping kiri, 180 = belakang) |
| `camEl` | sudut vertikal (+ dari atas, − dari bawah) |
| `camDist` | jarak dalam satuan panjang kapal |
| `camFov` | field of view |
| `lookAhead`, `lookUp` | titik pandang sedikit di depan / atas kapal |
| `lookSaturn`, `lookTitan` | memutar ARAH pandang sebagian ke Saturnus/Titan |
| `frameSaturn` | memindahkan kamera ke garis Saturnus→kapal (over-the-shoulder) untuk wide reveal |

Tambahan: handheld wobble halus, guncangan saat touchdown, dan kamera tidak pernah turun di bawah tanah (minimal 1,6 m di atas permukaan).

Layar portrait (HP): kamera otomatis mundur, FOV lebih lebar, dan titik pandang lebih dekat ke kapal supaya kapal tidak terpotong.

### Kamera final untuk Phase 4

```js
cinematic.finalCamera
// -> { position: Vector3, target: Vector3, fov, stage: 'surface' }
```

Nilai ini dihitung pasti dari komposisi detik terakhir (tidak bergantung frame yang sedang tampil). Phase 4 bisa mulai dari posisi ini untuk transisi ke hero portfolio. Setelah animasi selesai, scene tetap dirender dan diam (tidak hilang).

## 6. Landing gear (`landing-gear.js`)

Memakai hierarki Phase 2 (`GearFront`, `GearLeft`, `GearRight`, masing-masing `_Shock` → `_Foot`, plus pintu di `GearDetails`).

| Detik | Kejadian |
|---|---|
| 18,5 | pintu gear terbuka (0,7 dtk) |
| 19,0 | kaki depan turun (1,5 dtk, sedikit memantul di ujung) |
| 19,25 | kedua kaki utama turun (1,6 dtk) |
| 22,6 | touchdown: suspensi menekan lalu kembali ke posisi diam |

Kaki tersembunyi saat masih terlipat penuh (tidak menembus badan). Sudut buka/tutup diambil dari `userData` Phase 2 (`deployedRotation`, `retractedRotation`, `openAngle`, `travel`).

## 7. Atmosfer & efek (`atmosphere-effects.js`, `engine-effects.js`)

- **Star streak**: garis tipis yang memanjang sesuai kecepatan kapal (deep space).
- **Kabut Titan**: overlay CSS jingga menutup layar di 15,85–17 dtk, lalu memudar; kabut 3D (`FogExp2`) di permukaan mulai tebal lalu menipis.
- **Partikel atmosfer**: titik-titik halus di sekitar kamera saat turun, lalu debu melayang tipis di permukaan.
- **Mesin**: plume tipis, glow nozzle, partikel exhaust, dan lampu titik. Sengaja dibuat kalem (bukan api roket besar). Mesin mati di 22,75 dtk, glow memudar.
- **Lampu navigasi**: amber tetap, putih berkedip.

## 8. Simulasi pendaratan (`landing-effects.js`)

- **Kompresi suspensi**: pegas teredam (`OMEGA 7.5`, `ZETA 0.38`), dimulai dari kecepatan turun saat touchdown, berakhir di kompresi statis 0,09 m (kapal "duduk" karena berat).
- **Kaki tetap di tanah**: saat suspensi menekan, badan kapal turun, kaki tidak menembus tanah.
- **Guncangan kamera**: singkat saat touchdown, lalu tenang.
- **Debu**: sapuan mesin mulai di 21,4 dtk (makin kuat makin dekat tanah) + semburan saat touchdown, lalu mengendap.

## 9. Cara mengubah durasi / timing

Semua angka ada di beberapa tempat yang jelas:

1. **Waktu scene** → `SCENES`, `DURATION`, `T_SWITCH`, `T_TOUCHDOWN`, `T_WASH` di `storyboard.js`.
2. **Kecepatan kapal** → `SPACE_SPEED` / `SURFACE_SPEED` (`[detik, kecepatan]`). Titik terakhir menentukan kapan kapal sampai.
3. **Jalur** → `SPACE_PATH` / `SURFACE_PATH`. Posisi Titan: `TITAN_POSITION`.
4. **Kamera** → `cameraTracks()` di `camera-sequence.js`. Format: `tl.to(state, { nilai..., duration, ease }, detikMulai)`.
5. **Mesin** → `engineTracks()`, **gear** → `gearTracks`, **atmosfer** → `atmosphereTracks()`, **orientasi pendaratan** → `landingTracks()`.
6. **Jumlah partikel** per kualitas → `PARTICLES` di `storyboard.js`.

Contoh memperpanjang final wide 2 detik: ubah `DURATION` jadi 31 dan scene `final` jadi `end: 31`. Tween kamera di detik 24 boleh dibuat `duration: 7`.

Kalau `T_TOUCHDOWN` diubah, ubah juga titik terakhir `SURFACE_SPEED` dan waktu `gearTracks` supaya roda sudah turun sebelum menyentuh tanah.

## 10. Reduced motion, responsif, performa

- `prefers-reduced-motion: reduce` → animasi tidak diputar otomatis. Halaman langsung menampilkan komposisi akhir (detik 29) dan diam. Tombol Play tetap bisa dipakai kalau pengguna mau.
- Layar portrait/HP: kamera menyesuaikan, posisi Saturnus di langit dihitung ulang sesuai rasio layar, panel kontrol pindah ke bawah.
- Kualitas (high/medium/low) memakai sistem Phase 1 dan mengatur jumlah partikel, bayangan, dan resolusi.
- Shader kedua stage dikompilasi di awal supaya tidak patah-patah saat pindah stage.
- `dispose()` membersihkan semua geometri, material, tekstur, dan listener.

## 11. Hasil pengujian (yang benar-benar dijalankan)

Diuji di container dengan Chromium headless + **SwiftShader (render software, tanpa GPU)**, server lokal `python3 -m http.server`.

| Uji | Hasil |
|---|---|
| Console error / page error | Tidak ada di desktop (1440×810), mobile (iPhone 13, 390×664) dan mode reduced motion |
| Phase 1 & 2 setelah Phase 3 ditambahkan | `saturn-test.html`, `spacecraft-preview.html`, `spacecraft-scene.html` terbuka tanpa error; `git status` menunjukkan tidak ada file lama yang berubah |
| Screenshot tiap scene | Dicek manual di desktop & mobile (detik 2, 5, 7, 10, 11.5, 12.5, 14, 15.5, 17.5, 19, 21, 22.8, 24, 26, 28.9) |
| Kaki menyentuh tanah | Titik terbawah ketiga footpad = **0,000 m** (tinggi tanah 0) di detik 22,6 / 22,9 / 23,3 / 25 / 29. Badan kapal tetap ±2 m di atas tanah |
| Scene final stabil | Posisi kapal di detik 25 dan 29 sama (3,91 m), animasi berhenti di 29 dtk |
| Play / Pause / Replay | Replay mulai dari 0; saat pause waktu tidak bergerak |
| Reduced motion | Mulai diam di detik 29, `playing = false` |
| Memori (leak) | Setelah 8 kali seek bolak-balik antar stage, jumlah geometri tetap 102 dan tekstur 15 (tidak bertambah) |
| Overflow horizontal | Tidak ada di desktop & mobile |
| Draw call | ±57–64 di luar angkasa, ±90 (mobile) / ±161 (desktop high) di permukaan |
| FPS | ±6–7 fps di SwiftShader. Ini render software tanpa GPU, **bukan** angka di perangkat nyata. FPS di laptop/HP sungguhan **belum diuji** |

Belum diuji: browser Safari/Firefox, HP fisik, dan GPU sungguhan. Tolong cek di perangkatmu sendiri.

Catatan visual yang diketahui:

- Close-up pendaratan di layar portrait: ujung hidung/mesin bisa sedikit terpotong karena kapal panjang dan layar sempit.
- Tekstur semuanya prosedural (dibuat sendiri), bukan foto NASA, jadi tampilannya stylized, bukan fotorealistik.

## 12. Lisensi

- **Three.js r187**: MIT (sudah dari Phase 1).
- **GSAP 3.15.1**: GSAP "Standard No-Charge License" (gratis, termasuk untuk penggunaan komersial sejak GSAP diakuisisi Webflow). Disimpan lokal di `js/vendor/gsap-core.module.min.js` (bundel ESM dari paket npm `gsap`, hanya core).
- Semua tekstur Titan/terrain: dibuat secara prosedural di kode (`titan-surface.js`), tanpa aset pihak ketiga.
