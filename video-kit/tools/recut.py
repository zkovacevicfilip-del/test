"""Přestřih hotového videa podle aktů (autor 30. 11. 2026: zkrácená verze „rada dřív“ bez nového renderu a hlasu).
   python3 recut.py <timeline.json> <video.mp4> <výstup.mp4> <akt> [akt …]
Vezme vybrané akty v zadaném pořadí (hranice zaokrouhlené na celé snímky), akty, které ve videu jdou přímo za sebou, spojí
do jednoho úseku a na každém střihu zvuk krátce (25 ms) ztlumí a zesílí, ať necvakne. Obraz se střihne natvrdo."""
import json, subprocess, sys

FADE = 0.025


def segments(tl, ids):
    fps, acts = tl.get("fps", 30), {a["id"]: a for a in tl["acts"]}
    out = []
    for i in ids:
        if i not in acts:
            raise SystemExit(f"neznámý akt „{i}“, ve videu jsou: {', '.join(acts)}")
        a, b = round(acts[i]["start"] * fps), round(acts[i]["end"] * fps)
        if out and out[-1][1] == a:
            out[-1][1] = b
        else:
            out.append([a, b])
    return out, fps


def build(tl, src, dst, ids):
    segs, fps = segments(tl, ids)
    parts, labels = [], ""
    for k, (a, b) in enumerate(segs):
        t0, t1 = a / fps, b / fps
        fades = [] if k == 0 else [f"afade=t=in:st=0:d={FADE}"]
        if k < len(segs) - 1: fades.append(f"afade=t=out:st={t1 - t0 - FADE:.4f}:d={FADE}")
        parts.append(f"[0:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS[v{k}]")
        parts.append(f"[0:a]atrim=start={t0:.4f}:end={t1:.4f},asetpts=PTS-STARTPTS" + "".join("," + f for f in fades) + f"[a{k}]")
        labels += f"[v{k}][a{k}]"
    parts.append(f"{labels}concat=n={len(segs)}:v=1:a=1[v][a]")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-filter_complex", ";".join(parts), "-map", "[v]", "-map", "[a]",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", "6500k", "-bufsize", "13M", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2", "-r", str(fps),
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", dst], check=True)
    return segs, sum(b - a for a, b in segs) / fps


if __name__ == "__main__":
    tl = json.load(open(sys.argv[1], encoding="utf-8"))
    segs, dur = build(tl, sys.argv[2], sys.argv[3], sys.argv[4:])
    print(f"PŘESTŘIH: {len(segs)} úseky ({', '.join(f'{a}–{b}' for a, b in segs)}), {dur:.2f} s → {sys.argv[3]}")
