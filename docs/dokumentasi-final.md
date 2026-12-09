# Dokumentasi Final — Cinematic Portfolio Richky Rifadi

Website portfolio satu halaman dengan opening sinematik 3D (Three.js):
pesawat TES-01 melewati Saturnus, mendarat di Titan, lalu kamera mundur dan portfolio muncul tanpa pindah halaman.

Dokumen per fase (lebih detail): `saturn-scene-phase1.md`, `spacecraft-phase2.md`, `cinematic-phase3.md`, `portfolio-phase4.md`. Hasil uji Phase 5 ada di `qa-report-phase5.md`.

---

## 1. Struktur project

```
index.html                  halaman utama (portfolio + opening)
favicon.svg, favicon-32.png, apple-touch-icon.png
foto.jpg, tugas/, pengalaman/, projects/   foto & gambar konten (milik Richky)
css/
  tailwind.css              hasil build Tailwind (JANGAN diedit manual)
  intro.css                 panggung 3D, latar awal (.hero-boot), Skip Intro, tombol suara, kabut
  portfolio.css             hero, tombol, header, reveal, skip-link, responsive hero
js/
  main.js                   entry point: loading, skip, audio, fallback, hemat render
  cinematic.js              merakit scene 3D + timeline (Phase 3) + API play/pause/seek
  saturn-scene.js           renderer, loop, Saturnus, Titan, bintang (Phase 1)
  scene/                    config, kualitas perangkat, shader, starfield, saturn, titan, kamera
  spacecraft/               kapal TES-01 prosedural (Phase 2)
  titan/titan-surface.js    permukaan Titan (Phase 3)
  animation/                storyboard, timeline GSAP, gerak kapal, kamera, mesin, gear, atmosfer, pendaratan
  transition/landing-transition.js   pullback kamera + urutan munculnya UI + Skip Intro
  portfolio/navigation.js   navbar, menu HP, link aktif, deep link
  portfolio/portfolio-ui.js tombol ke atas, salin email
  audio/space-audio.js      suara sinematik (Web Audio, tanpa file)
  vendor/                   three.js r187, addon, GSAP 3.15.1 (disimpan lokal, tanpa CDN)
assets/
  textures/                 tekstur Saturnus, Titan, kapal (dibuat sendiri dengan script)
  hero-fallback.jpg         gambar diam hero (dipakai kalau 3D tidak jalan)
  og-image.jpg              gambar preview saat link dibagikan
tools/
  build-css.sh              build css/tailwind.css
  tailwind/                 konfigurasi Tailwind
  generate-textures.py, generate-spacecraft-textures.py   pembuat tekstur
saturn-test.html, spacecraft-preview.html, spacecraft-scene.html, cinematic.html
                            halaman uji tiap fase (noindex, tidak ditautkan dari portfolio)
docs/                       dokumentasi
```

## 2. Fungsi file utama

| File | Fungsi |
|---|---|
| `index.html` | Konten portfolio (semua teks ada di sini), script kecil di `<head>` yang memilih mode pembuka sebelum halaman tampil |
| `js/main.js` | Menyalakan navigasi, pemuatan aset di background, Skip Intro, audio, memuat scene 3D, fallback, dan mematikan render saat hero tidak terlihat |
| `js/cinematic.js` | Satu-satunya pintu ke scene 3D. API: `play()`, `pause()`, `seek(detik)`, `time`, `setActive()`, `finalCamera`, `dispose()` |
| `js/transition/landing-transition.js` | Angka-angka transisi: `HERO_END`, `REVEAL` (urutan UI), `heroTracks()` (kamera), `SKY_ANCHOR` (posisi Saturnus) |
| `js/animation/storyboard.js` | Semua waktu scene, jalur kapal, kecepatan, jumlah partikel |

## 3. Sistem Skip Intro

- Tombol **Skip Intro**: kanan atas di desktop, kanan bawah di HP (mudah dijangkau jempol). Tombol `Esc` juga bisa.
- Tombol sudah muncul sejak detik pertama, saat aset masih dimuat di background.
- Cara kerja (`transition.skip()` + `jumpToHero()` di `main.js`):
  1. Tirai navy tipis menutup layar selama ±0,35 detik (disengaja, menutupi lompatan kamera).
  2. Jam timeline dihentikan (`cine.pause()`). GSAP tidak punya tween yang berjalan sendiri: timeline selalu digerakkan dari jam ini, jadi tidak ada animasi "nyangkut".
  3. `cine.seek(33,4)`: kapal, roda, mesin mati, debu, kamera, dan Saturnus langsung berada di **kondisi akhir yang benar**, sama persis seperti menonton sampai selesai.
  4. Tirai dibuka. Logo, navbar, nama, dan tombol muncul berurutan dalam ±1 detik.
  5. Scroll & navigasi aktif, dan fokus keyboard dipindah ke hero.
