# Ideální zákazník wattIF (stav 29. 11. 2026, řetězy „proč?“ doplněny 3. 12. 2026)

Podklad pro obsah (videa, popisky, bio), landing page a budoucí placenou službu. Vychází z veřejných zdrojů, fór a výpočtů stejným modelem jako kalkulačka v aplikaci (`video-kit/tools/physics.py`). **Rozhovory se skutečnými zákazníky zatím chybí**, proto je u každého tvrzení vidět, odkud je: odkaz na zdroj, „výpočet“, nebo „odhad“.

## Shrnutí

**Ideální zákazník je amatérský triatlonista na dlouhých tratích (70.3 a Ironman), 30 až 50 let, s časovkářským kolem a wattmetrem.** Trénuje podle čísel, ale neví, jak rychlá je jeho pozice.

- **Největší problém nemá s výkonem, ale s pozicí.** Neudrží aero pozici celý závod a neví, jestli je rychlá. Měření ve větrném tunelu nebo na velodromu stojí stovky eur za hodinu.
- **Věří, že rychlost se kupuje nebo odtrénuje.** Aero pozici bere jako něco pro profíky, nebo jako „čím níž, tím líp“.
- **wattIF mu dává zadarmo a z telefonu** měření úhlů, mobility, výkonu v pozici a CdA z jízdy. Cílem je **nejrychlejší pozice, kterou udrží celý závod**, ne nejnižší pozice.
- **Slabá místa:** aplikace je jen česky (obsah a landing page anglicky), obsluha je náročná a chybí důkaz na skutečných jezdcích.

## 1. Kdo to je

### Hlavní segment: triatlonista na dlouhé trati

- **Věk:** průměrný účastník Ironmanu má 40 let, 70.3 39 let, nejpočetnější kategorie je 30–34 (data IRONMAN za rok 2025) [1]. **Ženy** tvoří 22,5 % přihlášených [1].
- **Peníze:** americký průzkum z roku 2009 uvádí průměrný příjem triatlonisty 126 000 USD [2]. Čtenáři magazínu Triathlete utratí za triatlon (vybavení, služby, cesty na závody) přes 5 700 USD ročně (2018) [3]. Data jsou americká a stará, pro Česko neznámá.
- **Čas je nejvzácnější:** v průzkumu IRONMAN mezi více než 10 000 sportovkyněmi je „najít čas“ největší překážka, 56 % uvádí nároky rodiny [4]. Hledá proto **zrychlení bez dalších hodin tréninku**.
- **V aero stráví hodiny:** při 200 W a CdA 0,30 jede asi 35 km/h, kolo na 70.3 trvá 2 h 35 min a na Ironmanu 5 h 10 min (výpočet). Udržitelnost pozice je pro něj důležitější než pro časovkáře.
- **Vybavení** (odhad podle toho, co aplikace potřebuje): triatlonové nebo časovkářské kolo, wattmetr, chytrý trenažér, Garmin nebo Wahoo, Strava či TrainingPeaks.

### Vedlejší segment: amatérský časovkář

- Závody na 20 až 40 km, rozhodují sekundy. Kratší závod snese agresivnější pozici. Studie na 11 trénovaných cyklistech došla k tomu, že u krátkých časovek aerodynamický zisk z nízké pozice převáží ztrátu výkonu [5].
- Často už zná CdA a Chungovu metodu sám zkouší. Ocení CdA z jízdy s nejistotou. Menší trh, technicky zdatnější a náročnější.

### Budoucí segment: bikefitteři a trenéři

- Kanál k zákazníkům, ne zákazník pro dnešní aplikaci. Platforma AiRO cílí právě na ně a má přes 100 fitterů [6][7].

### Kdo není ideální zákazník

- **Začátečník bez wattmetru na silničním kole:** nezměří CdA ani výkon v pozici. Pomohou mu nanejvýš úhly a čelní plocha.
- **Profík s týmem a přístupem do tunelu.**
- **Kdo hledá léčbu bolesti nebo zranění:** aplikace není zdravotnický prostředek (Podmínky, bod 2.2).
- **Kdo chce jedno kouzelné číslo z fotky:** CdA z fotky spočítat nejde (README, Důležitá rozhodnutí). Bez vlastního měření dostane jen relativní změny.

