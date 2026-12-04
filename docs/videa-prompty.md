# Videa wattIF: zadání ke každému reelu (pro rozbor s daty z Instagramu)

Vygenerováno 2026-12-04 skriptem `video-kit/tools/prompty.js` z repozitáře zkovacevicfilip-del/test. Instagram účet: **_wattif** (aplikace wattIF: aero pozice na časovkářském kole). Videa jsou anglicky, autor píše česky.

## Pokyny pro Clauda

1. **Stáhni čísla z Metricoolu** (konektor Metricool, síť instagram, konektor reels) za období od 2026-11-16 do dneška: datum a čas, text popisku, odkaz, délka videa, zhlédnutí (views), dosah (reach), míra přeskočení (reelsSkipRate), retence (retention), průměrná doba sledování (averageWatchTime), uložení, sdílení, komentáře, lajky, reposty. Nepoužívej pole označená „Deprecated“. Když Metricool vrátí prázdno, data se teprve synchronizují: požádej autora o screenshoty statistik a nic si nedomýšlej.
2. **Spáruj reely s videi níže** podle délky (±0,5 s), data (reel vyšel po datu renderu) a textu (první věta videa bývá i v popisku). Každé video má i „další verze“ (jiný úvod pro zkušební reely, přestřihy), ty mají jinou délku. Co nejde spárovat jistě, označ a zeptej se autora.
3. **Posuď, co funguje a co ne**, vždy s čísly: série (what-if, tipy, studie, jízda), typ úvodu (otázka, číslo v první větě, „THIS is why“), délka, hlas nebo jen zvuky, typ grafiky (karty s tréninkem, grafy, srovnání), téma (aero proti tréninku), výzva na konci. U každého závěru se ptej „proč?“, dokud nedojdeš k příčině, kterou jde ověřit dalším videem.
4. **Buď kritický a poctivý:** závěr z méně než 5 reelů je odhad, ne zjištění. Zkušební reely (trial) dostávají jiné publikum (neukazují se sledujícím), srovnávej je zvlášť. Netvrď nic, co v datech není.
5. **Na konci navrhni 3 další videa** (téma, první věta, délka, formát), každé s tím, které zjištění z dat ověřuje.

**Co víme z dřívějška** (pravidla z rozborů, zatím odhady, video-kit/SABLONA.md oddíl 18): trénink jako kartička k uložení (konkrétní čísla na obrazovce) se ukládá; číslo patří do první věty a úvod má být co nejkratší; na konec patří otázka pro komentáře. Ukládá se hotový recept, ne vysvětlení. Cílový zákazník: časovkáři a triatlonisti, 30–55 let, kupují vybavení, ale pozici neměří (docs/idealni-zakaznik.md).

**Přehled:** 31 vyrenderovaných videí (kandidáti na reely na profilu), 20 zadání bez renderu v příloze.

## Tipy (3 tipy, „number 3 is the most important“)

### tips-time-trial

- **Soubor:** `tips-time-trial.mp4`, délka 30,9 s, vyrenderováno 2026-11-25; zadání `video-kit/series/tips/01-time-trial.js`
- **O čem:** Tři tipy na rychlejší časovku (40 km, 250 W): aero helma −0:36, kombinéza místo volného dresu −1:07, hlava dolů a ramena k sobě −2:18, víc než první dva dohromady a zadarmo.
- **Záměr a reference:** Video „3 tipy“ (autor 24. 11. 2026): stejný realistický vzhled jako posledních 9 videí (jezdec v krajině za zlaté hodinky, průlet 3D kamery mezi akty, sytější barvy, nahoře bez malých popisků, titulky dole, hlas Liam), ale místo whatIF začíná „3 TIPS“ a slibem, že trojka je nejdůležitější; nahoře ukazatel postupu (varianta 3). Tipy jdou od nejmenší úspory k největší (−0:36, −1:07, −2:18 na 40 km) a trojka je víc než první dva dohromady, aby se divák dokoukal až na konec. Jezdec začíná se silniční helmou a ve volném dresu: u tipu 1 helma „poskočí“ na časovkářskou, u tipu 2 se dres svítící linkou změní na kombinézu, u tipu 3 se kamera přetočí před jezdce a vyšrafovaná plocha ukáže, o kolik se zmenší, když dá hlavu dolů a ramena k sobě. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 17 zvukových efektů (pop, ding, shimmer, riser, impact, click); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: 3 tips for a faster time trial. Number 3 is the most important, and it's free.
  - one: Tip 1: an aero helmet. Swap your vented road helmet for a time trial helmet: 36 seconds faster over 40 km.
  - two: Tip 2: a skinsuit instead of a loose jersey. That's another minute and 7 seconds.
  - three: And number 3, the big one: head down, shoulders in. It costs nothing, and saves 2:18. More than the first two combined!
  - cta: Send this to your time trial buddy. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „time trial“, „#3 matters most“, „TIME SAVED · 40 KM · 250 W“, „1 + 2“, „HELMET“, „Tip 1 · Aero helmet“, „SKINSUIT“, „Tip 2 · Skinsuit“, „POSITION“, „Tip 3 · Head down“

### tips-vo2max

