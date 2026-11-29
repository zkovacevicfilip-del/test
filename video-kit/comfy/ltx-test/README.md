# Test „přemalování“ našeho 3D renderu v ComfyUI (LTX-2 + hloubka, 29. 11. 2026)

Cíl: zjistit, jestli LTX-2 (GGUF, RTX 3060 12 GB) s řízením hloubkou udělá z našeho 3D jezdce realističtější záběr
a přitom zachová přesně pohyb, kameru a pózu. Pokud to nebude zřetelně lepší než náš render, ComfyUI pro videa nepoužijeme.

- **Podklad:** `source.js` (jezdec a krajina bez textů, kamera ho za 3 s obkrouží z boku šikmo dopředu).
  Výroba: `bash video-kit/series/run.sh video-kit/comfy/ltx-test/source.js dry`, pak snímky 0–92 (`engine/render.js frames 0 93`),
  pro LTX: `ffmpeg -framerate 30 -i %05d.jpg -vf "fps=24,scale=544:960" -frames:v 73` (544×960, 24 fps, 73 = 8·9+1 snímků).
- **Na PC:** Claude Code v `C:\wattif-ai` se skilly `comfyui-*` (inventář, workflow) – zadání níže.
- **Vyhodnocení:** výsledek a podklad vedle sebe; posuzuje se věrnost pohybu, realismus, artefakty, čas generování.

Zadání pro Claude Code na PC:

```
V C:\wattif-ai je ltx-podklad-544x960-24fps-73snimku.mp4 (3D render cyklisty, 3 s, 24 fps, svisle).
Přemaluj ho v ComfyUI (http://127.0.0.1:8188) na realistické video tak, aby pohyb, kamera a póza jezdce zůstaly stejné.
1. Skillem comfyui-inventory zjisti, co je nainstalované.
2. Zajisti LTX-2 (nebo LTX-2.3) v GGUF Q4_K_S (musí se vejít do 12 GB VRAM, RTX 3060), jeho textový enkodér a VAE,
   IC-LoRA pro hloubku (nebo union: hloubka + póza + hrany) a odhad hloubky (např. Lotus Depth).
   Uzly jen z oficiálních zdrojů (ComfyUI-LTXVideo od Lightricks, ComfyUI-GGUF) přes ComfyUI Manager.
   Než cokoli stáhneš, ukaž mi licence modelů (videa jsou pro komerční účet) a velikost stahování a počkej na souhlas.
3. Video-to-video s hloubkou z mého videa: 544×960, 73 snímků, 24 fps. Prompt:
   "Photorealistic cinematic shot of a time trial cyclist in a purple skinsuit and a blue aero helmet riding a black time
   trial bike with a disc wheel on a quiet countryside road at golden hour, low aero position, hay bales and trees in the
   background, warm low sunlight, natural skin and fabric texture, motion blur on the asphalt, 35mm film look."
4. Výsledek ulož do C:\wattif-ai\out\ltx-test.mp4 a napiš, jak dlouho generování trvalo. Odpovídej česky a stručně.
```
