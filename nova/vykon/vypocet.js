/* Výkon ve 2 pozicích: 2 × 20 min lehkým tempem, v každé pozici jeden interval (pokyn autora 25. 12. 2026). Čistý modul bez DOM.
   Porovnávají se watty na tep. Tep při jízdě sám roste, takže pozice jetá jako druhá vyjde o něco hůř: druhý test se jede v opačném
   pořadí a průměr obou ten růst vyruší. Pravidla platnosti jsou stejná jako v aplikaci (aero.js: pwPlati, pwDuvod).
   Do nové aplikace ho kopíruje nastroje/mereni-do-aplikace.mjs. */
(function (koren) {
  'use strict';
  const SUM = 3; // %, menší rozdíl je šum měření; stejná hranice jako v aplikaci a v podmínkách záruky 5 W
  const DELKA = 20 * 60, USTALENI = 5 * 60; // s; prvních 5 min se tep teprve ustaluje, nepočítají se
  const KONEC = 60; // s; shortcut: rezerva pro rozdíl hodin telefonu a cyklopočítače do 1 min, větší posun by se musel hledat v záznamu
  const SPOJIT = 30 * 864e5; // ms; starší test už může být z jiných pozic, nespojuje se
  const FIT = 631065600; // s od 1. 1. 1970 do začátku času v souborech .fit (31. 12. 1989)
  const prumer = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const lisi = (x, y, o) => Math.min(x, y) < (1 - o) * Math.max(x, y);
  const naTep = (i) => i.w / i.tep;

  /** Platí test? intervaly = [{ poz: 1 | 2, w, tep, kad, np }] v pořadí jízdy, kad a np jen ze souboru. Vrátí důvod, nebo null. */
  function vada([x, y]) {
    if (x.np && y.np && lisi(x.np / x.w, y.np / y.w, 0.02)) return { co: 'kolisani' };
    if (x.kad && y.kad && Math.abs(x.kad - y.kad) > 5) return { co: 'kadence', o: Math.abs(x.kad - y.kad) };
    // Méně wattů s nižším tepem je slabší šlapání, ne horší pozice. Méně wattů se stejným nebo vyšším tepem je skutečná ztráta.
    const [min, max] = x.w < y.w ? [x, y] : [y, x];
    if (min.w < 0.98 * max.w && Math.round(min.tep) < Math.round(max.tep)) return { co: 'slabsi', poz: min.poz, o: (1 - min.w / max.w) * 100 };
    return null;
  }

  /** Výsledek posledního testu, spojený s předchozím, když je ze stejných dvou pozic (mereni) v opačném pořadí a nejvýš
      měsíc starý. testy = [{ datum, mereni, intervaly }] od nejstaršího. rozdil = o kolik % víc wattů na tep dá pozice 2. */
  function porovnej(testy) {
    const T = testy[testy.length - 1], P = testy[testy.length - 2], v = vada(T.intervaly);
    if (v) return { plati: false, vada: v };
    const spojit = !!P && P.mereni === T.mereni && Date.parse(T.datum) - Date.parse(P.datum) < SPOJIT && P.intervaly[0].poz !== T.intervaly[0].poz && !vada(P.intervaly);
    const podil = ({ intervaly }) => { const [a, b] = [1, 2].map((p) => intervaly.find((i) => i.poz === p)); return naTep(b) / naTep(a); };
    const rozdil = (prumer((spojit ? [P, T] : [T]).map(podil)) - 1) * 100;
    const tep = prumer(T.intervaly.map((i) => i.tep)), w1 = naTep(T.intervaly.find((i) => i.poz === 1)) * tep;
    return { plati: true, rozdil, tep, watty: [w1, w1 * (1 + rozdil / 100)], bere: Math.abs(rozdil) > SUM ? Math.sign(rozdil) : 0, testu: spojit ? 2 : 1 };
  }

  /** Průměry obou intervalů ze záznamů souboru .fit podle času, kdy je aplikace odpočítala. zaznam(R, s) a prumerZ(R, klic) jsou z fit.js.
      useky = [{ poz, od, do }] v ms. Vrátí intervaly, nebo { chyba }. */
  function zJizdy(zaznamy, useky, { zaznam, prumerZ }) {
    const I = [];
    for (const u of useky) {
      const od = u.od / 1000 - FIT + USTALENI, po = u.do / 1000 - FIT - KONEC, R = zaznamy.filter((r) => r.t >= od && r.t <= po);
      if (R.length < 2) return { chyba: 'jinaJizda' };
      const { np, cele } = zaznam(R, po - od), w = prumerZ(R, 'pwr'), tep = prumerZ(R, 'hr');
      if (!(cele >= 0.95) || !(w > 0) || !(tep > 0)) return { chyba: 'chybiData' };
      I.push({ poz: u.poz, w, tep, kad: prumerZ(R, 'cad'), np });
    }
    return I;
  }

  /** Lehké watty na začátek: 70 % výkonu, který jezdec udrží v závodě. To je 56 až 70 % prahu, pásmo vytrvalosti je 56 až 75 %. */
  const lehce = (zavod) => (zavod > 0 ? Math.max(50, Math.min(500, Math.round(zavod * 0.7 / 5) * 5)) : 120);

  /** Uložené testy od nejstaršího, jen ty se správným tvarem: jediná poškozená hodnota nesmí shodit obrazovku. */
  const cislo = (x) => Number.isFinite(x) && x > 0;
  const testy = (pwr) => (Array.isArray(pwr?.testy) ? pwr.testy : [])
    .filter((t) => typeof t?.datum === 'string' && Date.parse(t.datum) && Array.isArray(t.intervaly) && t.intervaly.map((i) => i?.poz).sort().join() === '1,2' && t.intervaly.every((i) => cislo(i.w) && cislo(i.tep)))
    .sort((a, b) => Date.parse(a.datum) - Date.parse(b.datum));

  koren.wattifVykon = { SUM, DELKA, USTALENI, FIT, porovnej, zJizdy, lehce, testy };
})(globalThis);
