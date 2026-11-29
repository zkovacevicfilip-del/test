#!/usr/bin/env bash
# Složí 7s náhled aplikace wattIF ze tří klipů z ComfyUI (autor 29. 11. 2026): svisle 1080×1920, 30 fps, krátké prolnutí mezi
# záběry, na konci logo wattIF s heslem, jemný zvuk (šustnutí na střizích a „ding“ u loga).
#   bash video-kit/comfy/app-preview/assemble.sh <shot1.mp4> <shot2.mp4> <shot3.mp4> <výstup.mp4> [heslo]
# U klipu jde volitelně zadat úsek a zpomalení: klip.mp4#od-do@rychlost (např. shot1.mp4#0-1.05@0.85 = první 1,05 s,
# zpomaleně na 85 %; zpomalení prolíná snímky, ať pohyb necuká).
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; KIT="$(cd "$D/../.." && pwd)"; PY="$KIT/work/env/bin/python"; [ -x "$PY" ] || PY=python3
A="$1"; B="$2"; C="$3"; OUT="$4"; TAG="${5:-Find your free speed}"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
X=0.3   # délka prolnutí (s)
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }
for i in 1 2 3; do f=$([ $i = 1 ] && echo "$A" || ([ $i = 2 ] && echo "$B" || echo "$C"))
  # volitelně úsek (#od-do) a rychlost (@0.85): zpomalení s prolínáním snímků
  SPD=1; CUT=(); case "$f" in *@*) SPD="${f##*@}"; f="${f%@*}";; esac
  case "$f" in *#*) R="${f##*#}"; f="${f%#*}"; CUT=(-ss "${R%-*}" -to "${R#*-}");; esac
  SLOW=""; [ "$SPD" != 1 ] && SLOW="setpts=PTS/$SPD,"
  # na 1080×1920 (oříznutí na střed, kdyby klip nebyl 9:16), 30 fps, mírně sytější barvy jako v našich videích
  ffmpeg -v error -y "${CUT[@]}" -i "$f" -an -vf "${SLOW}scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,framerate=fps=30,eq=saturation=1.15:contrast=1.05,format=yuv420p" -c:v libx264 -crf 16 -preset fast "$T/s$i.mp4"; done
d1=$(dur "$T/s1.mp4"); d2=$(dur "$T/s2.mp4"); d3=$(dur "$T/s3.mp4")
o1=$(python3 -c "print(round($d1-$X,3))"); o2=$(python3 -c "print(round($d1+$d2-2*$X,3))"); TOT=$(python3 -c "print(round($d1+$d2+$d3-2*$X,3))")
LS=$(python3 -c "print(round(max(0,$TOT-1.7),3))")   # logo naskočí 1,7 s před koncem
node "$D/overlay.js" "$T/overlay.png" "$TAG"
"$PY" - "$T/audio.wav" "$o1" "$o2" "$LS" "$TOT" <<'PY'
import sys, numpy as np, soundfile as sf
out, c1, c2, ls, tot = sys.argv[1], *map(float, sys.argv[2:]); SR = 48000; n = int(tot * SR); a = np.zeros(n, np.float32); rng = np.random.default_rng(7)
def add(t, x): i = int(t * SR); a[i:i + len(x)] += x[: max(0, n - i)]
def whoosh(d=0.6, g=0.12):
    m = int(d * SR); x = rng.standard_normal(m); X = np.fft.rfft(x); f = np.fft.rfftfreq(m, 1 / SR); X *= np.exp(-((np.log(f + 1) - np.log(1200)) / 0.9) ** 2); x = np.fft.irfft(X, m)
    return (x / np.abs(x).max() * np.sin(np.linspace(0, np.pi, m)) ** 2 * g).astype(np.float32)
def ding(g=0.1):
    t = np.arange(int(0.9 * SR)) / SR; e = np.exp(-t * 5) * np.minimum(1, t / 0.004)
    return ((np.sin(2 * np.pi * 1318.5 * t) + 0.5 * np.sin(2 * np.pi * 1975.5 * t)) / 1.5 * e * g).astype(np.float32)
for c in (c1, c2): add(c - 0.15, whoosh())
add(ls, ding()); f = int(0.4 * SR); a[-f:] *= np.linspace(1, 0, f)
sf.write(out, np.clip(a, -1, 1), SR)
PY
ffmpeg -v error -y -i "$T/s1.mp4" -i "$T/s2.mp4" -i "$T/s3.mp4" -loop 1 -t "$TOT" -i "$T/overlay.png" -i "$T/audio.wav" -filter_complex \
 "[0][1]xfade=transition=fade:duration=$X:offset=$o1[a];[a][2]xfade=transition=fade:duration=$X:offset=$o2[v];[3]format=rgba,fade=in:st=$LS:d=0.45:alpha=1[o];[v][o]overlay=0:0:format=auto,format=yuv420p[out]" \
 -map "[out]" -map 4:a -c:v libx264 -crf 19 -preset slow -profile:v high -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -t "$TOT" "$OUT"
echo "NÁHLED: $OUT ($(python3 -c "print(round($TOT,2))") s, 1080×1920)"