### Jak ho poznat

Na fotkách triatlonové kolo a aero helma, závodí 70.3 nebo Ironman, sdílí data ze Stravy. Píše věty jako „can't hold aero“, „is it worth it“, „how to test aero without a wind tunnel“. Právě si koupil nové kolo nebo wattmetr.

## 2. Největší problémy a jak je řešíme

Pořadí je náš odhad podle toho, jak často a jak silně se problém objevuje na fórech a v článcích. Průzkum to není.

### 2.1 Neudrží aero pozici celý závod (nejsilnější bolest)

- **Jak to zažívá:** krk, záda, ramena, sedlo. Na fórech jezdci popisují, že po zhruba dvou hodinách v aero sotva otočí hlavou, a že v aero zvládnou o 10 až 35 W méně než na silničním kole [8][9].
- **Co na to výzkum:** nejvodorovnější pozice (úhel kyčle 12°) snížila výkon na anaerobním prahu o 16 W. U krátké časovky se to přesto vyplatilo [5]. Nejlepší sklon trupu závisí na rychlosti [10]: kdo jede pomaleji, tomu vychází vyšší pozice.
- **Důsledek:** v závodě si sedá z aero, ztrácí to, co pozice slibuje, a hůř běží.
- **Jak to řešíme:** testy mobility proti pozici (limit 85 % maxima), test výkonu v pozici (protokol 6 × 8 min se statistickou průkazností), úhly z videa přes celý cyklus šlapání, hodnocení pohodlí 1 až 10. Hledáme nejrychlejší pozici, kterou udrží, ne nejnižší.
- **Jak dobře:** silná stránka a hlavní odlišení od konkurence. Neměříme ale, jak dlouho pozici udrží v závodě a jak se při únavě rozpadá.

### 2.2 Neví, jestli je jeho pozice rychlá

- **Jak to zažívá:** trénuje podle wattů, ale aerodynamiku nevidí. Každá změna je pokus naslepo.
- **Proč to nejde jednoduše změřit:**
  - Větrný tunel stojí 595 USD/h s minimem 2 h (A2, USA) [11], 945 £ za 2 h (Silverstone přes AeroCoach) [12]. Tunel s fitterem na 2 h vyjde typicky na 2 000 až 2 500 USD [6].
  - Test na velodromu s odborníkem stojí 699 USD za 2 h (ERO) [13].
  - Aero senzory začínají kolem 300 £ [14]. Body Rocket stál asi 1 500 až 2 000 £ a míří do likvidace [15][16].
  - Chungova metoda zdarma potřebuje okruh, bezvětří a zpracování dat. Na velodromu se jednotlivá měření lišila o 2 až 3 %, v tunelu o 0,7 až 0,9 % [17]. Venku na silnici čekejme spíš víc (odhad).
- **Jak to řešíme:** CdA z jízdy zdarma (wattmetr, soubor `.fit`, okruh, 30 až 45 min) s korekcí větru, nejistotou a odhadem potřebného počtu kol. Čelní plocha z fotky na trenažéru, osobní model CdA a kalkulačka, která převede CdA na watty a minuty.
- **Jak dobře:** silné řešení a poctivě ukázaná nejistota. Je ale náročné na provedení a na skutečných datech zákazníků zatím nevyzkoušené.

### 2.3 Utrácí za vybavení naslepo

- **Jak to zažívá:** kupuje rychlost (kola, helmu, kombinézu) bez znalosti, kolik přinese právě jemu.
- **Fakta:** změny pozice mají na odpor větší vliv než změny vybavení (měření ve větrném tunelu) [18]. Přínos helmy závisí na pozici: uzavřená helma ušetřila na časovkářském kole 11 W proti větrané aero helmě, protože se změnila mezera mezi helmou a rameny [19].
- **Jak to řešíme:** kalkulačka (watty → čas) a CdA z jízdy pro jakoukoli změnu, takže jde srovnat helmu A s helmou B.
- **Jak dobře:** částečně. Čelní plocha z fotky helmu ani kombinézu neodhadne (README, Známá omezení), na to je potřeba test v jízdě.

