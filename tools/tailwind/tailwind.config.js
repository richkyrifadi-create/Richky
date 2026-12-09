// Konfigurasi Tailwind untuk build CSS produksi (pengganti Tailwind CDN).
// Jalankan: bash tools/build-css.sh  -> menghasilkan css/tailwind.css
module.exports = {
  content: ['./index.html', './js/**/*.js'],
  theme: {
    extend: {
      colors: { brand: { dark: '#080D18', accent: '#C8A46B', orange: '#C9824D', navy: '#111B2C' } },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
};
