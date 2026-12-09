# Phase 4: Integrasi Portfolio & Transisi Kontinu

Opening sinematik (Phase 1–3) dan portfolio sekarang ada di **satu halaman**: `index.html`.
Tidak ada reload, tidak ada halaman kedua, dan scene 3D tidak dibuat ulang. Pendaratan di Titan berlanjut menjadi latar hero portfolio.

Halaman uji lama (`saturn-test.html`, `spacecraft-preview.html`, `spacecraft-scene.html`, `cinematic.html`) tetap ada dan tetap berfungsi.

---

## 1. Hasil audit singkat

| Bagian | Kondisi sebelum Phase 4 |
|---|---|
| `index.html` | Satu file: Tailwind CDN, header + menu samping, hero (nama, kartu ID dengan foto, kartu status), Tentang, Keahlian (6 skill, semua Beginner), Proyek (3 slot "Segera hadir"), Tugas Kuliah (kartu buka-tutup), Pengalaman (Crew Event), Kontak, footer, tombol kembali ke atas, script inline |
| Latar hero lama | Animasi Unicorn Studio (WebGL pihak ketiga dari CDN) |
| Warna lama | `#0B0D11` + aksen biru muda `#7DD3FC` |
| Phase 1–3 | `SaturnScene` (renderer, loop, Saturnus, Titan), kapal TES-01, timeline GSAP 29 detik, stage permukaan Titan, `finalCamera` |

## 2. File yang diubah

| File | Perubahan |
|---|---|
| `index.html` | Hero diganti panggung 3D + teks hero baru; kartu ID (foto) & kartu status **dipindah** ke section Tentang (isinya tidak diubah); atribut `data-reveal` di header; script inline dipindah ke modul; Unicorn Studio dihapus (diganti scene 3D); warna Tailwind jadi palet Saturnus; nav desktop muncul mulai `lg` (sebelumnya `md`, teksnya patah di tablet) |
| `js/cinematic.js` | Opsi baru (semua opsional, Phase 3 tetap sama): `extraTracks`, `endTime`, `startAt`, `skyAnchor`; jam ambient setelah selesai; `setActive()`, `active`; `seek()` merender ulang saat loop berhenti |
| `js/animation/camera-sequence.js` | Lens shift (`lensX/lensY` landscape, `pLensX/pLensY` portrait). Nilai 0 = perilaku Phase 3 |
| `js/animation/cinematic-timeline.js` | State default untuk lens shift |

## 3. File yang ditambahkan

```
js/main.js                         entry point halaman portfolio
js/transition/landing-transition.js  kamera pullback + jadwal reveal UI
js/portfolio/navigation.js         menu, header, link aktif, deep link
js/portfolio/portfolio-ui.js       kembali ke atas, salin email
css/intro.css                      panggung 3D di hero, kabut, letterbox, loader, fallback
css/portfolio.css                  hero, tombol, header transparan, reveal, fokus keyboard
assets/hero-fallback.jpg           gambar diam komposisi hero (dirender dari scene sendiri)
docs/portfolio-phase4.md           dokumen ini
```

## 4. Cara kerja continuous transition

Transisi **bukan** animasi terpisah. Timeline GSAP Phase 3 (0–29 dtk) cukup diperpanjang:

```
0 ──────────────── 29 dtk ─────────────── 33,4 dtk ──▶ idle (scene tetap hidup)
perjalanan +        │ kamera pullback ke     │
pendaratan          │ komposisi hero         │
                    │ UI muncul bertahap     │
```

- `heroTracks()` di `landing-transition.js` menambah satu tween kamera mulai detik 29: kamera mundur, berputar ke samping kapal, dan lensa digeser supaya kapal ada di kanan (desktop) atau di bawah (HP).
- Kapal, roda, mesin mati, dan debu yang mengendap **tidak diulang**: itu tetap state akhir Phase 3.
- Saturnus di langit Titan ditempatkan berdasarkan komposisi hero (`SKY_ANCHOR`): kanan-atas di desktop, kanan-atas di belakang judul di HP. Saat pullback, Saturnus pelan-pelan masuk frame.

### Urutan kemunculan portfolio (`REVEAL`)