### 2.4 Bikefit je drahý, jednorázový a hlavně o pohodlí

- **Fakta:** triatlonový fit stojí v USA typicky 300 až 450 USD i víc [20], v UK 200 až 700 £ [21]. Fit se doporučuje dělat při koupi kola [22]. MyVeloFit (AI fit z videa za 35 USD) výslovně aerodynamiku neměří [23]. Ceny v Praze jsem nenašel.
- **Jak to řešíme:** aplikace je zdarma a dá se opakovat. Moje pozice ukládá historii a srovnání před a po. Plánovaná placená služba „nastavení pozice“ (early access: 50 % sleva na první 3 nastavení, aspoň 5 W, nebo vrácení peněz).
- **Jak dobře:** aplikace ano. Služba zatím neexistuje a nemá cenu.

### 2.5 Nemá čas trénovat víc a přešlapuje na místě

- **Fakta:** čas je největší překážka [4]. Zmenšení CdA o 0,01 m² ušetří při 200 W na Ironmanu 3,3 min a na 70.3 1,6 min. Zmenšení o 0,04 m² (0,32 → 0,28) ušetří na 70.3 6,5 min (výpočet).
- **Jak to řešíme:** test se vejde do běžné jízdy (30 až 45 min). V zimě jde měřit čelní plochu a výkon v pozici na trenažéru.

### 2.6 Zahlcení protichůdnými radami

- **Jak to zažívá:** kopíruje pozice profíků z Instagramu. Fórum říká „níž“, fyzioterapeut „výš“.
- **Fakta:** optimální sklon trupu závisí na rychlosti [10] a délce závodu [5]. Univerzální správná pozice neexistuje.
- **Jak to řešíme:** čísla pro jeho tělo a jeho výkon místo obecné rady. Videa vysvětlují principy.

### 2.7 Strach ze zranění a o soukromí

- **Zranění:** malé kroky, kontrola mobility, upozornění. Léčbu neřešíme, nejsme zdravotnický prostředek.
- **Soukromí:** fotky těla neopouštějí zařízení. Sdílení čísel do výzkumné databáze je dobrovolné a se souhlasem.

## 3. Jeho přesvědčení

### Co ho k nám přitahuje

- **„Free speed“:** komunita opakuje, že aero je nejlevnější rychlost. Na to přímo navazujeme.
- **Věří číslům:** watty, CdA, grafy, nejistota. Čísla v našich videích proto musí být spočítaná a ověřitelná.
- **Chce se zlepšovat a do sportu investuje** (útraty výše).
- **Nechce posílat fotky těla cizím** (odhad): „nic se neodesílá“ je pro něj argument.

### Co ho brzdí a jak to vyvracíme

