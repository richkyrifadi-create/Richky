/**
 * navigation.js — navbar & menu samping (dipindah dari script inline index.html,
 * perilaku lama dipertahankan) + tambahan:
 *  - aria-expanded / inert supaya menu tertutup tidak bisa di-tab
 *  - fokus pindah ke tombol tutup saat menu dibuka, kembali ke tombol menu saat ditutup
 *  - header transparan di atas hero, solid setelah scroll
 *  - link aktif sesuai section yang sedang dibaca (aria-current)
 */
export function initNavigation() {
  const header = document.getElementById('siteHeader');
  const container = document.getElementById('menuContainer');
  const panel = document.getElementById('menuPanel');
  const toggle = document.getElementById('menuToggle');
  const closeBtn = document.getElementById('closeMenu');
  let open = false;

  container.inert = true;
  function openMenu() {
    open = true;
    container.inert = false;
    container.classList.remove('opacity-0', 'pointer-events-none');
    panel.classList.remove('-translate-x-full');
    panel.classList.add('translate-x-0');
    toggle.setAttribute('aria-expanded', 'true');
    closeBtn.focus({ preventScroll: true });
  }
  function closeMenu({ restoreFocus = true } = {}) {
    if (!open) return;
    open = false;
    container.classList.add('opacity-0', 'pointer-events-none');
    panel.classList.add('-translate-x-full');
    panel.classList.remove('translate-x-0');
    toggle.setAttribute('aria-expanded', 'false');
    container.inert = true;
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', openMenu);
  closeBtn.addEventListener('click', () => closeMenu());
  document.getElementById('menuOverlay').addEventListener('click', () => closeMenu());
  document.querySelectorAll('.menu-link').forEach((a) => a.addEventListener('click', () => closeMenu({ restoreFocus: false })));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  // Header: transparan di atas hero, solid setelah lewat
  const hero = document.getElementById('hero');
  const onScroll = () => header.classList.toggle('is-solid', window.scrollY > Math.max(40, hero.offsetHeight - 120));
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // Link aktif
  const links = [...document.querySelectorAll('header nav a[href^="#"], .menu-link, .footer-nav a')];
  const sections = [...new Set(links.map((a) => a.getAttribute('href')))]
    .map((h) => document.querySelector(h)).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const id = '#' + en.target.id;
      links.forEach((a) => {
        if (a.getAttribute('href') === id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));

  // Deep link (mis. .../#kontak): pastikan mendarat di section yang benar setelah
  // gaya Tailwind & gambar selesai dimuat (posisi bisa bergeser saat loading)
  if (location.hash.length > 1) {
    const go = () => {
      let el = null;
      try { el = document.querySelector(decodeURIComponent(location.hash)); } catch { /* hash bukan selector valid */ }
      el?.scrollIntoView({ behavior: 'instant', block: 'start' });   // 'auto' = ikut CSS scroll-smooth (lambat)
    };
    if (document.readyState === 'complete') setTimeout(go, 50);
    else window.addEventListener('load', () => setTimeout(go, 50), { once: true });
  }

  return { openMenu, closeMenu };
}