| Detik | Elemen |
|---|---|
| 29,7 | Logo "RICHKY®" |
| 30,2 | Navbar, tombol menu, tombol Hubungi (scroll halaman dibuka) |
| 30,6 | Kicker + nama besar |
| 31,1 | Tagline + deskripsi |
| 31,6 | Tombol CTA |
| 32,2 | Status magang + petunjuk scroll |

Elemen memakai transisi opacity + geser 14 px. Elemen yang belum muncul tidak bisa diklik atau di-tab.

Karena reveal dihitung dari **jam timeline yang sama** dengan kamera, keduanya selalu sinkron (juga saat seek atau saat browser lambat).

## 5. Cara scene 3D dipertahankan

- Canvas berada di dalam `<section id="hero">`. Opening memakai section yang sama dalam ukuran satu layar penuh.
- Satu renderer, satu `requestAnimationFrame`, dan satu scene sejak halaman dibuka sampai pengunjung pergi.
- Setelah transisi selesai, efek ambient tetap jalan memakai jam terpisah (`idle`): debu angin tipis, lampu navigasi berkedip, dan gerakan kamera handheld halus.
- **Hemat render**: `IntersectionObserver` memantau hero. Kalau hero sudah tidak terlihat (pengunjung scroll ke bawah), loop dimatikan (`cinematic.setActive(false)`). Loop menyala lagi saat hero terlihat. Tab yang tidak aktif juga berhenti (dari Phase 1).
- Pixel ratio dibatasi per kualitas (Phase 1: maksimal 2 / 1,5 / 1,25) dan turun otomatis kalau frame berat.

## 6. Cara portfolio muncul

Di `<head>` ada script kecil yang berjalan **sebelum** halaman tampil:

| Kondisi | Class di `<html>` | Hasil |
|---|---|---|
| WebGL ada, gerak normal, buka halaman biasa | `intro intro-lock` | Opening diputar, scroll dikunci sampai navbar muncul |
| `prefers-reduced-motion: reduce` | (tanpa intro) | Langsung hero, scene 3D diam (dirender sekali) |
| Buka dengan link section, mis. `/#kontak` | (tanpa intro) | Langsung ke section yang diminta |
| WebGL tidak ada | `no-webgl` | Portfolio tampil penuh dengan gambar `hero-fallback.jpg` |
| Scene gagal dimuat (error) | `cine-failed` | Sama seperti di atas |
| Scene belum siap dalam 15 detik | intro dibatalkan | Portfolio tampil, scene langsung di komposisi hero saat siap |

Tanpa class `intro`, semua elemen `data-reveal` langsung terlihat. Jadi portfolio **tidak pernah** gagal tampil gara-gara 3D.

## 7. Cara navbar bekerja

- Header yang sama (tidak ada navbar duplikat). Transparan di atas hero, solid setelah scroll melewati hero.
- Desktop (≥1024 px): link 01–06 + tombol Hubungi. Semua ukuran: tombol menu (☰) membuka menu samping (termasuk Home).
- Menu samping: `aria-expanded`, Esc untuk menutup, fokus pindah ke tombol tutup saat dibuka dan kembali ke tombol menu saat ditutup, `inert` saat tertutup (link tersembunyi tidak bisa di-tab).
- Link aktif diberi `aria-current` + warna emas sesuai section yang sedang dibaca.
- Smooth scroll lewat CSS (`scroll-smooth` + `scroll-mt-20` supaya judul tidak tertutup header). Mati otomatis saat reduced motion.
- Nama section tetap bahasa Indonesia seperti sebelumnya (Tentang, Keahlian, Proyek, Tugas, Pengalaman, Kontak).

## 8. Cara hero layout diatur

- Kiri: kicker `[ Portfolio — 2026 ]`, nama, tagline *Exploring Technology. Building the Future.*, deskripsi, tombol **Lihat Karya Saya** (ke Tugas Kuliah) & **Tentang Saya**, status magang.
- Kanan: kapal yang sudah mendarat, permukaan Titan, Saturnus di langit.
- Keterbacaan: lapisan gradasi gelap (`.hero-shade`) di sisi teks, dan gradasi bawah yang menyatu ke warna section berikutnya.
- Deskripsi hero memakai isi lama (Pradita University, target Cybersecurity Engineer) ditambah minat jaringan komputer & membangun pengalaman digital dari brief Phase 4. Tidak ada klaim pengalaman baru.

