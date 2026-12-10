#!/bin/sh
# Genera las imágenes de Instagram desde piezas.html. Uso: sh marketing/instagram/fuentes/generar.sh
cd "$(dirname "$0")/../../.." || exit 1
python -m http.server 5199 --bind 127.0.0.1 >/dev/null 2>&1 & S=$!
sleep 1
for p in perfil p1 p2 p3 p4 p5 p6; do
  [ $p = perfil ] && t=1080,1080 || t=1080,1350
  "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(cygpath -w "${TMPDIR:-/tmp}")\\ig-chrome" --window-size=$t --virtual-time-budget=8000 --screenshot="$(cygpath -w "$PWD")\\marketing\\instagram\\$p.png" "http://127.0.0.1:5199/marketing/instagram/fuentes/piezas.html?p=$p" 2>/dev/null
done
kill $S
cd marketing/instagram && for p in p1 p2 p3 p4 p5 p6; do ffmpeg -v error -y -i $p.png -q:v 2 $p.jpg && rm $p.png; done