- **Soubor:** `tips-vo2max.mp4`, délka 36,9 s, vyrenderováno 2026-11-26; zadání `video-kit/series/tips/02-vo2max.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-29), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Tři intervalové tréninky na VO2 max ve formátu reference: Tabata +7 ml/kg/min za 6 týdnů, 4×4 min +7,2 % za 8 týdnů, 30/15 s +8,7 % za 10 týdnů u cyklistů. U každého je vidět, jak trénink přesně vypadá.
- **Záměr a reference:** Video „3 tréninky na VO2 max“ (autor 26. 11. 2026 podle reference the.better.run): formát reference s naším tréninkem, barvami a realistickým jezdcem. Každá kapitola: odznak (asi 2 s) → karta tréninku, která se staví s hlasem (bloky tvrdě a lehce, štítky s délkou, počítadlo opakování, čára VO2 MAX; asi 4 s) → karta výsledku s číslem ze studie (2–3 s). Tréninky: 1 Tabata (+7 ml/kg/min za 6 týdnů, Tabata 1996), 2 4×4 min (+7,2 % za 8 týdnů, Helgerud 2007), 3 30/15 s (+8,7 % za 10 týdnů u cyklistů, Rønnestad 2015). Jezdec jede tvrdě a lehce podle toho, o čem se mluví.
- **Forma:** vzhled golden; nápisy classic; kamera orbit; titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 23 zvukových efektů (pop, ding, click, shimmer, riser, impact); typy scén: free
- **Známé výsledky:** Stav 29. 11. 2026 (screenshoty autora): 35 059 zhlédnutí (asi 25× nad normálem účtu), míra přeskočení 40,8 %, polovina lidí odešla během 5s úvodu, dokoukáno v průměru 49 % délky, uložení 4,2 %, sdílení 1,8 %, 0 komentářů, 300 nových sledujících. Nejúspěšnější reel účtu.
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: 3 interval sessions that raise your VO2 max. Number 3 is the most important.
  - one: 1: Tabata. 20 seconds all out, 10 seconds rest, 8 times. Just 4 minutes, and VO2 max rose 7 points in 6 weeks.
  - two: 2: 4 by 4s. 4 minutes hard, 3 minutes easy, 4 times. +7.2% in 8 weeks.
  - three: And 3, the big one: 30/15s. 30 seconds hard, 15 easy, 13 times, 3 sets. Tested on cyclists: +8.7% in 10 weeks!
  - cta: Send this to your training buddy. And follow for more.
- **Varianty úvodu** (pro zkušební reely):
  - result: +8.7% VO2 max in 10 weeks. Number 3 did it.
  - minutes: 4 minutes raised VO2 max 7 points. Don't skip #3.
- **Nápisy a karty na obrazovce:** „to raise your“, „VO2 max“, „#3 matters most“, „in 10 weeks“, „#3 did it“, „raised VO2 max“, „7 points“, „Don't skip #3“, „1 · Tabata“, „20 S ALL OUT“, „10 S REST“, „VO2 MAX“, „ml/kg/min in 6 weeks“, „TABATA ET AL. 1996 · 5× A WEEK“, „2 · 4×4 min“, „4 MIN HARD“, „3 MIN EASY“, „in 8 weeks“, „HELGERUD ET AL. 2007 · 3× A WEEK“, „3 · 30/15s“, „30 S HARD“, „15 S EASY“, „VO2 MAX · CYCLISTS“, „RØNNESTAD ET AL. 2015 · 9 CYCLISTS“
- **Další verze (mp4):** bez-rytmu, minutes, result

### tips-aero-mistakes

- **Soubor:** `tips-aero-mistakes.mp4`, délka 37,6 s, vyrenderováno 2026-11-28; zadání `video-kit/series/tips/03-aero-mistakes.js`
- **O čem:** Tři chyby v aero pozici od nejmenší ztráty po největší (40 km/h): koukání do cyklocomputeru 7 W, ramena do šířky 10 W, sedání z aero polohy, když to bolí, 50 W – víc než první dvě dohromady.
- **Záměr a reference:** Video „3 chyby v aero pozici“ (autor 28. 11. 2026): vzhled a efekty jako video o VO2 max (odznak kapitoly, karta, která se staví s hlasem, karta výsledku s počítáním, rychlý přechod kapkou, ukazatel postupu, titulky se zvýrazněným slovem, zvuky a jemný rytmus), jezdec na venkovské silnici. Chyby od nejmenší ztráty k největší (při 40 km/h, model fyziky): 1 koukání do cyklocomputeru (hlava dolů, ocas helmy nahoru, CdA +0,008 → 7 W), 2 ramena do šířky (CdA +0,012 → 10 W, pohled zepředu s vyšrafovanou ušetřenou plochou), 3 sedání z aero polohy, když to bolí (CdA +0,059 → 50 W, víc než 1 + 2). Varianty háčku pro trial reels: variants (bash video-kit/series/variant.sh), zoom: series/zoom.sh.
- **Forma:** vzhled golden; nápisy classic; kamera orbit; titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 20 zvukových efektů (pop, ding, click, shimmer, riser, impact); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: These 3 mistakes are costing you a lot of time on the bike.
  - hook: Number 3 is the most crucial mistake most people make.
  - one: 1: staring at your bike computer. Your chin drops, and your helmet tail points at the sky. Eyes up the road: 7 watts back.
  - two: 2: shoulders wide like a table. Your chest catches all the wind. Pull your shoulders in, narrow your elbows: 10 more watts.
  - three: And 3, the big one: sitting up when it hurts. Every time you leave the aero bars, you give away 50 watts. More than 1 and 2 combined. Stay low, even when it burns!
  - cta: Send this to the friend who always sits up. And follow for more free speed.
- **Varianty úvodu** (pro zkušební reely):
  - aero: 3 aero mistakes that cost you free speed.
  - slow: 3 position mistakes slowing you down every ride.
- **Nápisy a karty na obrazovce:** „#3 is the worst“, „1 · Staring at your computer“, „Chin down, helmet tail up“, „Eyes up the road“, „WASTED AT 40 KM/H“, „just from looking down“, „AERO MODEL · CdA +0.008“, „2 · Shoulders wide“, „Chest open to the wind“, „Shoulders in, elbows narrow“, „from a wider frontal area“, „AERO MODEL · CdA +0.012“, „3 · Sitting up when it hurts“, „Off the aero bars“, „Stay low, even when it burns“, „more than 1 + 2 combined“, „AERO MODEL · CdA +0.059“
- **Další verze (mp4):** aero, slow, zoom105, zoom110

## Studie a vysvětlení

### study-norwegian-4x4

- **Soubor:** `study-norwegian-4x4.mp4`, délka 46,7 s, vyrenderováno 2026-11-27; zadání `video-kit/series/study/01-norwegian-4x4.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-28), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Předělávka reference (rychlejší půlmaraton → rychlejší bike split): norská 4×4 ve studii Helgerud et al. 2007 proti třem jiným tréninkům se stejnou prací. 40 mužů, 8 týdnů, 3× týdně: lehce a na prahu se VO2 max skoro nehnulo, 15/15 +5,5 %, 4×4 +7,2 %, srdce po intervalech asi o 10 % víc krve na úder. Pak přesný trénink a plán týdne.
- **Záměr a reference:** Video „Norwegian 4×4“ (autor 26. 11. 2026): předělávka reference the.better.run (52 s) do našeho formátu – stejné grafiky v našich barvách (budík VO2 MAX, mřížka 4 tréninků, 40 postaviček a štítky, sloupce „NO REAL CHANGE“, srdce a dvě sklenice, karta tréninku s grafem tepu a plánem týdne), realistický jezdec v krajině, hlas Liam, titulky se zvýrazněným slovem. Místo rychlejšího půlmaratonu rychlejší bike split, na konci „pošli kamarádovi a sleduj“. Čísla: Helgerud et al. 2007. Text hlasu je vlastní (formát a fakta podle reference, věty se nekopírují).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 26 zvukových efektů (pop, riser, impact, click, shimmer, ding); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Want a faster bike split?
  - hook: There's one session that boosts your VO2 max fast: the Norwegian 4 by 4.
  - study: A study pitted it against 3 other sessions. 40 moderately fit men, 8 weeks, 3 workouts a week, every group doing equal total work.
  - res: Long easy sessions and threshold work? Almost no change. 15/15 intervals: up 5.5%. The 4 by 4: up 7.2%!
  - heart: On top of that, each heartbeat pushed out about 10% more blood.
  - how: The session: 10 minutes to warm up. Then 4 hard minutes at 90 to 95% of your max heart rate. Spin easy for 3. Do 4 rounds.
  - how: 1 or 2 of these a week is plenty. Ride easy on the other days.
  - cta: Send this to your training buddy. And follow for more.
- **Varianty úvodu** (pro zkušební reely):
  - stuck: Stuck at the same bike split?
  - easy: More easy miles won't raise your ceiling.
  - four: 4 minutes, 4 times.
- **Nápisy a karty na obrazovce:** „BIKE SPLIT“, „4 GROUPS · EQUAL WORK“, „LONG SLOW“, „70% HR MAX“, „THRESHOLD“, „85% HR MAX“, „15/15“, „90–95% HR MAX“, „4×4“, „VO2 MAX CHANGE · 8 WEEKS“, „HELGERUD ET AL. 2007 · MED SCI SPORTS EXERC“, „BLOOD PER BEAT“, „HELGERUD ET AL. 2007“
- **Další verze (mp4):** bez-rytmu, easy, four, stuck, zoom095, zoom105

### study-why-forty

