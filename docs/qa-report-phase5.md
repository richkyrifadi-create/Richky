# QA Report — Phase 5

Tanggal: 9 Desember 2026 · Branch: `claude/project-thread-62d1zt`

**Lingkungan uji:** Chromium headless (Playwright) dengan render software SwiftShader (tanpa GPU), server lokal `python3 -m http.server`. Google Fonts diblokir di lingkungan ini, jadi font memakai Inter yang terpasang lokal.
**Belum diuji:** GPU/HP asli, Safari, Firefox, website live (container tidak bisa mengakses github.io).

## 1. Audit awal (sebelum perbaikan)

| # | Temuan | Jenis | Status |
|---|---|---|---|
| 1 | Header transparan (z-50) menutupi tombol Skip di laptop 1280×720, tombol tidak bisa diklik | Bug | Diperbaiki (`pointer-events: none` selama opening) |
| 2 | Saat opening, tombol Tab bisa memfokuskan link di section bawah → halaman bergeser walau scroll dikunci | Bug a11y | Diperbaiki (`inert` pada konten di bawah hero selama opening) |
| 3 | Tailwind dipakai lewat CDN (kompilasi di browser, peringatan "should not be used in production") | Performa | Diganti CSS hasil build 21 KB |
| 4 | Section Tentang tidak punya heading `h2` | SEO/a11y | Diperbaiki |
| 5 | Tidak ada favicon, Open Graph, canonical | SEO | Ditambahkan |
| 6 | Tekstur kapal PNG besar (foil-normal 179 KB untuk 256×256) | Aset | Dikonversi ke JPG (−284 KB total) |
| 7 | `foto.jpg` ikut dimuat saat opening walau ada di section Tentang | Performa | `loading="lazy"` |
| 8 | Pengaman `<head>` lama (15 dtk) membuka portfolio tanpa latar | UX | Diganti: loading timeout 20 dtk → skip otomatis + gambar diam |
| 9 | Hero di HP landscape (844×390) lebih tinggi dari layar, tombol keluar layar | Responsive | Layout khusus layar pendek |
| 10 | Render error / WebGL context lost tidak ditangani | Stabilitas | Ditangani → fallback |
| 11 | Setelah opening, scene tetap dirender 60 fps walau diam | Performa | Dibatasi 30 fps (monitor kualitas dimatikan saat dibatasi supaya tidak salah turun kualitas) |
| 12 | Frame pertama rAF bisa memberi `dt` negatif | Bug kecil | Sudah diperbaiki di Phase 3 |

Yang sudah berfungsi sejak fase sebelumnya dan diverifikasi ulang: perjalanan sinematik, kaki menyentuh tanah, transisi ke hero, navbar, menu HP, deep link, reduced motion, no-WebGL, konten portfolio utuh.

## 2. Cinematic flow

| Uji | Hasil |
|---|---|
| Buka pertama (revisi: tanpa loading screen) | Tidak ada elemen/teks loading di halaman. Detik 0: latar bintang + Skip + Suara. Scene siap ±3,5 dtk (SwiftShader, server lokal), opening mulai ±0,2 dtk sesudahnya dengan crossfade. Opening jalan sampai 33,4, scroll terbuka, konten tidak lagi `inert`, tanpa error |
| Aset lambat (tekstur ditunda 3 dtk) | Latar bintang tetap tampil (progres 1/13), lalu opening jalan normal |
| Semua tekstur diblok | Opening tetap jalan (kapal & planet warna polos), hanya warning |
| Modul kapal gagal dimuat | Gambar statis + portfolio terbuka, scroll bisa, tombol Suara disembunyikan |
| Opening diputar sampai selesai | Lulus (diuji di Phase 4 tanpa seek; Phase 5 diuji dengan seek per scene) |
| Skip Intro di tengah opening (detik 8) | Waktu = 33,4, `playing=false`, judul terlihat, scroll terbuka, tombol Skip tersembunyi, `aria-busy=false`, fokus ke hero, tanpa error |
| Klik Skip dua kali | Tidak ada efek ganda |
| Skip saat loading | Portfolio langsung tampil; scene menyusul di komposisi hero |
| Tombol Esc saat opening | Sama dengan Skip |
| Navbar setelah skip | Klik "Keahlian" → mendarat tepat 80 px di bawah header |

