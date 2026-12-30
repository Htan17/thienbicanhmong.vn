#!/bin/sh
# Biên dịch + gói src/main.jsx (và mọi module) -> js/app.min.js. Cần: npm i  (esbuild nằm trong devDependencies)
# React/Firebase/LZString/mammoth vẫn nạp bằng thẻ <script> CDN trong index.html (biến toàn cục), nên KHÔNG đóng gói vào đây.
set -e
cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-esbuild}"
command -v "$ESBUILD" >/dev/null 2>&1 || ESBUILD="npx esbuild"
$ESBUILD src/main.jsx --bundle --format=esm --splitting --loader:.jsx=jsx --target=es2020 --minify --legal-comments=none --outdir=js "--entry-names=app.min" "--chunk-names=chunks/[name]-[hash]"
echo "Đã build js/app.min.js"
