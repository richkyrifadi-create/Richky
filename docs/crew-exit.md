# Scene "Crew Exit" — astronot keluar dari kapal di Titan

Lanjutan opening sinematik: setelah TES-01 mendarat (detik 29), airlock terbuka, astronot keluar, lalu identitas pemilik portfolio diperkenalkan (detik 29–39). Sesudah itu baru kamera pullback ke hero portfolio (39–43,4).

## Hasil audit singkat

- Satu renderer + satu render loop: `SaturnScene` (`js/saturn-scene.js`), dengan hook `world.onFrame`.
- Satu timeline GSAP yang di-pause dan dimajukan manual (`js/cinematic.js`). Timeline hanya mengubah objek `state`; modul lain menerapkan state tiap frame.
- Kamera: rig orbit di sekitar kapal (`js/animation/camera-sequence.js`), diatur oleh `camAz/camEl/camDist/look*/camFov`.
- Kapal: `js/spacecraft/*`, prosedural. Hatch bawaannya hanya dekorasi kecil (±1 m), tidak bisa dibuka, dan tidak ada model astronot.
- Transisi ke hero: `js/transition/landing-transition.js` (`HERO_START`, `HERO_END`, `REVEAL`).

## File yang diubah / ditambah

| File | Fungsi |
|---|---|
| `js/crew/crew-timeline.js` (baru) | Jadwal 10 detik, track GSAP (pintu, tangga, lampu, kamera), dan identity reveal 2D + judul. Tanpa three.js, jadi aman di-import statis. |
| `js/crew/crew-exit.js` (baru) | Menempelkan airlock + astronot ke kapal dan meng-update pose tiap frame. Dimuat dinamis. |
| `js/crew/airlock.js` (baru) | Modul airlock: rumah airlock, pintu berengsel yang jadi platform, interior bercahaya + PointLight, dan tangga lipat. Geometri kapal tidak diubah. |
| `js/crew/astronaut.js` (baru) | Astronot low-poly prosedural dengan rig sederhana (pinggul/lutut/bahu/siku), langkah berjalan & turun tangga, visor emas tertutup. |
| `js/transition/landing-transition.js` | `HERO_START` 29→39, `HERO_END` 33,4→43,4; jadwal reveal UI ikut bergeser 10 detik. |
| `js/main.js` | Menambah `crewTracks` ke timeline yang sama, memasang crew ke loop yang sama (`world.onFrame`), mengunduh gambar reveal di background, dan caption scene 08. |
| `index.html` | Elemen `.crew-reveal` (gambar + judul film) di dalam hero; caption "/ 08". |
| `css/intro.css` | Gaya reveal + judul (Inter tipis + Geist Mono emas), versi portrait, caption disembunyikan saat reveal. |
| `assets/crew/crew-reveal.jpg` (baru) | Gambar konsep dari Richky, dikompres ke JPG 1600 px (±200 KB). |

## Timeline (detik timeline)

| Waktu | Scene | Isi |
|---|---|---|
| 29–31 | 1 · Landed | Kamera mendekat perlahan dari final wide ke sisi kiri kapal; partikel kabut sedikit menebal. |
| 30,6–33,6 | 2 · Airlock | Lampu interior menyala, pintu "unlatch" lalu berayun keluar jadi platform (31–32,7), tangga turun ke tanah (32,4–33,6). |
| 33,5–36,6 | 3 · Astronaut reveal | Astronot 3D berdiri di pintu yang terang, berjalan ke platform, lalu menuruni tangga. Kamera sejajar airlock dengan lensa panjang. |
| 36,2–39 | 4 · Identity | Crossfade ke gambar konsep, push-in pelan ke wajah (Ken Burns). |
| 37,8–39 | 5 · Title | "RICHKY RIFADI · PERSONAL EXPLORATION LOG". |
| 39–43,4 | Hero | Reveal memudar, kamera pullback ke komposisi hero; kapal + tangga + astronot kecil tetap ada di scene. |

## Fallback & performa

- Tidak ada loading screen baru. Gambar reveal diunduh di background dengan prioritas rendah. Kalau gagal atau belum termuat, scene 3D yang tetap tampil (kamera mendorong ke astronot) dan judul muncul di atasnya.
- Kalau modul astronot error, scene dilewati, sementara opening dan portfolio tetap jalan.
- Skip Intro / Esc / scroll langsung lompat ke hero (`HERO_END` 43,4) dan reveal disembunyikan.
- Reduced motion dan deep link: tanpa intro, seperti sebelumnya.
- Tidak ada renderer, loop, atau post-processing tambahan. Total tambahan: 1 PointLight jarak pendek, ±60 mesh sederhana, 1 tekstur canvas 64×128, dan 1 JPG.

## Keterbatasan

- Wajah di 3D tidak dimodelkan (visor tertutup). Identitas ditampilkan lewat gambar konsep, bukan wajah 3D palsu.
- Astronot dan airlock adalah model prosedural sederhana: detailnya jauh di bawah gambar konsep. Untuk kualitas film, butuh model GLB ber-rig (mis. dari Blender) dengan node yang sama.
- Langkah turun tangga adalah animasi prosedural (posisi kaki tidak dikunci ke setiap anak tangga).
- Opening sekarang ±43 detik total kalau ditonton penuh. Skip Intro dan scroll tetap langsung membuka portfolio.

## Cara menguji

1. Jalankan server lokal di folder repo: `python3 -m http.server 8000`, lalu buka `http://localhost:8000/`.
2. Tonton tanpa menyentuh apa pun sampai hero muncul (±43 dtk).
3. Di console: `cinematic.pause(); cinematic.seek(33.5)` untuk melihat pintu & astronot, dan `cinematic.seek(38.5)` untuk judul.
4. Uji Skip Intro, Esc, dan scroll di tengah scene. Halaman harus langsung ke hero.
5. Blokir `assets/crew/crew-reveal.jpg` di DevTools (Network → Block request URL). Scene harus tetap jalan dengan 3D + judul.