- **Soubor:** `study-why-forty.mp4`, délka 72,5 s, vyrenderováno 2026-11-29; zadání `video-kit/series/study/02-why-forty.js`
- **O čem:** Proč neudržíš 40 km/h na rovině (předělávka reference Peakfy, vlastní text): 30 km/h stojí asi 142 W, 40 km/h asi 309 W, 4 z 5 wattů jde do vzduchu, výkon roste s rychlostí na třetí, Evenepoel jel časovku 55,7 km/h (v silniční pozici by to stálo asi 784 W), časovkářská pozice má o 31 % menší odpor, pokrčené lokty na silničním kole vrátí 34 W.
- **Záměr a reference:** Video „Proč neudržíš 40 km/h“ (autor 29. 11. 2026): předělávka reference Peakfy do našeho formátu (realistický jezdec v krajině, naše barvy, vlastní text, čísla z modelu fyziky) se zásadami re-hookingu z reference o „moderním příběhu“: začít naplno, každých 6–9 s nový vrchol (kontrast, šokující číslo, otevřená smyčka „oprava tě nestojí ani watt“), pořád se něco děje – pomalé přiblížení v každém aktu, rychlý zoom na klíčová slova, nový štítek nebo karta zhruba každou vteřinu, záblesk na přechodech. Zvuky podle třetí reference (syntetizované): háček = basový úder, odhalení = kovový riser, přechod = záblesk/závěrka, titulky = klávesnice, vyskočení textu = „mouth pop“, zoom = velké šustnutí, výzva = zvonek. První slovo háčku „This“ hlasitěji a výrazněji (punch +7 dB, nižší stabilita hlasu).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 59 zvukových efektů (bass, mouth, flash, ding, shimmer, impact, metal, click, swoosh, bell); typy scén: free
- **Známé výsledky:** Stav 30. 11. 2026, zveřejněno jako zkušební reel (trial) ve verzi „Thiis“ (screenshoty autora): 2 521 zhlédnutí, první 3 s vydrželo 68 % (nejlepší úvod účtu), dokoukáno v průměru 29 % délky (nejdelší průměrná doba sledování účtu), uložení 0,5 %, sdílení 0,1 %, 3 noví sledující.
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: This is why you can't hold 40 km/h on a flat road.
  - hook: And the fix won't cost you a single watt.
  - price: At 30, you need about 140 watts. At 40, over 300. A third faster, but more than double the power.
  - air: It's not your legs. It's the air. Even at 30, 4 of every 5 watts already go into pushing air aside.
  - cube: And air gets expensive fast. Go faster, and you hit more air every second, and you hit it harder. So the power grows with speed, times speed, times speed.
  - sunday: Picture your Sunday ride. 30 feels easy. Push to 40, and almost 9 of every 10 watts just shove air out of the way.
  - pro: Remco Evenepoel won a 30 km time trial at almost 56 km/h. In your road position, that speed would cost nearly 800 watts.
  - fold: Time trialists don't just push harder. They fold. Low and narrow, they face almost a third less air.
  - trick: You can steal that on your road bike. Hands on the hoods, elbows bent, forearms flat: more than 30 watts back at 40.
  - outro: So 40 isn't hard because of your legs. The last 10 cost more watts than the first 30. Before you push harder, get lower.
  - cta: Send this to the friend who says just pedal harder. And follow for more free speed.
- **Varianty úvodu** (pro zkušební reely):
  - thiis: This is why you can't hold 40 km/h on a flat road.
- **Nápisy a karty na obrazovce:** „It's not your legs“, „It's the AIR“, „Before you push harder“, „Get lower“, „POWER ON A FLAT ROAD“, „30 KM/H“, „The price of speed“, „WHERE YOUR WATTS GO AT 30 KM/H“, „4 of every 5 watts push air“, „AVERAGE SPEED · KM/H“, „for more than half an hour“, „LA VUELTA 2022 · OFFICIAL RESULT“, „YOUR ROAD POSITION AT 56 KM/H“, „nearly 800 watts“, „AERO MODEL · CdA 0.32“, „TIME TRIAL POSITION“, „less air than on the hoods“, „TYPICAL CdA 0.32 → 0.22“, „Steal it on your road bike“, „Straight arms, chest up“, „Hoods · elbows bent · forearms flat“, „BACK AT 40 KM/H“, „without any extra training“, „AERO MODEL · CdA 0.32 → 0.28“, „WATTS NEEDED“, „FIRST 30“, „The last 10 cost more“, „LAST 10“, „AIR“
- **Další verze (mp4):** bez-rytmu, rada-bez-rytmu, rada, short-bez-rytmu, thiis-bez-rytmu, thiis

### study-why-forty-short

- **Soubor:** `study-why-forty-short.mp4`, délka 38,6 s, vyrenderováno 2026-11-30; zadání `video-kit/series/study/03-why-forty-short.js`
- **O čem:** Zkrácená verze (asi 38 s): úvod, vzduch, poloha časovkáře, trik s lokty (+34 W), get lower, výzva; každá část jinde, plynulé přechody, klidnější animace.
- **Záměr a reference:** Zkrácená verze „THIS is why you can't hold 40 km/h“ (autor 30. 11. 2026 po rozboru /post-mortem a přestřihu „rada dřív“): rada (trik s lokty) už kolem 20. s, asi 38 s místo 72 s. Proti přestřihu: místo skoku plynulý přechod, každá část jinde (venkov, dálnice, solná pláň, město, koleje), klidnější obraz (bez rychlých přiblížení a záblesků, karty pomaleji a bez odskoku: style.calm). Věty jsou stejné jako v 02-why-forty.js (úvod „Thiis“), hlas se bere z hotového videa (nic se nenamlouvá).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; klidné animace (calm 1.6); titulky po slovech; hlas Liam (ElevenLabs, anglicky); jemný rytmus pod hlasem; 22 zvukových efektů (bass, mouth, swoosh, shimmer, ding, click, bell); typy scén: free
- **Známé výsledky:** Zveřejněno 30. 11. 2026 jako zkušební reel (trial), čísla zatím nemáme.
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: This is why you can't hold 40 km/h on a flat road.
  - hook: And the fix won't cost you a single watt.
  - air: It's not your legs. It's the air. Even at 30, 4 of every 5 watts already go into pushing air aside.
  - fold: Time trialists don't just push harder. They fold. Low and narrow, they face almost a third less air.
  - trick: You can steal that on your road bike. Hands on the hoods, elbows bent, forearms flat: more than 30 watts back at 40.
  - outro: So 40 isn't hard because of your legs. The last 10 cost more watts than the first 30. Before you push harder, get lower.
  - cta: Send this to the friend who says just pedal harder. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „It's not your legs“, „It's the AIR“, „Before you push harder“, „Get lower“, „WHERE YOUR WATTS GO AT 30 KM/H“, „4 of every 5 watts push air“, „TIME TRIAL POSITION“, „less air than on the hoods“, „TYPICAL CdA 0.32 → 0.22“, „Steal it on your road bike“, „Straight arms, chest up“, „Hoods · elbows bent · forearms flat“, „BACK AT 40 KM/H“, „without any extra training“, „AERO MODEL · CdA 0.32 → 0.28“, „WATTS NEEDED“, „FIRST 30“, „The last 10 cost more“, „LAST 10“, „AIR“
- **Další verze (mp4):** bez-rytmu

## Jízda (realistický 3D jezdec, srovnání)

### ride-same-power