| Přesvědčení | Proč neplatí | Obsah, který to vyvrací |
|---|---|---|
| „Rychlejší budu jen s víc watty, musím víc trénovat.“ | Při 40 km/h tvoří vzduch asi 85 % odporu a 0,01 m² CdA odpovídá 8,5 W (výpočet). | `same-power-3-minutes`, `what-if-weaker-rider-wins` |
| „Čím níž, tím rychleji.“ | Nejnižší pozice stála 16 W [5] a při nižší rychlosti vychází jako nejlepší vyšší pozice [10]. Nejrychlejší je nejnižší pozice, kterou udržíš celý závod. | `what-if-lower-is-slower`, `series/what-if/21-sit-up` |
| „Rychlost se kupuje: kola, rám, lehčí kolo.“ | Pozice má větší vliv než vybavení [18]. Na rovině při 40 km/h je 1 kg ≈ 0,45 W, kdežto 0,01 m² CdA ≈ 8,5 W (výpočet). | `lighter-bike-myth` |
| „Měřit aero je pro profíky, potřebuju tunel.“ | S wattmetrem jde CdA změřit venku za 30 až 45 min. Přesnost je nižší než v tunelu (2–3 % proti 0,7–0,9 %) [17], na srovnání pozic stačí. | `what-if-hand-patch` |
| „Aero má smysl jen pro rychlé jezdce.“ | Naopak: stejné zlepšení CdA ušetří pomalejšímu víc času, protože jede déle. Na Ironmanu je to při 150 W 3,6 min, při 250 W 3,0 min (výpočet). | `series/what-if/25-slow-riders-gain-more` |
| „Bikefit mám hotový.“ | Fit se dělá jednou, při koupi kola [22], a hlavně kvůli pohodlí. Pozice se mění s mobilitou, únavou a vybavením. | zatím žádné |
| „Aero a pohodlí jdou proti sobě, nejsem dost ohebný.“ | Mobilita určuje, kam až jde jít. Cílem je udržitelná pozice, ne bolest. | zatím žádné |
| „Aplikace z fotky nemůže být přesná.“ | Oprávněná skepse: absolutní CdA z fotky spočítat nejde. Měříme změny a CdA z jízdy a ukazujeme nejistotu. Konkurent WattPose slibuje „virtuální CdA“ z pózy [24]. Naše poctivost je výhoda, když ji vysvětlíme. | zatím žádné |

### Jeho slova (na háčky a popisky)

„free speed“, „can't hold aero“, „my neck after two hours“, „is it worth it“, „watts per dollar“, „how to test aero without a wind tunnel“, „I lose watts in aero“.

## 4. Kde ho najít a kdy je nejvnímavější

- **Kanály:** Instagram a TikTok (Reels), YouTube, fóra Slowtwitch, Reddit r/triathlon a TrainerRoad. Na nich se ptá na všechno výše [8][9]. Triatlonové kluby a facebookové skupiny v Česku jsem neověřoval.
- **Spouštěče:**
  - koupě nového triatlonového kola (kdy se dělá fit [22]),
  - nový wattmetr,
  - zima na trenažéru a plánování sezóny,
  - závod, kde si sedal z aero nebo ho bolela záda.
- **Kdy se nenamáhat:** týden před hlavním závodem velké změny pozice nikdo nechce.

## 5. Čím to dnes řeší místo nás

| Řešení | Cena | Co mu nedá |
|---|---|---|
| Větrný tunel | 595 USD/h, min. 2 h [11]; 945 £ / 2 h [12] | dostupnost, opakování, pohodlí na celý závod |
| Velodrom s odborníkem | 699 USD / 2 h [13] | totéž |
| Aero senzor | od 300 £ [14]; Body Rocket 1 500–2 000 £, v likvidaci [15][16] | radu, jak pozici změnit |
| Bikefit | 300–450 USD a víc [20] | změřené aero |
| MyVeloFit | 35 USD [23] | aero (výslovně ho neměří) |
| WattPose | zdarma, jen iPhone [24] | skutečné měření (odhad z pózy) |
| AiRO | přes fittera, cena nenalezena [6] | přímý přístup bez fittera |
| Chungova metoda sám | zdarma | jednoduchost |
| Nic, pozice z obchodu | 0 | jistotu, že je rychlý |

**Naše místo:** jediné nalezené řešení, které zdarma spojuje úhly pozice, mobilitu, výkon v pozici a změřené CdA s nejistotou. Odlišení je ve dvou větách: **„Nejrychlejší pozice, kterou udržíš“** a **„Změřeno, ne odhadnuto.“**

## 6. Co z toho plyne

