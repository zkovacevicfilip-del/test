# Skilly pro ComfyUI (převzato, MIT)

- **Zdroj:** https://github.com/MCKRUZ/ComfyUI-Expert, commit `dee27dc` (2026-03-18), licence MIT (kopie `LICENSE` v každé složce skillu).
- **Prověřeno:** NVIDIA SkillSpector v2.13.7 (`--no-llm`) 28. 11. 2026 před instalací; nálezy ověřené ručně jako planý poplach
  (testovací skripty `eval/` volající `claude -p` jen se čtením, klíč `prompt` v API ComfyUI, ukázky `curl` na 127.0.0.1:8188).
  Instalaci schválil autor 28. 11. 2026.
- **Převzato:** 12 skillů `comfyui-*`.
- **Vynecháno:** testovací skripty `eval/`, obecné skilly `project-manager`, `video-assembly`, `video-publisher` (pletly by se do výroby
  našich videí ve video-kit), CLAUDE.md a persona „VideoAgent“, skripty `openclaw/`.
- **Změny:** soubory z kořenových složek `references/` a `foundation/` původního repozitáře zkopírované do složek skillů, které na ně
  odkazují (skilly počítaly s během z kořene svého repozitáře); `comfyui-troubleshooter/foundation/hardware-profile.md` přepsaný
  na PC autora (RTX 3060 12 GB). Ve `comfyui-video-production` chybí `references/keyframe-generation.md` a `references/validation.md`
  (nejsou ani v původním repozitáři).
- **Potřebuje:** běžící ComfyUI (výchozí http://127.0.0.1:8188) na PC autora; ze cloudové session přes Remote Control.
