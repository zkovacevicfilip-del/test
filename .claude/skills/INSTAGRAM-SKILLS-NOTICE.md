# Skilly pro Instagram (převzato, MIT)

- **ig-audit:** https://github.com/Jakeschincariol/instagram-agent-skill, složka `skills/ig-audit`, commit `d03c56b`, licence MIT
  (kopie v `ig-audit/LICENSE`). Text beze změny, na konec přidaný oddíl „In this repository“ (česky a stručně, ostatní skilly
  sady tu nejsou, háčky se berou z popisů videí ve `video-kit/series/`).
- **post-mortem:** https://github.com/evanbaker315/AttentionOS, složka `plugin/skills/post-mortem`, commit `2ebb861`, licence MIT
  (kopie v `post-mortem/LICENSE`). Upravený: místo nástrojů AttentionOS (`learn_get_post_context` atd.) bere čísla, která vloží
  autor, a plán a scénář z popisu videa; lekce jdou po schválení autorem do `video-kit/SABLONA.md` (oddíl „Lekce z výsledků“).
- **Prověřeno:** NVIDIA SkillSpector (`--no-llm`) 29. 11. 2026 před instalací: oba 0/100, SAFE, bez nálezů; jen návody, žádné skripty.
  Instalaci schválil autor 29. 11. 2026.
- **Neinstalováno:** `last30days` (mvanhorn, 100/100 CRITICAL: čte cookies z prohlížeče, ukládá klíče, umí zveřejnit na cizí web)
  a `post-mortem` z 9arm-skills (bez licence, navíc pro hlášení chyb v JIRA).