1. **Mluvit k jednomu člověku:** triatlonista na 70.3 nebo Ironman s časovkářským kolem a wattmetrem. Háčky jeho slovy (krk po dvou hodinách, sedání z aero, „is it worth it“).
2. **Hlavní slib:** „nejrychlejší pozice, kterou udržíš celých 90 km“, ne „nejnižší pozice“. Odliší nás od mýtu i od konkurence.
3. **Rozhodnout jazyk:** obsah a landing page jsou anglicky, aplikace česky. Divák z videa narazí na češtinu. Buď přeložit aplikaci, nebo cílit česky na Česko.
4. **Slib „5 W, nebo peníze zpět“ potřebuje měřicí postup.** 5 W odpovídá při 35 km/h asi 0,009 m² CdA, tedy asi 3 % CdA 0,30 (výpočet). Jednotlivá měření Chungovou metodou se i na velodromu liší o 2 až 3 % [17], takže je potřeba víc kol za stejných podmínek před i po. Bez toho nejde slib ověřit ani posoudit žádost o vrácení peněz.
5. **Získat důkaz:** 3 až 5 skutečných jezdců s měřením před a po. Vzniknou první příběhy pro obsah a důvěru.
6. **Zjednodušit první krok:** rychlý start z jedné boční a jedné čelní fotky („co zlepšit“), náročný test CdA až potom.
7. **Ověřit tuhle analýzu:** 5 až 10 rozhovorů s cílovkou a tři otázky lidem z čekací listiny. Na co nejvíc nadávají, co už zkusili, kolik by zaplatili.
8. **Videa, která chybí:** tři přesvědčení z tabulky v oddílu 3 zatím žádné video nevyvrací: „bikefit mám hotový“, „aero a pohodlí jdou proti sobě“ a „aplikace z fotky nemůže být přesná“. Hlavně to poslední rozhoduje o důvěře.

## 7. Co je ověřené a co ne

- **Ověřené zdrojem nebo výpočtem:** věk a podíl žen u IRONMAN 2025, ceny tunelů, velodromu, senzorů a bikefitů (z různých let, před nákupem ověřit), výsledky studií o úhlu kyčle, všechny výpočty wattů a času.
- **Odhad:** vybavení cílovky, pořadí problémů, kanály v Česku, slova zákazníka (z fór, ne z rozhovorů).
- **Neověřené:**
  - žádný rozhovor se skutečným zákazníkem,
  - velikost českého trhu (počet licencí České triatlonové asociace jsem nenašel),
  - jestli a kolik by zákazník zaplatil za službu,
  - ceny bikefitu v Česku,
  - příjem a útraty mimo USA.

## 8. Proč? Řetězy až ke kořenům (doplněno 3. 12. 2026)

Hlubší verze oddílů 1 až 4: u každého chování a přesvědčení se ptáme „proč?“, dokud nedojdeme ke kořeni. Diagram s logem wattIF:
https://claude.ai/artifact/NhB6ySFG3LkBkK7XT7WUDv (soukromý, sdílí se z menu stránky). Nově v něm jsou i data z našich reelsů.
Stejná stránka jako jeden soubor ke stažení a přiložení do nové konverzace (bez skriptů, klikání v mapě čistým CSS):
[docs/zakaznici-wattif.html](zakaznici-wattif.html). Další úpravy dělat přímo v tomto souboru (artefakt se už nemění); test `tests/zakaznici.js`.

**Hlavní zjištění:** nekupuje aerodynamiku. Kupuje jistotu, že málo hodin na kole přinese viditelný pokrok. Aero je jediná část
rychlosti, kterou nevidí, proto za ni dnes neplatí a utrácí za vybavení (57 % triatlonistů dá za kolo 3 000 až 7 500 USD [25]).

**Pět kořenů** (na konci každého řetězu; první tři odpovídají teorii sebeurčení [30], další dva přidává jeho život):