- **Soubor:** `ride-same-power.mp4`, délka 29,1 s, vyrenderováno 2026-11-23; zadání `video-kit/series/ride/01-same-power.js`
- **O čem:** Jeden časovkář se stejnými 250 W na časovkářském kole: vzpřímeně s rukama na základním řídítku (CdA 0,30) jede 37,8 km/h, v aero nástavcích s lokty na opěrkách (CdA 0,23) 41,1 km/h. Vzpřímeně by na stejnou rychlost potřeboval o 64 W (26 %) víc.
- **Záměr a reference:** Formát „ride“: jeden časovkář (3D, MakeHuman) se stejnými 250 W nejdřív vzpřímeně, pak v aero nástavcích. Štítky s čísly, hlas Liam. Autor 21. 11. 2026: ve videu jen jeden jezdec. Od 22. 11. 2026 texty jako v původní šabloně (nadpisy nahoře, titulky dole), ujíždějící asfalt a na konci „pošli kamarádovi a sleduj“ (karty přes krajinu).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Same rider, same bike, same 250 watts. So how does he suddenly go faster?
  - stance: Sitting up, hands on the base bar: 38 km/h.
  - stance: Then he drops onto the aero bars, elbows on the pads.
  - race: 41 km/h. Same watts.
  - race: After one hour, that is over 3 km further.
  - cost: To go that fast sitting up, he'd need 64 extra watts. A quarter more power.
  - cta: Send this to the friend who never uses his aero bars. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „same 250 W“, „So how does he suddenly go faster?“, „SITTING UP“, „CdA 0.30“, „ON THE AERO BARS“, „CdA 0.23“, „SAME 250 W“, „+3.3 km/h“, „+3.3 km“, „after one hour“, „SITTING UP COSTS“, „+64 W“, „a quarter more power“, „37.8 km/h“, „41.1 km/h“, „314 W needed“

### ride-descent

- **Soubor:** `ride-descent.mp4`, délka 28 s, vyrenderováno 2026-11-23; zadání `video-kit/series/ride/02-descent.js`
- **O čem:** Jeden časovkář sjíždí 6 % na 3 km bez šlapání. Vzpřímeně na základním řídítku (CdA 0,36) 52,5 km/h, skrčeně v aero nástavcích (CdA 0,21) 68,7 km/h. Skrčeně je dole asi o 49 s dřív.
- **Záměr a reference:** Formát „ride“: jeden časovkář (3D, MakeHuman) sjíždí bez šlapání, nejdřív vzpřímeně na základním řídítku, pak skrčeně v nástavcích. Hlas Liam. Autor 21. 11. 2026: ve videu jen jeden jezdec. Od 22. 11. 2026 texty jako v původní šabloně (nadpisy nahoře, titulky dole), ujíždějící asfalt a na konci „pošli kamarádovi a sleduj“ (karty přes krajinu).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: 0 watts, 6% downhill. How much faster is he, just by tucking?
  - setup: A 6% descent, 3 km long.
  - stance: Sitting up, he tops out at 52 km/h.
  - stance: Tucked on the aero bars, he hits 69.
  - result: Over those 3 km, that is almost 50 seconds faster. For free.
  - why: Gravity pulls the same. The air decides how fast you go.
  - cta: Tuck only where the road is clear. Send this to your descending buddy, and follow for more.
- **Nápisy a karty na obrazovce:** „0 watts“, „6% downhill“, „How much faster“, „DESCENT · NO PEDALING“, „−6% · 3 km“, „Sitting up“, „TUCKED“, „69 km/h“, „instead of 52 km/h“, „ON 3 KM, FOR FREE“, „49 s“, „Same gravity“, „different air“, „Tuck only“, „on clear roads“, „CdA 0.36“, „52.5 km/h“, „CdA 0.21“, „68.7 km/h“

### ride-headwind

- **Soubor:** `ride-headwind.mp4`, délka 29,4 s, vyrenderováno 2026-11-23; zadání `video-kit/series/ride/03-headwind.js`
- **O čem:** Časovkář tam a zpět 20 km při 250 W a větru 20 km/h: vzpřímeně na základním řídítku (CdA 0,30) tam 45:30, zpět 23:20, celkem o 5:21 pomaleji než bez větru. Aero nástavce (CdA 0,23) ušetří proti větru 5:00, po větru jen 1:21.
- **Záměr a reference:** Formát „ride“: jeden časovkář (3D, MakeHuman) tam proti větru a zpět po větru, stopky, kdy se vyplatí aero nástavce. Hlas Liam. Od 22. 11. 2026 texty jako v původní šabloně (nadpisy a stopky nahoře, titulky dole), ujíždějící asfalt a na konci „pošli kamarádovi a sleduj“ (karty přes krajinu).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Out into the wind, back with it. Doesn't it cancel out?
  - setup: 20 km each way, 250 watts, and a 20 km/h wind.
  - out: Out: 45.5 minutes.
  - back: Back: just 23.
  - total: That's over 5 minutes slower than no wind at all.
  - why: Because you spend almost twice as long in the headwind.
  - low: So when do the aero bars pay off? In the headwind, they save 5 minutes. In the tailwind, just over one.
  - cta: Send this to the friend who sits up into the wind. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „20 km EACH WAY · 250 W“, „Out & back“, „SLOWER THAN NO WIND“, „+5:21“, „TIME IN THE HEADWIND“, „~2× longer“, „AERO BARS, HEADWIND“, „−5:00“, „AERO BARS, TAILWIND“, „−1:21“

## What if (otázka „What if…?“ a výpočet)

### what-if-no-air

- **Soubor:** `what-if-no-air.mp4`, délka 23,1 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/01-no-air.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Kdyby nebyl vzduch: 250 W by stačilo na 266 km/h. Ukazuje, kolik výkonu bere vzduch.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, rows
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if there was no air? How fast could you ride?
  - speed: With the same 250 watts that give you 40 km/h today, you would hit 266!
  - speed: Your legs wouldn't change. Only the air would.
  - speed: The only thing left to fight is your tires.
  - split: Because at 40, rolling takes about 38 watts. The air takes over 200!
  - split: You can't remove the air. But you can hide from it: get low, get narrow.
- **Nápisy a karty na obrazovce:** „How fast could you ride?“, „250 W“, „same rider · flat road“, „6.6× faster“, „with no air to push“, „Same legs“, „only the air is gone“, „Only your tires“, „With air“, „40 km/h“, „No air“, „# km/h“, „RIDING AT 40 KM/H“, „Can't remove it“, „Hide from it“, „Rolling resistance“, „Air“
- **Další verze (mp4):** styl-1, styl-2, styl-3, styl-4, styl-5, styl-6

### what-if-thin-air

- **Soubor:** `what-if-thin-air.mp4`, délka 27,1 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/02-thin-air.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Řídký vzduch ve výšce: stejný výkon, skoro o 4 km/h rychleji. Proto Merckx jel hodinovku v Mexiku.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, rows, race, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you could ride almost 4 km/h faster, without pedaling any harder?
  - city: Go to Mexico City. At 2,300 meters, the air is a quarter thinner.
  - race: Same rider, same 250 watts. 40 kilometers: 5 minutes faster!
  - race: That's why Eddy Merckx went there in 1972 to break the hour record.
  - tip: The catch? Thin air also means less oxygen, so your power drops too.
  - tip: You can't thin the air at home. But you can push less of it: get lower.
- **Nápisy a karty na obrazovce:** „+4 km/h“, „Mexico City“, „2,300 m“, „Sea level“, „250 W“, „same rider · same power“, „5:03“, „faster over 40 km“, „Eddy Merckx, 1972“, „hour record in Mexico City“, „# km/h“, „The catch“, „less oxygen“, „Push less air“, „Get lower“

