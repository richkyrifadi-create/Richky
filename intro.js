/* =========================================================
   Opening "Big Bang" — intro.js
   Titik cahaya berdenyut → meledak jadi partikel → partikel
   menyusun nama → tagline muncul → overlay menghilang.
   Vanilla JavaScript, tanpa library.
   ========================================================= */
(function () {
  'use strict';

  /* ---------- PENGATURAN (silakan diganti) ---------- */
  var CONFIG = {
    nama: 'RICHKY RIFADI',
    namaBaris: ['RICHKY', 'RIFADI'],          // dipakai di layar sempit (2 baris)
    warnaLatar: '#05060f',
    warnaPartikel: ['#ffffff', '#4fd1ff', '#8b5cf6'], // gradasi putih → cyan → ungu
    font: '800 100px Inter, "Segoe UI", system-ui, sans-serif',
    sekaliPerSesi: true,                         // false = selalu tampil (untuk demo)
    kunciSesi: 'introBigBangDilihat',
    // Jadwal tiap fase dalam milidetik
    waktu: { ledak: 800, tarik: 1400, bersinar: 2600, keluar: 3000, selesai: 3500 }
  };
  if (window.INTRO_SELALU_TAMPIL === true) CONFIG.sekaliPerSesi = false;

  var overlay = document.getElementById('intro');
  if (!overlay) return;

  /* ---------- Cek: perlu tampil atau tidak ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sudahDilihat = false;
  try { sudahDilihat = CONFIG.sekaliPerSesi && sessionStorage.getItem(CONFIG.kunciSesi) === '1'; } catch (e) {}
  if (reduceMotion || sudahDilihat) { overlay.remove(); return; }

  var canvas = overlay.querySelector('.intro__canvas');
  var tagline = overlay.querySelector('.intro__tagline');
  var skipBtn = overlay.querySelector('.intro__skip');
  var ctx = canvas.getContext('2d');
  document.body.classList.add('intro-lock');

  /* ---------- Util ---------- */
  var T = CONFIG.waktu;
  var W = 0, H = 0, DPR = 1;
  var rafId = 0, mulai = 0, selesai = false, keluarDimulai = false;
  var partikel = [], targetSiap = false, teksBawah = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function hexKeRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  var RGB = CONFIG.warnaPartikel.map(hexKeRgb);
  // Warna gradasi berdasarkan posisi 0..1
  function warnaGradasi(t) {
    t = clamp(t, 0, 1) * (RGB.length - 1);
    var i = Math.min(Math.floor(t), RGB.length - 2), f = t - i, a = RGB[i], b = RGB[i + 1];
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }

  /* ---------- Ukuran canvas + dukungan layar retina ---------- */
  function ukurUlang() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // Jumlah partikel menyesuaikan layar (HP lebih sedikit agar tetap 60fps)
  function jumlahPartikel() {
    if (W < 600) return 1000;
    if (W < 1100) return 1600;
    return 2300;
  }

  /* ---------- Ambil posisi target dari teks (offscreen canvas) ---------- */
  function ambilTarget(maksTarget) {
    var off = document.createElement('canvas');
    off.width = W; off.height = H;
    var o = off.getContext('2d', { willReadFrequently: true });
    var duaBaris = W < 640;
    var baris = duaBaris ? CONFIG.namaBaris : [CONFIG.nama];

    // Hitung ukuran font agar teks memenuhi ±86% lebar layar
    o.font = CONFIG.font;
    var lebarMaks = 0;
    baris.forEach(function (b) { lebarMaks = Math.max(lebarMaks, o.measureText(b).width); });
    var ukuran = Math.min(100 * (W * 0.86) / lebarMaks, H * (duaBaris ? 0.17 : 0.2));
    o.font = CONFIG.font.replace('100px', Math.round(ukuran) + 'px');
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.fillStyle = '#fff';

    var jarakBaris = ukuran * 1.0;
    var tengahY = H * 0.46;
    var y0 = tengahY - (jarakBaris * (baris.length - 1)) / 2;
    baris.forEach(function (b, i) { o.fillText(b, W / 2, y0 + i * jarakBaris); });
    teksBawah = y0 + (baris.length - 1) * jarakBaris + ukuran * 0.55;

    var data = o.getImageData(0, 0, W, H).data;
    // Jarak sampling menyesuaikan lebar layar, dinaikkan sampai jumlah titik pas
    var gap = Math.max(2, Math.round(W / 420));
    var titik;
    do {
      titik = [];
      for (var y = 0; y < H; y += gap) {
        for (var x = 0; x < W; x += gap) {
          if (data[(y * W + x) * 4 + 3] > 128) titik.push(x, y);
        }
      }
      gap++;
    } while (titik.length / 2 > maksTarget && gap < 20);

    // Acak urutan supaya partikel datang dari berbagai arah
    var hasil = [];
    for (var k = 0; k < titik.length; k += 2) hasil.push({ x: titik[k], y: titik[k + 1] });
    for (var j = hasil.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)); var tmp = hasil[j]; hasil[j] = hasil[r]; hasil[r] = tmp; }
    return hasil;
  }

  /* ---------- Fase ledakan: lempar partikel dari titik pusat ---------- */
  function buatLedakan() {
    var n = jumlahPartikel();
    var cx = W / 2, cy = H / 2, kuat = Math.max(W, H);
    partikel = [];
    for (var i = 0; i < n; i++) {
      var sudut = Math.random() * Math.PI * 2;
      var laju = (0.15 + Math.pow(Math.random(), 1.6) * 0.85) * kuat * 2.2; // px per detik
      partikel.push({
        x: cx, y: cy,
        vx: Math.cos(sudut) * laju, vy: Math.sin(sudut) * laju,
        warna: warnaGradasi(Math.random()),
        ukuran: 1 + Math.random() * 1.2,
        target: null, sx: 0, sy: 0,
        tunda: Math.random() * 220, durasi: 850 + Math.random() * 130,
        kedip: Math.random() * Math.PI * 2, kedipLaju: 1.5 + Math.random() * 3
      });
    }
  }

  // Bagikan target teks ke partikel; sisanya jadi bintang
  function bagiTarget() {
    var target = ambilTarget(Math.floor(partikel.length * 0.78));
    for (var i = 0; i < partikel.length; i++) {
      var p = partikel[i];
      p.sx = p.x; p.sy = p.y;
      if (i < target.length) {
        p.target = target[i];
        p.warna = warnaGradasi(target[i].x / W);
      } else {
        p.target = null;
        p.vx *= 0.15; p.vy *= 0.15;
      }
    }
    tagline.style.top = Math.round(teksBawah + 18) + 'px';
    targetSiap = true;
  }

  /* ---------- Gambar per frame ---------- */
  var waktuLalu = 0;
  function frame(now) {
    if (selesai) return;
    if (!mulai) { mulai = now; waktuLalu = now; }
    var t = now - mulai;
    var dt = Math.min((now - waktuLalu) / 1000, 0.05);
    waktuLalu = now;

    // Latar: semi-transparan saat ledakan (efek jejak/motion blur), penuh setelahnya
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = CONFIG.warnaLatar;
    if (t > T.ledak && t < T.tarik) { ctx.globalAlpha = 0.32; }
    else if (t >= T.tarik && t < T.bersinar) { ctx.globalAlpha = 0.5; }
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter'; // blending untuk efek glow

    if (t < T.ledak) {
      // 1) Titik cahaya berdenyut, makin terang
      var p0 = t / T.ledak;
      var denyut = 0.5 + 0.5 * Math.sin(p0 * Math.PI * 2 * 2.5 - Math.PI / 2);
      var r = 2 + denyut * 3 + p0 * 3;
      var g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r * 9);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.5 + 0.5 * p0) + ')');
      g.addColorStop(0.15, 'rgba(79,209,255,' + (0.35 + 0.4 * p0 * denyut) + ')');
      g.addColorStop(1, 'rgba(79,209,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r * 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r * 0.6, 0, Math.PI * 2); ctx.fill();
    } else {
      if (!partikel.length) buatLedakan();
      if (t >= T.tarik && !targetSiap) bagiTarget();

      // 2) Flash singkat + cincin shockwave
      var tl = t - T.ledak;
      if (tl < 260) {
        ctx.fillStyle = 'rgba(200,235,255,' + (0.55 * (1 - tl / 260)) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      if (tl < 700) {
        var pr = tl / 700;
        ctx.strokeStyle = 'rgba(79,209,255,' + (0.6 * (1 - pr)) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(W / 2, H / 2, easeInOutCubic(pr) * Math.max(W, H) * 0.65, 0, Math.PI * 2); ctx.stroke();
      }

      // 4) Kilau teks sebentar
      var kilau = 0;
      if (t >= T.bersinar && t < T.keluar + 200) {
        kilau = Math.sin(clamp((t - T.bersinar) / 500, 0, 1) * Math.PI);
      }
      if (t >= T.bersinar + 120 && !overlay.classList.contains('intro--tagline')) overlay.classList.add('intro--tagline');

      var detik = t / 1000;
      for (var i = 0; i < partikel.length; i++) {
        var p = partikel[i];
        var alpha = 1, s = p.ukuran;

        if (!targetSiap) {
          // Terlempar bebas, perlahan melambat
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.93; p.vy *= 0.93;
        } else if (p.target) {
          // 3) Tertarik ke posisi huruf dengan easing halus
          var k = clamp((t - T.tarik - p.tunda) / p.durasi, 0, 1);
          var e = easeInOutCubic(k);
          p.x = p.sx + (p.target.x - p.sx) * e;
          p.y = p.sy + (p.target.y - p.sy) * e;
          s = p.ukuran * (0.9 + kilau * 0.8);
        } else {
          // Partikel sisa jadi bintang kecil yang berkelip
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.96; p.vy *= 0.96;
          var tb = clamp((t - T.tarik) / 800, 0, 1);
          alpha = 1 - tb * (0.85 - 0.45 * (0.5 + 0.5 * Math.sin(detik * p.kedipLaju + p.kedip)));
          s = p.ukuran * (1 - tb * 0.4);
        }

        if (p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.warna;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        if (kilau > 0 && p.target) {
          // Lapisan glow tambahan saat teks bersinar
          ctx.globalAlpha = 0.18 * kilau;
          ctx.fillRect(p.x - s * 1.6, p.y - s * 1.6, s * 3.2, s * 3.2);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 5) Mulai fade-out
    if (t >= T.keluar && !keluarDimulai) tutup();
    rafId = requestAnimationFrame(frame);
  }

  /* ---------- Selesai / Skip ---------- */
  function tutup() {
    if (keluarDimulai) return;
    keluarDimulai = true;
    try { if (CONFIG.sekaliPerSesi) sessionStorage.setItem(CONFIG.kunciSesi, '1'); } catch (e) {}
    overlay.classList.add('intro--out');
    document.body.classList.remove('intro-lock');
    setTimeout(bersihkan, T.selesai - T.keluar + 50);
  }

  // Hapus overlay & canvas dari DOM, hentikan loop dan listener
  function bersihkan() {
    selesai = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  }

  function onKey(e) { if (e.key === 'Escape' || e.key === 'Enter') tutup(); }
  var resizeTimer = 0;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      ukurUlang();
      // Kalau nama sudah/sedang terbentuk, hitung ulang posisi hurufnya
      if (targetSiap) { targetSiap = false; bagiTarget(); }
    }, 120);
  }

  overlay.addEventListener('click', tutup);
  skipBtn.addEventListener('click', function (e) { e.stopPropagation(); tutup(); });
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);

  ukurUlang();
  rafId = requestAnimationFrame(frame);
})();