## 3. Portfolio

| Uji | Hasil |
|---|---|
| Anchor internal (#tentang, #keahlian, …) | Semua target ada (0 rusak) |
| Gambar lokal | 0 gagal dimuat, 0 tanpa `alt` |
| Request HTTP | 0 error 4xx/5xx |
| Tombol/link tanpa label | 0 |
| Heading | 1 × h1 (nama), h2 per section, h3 per kartu |
| Menu HP | Buka/tutup, Esc, fokus kembali, `inert` saat tertutup (Phase 4) |
| Konten | Sama dengan versi live (link, foto, skill, tugas, pengalaman, email) |

## 4. Perangkat (screenshot dicek manual)

| Viewport | Overflow horizontal | Catatan |
|---|---|---|
| 1920×1080 | Tidak | Teks kiri, kapal kanan, Saturnus kanan-atas |
| 1280×720 | Tidak | Tombol Skip bisa diklik (setelah perbaikan #1) |
| 1180×820 tablet landscape | Tidak | Komposisi desktop |
| 820×1180 tablet portrait | Tidak | Teks atas, kapal bawah |
| 390×664 iPhone 13 | Tidak | Skip & Suara di bawah, tombol 44 px |
| 360×640 | Tidak | Judul diperkecil |
| 844×390 HP landscape | Tidak | Hero = tinggi layar (setelah perbaikan #9) |

## 5. Failure testing

| Skenario | Hasil |
|---|---|
| WebGL dimatikan (`--disable-webgl`) | Tanpa intro, hero + gambar diam, tombol Skip & Suara tersembunyi, tanpa error |
| Semua tekstur diblokir | Peringatan console, warna polos, opening tetap jalan |
| `js/cinematic.js` diblokir | Error tercatat, portfolio terbuka dengan latar statis |
| `js/main.js` diblokir | Pengaman `<head>` membuka portfolio (judul terlihat, scroll aktif) |
| WebGL context lost (simulasi `WEBGL_lose_context`) | Loop berhenti, `cine-failed`, gambar diam, tombol suara hilang |
| Reduced motion | Tanpa intro, scene statis, loop mati |
| Tab disembunyikan | Jam timeline berhenti, lanjut saat tab aktif lagi |
| Audio | Default mati (AudioContext belum dibuat). Nyala → `running`; scroll jauh → `suspended`; kembali → `running`; matikan → `suspended` |
| Audio tidak tersedia | Tombol disembunyikan (cek `AudioContext`); tidak bisa disimulasikan di Chromium, belum diuji langsung |

## 6. Performa (SwiftShader, 1440×900)

| Metrik | Nilai |
|---|---|
| Request saat opening | 52 |
| Total unduhan (tanpa font) | ±1,5 MB mentah (three.js 731 KB, digzip oleh GitHub Pages) |
| Scene 3D siap (server lokal) | ±0,6 dtk |
| CLS | 0,0001 |
| Draw call | ±60–110 (luar angkasa), ±160 permukaan (high) |
| JS heap | ±32 MB |
| Memori GPU | Geometri/tekstur stabil setelah seek berulang |

FPS di SwiftShader (±6–7) **bukan** ukuran perangkat nyata.

## 7. Code quality

| Uji | Hasil |
|---|---|
| Console error/warning (alur normal) | 0 |
| Import rusak | 0 (semua halaman uji Phase 1–4 juga dibuka tanpa error) |
| Listener ganda | Tidak diuji otomatis. Review kode: tiap listener didaftarkan sekali saat boot; listener Phase 1 dibersihkan di `dispose()` |
| Animasi bertabrakan | Satu jam timeline; skip hanya sekali; frame lama diabaikan |
| Aset tidak terpakai | PNG tekstur lama dihapus; `saturn-fallback.jpg` masih dipakai halaman uji Phase 1 |

## 8. Catatan pengujian

- Chromium headless kadang tidak menggambar frame saat tidak ada aktivitas dari skrip uji, sehingga timeline terlihat "diam". Uji yang butuh waktu berjalan dilakukan dengan polling. Ini perilaku lingkungan uji, bukan bug website.
- Deployment ke GitHub Pages baru dinyatakan berhasil setelah website live dicek langsung.