### what-if-cold-air

- **Soubor:** `what-if-cold-air.mp4`, délka 24,5 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/03-cold-air.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Studený vzduch je hustší: v zimě je jezdec při stejném výkonu pomalejší, i když má stejné nohy.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, race, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if winter makes you slower, even when your legs are just as strong?
  - dense: Cold air is thicker. At 0 °C, it's 11% denser than on a 30 °C summer day.
  - dense: Holding 40 km/h costs you over 20 extra watts.
  - race: Same power, 40 kilometers: the winter ride takes about 2 minutes longer!
  - tip: So don't blame your fitness in January. Blame the air!
  - tip: And in thick air, a low position is worth even more.
- **Nápisy a karty na obrazovce:** „is thicker“, „+11%“, „denser at 0 °C than at 30 °C“, „+23 W“, „to hold 40 km/h“, „30 °C“, „1.16“, „0 °C“, „1.29“, „250 W“, „same rider · same power“, „2 min“, „slower over 40 km“, „Winter · 0 °C“, „# km/h“, „Summer · 30 °C“, „Not your fitness“, „Blame the air“, „In thick air“, „low is worth more“

### what-if-humid-air

- **Soubor:** `what-if-humid-air.mp4`, délka 30,2 s, vyrenderováno 2026-11-23; zadání `video-kit/series/what-if/04-humid-air.js`
- **O čem:** Vlhký vzduch je řidší než suchý (vodní pára je lehčí), i když se v něm jede hůř kvůli chlazení těla.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden jezdec v krajině za zlaté hodinky, ujíždějící asfalt, hlas Liam, nápis whatIF, nadpisy nahoře, titulky dole, plynulý průlet 3D kamery mezi akty, sytější barvy krajiny a nahoře bez malých popisků. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if humid air isn't heavier, like it feels, but lighter?
  - vapor: It's true. Water vapor weighs less than the air it pushes out.
  - vapor: At 30 °C, fully humid air is about 1.5% less dense than dry air.
  - race: Over 40 km at the same power, that's 18 seconds faster.
  - feel: It feels harder because your body can't cool down. Not because of drag.
  - feel: Small, but real. Your drag depends on the air itself, not just on you.
  - cta: Send this to the friend who blames the humidity. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „is lighter“, „−1.6%“, „less dense when fully humid“, „40 km“, „same rider · same power“, „18 s“, „faster in humid air“, „cooling, not drag“, „Small“, „but real“, „Dry · 1.164 kg/m³“, „Humid · 1.146 kg/m³“, „250 W · 40.7 km/h“

### what-if-weather-pressure

- **Soubor:** `what-if-weather-pressure.mp4`, délka 28,3 s, vyrenderováno 2026-11-23; zadání `video-kit/series/what-if/05-weather-pressure.js`
- **O čem:** Tlak vzduchu podle počasí mění hustotu vzduchu o několik procent: při tlakové níži se jede rychleji. Při 250 W na 40 km je rozdíl mezi 1030 a 990 hPa asi 45 s.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden časovkář v krajině za zlaté hodinky, ujíždějící asfalt, barometr, hlas Liam, nápis whatIF, nadpisy nahoře, titulky dole, plynulý průlet 3D kamery mezi akty, sytější barvy krajiny a nahoře bez malých popisků. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if the weather forecast could tell you when to go for a personal best?
  - baro: Look at the air pressure.
  - baro: On a stormy low-pressure day, the air is 4% thinner than under a sunny high.
  - race: Same power over 40 km: 45 seconds faster!
  - race: That's the same as shaving a hand-sized patch off your drag area.
  - tip: So before your next time trial, check the barometer. Then fix what you control: your position.
  - cta: Send this to the friend who always blames the weather. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „Air pressure“, „−4%“, „thinner air on a low-pressure day“, „250 W“, „same rider · same power“, „45 s“, „faster over 40 km“, „Same gain as“, „−0.01 m² CdA“, „Check the barometer“, „your position“, „40.3 km/h“

### what-if-double-power

- **Soubor:** `what-if-double-power.mp4`, délka 25 s, vyrenderováno 2026-11-17; zadání `video-kit/series/what-if/06-double-power.js`
- **O čem:** Dvojnásobný výkon nedá dvojnásobnou rychlost, jen asi o 29 % víc. Na dvojnásobnou rychlost je potřeba 7× víc wattů.
- **Forma:** kamera drift; hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, curve, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you doubled your power? Would you go twice as fast?
  - bars: Not even close. 250 watts gives you 40 km/h.
  - bars: 500 watts? Only 51.5.
  - bars: Double the power: not even 30% more speed.
  - cube: Because the power to push air grows with speed, cubed. To really double your speed, you'd need 7× the power!
  - tip: So stop chasing watts alone. Cutting your drag is the cheaper way to go faster.
- **Nápisy a karty na obrazovce:** „not even close“, „+29%“, „more speed for 2× the power“, „250 W“, „# km/h“, „500 W“, „Power to push air“, „speed³“, „To double your speed“, „7× power“, „Stop chasing“, „watts alone“, „Cheaper speed“, „Cut your drag“

### what-if-one-more-kmh

- **Soubor:** `what-if-one-more-kmh.mp4`, délka 26,4 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/07-one-more-kmh.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Každý další km/h stojí víc wattů než ten předchozí: při 30 km/h asi 10 W, při 40 asi 17 W, při 50 asi 26 W.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, curve, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you want just one more km/h? What does it cost?
  - cost: At 30, one more costs you about 10 watts.
  - cost: At 40, it's 17 watts.
  - cost: At 50? 26 watts, for the same tiny gain!
  - why: Every extra bit of speed costs more than the last one, because the air pushes back harder and harder.
  - tip: That's why at high speed, saving drag beats adding power. A hand-sized patch less drag is worth 8.5 watts at 40.
- **Nápisy a karty na obrazovce:** „+1 km/h“, „What does it cost?“, „THE PRICE OF“, „at 30 km/h“, „+10 W“, „at 40 km/h“, „+17 W“, „at 50 km/h“, „+26 W“, „Each km/h costs“, „more than the last“, „At high speed“, „drag beats power“, „A HAND-SIZED PATCH LESS DRAG“, „8.5 W“, „saved at 40 km/h“

### what-if-ten-percent-less-drag

- **Soubor:** `what-if-ten-percent-less-drag.mp4`, délka 25,7 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/08-ten-percent-less-drag.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** O 10 % menší odpor nedá o 10 % vyšší rychlost, jen asi o 3,5 %. Na 40 km to jsou ale skoro 2 minuty.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, race, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you cut your drag by 10%? Do you get 10% faster?
  - pct: No. You only get about 3.5%.
  - pct: Speed follows the cube root of power over drag. Sounds disappointing?
  - time: It isn't! Over 40 km, that's almost 2 minutes.
  - time: To gain that with your legs, you'd need 24 more watts.
  - tip: 10% less drag can be one position change. 24 watts can take months of training.
  - tip: And it pays back on every single ride.
- **Nápisy a karty na obrazovce:** „No“, „Drag“, „−10%“, „Speed“, „+3.4%“, „40 km“, „same rider · same 250 W“, „1:57“, „faster over 40 km“, „To match it with your legs“, „+24 W“, „Before“, „40.0 km/h“, „41.4 km/h“, „one position change“, „months of training“, „every ride“

### what-if-hold-fifty

