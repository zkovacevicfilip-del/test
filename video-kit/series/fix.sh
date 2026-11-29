#!/usr/bin/env bash
# Oprava hotového videa (29. 11. 2026): přerenderuje jen vybrané akty (s rezervou 1 s na každé straně),
# ostatní snímky zůstanou z minulého renderu. Hlas a časová osa se nemění, takže oprava smí měnit jen obraz.
#   bash video-kit/series/fix.sh <popis.js> <akt> [akt …]      třeba: … 02-why-forty.js cube outro
# Před tím musí být hotový celý render (run.sh … render) a jeho snímky v work/kits/<title>/work/frames.
set -euo pipefail
[ $# -ge 2 ] || { sed -n '2,5p' "$0"; exit 1; }
S="$(cd "$(dirname "$0")" && pwd)"; KIT="$(dirname "$S")"; SPEC="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; shift
T="$(node -e "console.log(require('$SPEC').title)")"; K="$KIT/work/kits/$T"; PY="$KIT/work/env/bin/python"; TL="$K/work/timeline.json"
[ -f "$TL" ] || { echo "CHYBÍ časová osa → nejdřív: bash video-kit/series/run.sh <popis.js> voice"; exit 1; }
N="$(python3 -c "import json;print(json.load(open('$TL'))['frames'])")"
[ "$(find "$K/work/frames" -name '*.jpg' | wc -l)" -eq "$N" ] || { echo "CHYBÍ snímky celého videa → nejdřív: bash video-kit/series/run.sh <popis.js> render"; exit 1; }
# rozsahy snímků vybraných aktů (± 1 s, překrývající se spojí); neznámý akt = chyba
RANGES="$(python3 "$KIT/tools/fix_ranges.py" "$TL" "$@")"
# pracovní kopie sady jako v run.sh (časová osa ani hlas se nepřepíší)
rm -rf "$K/engine" "$K/tools" "$K/sim"; cp -r "$KIT/build.sh" "$KIT/engine" "$KIT/tools" "$KIT/sim" "$K/"
node "$S/make.js" "$SPEC" "$K"
export KIT_PORT=$((8200 + $(printf '%s' "$T" | cksum | cut -d' ' -f1) % 700))
(cd "$K" && exec python3 -m http.server "$KIT_PORT" </dev/null >/dev/null 2>&1) & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
# krajní snímky si uschová, po renderu se porovnají (renderer je deterministický, takže musí sedět)
OLD="$K/work/fix-old"; mkdir -p "$OLD"; find "$OLD" -name '*.jpg' -delete
while read -r A B; do cp "$K/work/frames/$(printf %05d "$A").jpg" "$K/work/frames/$(printf %05d $((B - 1))).jpg" "$OLD/"; done <<< "$RANGES"
# každý rozsah na 4 části souběžně
pids=(); i=0
while read -r A B; do Q=$(( (B - A + 3) / 4 ))
  for j in 0 1 2 3; do a=$((A + j * Q)); b=$((A + (j + 1) * Q)); [ "$b" -gt "$B" ] && b=$B
    [ "$a" -lt "$b" ] && { node "$K/engine/render.js" frames $a $b > "$K/work/fix-$i.log" 2>&1 & pids+=($!); i=$((i + 1)); }; done
done <<< "$RANGES"
fail=0; for p in "${pids[@]}"; do wait "$p" || fail=1; done; cat "$K"/work/fix-*.log; rm -f "$K"/work/fix-*.log
"$PY" - "$OLD" "$K/work/frames" <<'PY'
import sys, os, numpy as np; from PIL import Image
old, new = sys.argv[1:]; bad = 0
for f in sorted(os.listdir(old)):
    a = np.asarray(Image.open(os.path.join(old, f)).convert('L'), dtype=float); b = np.asarray(Image.open(os.path.join(new, f)).convert('L'), dtype=float)
    d = np.abs(a - b).mean(); print(f'NAPOJENÍ: snímek {f} proti minulému renderu {d:.2f} (0 = stejné)'); bad += d >= 2.5
sys.exit(3 if bad else 0)
PY
"$PY" "$KIT/tools/audio.py" "$K/work"
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i "$K/work/frames/%05d.jpg" -i "$K/work/audio.wav" -c:v libx264 -preset slow -crf 21 -maxrate 6500k -bufsize 13M \
  -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -shortest "$K/work/out/$T.mp4"
mkdir -p "$KIT/work/out"; cp -f "$K/work/out/$T.mp4" "$KIT/work/out/"
echo "VIDEO: $KIT/work/out/$T.mp4 (přerenderováno: $(echo "$RANGES" | tr '\n' ',' | sed 's/,$//') z $N snímků)"
[ "$fail" -eq 0 ] || { echo "POZOR: render hlásil chybu nebo text mimo obraz (viz výše). Oprav a spusť znovu."; exit 1; }