| Kořen | Co znamená | Co odpovídá wattIF |
|---|---|---|
| Měřitelný pokrok | sportuje kvůli výzvě a pocitu úspěchu [26]; watty vidí, CdA nikdy | CdA jako druhé FTP: historie, ušetřené watty a minuty |
| Čas | hodiny bere rodině (56 % [4]), chce hotový recept | rychlost bez tréninku navíc, test do 45 min, první rada z jedné fotky |
| Jistota | platí za ověřené (tunel, studie), ne za sliby | změřeno, ne odhadnuto; nejistota u každého čísla |
| Identita a parta | „jsem triatlonista“, chce obstát v kategorii a skupině; sdílí, co ho ukáže v dobrém světle [28] | výsledek, který jde ukázat, a obsah, ve kterém je divák ten chytrý |
| Bezpečí | bolest v aero, strach ze zranění [27], fotky těla | mobilita, limit 85 %, pohodlí, fotky neopustí telefon |

**Devět řetězů v diagramu:** kupuje vybavení a pozici neměří; honí watty a FTP; sedá si z aero; ukládá recepty, vysvětlení ne;
sdílí, co ho ukáže v dobrém světle; věří číslům a studiím; nevěří slibům CdA z fotky; aplikaci hned nezkusí; proč vůbec závodí.

**Důkaz z našich reelsů** (statistiky Instagramu ze screenshotů autora):

| | VO2 max: 3 tréninky (36 s) | Proč neudržíš 40 km/h (72 s, zkušební) |
|---|---|---|
| zhlédnutí | 35 059 | 2 521 |
| uložení / sdílení | 4,2 % / 1,8 % | 0,5 % / 0,1 % |
| vydrželo první 3 s | 59 % | 68 % |
| dokoukáno (průměr z délky) | 49 % | 29 % |
| noví sledující | 300 | 3 |

Úvod umíme (68 % po 3 s). Ukládá se hotový recept, ne vysvětlení: aero obsah musí mít tvar receptu do 15 s a divák v něm musí
být ten chytrý, ne ten pomalý. VO2 max je téma pro všechny vytrvalce (běh je na Stravě nejčastější aktivita [29]), takže část
z 300 nových sledujících nejspíš časovkářské kolo nemá (ověřit v záložce Okruh uživatelů).

**Nově nalezené ceny, se kterými nás srovná:** TrainerRoad 21,99 USD měsíčně [31], TrainingPeaks Premium 134,99 USD ročně [32],
Zwift 19,99 USD měsíčně [33]; Best Bike Split má vlastní Aero Analyzer (cena nejasná, asi 119 USD ročně) [34]. Wattmetr měl na
mistrovství Ironmanu 45 % startujících už v roce 2014 [35].

**Otázky do rozhovorů** (u každé odpovědi se ptát „proč?“, dokud nedojdeme ke kořeni): kdy naposledy změnil pozici a proč tehdy;
co koupil, aby jel rychleji, a jak ví, že to pomohlo; jak pozná, že je jeho pozice rychlá; co mu v aero vadí v závodě a proč to
neřeší; kolik by dal za jistotu 5 W; komu by poslal video o aero a co by si o něm ten člověk pomyslel.

## Zdroje