- **Soubor:** `what-if-hold-fifty.mp4`, délka 24,1 s, vyrenderováno 2026-11-16; zadání `video-kit/series/what-if/09-hold-fifty.js`
- **Pozor:** zadání se po renderu upravovalo (2026-11-17), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).
- **O čem:** Kolik wattů stojí 50 km/h podle pozice: 543 W na brzdových pákách, 461 W nízko, 378 W v časovkářské pozici.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you wanted to hold 50 km/h, all on your own?
  - need: Sitting on the hoods, you'd need about 540 watts. Far beyond most riders.
  - need: Get low and narrow: 460.
  - need: In a real time trial tuck: 380 watts.
  - need: Same speed. Over 160 watts less, just from your shape!
  - tip: That's why time trial positions look so extreme. Every bit of drag you remove is power you don't need.
- **Nápisy a karty na obrazovce:** „50 km/h“, „POWER TO HOLD“, „−165 W“, „same speed · just your shape“, „Hoods“, „# W“, „Low“, „TT tuck“, „Looks extreme“, „for a reason“, „Less drag“, „less power needed“

### what-if-hundred-kmh

- **Soubor:** `what-if-hundred-kmh.mp4`, délka 31,7 s, vyrenderováno 2026-11-22; zadání `video-kit/series/what-if/10-hundred-kmh.js`
- **O čem:** Na 100 km/h po rovině by silniční kolo potřebovalo asi 3 400 W. Rekord vozidla na lidský pohon je přesto 144 km/h, díky kapotáži.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden jezdec v krajině za zlaté hodinky, ujíždějící asfalt, hlas Liam, nápis whatIF, nadpisy nahoře, titulky dole, plynulý průlet 3D kamery mezi akty, sytější barvy krajiny a nahoře bez malých popisků. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you wanted to ride 100 km/h on a flat road?
  - need: On a road bike, you'd need about 3,400 watts. No human can hold that.
  - record: But the human-powered record is 144 km/h!
  - record: Same kind of legs. The trick? A smooth shell around the rider, shaped like a teardrop.
  - tip: Because at speed, almost all your power goes into pushing air.
  - tip: You can't ride in a shell. But the lesson is the same: shape beats power.
  - cta: Send this to the friend who thinks more watts is the answer. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „ROAD BIKE · FLAT ROAD“, „3,400 W“, „no human can hold that“, „144 km/h“, „THE TRICK“, „shaped like a teardrop“, „At speed“, „it's all air“, „Shape“, „beats power“, „40 km/h · 250 W“

### what-if-sprint-position

- **Soubor:** `what-if-sprint-position.mp4`, délka 33,3 s, vyrenderováno 2026-11-23; zadání `video-kit/series/what-if/11-sprint-position.js`
- **O čem:** Jeden sprinter se stejnými 1000 W: vzpřímeně a široko 58,9 km/h, nízko nad řídítky 61,9 km/h. Na posledních 200 metrech je to asi 10 metrů náskoku.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden jezdec v krajině za zlaté hodinky, ujíždějící asfalt, hlas Liam, nápis whatIF, nadpisy nahoře, titulky dole, plynulý průlet 3D kamery mezi akty, sytější barvy krajiny a nahoře bez malých popisků. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if the sprint is decided by your elbows, not your legs?
  - race: Same rider, same 1,000 watts.
  - race: Sprinting upright and wide: 59 km/h.
  - race: Now chest low, elbows in, over the bars: 62!
  - race: Over the last 200 meters, that's a 10 meter gap. 5 bike lengths!
  - tip: At 60 km/h, over 90% of that power fights the air.
  - tip: Same legs, same watts. So when you sprint: chest low, elbows in, eyes up.
  - cta: Send this to the friend who always sprints sitting up. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „1,000 W“, „same rider“, „+3 km/h“, „same watts · lower position“, „10 m“, „ahead after 200 m“, „AT 60 KM/H“, „90%+“, „of that power fights the air“, „Same legs“, „same watts“, „Chest low“, „elbows in · eyes up“, „CdA 0.35“, „58.9 km/h“, „CdA 0.30“, „61.9 km/h“

### what-if-one-percent

- **Soubor:** `what-if-one-percent.mp4`, délka 25,8 s, vyrenderováno 2026-11-17; zadání `video-kit/series/what-if/12-one-percent.js`
- **O čem:** Stoupání jen 1 % skoro není vidět, ale při 35 km/h stojí 82 W navíc. Proto někdy „rovina“ nejede.
- **Forma:** kamera drift; hlas Liam (ElevenLabs, anglicky); typy scén: hook, bars, rows, text
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if the road tilts up by just 1%? You can barely see it.
  - cost: But at 35 km/h, it costs you 82 more watts!
  - cost: 175 watts becomes 257.
  - drop: Hold 250 watts instead, and you drop from 40 to 34.5 km/h.
  - tip: Lifting your weight uphill is brutal, even on a slope you can't see.
  - tip: So when a flat road feels slow for no reason, it's probably not you. It's the road.
- **Nápisy a karty na obrazovce:** „just 1%?“, „You can barely see it.“, „AT 35 KM/H“, „+82 W“, „for a slope you can barely see“, „Flat“, „# W“, „1% uphill“, „−5.5 km/h“, „same power · 1% uphill“, „Flat road“, „for no reason?“, „is brutal“

### what-if-aero-on-climbs

- **Soubor:** `what-if-aero-on-climbs.mp4`, délka 31,9 s, vyrenderováno 2026-11-23; zadání `video-kit/series/what-if/13-aero-on-climbs.js`
- **O čem:** I do kopce jde část výkonu na vzduch: na 5% stoupání asi 11 %. Kompaktní pozice (ohnuté lokty, rovná záda) ušetří 39 s na 10 km, víc než shození 2 kg.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden jezdec do kopce v krajině za zlaté hodinky, ujíždějící asfalt, hlas Liam; nápis whatIF, nadpisy nahoře, titulky dole a barvy jako ve videu what-if-no-air. Mezi akty plynulý průlet 3D kamery (GSAP), sytější barvy krajiny, nahoře bez malých popisků (autor 22. 11. 2026). Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu jako ve vzorovém reelu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if aero still matters when you're climbing at 17 km/h?
  - share: Everyone says: uphill, it's all about weight. Not quite.
  - share: On a 5% climb at 250 watts, the air still takes 11% of your power.
  - race: Ride it sitting tall, then again with bent elbows and a flat back: 39 seconds faster over 10 km!
  - race: To gain that with weight, you'd have to lose more than 2 kilos.
  - tip: So on steady climbs, don't sit up like a sail. Stay compact.
  - cta: Send this to the friend who always sits up on climbs. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „Uphill = weight?“, „not quite“, „5% CLIMB · 250 W“, „of your power still fights air“, „5% climb“, „10 km · same 250 W“, „39 s“, „faster over 10 km“, „Or lose“, „2+ kilos“, „like a sail“, „Stay compact“, „250 W“, „17.5 km/h“, „17.9 km/h“

### what-if-five-kilos

