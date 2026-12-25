/* Jazyky aplikace wattCOUNTS: každý má úplný slovník v ../texty/<kod>.js, jiné se nenabízejí (hlídá tests/jazyky.js).
   Překlady udělal Claude, rodilý mluvčí je nekontroloval. Přidat jazyk = slovník se všemi klíči a řádek tady.
   Zprava doleva (smer 'rtl'): arabština, hebrejština, perština. Seznam používá Více i registrace.
   nazev = jak se jazyk jmenuje sám (endonym), cesky = český název, kod = jazyková značka BCP 47. */
(function (koren) {
  'use strict';
  const JAZYKY = [
    { kod: 'cs', nazev: 'Čeština', cesky: 'čeština' },
    { kod: 'en', nazev: 'English', cesky: 'angličtina' },
    { kod: 'sk', nazev: 'Slovenčina', cesky: 'slovenština' },
    { kod: 'de', nazev: 'Deutsch', cesky: 'němčina' },
    { kod: 'pl', nazev: 'Polski', cesky: 'polština' },
    { kod: 'fr', nazev: 'Français', cesky: 'francouzština' },
    { kod: 'es', nazev: 'Español', cesky: 'španělština' },
    { kod: 'it', nazev: 'Italiano', cesky: 'italština' },
    { kod: 'pt-PT', nazev: 'Português (Portugal)', cesky: 'portugalština (Portugalsko)' },
    { kod: 'pt-BR', nazev: 'Português (Brasil)', cesky: 'portugalština (Brazílie)' },
    { kod: 'nl', nazev: 'Nederlands', cesky: 'nizozemština' },
    { kod: 'da', nazev: 'Dansk', cesky: 'dánština' },
    { kod: 'sv', nazev: 'Svenska', cesky: 'švédština' },
    { kod: 'nb', nazev: 'Norsk bokmål', cesky: 'norština (bokmål)' },
    { kod: 'fi', nazev: 'Suomi', cesky: 'finština' },
    { kod: 'hu', nazev: 'Magyar', cesky: 'maďarština' },
    { kod: 'ro', nazev: 'Română', cesky: 'rumunština' },
    { kod: 'sl', nazev: 'Slovenščina', cesky: 'slovinština' },
    { kod: 'hr', nazev: 'Hrvatski', cesky: 'chorvatština' },
  ];

  // Jazyk telefonu (navigator.languages) → jazyk ze seznamu: přesná značka, jinak podle základu (en-US → en)
  const ZAKLAD = { pt: 'pt-PT', zh: 'zh-Hans', 'zh-CN': 'zh-Hans', 'zh-SG': 'zh-Hans', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-MO': 'zh-Hant', sr: 'sr-Latn', no: 'nb', nn: 'nb', tl: 'fil' };
  function najdi(znacka) {
    if (!znacka) return null;
    const presne = JAZYKY.find((j) => j.kod.toLowerCase() === String(znacka).toLowerCase());
    if (presne) return presne;
    const kod = ZAKLAD[znacka] || ZAKLAD[String(znacka).split('-')[0]] || String(znacka).split('-')[0];
    return JAZYKY.find((j) => j.kod === kod) || null;
  }

  /** Jak se jazyk jmenuje v jiném jazyce: jmenoV('de', 'cs') je němčina. */
  function jmenoV(kod, jazyk) {
    if (jazyk === 'cs') return najdi(kod).cesky;
    try { return new Intl.DisplayNames([jazyk], { type: 'language' }).of(kod) || ''; } catch (e) { return ''; }
  }

  // Hledání bez ohledu na velikost písmen a diakritiku: začátek slova v původním, českém nebo anglickém názvu, nebo značka
  // („cin“ najde čínštinu, ne němčinu; „por“ obě portugalštiny; „en“ English)
  const bezDiakritiky = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(); // \p{M} = znaménka nad písmeny
  const slova = (s) => bezDiakritiky(s).split(/[\s()]+/).filter(Boolean);
  const sedi = (j, dotaz) => {
    const q = bezDiakritiky(dotaz);
    if (!q) return true;
    if (bezDiakritiky(j.kod).startsWith(q)) return true;
    return [j.nazev, j.cesky, jmenoV(j.kod, 'en'), jmenoV(j.kod, document.documentElement.lang)].some((x) => slova(x).some((w) => w.startsWith(q)) || bezDiakritiky(x).startsWith(q));
  };

  // Řazení podle původního názvu, jak to dělají telefony: každý pozná svůj jazyk tak, jak ho sám píše
  const serazene = () => JAZYKY.slice().sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs'));

  koren.wattifJazyky = { JAZYKY, najdi, sedi, serazene, jmenoV };
})(typeof globalThis !== 'undefined' ? globalThis : this);
