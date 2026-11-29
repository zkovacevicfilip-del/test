# Náhled aplikace wattIF z ComfyUI (asi 7 s, svisle)

Tři krátké realistické záběry jezdce (Wan 2.2 TI2V 5B, stejné modely a nastavení jako ověřený test autora), složené do
náhledu 1080×1920 s logem wattIF a heslem na konci.

1. **Na PC (ComfyUI musí běžet):** `python queue.py` – pošle `shot1.json`, `shot2.json`, `shot3.json` do ComfyUI na
   http://127.0.0.1:8188 a počká. Výsledky: `ComfyUI/output/wattif/preview_shot1…3_*.mp4`.
2. **Poslat klipy do chatu**, pak se tady složí:
   `bash video-kit/comfy/app-preview/assemble.sh shot1.mp4 shot2.mp4 shot3.mp4 out.mp4 ["heslo"]`
   (prolnutí 0,3 s, sytější barvy, logo 1,7 s před koncem, šustnutí na střizích a „ding“ u loga).

Záběry: 1) z boku za zlaté hodinky, nízko v aero pozici; 2) zepředu, hlava dolů a ramena k sobě; 3) zezadu, disk a zapadající
slunce. Každý 57 snímků (2,4 s při 24 fps). Změna textu záběru = pole `text` v uzlu `6`, seed v uzlu `3`.
Testy: `tests/video-kit.js` (workflowy, queue.py proti falešnému ComfyUI, složení ze zkušebních klipů).

**První verze (29. 11. 2026):** v záběru 1 jezdec po 1 s vyjede ze záběru, proto se použil jen začátek:
`assemble.sh "shot1.mp4#0-1.05@0.85" "shot2.mp4@0.85" "shot3.mp4@0.7" out.mp4` → 6,9 s.
