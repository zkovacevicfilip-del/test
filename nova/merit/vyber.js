/* Z měření a z toho, co jezdci nesedí, vybere jednu změnu na kole: tu, kterou pozice potřebuje nejdřív. Čísla jsou ve
   stupních, zaokrouhlená na celé. Nejdřív výška sedla podle kolena, pak potíž jezdce, pak zbytek úhlů.
   Zdroje pásem (ověřeno 23. 12. 2026, odkazy a co zdroje neříkají v ZADANI.md):
   - koleno dole 145 až 155°: Husband a kol. 2024 (přehled studií, za jízdy ohnutí 25 až 35°), stejné pásmo má aplikace (pos.js),
   - rameno 80 až 90°: Slowtwitch F.I.S.T. 80 až 85° a nad 90° je jezdec natažený, BikeFit 90°,
   - kyčel 95 až 105° (střed klik, kyčel, rameno, nezáleží na poloze pedálu): Slowtwitch F.I.S.T., BikeFit kolem 100°,
   - předloktí vodorovně nebo nahoru: Cyclingnews a BikeRadar, horní hranici zdroje nemají stejnou, proto tu není,
   - lokty nejvýš na šířku boků: Cyclingnews.
   Pořadí je podle Slowtwitch: výška sedla, délka kokpitu, kyčel. Kyčel i rameno mimo najednou spraví sedlo dopředu.
   Potíž → změna je jen tam, kde ji říká zdroj (tabulka v ZADANI.md). Text jezdce se čte v zařízení podle slov.
   Když úhly sedí a nic nebolí, přijde jedna změna kvůli odporu vzduchu (AERO, zdroje v databaze/aero/pravidla.json).
   Čistý modul bez stránky: používá ho app.js a test (tests/mereni.test.mjs). */