- **Soubor:** `what-if-five-kilos.mp4`, délka 32,7 s, vyrenderováno 2026-11-23; zadání `video-kit/series/what-if/14-five-kilos.js`
- **O čem:** O 5 kg méně: na rovině 12 s na 40 km, na 8% stoupání 2:40 na 10 km. Váha rozhoduje jen do kopce.
- **Záměr a reference:** Realistický formát „ride“ s texty původní šablony What if (autor 22. 11. 2026): jeden jezdec v krajině za zlaté hodinky, ujíždějící asfalt, hlas Liam, nápis whatIF, nadpisy nahoře, titulky dole, plynulý průlet 3D kamery mezi akty, sytější barvy krajiny a nahoře bez malých popisků. Na konci „pošli kamarádovi a sleduj“ (karty přes krajinu, karta profilu wattIF).
- **Forma:** vzhled golden; nápisy classic; kamera orbit; hlas Liam (ElevenLabs, anglicky); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you lost 5 kilos? How much faster would you really be?
  - compare: On a flat 40 km ride: 12 seconds. That's all.
  - compare: On a 10 km climb at 8%: 2 minutes and 40 seconds!
  - compare: Same rider, same power. 13 times the gain.
  - why: On the flat you fight air, and air doesn't care what you weigh. Uphill you fight gravity, and gravity cares a lot.
  - tip: So pick your battle. Flat race? Work on your position. Mountain race? Then the scale matters.
  - cta: Send this to the friend who diets for flat races. And follow for more free speed.
- **Nápisy a karty na obrazovce:** „How much faster?“, „FLAT · 40 KM“, „12 s“, „faster with −5 kg“, „CLIMB 8% · 10 KM“, „2:40“, „13×“, „the gain on the climb“, „you fight air“, „you fight gravity“, „Position“, „The scale“, „250 W · −5 kg“

### what-if-stop-pedaling-downhill

- **Soubor:** `what-if-stop-pedaling-downhill.mp4`, délka 25,1 s, vyrenderováno 2026-11-17; zadání `video-kit/series/what-if/15-stop-pedaling-downhill.js`
- **O čem:** Sjezd 6 % bez šlapání: vzpřímeně 50 km/h, ve skrčené pozici 63 km/h. O rychlosti rozhoduje jen tvar.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, race, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if you stopped pedaling on a descent? How fast would you go?
  - roll: It depends on your shape. On a 6% slope, sitting up, you roll at 50 km/h.
  - roll: Tuck in low, and you reach 63. 13 more, without a single pedal stroke!
  - why: Gravity pulls you both the same. The air decides who is faster. That's free speed, paid by gravity.
  - why: Only tuck where it's safe: clear road, hands on the bars, eyes up.
- **Nápisy a karty na obrazovce:** „How fast would you go?“, „on your shape“, „6% DESCENT · NO PEDALING“, „50 km/h“, „TUCKED · NO PEDALING“, „63 km/h“, „+13 km/h“, „without a single pedal stroke“, „# km/h“, „Same gravity“, „air decides“, „Free speed“, „paid by gravity“, „Only where safe“, „clear road · hands on bars · eyes up“

### what-if-heavier-rider-descends

- **Soubor:** `what-if-heavier-rider-descends.mp4`, délka 25 s, vyrenderováno 2026-11-17; zadání `video-kit/series/what-if/16-heavier-rider-descends.js`
- **O čem:** Ve sjezdu bez šlapání je těžší jezdec rychlejší: 60kg jezdec 50 km/h, 90kg jezdec 60 km/h ve stejné pozici.
- **Forma:** hlas Liam (ElevenLabs, anglicky); typy scén: hook, race, rider
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What if the heavier rider always wins the descent, without doing anything?
  - race: Two riders coast down a 6% hill, in the same position.
  - race: The 60 kg rider tops out at 50 km/h. The 90 kg rider: 60!
  - race: 10 km/h faster, for free.
  - why: Gravity pulls harder on more mass. But the air only cares about your shape.
  - why: So if you're light, your weapon on the descent is your tuck. Get small, where it's safe.
- **Nápisy a karty na obrazovce:** „the descent?“, „NO PEDALING · SAME POSITION“, „6% descent“, „+10 km/h“, „for the heavier rider · for free“, „60 kg rider“, „# km/h“, „90 kg rider“, „Gravity“, „loves mass“, „The air only cares“, „about your shape“, „Light rider?“, „Tuck smaller“

### what-if-doubled-speed

