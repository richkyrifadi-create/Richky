#!/usr/bin/env bash
# Build css/tailwind.css dari class Tailwind yang dipakai di index.html & js/.
# Wajib dijalankan ulang setiap kali menambah/mengubah class Tailwind di HTML.
# Butuh Node.js (npx akan mengunduh tailwindcss 3.4.17 sekali saja).
set -euo pipefail
cd "$(dirname "$0")/.."
npx --yes tailwindcss@3.4.17 -c tools/tailwind/tailwind.config.js -i tools/tailwind/input.css -o css/tailwind.css --minify
echo "OK -> css/tailwind.css"
