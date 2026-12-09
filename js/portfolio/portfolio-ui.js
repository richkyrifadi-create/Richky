/**
 * portfolio-ui.js — interaksi kecil portfolio (dipindah dari script inline lama):
 * tombol kembali ke atas & salin email.
 */
export function initPortfolioUI() {
  const btt = document.getElementById('backToTop');
  const onScroll = () => {
    const show = window.scrollY > 300;
    btt.classList.toggle('opacity-0', !show);
    btt.classList.toggle('pointer-events-none', !show);
    btt.classList.toggle('translate-y-4', !show);
    btt.tabIndex = show ? 0 : -1;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  document.getElementById('copyMail').addEventListener('click', async (e) => {
    const label = e.currentTarget.querySelector('span');
    const mail = document.getElementById('mail');
    try { await navigator.clipboard.writeText(mail.textContent); label.textContent = 'Tersalin'; }
    catch { const r = document.createRange(); r.selectNodeContents(mail); const s = getSelection(); s.removeAllRanges(); s.addRange(r); label.textContent = 'Tekan Ctrl+C'; }
    setTimeout(() => (label.textContent = 'Salin email'), 2000);
  });
}