## 9. Responsive

| Layar | Komposisi |
|---|---|
| Desktop / landscape | Teks kiri, kapal kanan (lens shift `lensX 0.46`), Saturnus kanan-atas |
| Tablet / HP portrait | Teks di atas, kapal di bawah (`pLensY −0.6`), Saturnus kanan-atas, gradasi diagonal |
| HP kecil (≤640 px) | Ukuran judul & tombol mengecil, status disembunyikan, tombol tetap ≥44 px |
| Layar pendek portrait (≤600 px tinggi) | Deskripsi hero disembunyikan supaya kapal tetap terlihat |

Kamera otomatis mundur & melebarkan FOV di portrait (dari Phase 3). Posisi Saturnus dihitung ulang saat rasio layar berubah.

## 10. Error yang ditemukan & cara mengatasinya

| Masalah | Solusi |
|---|---|
| Tailwind CDN & Google Fonts diblokir di lingkungan uji | Untuk tes, CSS Tailwind dikompilasi lokal lalu disuntikkan. Di website asli CDN tetap dipakai seperti sebelumnya |
| Deep link (`/#pengalaman`) mendarat di posisi salah karena smooth scroll + CSS dimuat belakangan | Setelah `load`, scroll ulang dengan `behavior: 'instant'` |
| Frame pertama rAF bisa memberi `dt` negatif (Phase 3) | Dibatasi `Math.max(0, dt)` |
| Unicorn Studio + scene 3D = dua konteks WebGL di hero | Unicorn Studio dihapus |
| Link menu tertutup masih bisa di-tab | `inert` pada menu saat tertutup |

## 11. Hasil pengujian (benar-benar dijalankan)

Chromium headless + SwiftShader (render software tanpa GPU).

| Uji | Hasil |
|---|---|
| Opening diputar penuh tanpa seek | Selesai di 33,4 dtk, hero tampil, `aria-busy=false`, tanpa error console |
| Scroll terkunci saat opening | `overflow: hidden` di awal, terbuka setelah navbar muncul |
| Klik navbar "Kontak" | Mendarat di section Kontak (80 px di bawah header), link aktif = Kontak, header solid |
| Render loop saat scroll jauh | Mati (`active=false`) saat hero tidak terlihat, nyala lagi saat kembali ke atas |
| Menu samping | Buka: `aria-expanded=true`, fokus ke tombol tutup. Esc: tertutup, `inert`, fokus kembali ke tombol menu. Link "Tugas Kuliah" menuju section yang benar |
| Deep link `/#pengalaman` | Tanpa opening, mendarat di section Pengalaman |
| Reduced motion | Tanpa opening, scene diam di komposisi hero, loop mati |
| Tanpa WebGL (`--disable-webgl`) | Class `no-webgl`, semua teks tampil, gambar fallback, tanpa error |
| Konten | Semua link (16 URL unik), foto, 6 skill, kartu Tugas & Pengalaman, email sama dengan versi live. Teks yang berubah hanya kalimat deskripsi hero |
| Overflow horizontal | Tidak ada di desktop (1440×810) & HP (iPhone 13) |
| Phase 1, 2, 3 | Keempat halaman uji tetap terbuka tanpa error |

**Belum diuji:** GPU sungguhan, FPS di HP/laptop asli, Safari/Firefox, dan tampilan dengan font Inter asli (di container font diblokir, jadi screenshot memakai font cadangan).

## 12. Pengembangan berikutnya (Phase 5)

- **Skip Intro**: cukup panggil `cinematic.seek(HERO_END)` + `transition.complete()` (sudah dipakai untuk reduced motion & deep link).
- **Loading experience**: loader sekarang hanya garis tipis "Menyiapkan perjalanan".
- **Tailwind**: CDN Tailwind sebaiknya diganti CSS hasil build untuk produksi (lebih cepat, tidak ada peringatan console).
- Mengubah waktu reveal/kamera: edit `REVEAL`, `HERO_END`, `heroTracks()` dan `SKY_ANCHOR` di `js/transition/landing-transition.js`.
- Mengubah teks hero: langsung di `index.html` bagian `<!-- 1. Hero -->`.