(function (koren) {
  'use strict';
  const P = koren.wattifPrevod;
  const PASMA = { koleno: [145, 155], rameno: [80, 90], kycel: [95, 105] };

  // Jen předloktí se měří proti vodorovné, takže se do něj sečte, o kolik telefon stojí nakřivo (ostatní úhly to nezmění).
  // shortcut: odhad, jak rovně jde telefon postavit od oka, upřesnit podle skutečných měření testerů
  const NAKRIVO = 3;

  /** Úhly z bodů z boku: kotnik (pedál dole), koleno, kycel, rameno, loket, zapesti a stred klik. Osa y míří dolů. */
  function uhly(b) {
    return {
      koleno: P.uhel(b.kycel, b.koleno, b.kotnik),
      kycel: P.uhel(b.stred, b.kycel, b.rameno),
      rameno: P.uhel(b.kycel, b.rameno, b.loket),
      predlokti: Math.atan2(b.loket.y - b.zapesti.y, Math.abs(b.zapesti.x - b.loket.x)) * 180 / Math.PI,
    };
  }

  // Krk, ramena, záda i ruce bolí i z natažení: když je jezdec natažený (rameno nad pásmem), první je zkrácení podle kamery
  const neniNatazeny = (u) => !(u.rameno > PASMA.rameno[1]);
  /** Co jezdci nesedí. Pořadí = co se řeší dřív (sedlo, opěrky, kufry). kdyz = podmínka z úhlů, neznámý úhel nevadí. */
  const POTIZE = [
    { id: 'koleno-vpredu', nazev: 'Koleno vpředu', proc: 'Kvůli kolenu vpředu', zmena: 'sedlo-nahoru', kdyz: (u) => !(u.koleno >= 150) },
    { id: 'koleno-vzadu', nazev: 'Koleno vzadu', proc: 'Kvůli kolenu vzadu', zmena: 'sedlo-dolu', kdyz: (u) => !(u.koleno <= 150) },
    { id: 'klouzani', nazev: 'Kloužu dopředu', proc: 'Protože kloužeš dopředu', zmena: 'spicka-nahoru' },
    { id: 'rozkrok', nazev: 'Rozkrok', proc: 'Kvůli tlaku v rozkroku', zmena: 'spicka-dolu' },
    { id: 'ruce', nazev: 'Ruce', proc: 'Kvůli rukám', zmena: 'sedlo-dozadu', kdyz: neniNatazeny },
    { id: 'predlokti', nazev: 'Předloktí', proc: 'Kvůli předloktí', zmena: 'operky-od-sebe' },
    { id: 'krk', nazev: 'Krk', proc: 'Kvůli krku', zmena: 'operky-nahoru', kdyz: neniNatazeny },
    { id: 'zada', nazev: 'Záda', proc: 'Kvůli zádům', zmena: 'operky-nahoru', kdyz: neniNatazeny },
    { id: 'ramena', nazev: 'Ramena', proc: 'Kvůli ramenům', zmena: 'operky-dozadu', kdyz: (u) => !(u.rameno <= PASMA.rameno[0] + 1) },
    { id: 'chodidla', nazev: 'Chodidla', proc: 'Kvůli chodidlům', zmena: 'kufry-dozadu' },
    { id: 'lytka', nazev: 'Lýtka', proc: 'Kvůli lýtkům', zmena: 'kufry-dozadu' },
  ];
  // Slova bez háčků a čárek → místo. Víc míst = nejde poznat, které, a obrazovka se zeptá.
  // Čte se po částech věty: co je v pohodě („super, ale…“, „krk nebolí“), se zahodí a zbytek platí.
  // shortcut: jen česky a běžná spojení, vyměnit, až ukážou skutečné odpovědi testerů, co lidé píšou
  const CASTI = /[,.;!?\n]|\b(?:ale|jen|jenom|akorat)\b/;
  const V_POHODE = /^\s*(nic|nevim|vse|super)|\bne(bol|tlac|brn|pal|klouz|vad|mam)|\bpoho|\bok\b|v poradku|\b(dobr|fajn|parad|skvel|vyborn)|\bbez (prob|poti)/;
  const NENI_V_POHODE = /\bneni\b|\bkrome\b|\bnic moc\b|\b(bol|tlac|brn)/;
  const VZADU = '(vzadu|zezadu|zadni)', VPREDU = '(vpredu|zepredu|predni)';
  const SLOVA = [
    [`podkolen|pod kolen|kolen.*${VZADU}|${VZADU}.*kolen`, 'koleno-vzadu'], [`kolen.*${VPREDU}|${VPREDU}.*kolen|cesk`, 'koleno-vpredu'], ['kolen', 'koleno-vpredu', 'koleno-vzadu'],
    ['klouz|sjizdim|ujizdim', 'klouzani'], ['^(?!.*\\b(vysok|vys|niz)).*sedl|rozkrok|genital|prirozen', 'rozkrok'],
    ['predlokt|lokt|loket|malic', 'predlokti'], ['\\bru[ck]|dlan|zapest', 'ruce'], ['\\bkrk|\\bsij', 'krk'], ['ramen|triceps', 'ramena'], ['\\bzad(a|ech|y)\\b|\\bbed[er]|\\bkriz', 'zada'],
    ['chodid|\\bnart|\\bprst.*\\bno[hz]|\\bno[hz].*\\bprst', 'chodidla'], ['lytk|achil', 'lytka'], ['\\bprst', 'ruce', 'chodidla'], ['\\bno[hz]', 'chodidla', 'lytka', 'koleno-vpredu', 'koleno-vzadu'],
  ].map(([r, ...mista]) => [new RegExp(r), mista]);
  /** Z textu jezdce: { mista: co je jasné, nejasne: z čeho má vybrat (id z POTIZE), brneni: píše o necitlivosti }.
      Text, kterému nerozumí, dá na výběr všechno. „Nic“ a podobně není potíž. */
  function rozpoznej(text) {
    const vse = String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const brneni = /\bbrn|\bnecit|mraven/.test(vse);
    const t = vse.split(CASTI).filter((c) => !V_POHODE.test(c) || NENI_V_POHODE.test(c)).join(' ');
    if (!/[a-z]{3}/.test(t)) return { mista: [], nejasne: [], brneni };
    const nalezene = SLOVA.filter(([r]) => r.test(t)).map(([, m]) => m);
    const mista = [...new Set(nalezene.filter((m) => m.length === 1).flat())];
    const nejasne = [...new Set(nalezene.filter((m) => m.length > 1 && !m.some((x) => mista.includes(x))).flat())];
    return { mista, nejasne: nalezene.length ? nejasne : POTIZE.map((p) => p.id), brneni };
  }

  /** Kamera a potíže dohromady. Výška sedla má přednost, ostatní změny se od ní odvíjejí. */
  function dohromady(kamera, potize, u) {
    if (kamera?.co === 'koleno') return kamera;
    const p = POTIZE.find((x) => potize.includes(x.id) && (!x.kdyz || x.kdyz(u)));
    return p ? { zmena: p.zmena, potiz: p.id } : kamera;
  }

  // Změny kvůli odporu vzduchu v pořadí z databaze/aero/README.md: natáhnout, otevřít kyčel, teprve potom níž.
  // Rameno jen do 87°: díra v opěrce přidá 1,5°, opěrky o 20 mm níž další 1° a nad 90° je jezdec natažený.
  // Sedlo dopředu samo odpor nezmenší, jen dovolí jít níž.
  // shortcut: hranice 87° a 100° a komfort aspoň 6 jsou náš návrh, upřesnit podle měření testerů
  const AERO = [
    { zmena: 'operky-dopredu', co: 'rameno', kdyz: (u) => u.rameno <= 87 },
    { zmena: 'sedlo-dopredu', co: 'kycel', kdyz: (u) => u.kycel < 100 },
    { zmena: 'operky-dolu', co: 'kycel', kdyz: (u) => u.kycel >= 100 },
  ];
  const POHODLNE = 6;

  /** Z boku: { zmena: id ze zmeny.js, co: který úhel ji vyvolal, nebo potiz: co jezdci nesedí }, nebo null, když není co měnit.
      Když všechno sedí a komfort je dobrý, je to změna kvůli vzduchu (aero: true). vynech = změny, které už dřív nepomohly. */
  function zBoku(u, potize = [], komfort = 0, vynech = []) {
    const z = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, Math.round(v)])), nalez = dohromady(kameraZBoku(u), potize, z);
    if (nalez || potize.length || komfort < POHODLNE) return nalez;
    const a = AERO.find((x) => x.kdyz(z) && !vynech.includes(x.zmena));
    return a ? { zmena: a.zmena, co: a.co, aero: true } : null;
  }
  function kameraZBoku(u) {
    const strana = (co) => { const x = Math.round(u[co]), [od, po] = PASMA[co]; return x < od ? -1 : x > po ? 1 : 0; };
    const koleno = strana('koleno'), rameno = strana('rameno'), kycel = strana('kycel');
    if (koleno) return { zmena: koleno < 0 ? 'sedlo-nahoru' : 'sedlo-dolu', co: 'koleno' };
    if (rameno > 0 && kycel < 0) return { zmena: 'sedlo-dopredu', co: 'kycel' };
    if (rameno) return { zmena: rameno < 0 ? 'operky-dopredu' : 'operky-dozadu', co: 'rameno' };
    if (kycel) return { zmena: kycel < 0 ? 'operky-nahoru' : 'operky-dolu', co: 'kycel' };
    if (Math.round(u.predlokti) < -NAKRIVO) return { zmena: 'nastavce-nahoru', co: 'predlokti' };
    return null;
  }

  /** Zepředu: šířka loktů a boků ve stejných jednotkách, úhly odtud nejsou vidět. */
  const zepredu = ({ lokty, boky }, potize = []) => dohromady(lokty > boky ? { zmena: 'operky-k-sobe', co: 'lokty' } : null, potize, {});

  koren.wattifVyber = { PASMA, POTIZE, uhly, rozpoznej, zBoku, zepredu };
})(typeof globalThis !== 'undefined' ? globalThis : this);