1. [Tri247: IRONMAN a Challenge, účast 2025](https://www.tri247.com/triathlon-news/age-group/ironman-challenge-family-participation-figures-2025)
2. [TribeGroup: The Mind of the Triathlete, shrnutí (2009)](https://g3.wildapricot.org/Resources/Documents/TMOTT_Executive_Summary.pdf)
3. [Bicycle Retailer: Triathlete, studie publika 2018](https://bicycleretailer.com/announcements/2019/03/20/triathlete-magazine-releases-its-2018-audience-study-endurance-sports)
4. [Slowtwitch: data IRONMAN o účasti a překážkách](https://slowtwitch.com/industry/digging-into-ironmans-data-on-participation-and-barriers-to-entry/)
5. [Faulkner a Jobling 2021, úhel kyčle a výkon (IJSPP)](https://irep.ntu.ac.uk/id/eprint/39548)
6. [Cycling Weekly: AI aero fit s AiRO](https://www.cyclingweekly.com/fitness/bike-fit/aero-for-everyone-i-used-an-ai-based-bike-fit-and-saved-dozens-of-watts)
7. [BikeBiz: AiRO má 100 fitterů](https://bikebiz.com/airos-ai-cfd-aerodynamic-fit-platform-reaches-100-global-fitters/)
8. [Bike Forums: bolest krku na triatlonovém kole](https://www.bikeforums.net/general-cycling-discussion/1233705-neck-pain-aero-triathlon-bike.html)
9. [Slowtwitch: ztráta výkonu v aero pozici](https://forum.slowtwitch.com/t/is-it-normal-to-lose-power-when-in-aero-position/768385)
10. [Fintelman 2015, disertace (Birmingham)](https://etheses.bham.ac.uk/id/eprint/6407/1/Fintelman15PhD.pdf)
11. [A2 Wind Tunnel: ceník pro cyklisty](https://a2wt.com/cycling)
12. [AeroCoach: aero testy a bikefit](https://aero-coach.co.uk/services)
13. [ERO Sports: aero testy](https://www.ero-sports.com/aero-testing)
14. [Cycling Weekly: možnosti a ceny aero testů](https://cyclingweekly.com/products/aerodynamic-testing-what-are-your-options-and-how-much-does-it-cost)
15. [road.cc: Body Rocket, cena](https://road.cc/content/tech-news/body-rocket-brings-real-time-drag-measurement-road-bikes-307387)
16. [the5krunner: Body Rocket v likvidaci (2026)](https://the5krunner.com/2026/06/12/body-rocket-liquidation/)
17. [Studie: větrný tunel proti virtual elevation](https://informahealthcare.com/doi/abs/10.1080/17483107.2017.1297857)
18. [University of Canterbury: aerodynamika pozice a vybavení](https://core.ac.uk/download/35468689.pdf)
19. [Cycling Weekly: aero optimalizace, jezdec nebo kolo](https://www.cyclingweekly.com/news/product-news/aero-optimisation-you-or-the-bike-457990)
20. [ThePricer: kolik stojí bikefit](https://www.thepricer.org/how-much-does-a-bike-fit-cost/)
21. [Yellow Jersey: zkušenost s bikefitem](https://yellowjersey.co.uk/the-draft/are-you-sitting-comfortably-the-bike-fit-experience-and-why-you-should-try-it)
22. [TrainingPeaks: na co myslet u bikefitu](https://www.trainingpeaks.com/blog/what-to-take-into-consideration-when-getting-a-bike-fit/)
23. [MyVeloFit](https://www.myvelofit.com/campaign/pmax/)
24. [WattPose v App Store](https://apps.apple.com/ca/app/wattpose/id6761620219)
25. [Průzkum Triathlete 2025: útraty za kolo (shrnutí)](https://triathlon.mx/blogs/triathlon-news/the-future-of-triathlon-bikes-trends-and-insights-from-800-athletes)
26. [Motivace finišerů Ironmanu nad 50 let (2024, 14 lidí)](https://real.mtak.hu/204832/1/Recreation%202024-2-Gerontology.pdf)
27. [Liddell: překážky u pozdních začátečníků Ironmanu (10 lidí)](https://keep.lib.asu.edu/system/files/c7/81924/Liddell_asu_0010E_13076.pdf)
28. [Berger: proč lidé sdílejí (STEPPS)](https://knowledge.wharton.upenn.edu/article/contagious-jonah-berger-on-why-things-catch-on/)
29. [BikeRadar: Strava Year in Sport 2025](https://www.bikeradar.com/news/strava-year-in-sport-2025)
30. [Teorie sebeurčení (Deci a Ryan)](https://selfdeterminationtheory.org/theory/)
31. [TrainerRoad v App Store](https://apps.apple.com/us/app/-/id934224107)
32. [TrainingPeaks: ceník](https://www.trainingpeaks.com/pricing)
33. [Zwift: cena předplatného](https://www.zwift.com/ca/news/33635-how-much-does-zwift-cost-and-whats-included-everything-you-need-to-know)
34. [Best Bike Split: ceník a Aero Analyzer](https://bestbikesplit.com/pricing)
35. [DC Rainmaker: wattmetry na Kona 2014](https://dcrainmaker.com/2014/10/kona-power-analysis.html)
