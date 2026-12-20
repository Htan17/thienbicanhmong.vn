/** Tailwind build-time (thay cho <script src="https://cdn.tailwindcss.com">). Ghim đúng 3.4.17 giống bản Play CDN đang dùng. */
module.exports = {
  content: ['./app.html', './src/**/*.{js,jsx}', './js/boot.js', './js/guard.js'],
  theme: { extend: {} },
  plugins: [],
};
