/* CdA z jízdy ve 2 pozicích: 8 kol v pořadí 2, 4 a 2. Čistý modul bez DOM, potřebuje ../kalkulacka/vypocet.js a tTest
   z ../vysledky/. Pozice z 1. a 3. části je jednou před a jednou po druhé, takže se postupná změna větru vyruší.
   CdA každého kola počítá v aplikaci virtuální výška (/jizda.js). Do aplikace ho kopíruje nastroje/mereni-do-aplikace.mjs. */
(function (koren) {
  'use strict';
  const { jizda, parametry } = koren.wattifVypocet, { tTest } = koren.wattifVysledky;
  const BLOKY = [2, 4, 2]; // kol v jednotlivých částech
  const ROZPTYL = 3; // %, víc se kola stejné pozice liší až s větrem od 1 m/s (zkouška nanečisto v ZADANI.md)
  function souhrn(a) {
    const n = a.length, prumer = a.reduce((x, y) => x + y, 0) / n;
    return { n, prumer, sd: n > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - prumer) ** 2, 0) / (n - 1)) : null };
  }

  /** kola = [{ poz: 1 | 2, cda }] v pořadí jízdy, v každé pozici aspoň 2. Časy v sekundách, rozsah od a do z 95% nejistoty CdA. */
  function porovnej(kola, jezdec) {
    const p = parametry(jezdec), cas = (cda) => jizda(p, cda).cas;
    const pozice = [1, 2].map((i) => souhrn(kola.filter((k) => k.poz === i).map((k) => k.cda))), cda = pozice.map((x) => x.prumer);
    const { d, pul, prukazne } = tTest(pozice[1], pozice[0]); // d < 0: pozice 2 má menší odpor
    const odchylky = kola.map((k) => (k.cda / cda[k.poz - 1] - 1) ** 2), rozptyl = 100 * Math.sqrt(odchylky.reduce((x, y) => x + y, 0) / (kola.length - 2));
    const [od, po] = [d - pul, d + pul].map((o) => Math.abs(cas(cda[0]) - cas(cda[0] + o))).sort((x, y) => x - y);
    return { pozice, cda, prukazne, rozptyl, nejvys: 100 * (Math.abs(d) + pul) / cda[0], lepsi: d < 0 ? 2 : 1, foukalo: !prukazne && rozptyl > ROZPTYL,
      usetreno: Math.abs(cas(cda[0]) - cas(cda[1])), od, do: po };
  }

  // ---------- Kola ze záznamu .fit, bez mačkání Lap ----------
  const FIT = 631065600; // s od 1. 1. 1970 do začátku času v souborech .fit (31. 12. 1989)
  const HODINY = 60; // s; shortcut: hodiny telefonu a cyklopočítače se liší nejvýš o minutu, větší posun by se musel hledat v záznamu
  const STANI = 20, BLIZKO = 40; // s stání mezi částmi, m od začátku kola
  const KLICE = ['pwr', 'spd', 'alt', 'lat'];
  const metry = (a, b) => [(b.lon - a.lon) * 111320 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * 110540];
  const daleko = (a, b) => Math.hypot(...metry(a, b));

  /** Souvislá jízda bez stání a bez výpadku záznamu. */
  function useky(R) {
    const U = [];
    let u = null, jel = -Infinity;
    for (const r of R) {
      if (r.spd < 1) continue;
      if (!u || r.t - jel > STANI) U.push(u = []);
      u.push(r); jel = r.t;
    }
    return U;
  }
  /** Kola od místa S = [úsek, záznam]: návrat do 40 m stejným směrem. Kolo přerušené stáním se nepočítá. */
  function odMista(U, [b, i]) {
    const S = U[b][i], smer = (V, k) => metry(V[Math.max(0, k - 5)], V[Math.min(V.length - 1, k + 5)]), kam = metry(S, U[b][Math.min(U[b].length - 1, i + 10)]);
    const kola = [];
    for (let u = b; u < U.length; u++) {
      const V = U[u];
      let od = u === b ? i : -1, draha = 0;
      for (let k = Math.max(od, 0) + 1; k < V.length; k++) {
        draha += V[k].spd * (V[k].t - V[k - 1].t);
        const d = daleko(S, V[k]), konec = k === V.length - 1, [x, y] = smer(V, k);
        // Na konci části se brzdí před čarou i za ní, tam stačí být blízko vzhledem k délce kola
        if (d > (konec ? Math.max(BLIZKO, draha / 10) : BLIZKO) || (!konec && daleko(S, V[k + 1]) < d) || x * kam[0] + y * kam[1] <= 0 || (od >= 0 && draha < 300)) continue;
        if (od >= 0) {
          let po = k;
          while (V[po].pwr < 20) po--; // brzdění na konci části
          kola.push(V.slice(od, po + 1));
        }
        od = k; draha = 0;
      }
    }
    return kola;
  }
  /** Najde kola a k nim pozice. zaznamy z /fit.js, casti = [{ poz, od, do }] v ms podle klepnutí v aplikaci.
      Vrátí { kola: [{ poz, recs }] } v pořadí jízdy, nebo { chyba: jinaJizda | chybi (co) | mezery | malo (poz) }. */
  function najdiKola(zaznamy, casti) {
    const kola = [], vse = [];
    for (const c of casti) {
      const od = c.od / 1000 - FIT, po = c.do / 1000 - FIT;
      const R = zaznamy.filter((r) => r.t >= od - HODINY && r.t <= po + HODINY);
      vse.push(...R);
      // Příjezd na okruh a dojezd domů mají střed mimo část
      const U = useky(R.filter((r) => KLICE.every((k) => r[k] != null))).filter((u) => u.length > 1 && (u[0].t + u.at(-1).t) / 2 > od && (u[0].t + u.at(-1).t) / 2 < po);
      // Kdo na okruh teprve dojíždí, začíná kolo jinde, než kde klepl: vyhrává místo, ze kterého vyjde nejvíc kol
      const mista = U.flatMap((u, b) => u.flatMap((r, i) => (i % STANI ? [] : [[b, i]])));
      const nej = mista.map((m) => odMista(U, m)).reduce((x, y) => (y.length > x.length ? y : x), []);
      kola.push(...nej.map((recs) => ({ poz: c.poz, recs })));
    }
    if (vse.length < 60) return { chyba: 'jinaJizda' };
    const co = KLICE.filter((k) => vse.filter((r) => r[k] != null).length < 0.8 * vse.length);
    if (co.length) return { chyba: 'chybi', co };
    // Výpočet potřebuje záznam každou sekundu, úsporný zápis cyklopočítače nestačí
    const jizdy = useky(vse);
    if (jizdy.reduce((s, u) => s + u.length, 0) < 0.8 * jizdy.reduce((s, u) => s + u.at(-1).t - u[0].t, 0)) return { chyba: 'mezery' };
    const poz = [1, 2].find((p) => kola.filter((k) => k.poz === p).length < 2);
    return poz ? { chyba: 'malo', poz } : { kola };
  }

  koren.wattifCda = { BLOKY, ROZPTYL, porovnej, najdiKola };
})(globalThis);
