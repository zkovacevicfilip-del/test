# Hardware Profile (PC autora wattIF, upraveno 28. 11. 2026)

Upraveno z původního profilu (RTX 5090) na skutečné PC, na kterém poběží ComfyUI.

## Sestava
- **GPU**: NVIDIA GeForce RTX 3060, **12 GB VRAM** (Ampere: FP16/BF16 ano, nativní FP8 ne)
- **CPU**: Intel Core i5-11600K, 3,9 GHz
- **RAM**: 32 GB (3200 MHz)
- **Disk**: 2,73 TB, volných asi 1,8 TB
- **OS**: Windows

## Co na 12 GB VRAM jde (odhad, ověřit na stroji)

| Úloha | Stav | Poznámka |
|---|---|---|
| Wan 2.2 14B (I2V / T2V) | S omezením | jen GGUF Q4_K_M až Q5, odkládání do RAM, 480p až 720p, krátké klipy (asi 41–81 snímků), minuty na klip |
| Wan 2.2 5B / menší | Ano | rychlejší, nižší kvalita |
| LTX-2 / LTX-Video | Ano | doporučeno 540p (720p až od 16 GB) |
| FramePack | Ano | navržený pro málo VRAM, delší videa |
| FLUX.1-dev | S omezením | GGUF Q4–Q8 nebo FP8 váhy, pomaleji |
| SDXL + ControlNet | Ano | jeden až dva ControlNety |
| Trénink LoRA (FLUX) | Spíš ne | jen s velkými úsporami paměti, raději cloud |

## Doporučené spouštění

```
--lowvram
```

- Velké modely jen v kvantizované verzi (GGUF), vždy jeden velký model najednou.
- Tiled VAE dekódování u videa a u vyšších rozlišení.
- 32 GB RAM stačí na odkládání 14B modelu, ale nic dalšího velkého zároveň nespouštět.
- Před výběrem modelu ověřit licenci (videa jsou pro komerční účet wattIF).