- Pengaman tabrakan: skip hanya jalan **sekali** (klik ganda diabaikan), diabaikan kalau hero sudah selesai, dan frame timeline lama diabaikan selama tirai menutup.
- Scroll (wheel, swipe ke atas, PageDown/Space/panah bawah) selama opening = Skip Intro, jadi halaman tidak pernah terasa macet.
- Skip saat masih loading: portfolio langsung tampil dengan gambar diam, dan scene 3D menyusul (langsung di komposisi hero) begitu siap.
- Tombol hilang otomatis saat bagian reveal dimulai (detik 29).

## 4. Sistem loading (tanpa loading screen)

- **Tidak ada layar loading.** Begitu website dibuka, pengunjung langsung melihat panggung opening: latar ruang angkasa ringan (`.hero-boot`, CSS + SVG bintang inline, tanpa file tambahan), letterbox, tombol Skip Intro, dan tombol Suara.
- Semua aset 3D (three.js, Saturnus, Titan, kapal, tekstur) dimuat **asynchronous di background** lewat `import()` dinamis dan LoadingManager.
- Opening baru diputar setelah aset minimum siap (scene Saturnus dibuat, kapal dibuat, shader dikompilasi). Canvas lalu crossfade 1,4 dtk dari latar bintang, jadi tidak pernah terlihat scene kosong atau objek setengah jadi.
- Progres **nyata** tetap dicatat (13 langkah: modul 3D 1, tekstur Saturnus/Titan 3, tekstur kapal 7, stage misi 1, shader 1), tidak ditampilkan ke pengunjung. Untuk debugging: `window.portfolioLoad` dan atribut `data-load` di `#hero`.
- Error handling:
  - Tekstur gagal → diganti warna polos (Phase 1/2), opening tetap jalan.
  - Modul 3D / kapal gagal dimuat → gambar latar statis (`assets/hero-fallback.jpg`) dan portfolio langsung terbuka.
  - Lebih dari 15 detik → intro dilewati otomatis, portfolio terbuka dengan gambar statis, scene 3D menyusul di komposisi hero.
  - `js/main.js` sama sekali tidak jalan → pengaman di `<head>` membuka portfolio setelah 8 detik.

## 5. Sistem audio

- **Tanpa file audio.** Suara disintesis langsung oleh Web Audio API (`js/audio/space-audio.js`), jadi tidak ada masalah lisensi dan tidak ada unduhan tambahan.
- Lapisan: dengung ambient luar angkasa, gemuruh mesin (mengikuti daya mesin di timeline), desau angin Titan (mengikuti kabut & permukaan), dan dentum pendaratan tepat di detik 22,6.
- **Mati secara default.** AudioContext baru dibuat saat tombol **Suara** ditekan (aturan autoplay browser).
- Volume master rendah (0,22) dan selalu dinaikkan/diturunkan perlahan.
- Otomatis pelan lalu berhenti (suspend) saat hero tidak terlihat (scroll ke bawah) atau tab disembunyikan, lalu menyala lagi saat kembali.
- Tombol: `aria-pressed` + label "Nyalakan/Matikan suara", tinggi 44 px. Disembunyikan kalau browser tidak punya Web Audio atau 3D tidak jalan.
- Saat skip, dentum pendaratan tidak diputar (hanya diputar kalau timeline benar-benar melewati momen touchdown).

## 6. Optimasi Three.js & aset

| Optimasi | Detail |
|---|---|
| Pixel ratio | Dibatasi per kualitas (high 2, medium 1,5, low 1,25) dan turun otomatis kalau frame berat |
| Kualitas perangkat | HP/layar sentuh → medium (partikel & segmen lebih sedikit, tanpa bayangan); RAM/CPU kecil → low. Bisa dipaksa dengan `?quality=low` |
| Render loop | Satu loop untuk semuanya. Berhenti saat tab tidak aktif dan saat hero tidak terlihat; jalan lagi saat kembali |
| Hero diam | Setelah opening, render dibatasi 30 fps (gerakan ambient pelan, cukup halus, GPU lebih ringan) |
| Reduced motion | Scene dirender sekali saja (statis) |
| Bayangan | Hanya kualitas high, map 1024, area bayangan mengikuti kapal |
| Tekstur kapal | 4 tekstur besar PNG → JPG: 434 KB → 150 KB |
| Tailwind | CDN (kompilasi di browser + peringatan console) → CSS hasil build 21 KB |
| Gambar konten | `loading="lazy"` + ukuran tetap (tidak ada layout shift; CLS terukur 0,0001) |
| Memori | Geometri/tekstur tidak bertambah setelah seek berulang; `dispose()` tersedia |