- **Soubor:** `what-if-doubled-speed.mp4`, délka 38,5 s, vyrenderováno 2026-11-30; zadání `video-kit/series/what-if/21-doubled-speed.js`
- **O čem:** What if your speed doubled every second: 30 km/h ×2 jedenáctkrát (61 440 km/h), bez hlasu, jen zvuky; watty z fyziky do 480 km/h, pak MACH a vesmír; konec jako MKP Bikes s logem a click the link in bio.
- **Záměr a reference:** Video „what if your speed DOUBLED every SECOND“ (autor 30. 11. 2026 podle dvou referencí: MKP Bikes „what if every pedal stroke doubled your speed“ a „What if your bike couldn't stop speeding up“). Bez hlasu, jen zvuky (věty jsou "silent"). 30 km/h se každou sekundu zdvojnásobí (11×, až 61 440 km/h), jedna sekunda trvá ve videu 2,5 s (volba autora). Nahoře cyklocomputer (varianta 3): rychlost a watty, které by to stálo (×8 za sekundu); od 960 km/h wattmetr nestačí (OVERLOAD), pak MACH, ve vesmíru 0 W (není vzduch). Pod ním srovnání. Kamera střídá pohledy (volba autora): jezdec předjíždí auto ve městě, kamion na dálnici, rychlík, rychlovlak, letadlo a nejrychlejší tryskáč, prorazí zvukovou bariéru, vzduch před ním žhne, září jako meteor, předjede vesmírnou stanici a uletí od Země. Konec jako MKP: věta, logo, černá karta.
- **Forma:** vzhled golden; BEZ HLASU, jen zvuky a text; 39 zvukových efektů (pop, impact, bass, tick, riser, pass, horn, glitch, boom, flash, crackle, shimmer, bell, click); typy scén: free
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook (bez hlasu, 3 s): what if your speed DOUBLED every SECOND go
  - s1 (bez hlasu, 2.5 s): tick pass
  - s2 (bez hlasu, 2.5 s): tick pass car
  - s3 (bez hlasu, 2.5 s): tick pass
  - s4 (bez hlasu, 2.5 s): tick pass
  - s5 (bez hlasu, 2.5 s): tick pass
  - s6 (bez hlasu, 2.5 s): tick boom
  - s7 (bez hlasu, 2.5 s): tick pass
  - s8 (bez hlasu, 2.5 s): tick fire
  - s9 (bez hlasu, 2.5 s): tick glow
  - s10 (bez hlasu, 2.5 s): tick pass
  - s11 (bez hlasu, 2.5 s): tick away
  - cta (bez hlasu, 4.5 s): small big logo
  - end (bez hlasu, 3.5 s): logo link
- **Nápisy a karty na obrazovce:** „Cycling aero · free speed“

## První videa (16. 11. 2026, 2D grafika)

### drag-is-behind-you

- **Soubor:** `drag-is-behind-you.mp4`, délka 27,3 s, vyrenderováno 2026-11-16; zadání `video-kit/examples/drag-is-behind-you`
- **Záměr a reference:** „What slows you down is behind you“ (asi 30 s). Hook: nečekané tvrzení, které se vysvětlí až dál. Čísla jsou učebnicová: tupý tvar × proudnicový tvar stejné šířky asi 10× (Cd ~1,2 × ~0,1), tělo jezdce dělá asi 70 % odporu jezdce s kolem (Kyle a Burke 1984; přehled Crouch a kol. 2017).
- **Forma:** hlas Liam (ElevenLabs, anglicky)
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: What slows you down on a bike isn't in front of you. It's behind you!
  - wake: Air can't close in smoothly behind your body. It breaks away, and leaves a swirling, low-pressure wake.
  - wake: That wake pulls you backwards. And it's most of your drag!
  - shapes: A smooth shape of the same width? About 10× less drag.
  - tip: But on a bike, the blunt shape is you: your body makes about 70% of the drag.
  - tip: So shrink your wake: flatten your back, and tuck your head in.

### lighter-bike-myth

- **Soubor:** `lighter-bike-myth.mp4`, délka 26,1 s, vyrenderováno 2026-11-16; zadání `video-kit/examples/lighter-bike-myth`
- **Záměr a reference:** „Stop spending money on a lighter bike“ (asi 30 s). Hook: rozpor s tím, co si lidé myslí. Čísla: tools/physics.py 250 0.25 0.24 (84 kg s kolem, rovina, 250 W = 40 km/h): 1 kg méně = 0,45 W a 2,4 s na 40 km; 0,01 m² CdA méně = 8,5 W a 46 s na 40 km (poměr wattů 19×).
- **Forma:** hlas Liam (ElevenLabs, anglicky)
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Stop spending money on a lighter bike! Look at this first.
  - compare: On a flat road, 1 kg less saves you about half a watt.
  - compare: Over 40 km? About 2 seconds.
  - compare: Now shrink your drag area by just 0.01 m².
  - compare: That's 8.5 watts: almost 20× more! And about 45 seconds.
  - verdict: Weight wins on steep climbs. Everywhere else, aero wins. And a better position is free!

### same-power-3-minutes

- **Soubor:** `same-power-3-minutes.mp4`, délka 25,4 s, vyrenderováno 2026-11-16; zadání `video-kit/examples/same-power-3-minutes`
- **Záměr a reference:** „Two riders, same power, 3½ minutes apart“ (asi 30 s). Hook: záhada s otázkou „Why?“. Čísla: tools/physics.py 250 0.30 0.25 (84 kg s kolem, rovina): 37,8 a 40,0 km/h, rozdíl 2,2 km/h a 3,5 min na 40 km.
- **Forma:** hlas Liam (ElevenLabs, anglicky)
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Two riders. Same power. One finishes 3½ minutes ahead. Why?
  - race: Both hold 250 watts for 40 km.
  - race: The only difference is CdA: how much air each rider has to push aside.
  - race: Lower CdA, same watts: over 2 km/h faster!
  - race: By the finish, that's 3½ minutes.
  - why: The faster rider isn't fitter. Just lower, and narrower on the bike.

### three-free-fixes

- **Soubor:** `three-free-fixes.mp4`, délka 26,1 s, vyrenderováno 2026-11-16; zadání `video-kit/examples/three-free-fixes`
- **Záměr a reference:** „You're wasting watts: 3 free fixes“ (asi 30 s). Hook: skrytá chyba + slib tří kroků. Čísla: tools/physics.py 250 0.30 0.25 (84 kg s kolem, rovina): při 40 km/h jde 85 % odporu na vzduch a 0,01 m² CdA = 8,5 W.
- **Forma:** hlas Liam (ElevenLabs, anglicky)
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: You're wasting watts on every single ride! Here are 3 free fixes.
  - air: At 40 km/h, about 85% of your effort just pushes air.
  - fixes: One: lower your back. Two: bring your elbows in. Three: tuck your head.
  - fixes: Every hundredth of a square meter you shave off is worth over 8 watts.
  - end: No new bike. No extra training. Just less of you in the wind!

### why-40-feels-brutal

- **Soubor:** `why-40-feels-brutal.mp4`, délka 25,3 s, vyrenderováno 2026-11-16; zadání `video-kit/examples/why-40-feels-brutal`
- **Záměr a reference:** „Why 40 km/h feels brutal“ (asi 30 s). Hook: otázka, na kterou zná odpověď každý jezdec. Čísla: tools/physics.py (84 kg s kolem, CdA 0,30, rovina): 30 km/h = 135 W, 40 km/h = 292 W, tedy 2,2×.
- **Forma:** hlas Liam (ElevenLabs, anglicky)
- **Text videa po částech** (co zní a je vidět v titulcích):
  - hook: Why does 40 km/h feel twice as hard as thirty?
  - watts: Because it is! Actually, it's even worse.
  - watts: At 30, you need about 135 watts. At 40? Almost 300!
  - cube: The power to push through air grows with your speed, cubed. Double the speed: 8× the power!
  - tip: So don't just push harder. Get smaller! Lower, narrower: same watts, more speed.

## Příloha: zadání bez renderu (nejspíš nejsou na profilu)

- `what-if-same-watts-per-kilo` (video-kit/series/what-if/17-same-watts-per-kilo.js): What if two riders have exactly the same watts per kilo? Who wins?
- `what-if-tailwind-pays-back` (video-kit/series/what-if/18-tailwind-pays-back.js): What if the tailwind never gives back what the headwind took?
- `what-if-tailwind-matches-speed` (video-kit/series/what-if/19-tailwind-matches-speed.js): What if the wind behind you blew exactly as fast as you ride?
- `what-if-start-too-hard` (video-kit/series/what-if/20-start-too-hard.js): What if starting too hard costs you, even when your average power is the same?
- `what-if-sit-up` (video-kit/series/what-if/21-sit-up.js): What if sitting up for a drink costs you more than you think?
- `what-if-coast-farther` (video-kit/series/what-if/22-coast-farther.js): What if you stopped pedaling at 40 km/h? How far would you roll?
- `what-if-slow-tires` (video-kit/series/what-if/23-slow-tires.js): What if your tires are quietly stealing 19 watts from you?
- `what-if-seventeen-minutes` (video-kit/series/what-if/24-seventeen-minutes.js): What if your position is worth 17 minutes on race day?
- `what-if-slow-riders-gain-more` (video-kit/series/what-if/25-slow-riders-gain-more.js): What if aero helps slow riders more than fast ones?
- `what-if-hour-record-pace` (video-kit/series/what-if/26-hour-record-pace.js): What if you tried to ride at hour record pace on your own bike?
- `what-if-perfect-bike` (video-kit/series/what-if/27-perfect-bike.js): What if you bought a bike with zero drag? The perfect aero bike.
- `what-if-you-could-see-air` (video-kit/series/what-if/28-you-could-see-air.js): What if you could see the air you ride through?
- `what-if-bigger-has-less-drag` (video-kit/series/what-if/29-bigger-has-less-drag.js): What if a shape 10 times bigger had the same drag?
- `what-if-ten-watts` (video-kit/series/what-if/30-ten-watts.js): What if 10 watts is worth almost a minute?
- `what-if-draft` (video-kit/examples/what-if-draft): What if the rider sitting on your wheel is actually making you faster?
- `what-if-hand-patch` (video-kit/examples/what-if-hand-patch): What if a patch of air the size of your hand costs you 8 watts?
- `what-if-headwind` (video-kit/examples/what-if-headwind): What if a headwind doesn't add to your drag… it multiplies it?
- `what-if-lower-is-slower` (video-kit/examples/what-if-lower-is-slower): What if getting lower on the bike is making you slower?
- `what-if-weaker-rider-wins` (video-kit/examples/what-if-weaker-rider-wins): What if the weaker rider wins? 30 watts less. 2 minutes ahead.
- `what-is-cda` (video-kit/examples/what-is-cda): 99% of people don't know what CdA means…
