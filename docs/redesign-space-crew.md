# Redesign: Space Exploration · Personal Crew Portfolio

Laporan perubahan setelah Phase 5 (branch `claude/project-thread-62d1zt`).

## File yang diubah

| File | Perubahan |
|---|---|
| `index.html` | Astronaut Crew ID card baru, kepala section bergaya misi, strip "Touchdown confirmed", dekorasi orbit, copy yang tidak lagi berpusat pada cybersecurity, title/description/OG baru |
| `css/mission.css` (baru) | Design system tema luar angkasa: palet, label misi, koordinat, starfield halus, orbit, glow hover, seluruh gaya Crew ID card |
| `js/portfolio/navigation.js` | Header langsung solid begitu halaman di-scroll (teks hero tidak lagi bertumpuk dengan menu) |
| `tools/tailwind/tailwind.config.js` | Warna brand: accent `#C9A66B`, tambah `midnight`, `ice`, `white` |
| `css/tailwind.css` | Di-build ulang (`bash tools/build-css.sh`) |

## Pemetaan section

| Section | Judul misi |
|---|---|
| Tentang | Crew Profile |
| Keahlian | Technical Capabilities (kartu `CAP-01…06`) |
| Proyek | Mission Archives (slot `ARC-01…03`, "Menunggu peluncuran") |
| Tugas Kuliah | Research Logs |
| Pengalaman | Mission Timeline (`Log 01…04`) |
| Kontak | Communication Channel |

Menu navigasi tetap berbahasa Indonesia (Tentang, Keahlian, …) supaya pengunjung tetap mudah mencari isi.

## Astronaut Crew ID card

- Foto asli `foto.jpg` tetap jadi fokus utama.
- Isi: TITAN EXPLORATION PROGRAM, RICHKY RIFADI, Information Technology Student, Crew ID RR-2026, Designation Crew Member, Affiliation Pradita University, Division Exploration, Status Active.
- Elemen: insignia misi (desain sendiri, bukan logo NASA/lembaga lain), barcode, elemen bergaya QR (dekoratif, tidak bisa dipindai), tanda teknis (TEP-RR-2026-01, Sector Titan), bingkai metalik tipis perak–emas, LED status.
- Ada keterangan di bawah kartu: "Kartu kru fiktif · konsep visual portfolio", jadi tidak mengklaim astronaut sungguhan.

## Konten

- Cybersecurity bukan lagi tema utama. Identitas: Information Technology Student, Technology Explorer, Continuous Learner.
- "Aspiring Data & Technology Enthusiast" sengaja **tidak** dipakai karena belum ada konten data di portfolio.
- Minat jaringan komputer & keamanan tetap disebut sekali di paragraf Tentang (karena memang minat asli), tidak sebagai target karier.
- Semua proyek, tugas, pengalaman, skill (Beginner), dan kontak tidak diubah.

## Yang dipertahankan

Opening sinematik (tanpa loading screen), Skip Intro, audio, fallback WebGL, navigasi (navbar, menu HP, deep link, aria-current), collapsible Tugas/Pengalaman, salin email, tombol kembali ke atas, reduced motion.

## Pengujian (headless Chromium + SwiftShader, server lokal)

- Opening penuh dari buka pertama sampai portfolio: jalan sampai 33,4 dtk, scroll terbuka, tanpa error.
- Skip Intro saat aset masih dimuat, modul kapal gagal (fallback), tampilan HP: lulus.
- Navigasi desktop (navbar) dan HP (menu) ke 6 section: semua mendarat tepat di bawah header.
- Collapsible, salin email, kembali ke atas: lulus.
- Tidak ada overflow horizontal (1440 px & 390 px), tidak ada gambar rusak, tidak ada error console.

Belum diuji: HP & GPU asli, Safari/Firefox.