Total unduhan opening (tanpa font Google): ±1,5 MB sebelum kompresi; file terbesar `three.module.min.js` (731 KB, di GitHub Pages dikirim terkompresi gzip).

## 7. Responsive

| Layar | Komposisi hero |
|---|---|
| Desktop / laptop | Teks kiri, kapal kanan, Saturnus kanan-atas; Skip kanan atas; Suara kiri bawah |
| Tablet landscape | Sama seperti desktop |
| Tablet / HP portrait | Teks di atas, kapal di bawah, Saturnus di kanan atas; Skip & Suara di bawah |
| HP kecil (≤640 px) | Judul & tombol diperkecil, status magang disembunyikan |
| HP landscape (tinggi ≤500 px) | Hero setinggi layar, hanya nama + tagline + tombol |

Kamera juga menyesuaikan: di portrait kamera mundur, FOV lebih lebar, dan lensa digeser supaya kapal tidak tertutup teks.

## 8. WebGL fallback

Portfolio **tidak pernah** bergantung pada Three.js. Semua konten ada di HTML biasa.

| Kondisi | Hasil |
|---|---|
| WebGL tidak ada | Tanpa intro; hero dengan `hero-fallback.jpg` |
| Modul 3D / three.js gagal dimuat | Pesan singkat, lalu sama seperti di atas |
| Error saat render / WebGL context hilang (GPU) | Loop berhenti, canvas disembunyikan, gambar diam muncul, tombol suara hilang |
| Tekstur gagal | Diganti warna polos, scene tetap jalan |
| JavaScript mati | Tidak ada intro sama sekali, portfolio langsung tampil |

## 9. Cara menjalankan

```bash
cd Richky
python3 -m http.server 8000
# buka http://localhost:8000/
```

Harus lewat server (bukan klik dua kali `index.html`), karena ES module tidak jalan di `file://`.

Kalau mengubah/menambah class Tailwind di `index.html`:

```bash
bash tools/build-css.sh      # butuh Node.js; menulis ulang css/tailwind.css
```

Tanpa langkah ini, class Tailwind baru **tidak** akan punya gaya.

## 10. Cara deployment (GitHub Pages)

1. Kerjakan di branch terpisah, tes di lokal.
2. Pastikan `css/tailwind.css` sudah di-build ulang kalau ada class baru.
3. Buat Pull Request ke `main`, cek daftar file yang berubah.
4. Merge PR. GitHub Pages otomatis membangun ulang dari `main` (1–2 menit).
5. Buka https://richkyrifadi-create.github.io/Richky/ dan cek: loading, intro, Skip Intro, navbar, HP. Kalau masih tampil versi lama, tekan Ctrl+Shift+R.

Semua path di project **relatif** (`css/...`, `js/...`, `assets/...`), jadi tetap jalan di sub-folder `/Richky/`. Satu-satunya URL absolut ada di meta Open Graph/canonical (memang harus absolut).

## 11. Aset eksternal & lisensi

| Aset | Sumber | Lisensi |
|---|---|---|
| three.js r187 (+ addons) | npm `three`, disimpan di `js/vendor/` | MIT |
| GSAP 3.15.1 (core) | npm `gsap`, disimpan di `js/vendor/` | GSAP Standard "No Charge" License (gratis, termasuk komersial) |
| Tailwind CSS 3.4.17 | dipakai saat build (`tools/build-css.sh`) | MIT |
| Font Inter, Geist Mono | Google Fonts | SIL Open Font License 1.1 |
| Ikon (menu, panah, dll.) | path SVG gaya Lucide, inline di `index.html` | ISC |
| Tekstur Saturnus, Titan, kapal | dibuat sendiri (`tools/*.py`) | milik project |
| Model kapal TES-01 | dibuat prosedural di kode | milik project |
| Audio | disintesis di browser | milik project |
| `hero-fallback.jpg`, `og-image.jpg` | render dari scene project sendiri | milik project |
| Foto & gambar tugas/pengalaman | milik Richky | milik Richky |
| Thumbnail YouTube di kartu Tugas | `i.ytimg.com` (video tugas kuliah yang ditautkan) | ditampilkan langsung dari YouTube |

## 12. Batasan yang masih ada

- **Belum diuji di GPU/HP asli dan Safari/Firefox.** Semua uji dijalankan di Chromium headless dengan render software (SwiftShader). FPS di perangkat nyata belum terukur.
- `three.module.min.js` berisi seluruh three.js (731 KB mentah). Bisa diperkecil dengan bundler + tree-shaking, tapi project sengaja tanpa build step JS.
- Tekstur bersifat prosedural/stylized, bukan foto NASA.
- Audio disintesis, jadi karakternya "ambient elektronik", bukan rekaman.
- Teks hero bahasa Indonesia, tagline bahasa Inggris (sesuai brief).
- Setiap kali menambah class Tailwind, wajib build CSS ulang.
