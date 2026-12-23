/* Jazyky, do kterých jde přeložit celou aplikaci wattCOUNTS (všechen text). Překlad udělá Claude, před zapnutím
   každý jazyk zkontroluje rodilý mluvčí (víc kontroly potřebují jazyky s menším množstvím textů na internetu,
   např. irština, maltština nebo svahilština). Zprava doleva (smer 'rtl'): arabština, hebrejština, perština.
   Seznam použije Více a později i výběr jazyka na úvodní straně, proto je ve vlastním souboru.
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
    { kod: 'is', nazev: 'Íslenska', cesky: 'islandština' },
    { kod: 'et', nazev: 'Eesti', cesky: 'estonština' },
    { kod: 'lv', nazev: 'Latviešu', cesky: 'lotyština' },
    { kod: 'lt', nazev: 'Lietuvių', cesky: 'litevština' },
    { kod: 'hu', nazev: 'Magyar', cesky: 'maďarština' },
    { kod: 'ro', nazev: 'Română', cesky: 'rumunština' },
    { kod: 'sl', nazev: 'Slovenščina', cesky: 'slovinština' },
    { kod: 'hr', nazev: 'Hrvatski', cesky: 'chorvatština' },
    { kod: 'sr-Latn', nazev: 'Srpski', cesky: 'srbština (latinka)' },
    { kod: 'bs', nazev: 'Bosanski', cesky: 'bosenština' },
    { kod: 'sq', nazev: 'Shqip', cesky: 'albánština' },
    { kod: 'mk', nazev: 'Македонски', cesky: 'makedonština' },
    { kod: 'bg', nazev: 'Български', cesky: 'bulharština' },
    { kod: 'uk', nazev: 'Українська', cesky: 'ukrajinština' },
    { kod: 'ru', nazev: 'Русский', cesky: 'ruština' },
    { kod: 'el', nazev: 'Ελληνικά', cesky: 'řečtina' },
    { kod: 'tr', nazev: 'Türkçe', cesky: 'turečtina' },
    { kod: 'ca', nazev: 'Català', cesky: 'katalánština' },
    { kod: 'eu', nazev: 'Euskara', cesky: 'baskičtina' },
    { kod: 'gl', nazev: 'Galego', cesky: 'galicijština' },
    { kod: 'ga', nazev: 'Gaeilge', cesky: 'irština' },
    { kod: 'mt', nazev: 'Malti', cesky: 'maltština' },
    { kod: 'ja', nazev: '日本語', cesky: 'japonština' },
    { kod: 'ko', nazev: '한국어', cesky: 'korejština' },
    { kod: 'zh-Hans', nazev: '简体中文', cesky: 'čínština (zjednodušené znaky)' },
    { kod: 'zh-Hant', nazev: '繁體中文', cesky: 'čínština (tradiční znaky)' },
    { kod: 'id', nazev: 'Bahasa Indonesia', cesky: 'indonéština' },
    { kod: 'ms', nazev: 'Bahasa Melayu', cesky: 'malajština' },
    { kod: 'fil', nazev: 'Filipino', cesky: 'filipínština' },
    { kod: 'vi', nazev: 'Tiếng Việt', cesky: 'vietnamština' },
    { kod: 'th', nazev: 'ไทย', cesky: 'thajština' },
    { kod: 'hi', nazev: 'हिन्दी', cesky: 'hindština' },
    { kod: 'bn', nazev: 'বাংলা', cesky: 'bengálština' },
    { kod: 'ar', nazev: 'العربية', cesky: 'arabština', smer: 'rtl' },
    { kod: 'he', nazev: 'עברית', cesky: 'hebrejština', smer: 'rtl' },
    { kod: 'fa', nazev: 'فارسی', cesky: 'perština', smer: 'rtl' },
    { kod: 'sw', nazev: 'Kiswahili', cesky: 'svahilština' },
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

  // Hledání bez ohledu na velikost písmen a diakritiku: začátek slova v původním nebo českém názvu, nebo značka
  // („cin“ najde čínštinu, ne němčinu; „por“ obě portugalštiny; „en“ English)
  const bezDiakritiky = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(); // \p{M} = znaménka nad písmeny
  const slova = (s) => bezDiakritiky(s).split(/[\s()]+/).filter(Boolean);
  const sedi = (j, dotaz) => {
    const q = bezDiakritiky(dotaz);
    if (!q) return true;
    if (bezDiakritiky(j.kod).startsWith(q)) return true;
    return [j.nazev, j.cesky].some((x) => slova(x).some((w) => w.startsWith(q)) || bezDiakritiky(x).startsWith(q));
  };

  // Řazení podle původního názvu, jak to dělají telefony: každý pozná svůj jazyk tak, jak ho sám píše
  const serazene = () => JAZYKY.slice().sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs'));

  koren.wattifJazyky = { JAZYKY, najdi, sedi, serazene, bezDiakritiky };
})(typeof globalThis !== 'undefined' ? globalThis : this);
