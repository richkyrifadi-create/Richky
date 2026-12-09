/* ==========================================================
   Opening "UFO Tractor Beam" untuk portfolio Richky
   - Starfield, partikel beam, dan jejak UFO: <canvas> + requestAnimationFrame
   - Gerak UFO, beam, dan teks: Web Animations API + CSS keyframes
   ========================================================== */
(function () {
  'use strict';

  var intro = document.getElementById('intro');
  if (!intro) return; // sudah dilewati (pernah dilihat / reduced motion)

  var KUNCI = 'introUfoDilihat';
  var canvas = intro.querySelector('.intro__canvas');
  var ctx = canvas.getContext('2d');
  var ufo = intro.querySelector('.intro__ufo');
  var craft = intro.querySelector('.intro__craft');
  var beam = intro.querySelector('.intro__beam');
  var nama = intro.querySelector('.intro__nama');
  var tagline = intro.querySelector('.intro__tagline');
  var skip = intro.querySelector('.intro__skip');

  try { sessionStorage.setItem(KUNCI, '1'); } catch (e) {}

  /* ---------- Pecah nama jadi huruf (per kata, biar di HP bisa 2 baris) ---------- */
  var teks = nama.textContent.trim();
  nama.textContent = '';
  nama.setAttribute('aria-label', teks);
  var huruf = [];
  teks.split(/\s+/).forEach(function (kata) {
    var k = document.createElement('span');
    k.className = 'intro__kata';
    k.setAttribute('aria-hidden', 'true');
    kata.split('').forEach(function (ch) {
      var h = document.createElement('span');
      h.className = 'intro__huruf';
      h.textContent = ch;
      k.appendChild(h);
      huruf.push(h);
    });
    nama.appendChild(k);
  });

  /* ---------- Canvas: ukuran + devicePixelRatio ---------- */
  var W = 0, H = 0, dpr = 1, bintang = [];
  function ukur() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buatBintang();
  }
  function buatBintang() {
    var jumlah = W < 600 ? 150 : 230; // lebih sedikit di layar kecil
    bintang = [];
    for (var i = 0; i < jumlah; i++) {
      var z = Math.random(); // kedalaman untuk parallax
      bintang.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.3 + z * 1.3,
        a: 0.25 + Math.random() * 0.75,
        kelip: Math.random() < 0.45 ? 1.5 + Math.random() * 3 : 0,
        fase: Math.random() * Math.PI * 2,
        z: z
      });
    }
  }
  ukur();
  window.addEventListener('resize', ukur);

  /* ---------- Jejak UFO (trail) ---------- */
  var trailAktif = false, jejak = [];
  function catatJejak(t) {
    if (!trailAktif) return;
    var r = ufo.getBoundingClientRect();
    if (!r.width) return;
    jejak.push({ x: r.left + r.width / 2, y: r.top + r.height * 0.55, t: t });
  }
  function gambarJejak(t) {
    var umur = 320; // ms
    while (jejak.length && t - jejak[0].t > umur) jejak.shift();
    if (jejak.length < 2) return;
    ctx.lineCap = 'round';
    for (var i = 1; i < jejak.length; i++) {
      var p0 = jejak[i - 1], p1 = jejak[i];
      var k = 1 - (t - p1.t) / umur;
      ctx.strokeStyle = 'rgba(79,209,255,' + (k * 0.55).toFixed(3) + ')';
      ctx.lineWidth = 1 + k * 3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  /* ---------- Partikel naik di dalam beam ---------- */
  var partikelAktif = false, partikel = [];
  function updatePartikel() {
    var r = beam.getBoundingClientRect();
    if (partikelAktif && r.height > 10) {
      var spawn = W < 600 ? 1 : 2;
      for (var s = 0; s < spawn; s++) {
        partikel.push({ u: Math.random() - 0.5, p: 0, v: 0.008 + Math.random() * 0.014, r: 0.6 + Math.random() * 1.6 });
      }
    }
    var cx = r.left + r.width / 2;
    for (var i = partikel.length - 1; i >= 0; i--) {
      var q = partikel[i];
      q.p += q.v;
      if (q.p >= 1) { partikel.splice(i, 1); continue; }
      var y = r.bottom - q.p * r.height;                // naik dari dasar beam
      var lebar = r.width * (0.2 + 0.8 * (1 - q.p));    // kerucut menyempit ke atas
      var x = cx + q.u * lebar * 0.85;
      var alpha = Math.sin(q.p * Math.PI) * (partikelAktif ? 0.9 : 0.5);
      ctx.fillStyle = q.u > 0 ? 'rgba(79,209,255,' + alpha.toFixed(3) + ')' : 'rgba(180,160,255,' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x, y, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- Loop utama ---------- */
  var rafId = 0;
  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    // bintang: berkelip + bergeser pelan (parallax)
    for (var i = 0; i < bintang.length; i++) {
      var b = bintang[i];
      b.x -= 0.02 + b.z * 0.12;
      if (b.x < -2) { b.x = W + 2; b.y = Math.random() * H; }
      var a = b.kelip ? b.a * (0.55 + 0.45 * Math.sin(t / 1000 * b.kelip + b.fase)) : b.a;
      ctx.fillStyle = 'rgba(220,235,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    catatJejak(t);
    gambarJejak(t);
    updatePartikel();
    rafId = requestAnimationFrame(frame);
  }

  /* ---------- Timeline (ms) ---------- */
  var timer = [], animasi = [], selesai = false;
  function nanti(ms, fn) { timer.push(setTimeout(fn, ms)); }
  function gerak(el, kf, opsi) { var a = el.animate(kf, opsi); animasi.push(a); return a; }

  function mulai() {
    rafId = requestAnimationFrame(frame);
    intro.classList.add('is-on'); // 0–0,3 dtk: starfield fade-in

    // 0,3–1,2 dtk: UFO melesat dari kiri atas, ngerem (easeOutBack)
    nanti(300, function () {
      trailAktif = true;
      gerak(ufo, [
        { transform: 'translate(-70vw,-45vh) rotate(-14deg) scale(.7)', opacity: 1 },
        { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }
      ], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    });

    // 1,2–1,6 dtk: melayang naik-turun
    nanti(1200, function () { trailAktif = false; craft.classList.add('is-hover'); });

    // 1,6–2,8 dtk: tractor beam + nama turun huruf demi huruf
    nanti(1600, function () {
      partikelAktif = true;
      gerak(beam, [
        { transform: 'scaleY(0)', opacity: 0 },
        { transform: 'scaleY(1)', opacity: 1 }
      ], { duration: 380, easing: 'ease-out', fill: 'forwards' });
      var jeda = 900 / huruf.length;
      huruf.forEach(function (h, i) {
        nanti(200 + i * jeda, function () { h.classList.add('is-on'); });
      });
    });

    // 2,8–3,1 dtk: beam meredup, tagline muncul
    nanti(2800, function () {
      partikelAktif = false;
      gerak(beam, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
      tagline.classList.add('is-on');
    });

    // 3,1–3,6 dtk: UFO miring lalu melesat ke kanan atas
    nanti(3100, function () {
      trailAktif = true;
      gerak(ufo, [
        { transform: 'translate(0,0) rotate(0) scale(1)' },
        { transform: 'translate(-2vw,1vh) rotate(-8deg) scale(1)', offset: 0.25 },
        { transform: 'translate(80vw,-60vh) rotate(16deg) scale(.6)' }
      ], { duration: 520, easing: 'cubic-bezier(.55,0,.85,.4)', fill: 'forwards' });
    });

    // 3,6 dtk: overlay fade-out, lalu dibersihkan
    nanti(3650, function () { tutup(); });
  }

  /* ---------- Selesai / skip ---------- */
  function tutup() {
    if (selesai) return;
    selesai = true;
    timer.forEach(clearTimeout);
    intro.classList.add('is-out');
    document.body.classList.remove('intro-lock');
    document.removeEventListener('keydown', tombol);
    setTimeout(bersihkan, 520);
  }
  function bersihkan() {
    cancelAnimationFrame(rafId); // hentikan loop canvas
    animasi.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    window.removeEventListener('resize', ukur);
    if (intro.parentNode) intro.parentNode.removeChild(intro);
  }
  function tombol(e) {
    if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); tutup(); }
  }

  intro.addEventListener('click', tutup);          // klik di mana saja = skip
  skip.addEventListener('click', function (e) { e.stopPropagation(); tutup(); });
  document.addEventListener('keydown', tombol);

  mulai();
})();
