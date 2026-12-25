/* Výsledky nové aplikace wattCOUNTS (krok B3): z uložených měření současné aplikace (localStorage) sestaví, co jezdec ví.
   Čistý modul bez DOM, potřebuje ../kalkulacka/vypocet.js. Výpočty jsou stejné jako v aplikaci: t-test se společným
   rozptylem (aero.js, tTest; tady ze souhrnu kol, který pozice ukládá: CdA, rozptyl kol, počet kol), odhad CdA z čelní
   plochy (aero.js, Čelní plocha), rezerva mobility s limitem 85 % (pos.js), čas na kole stejnou fyzikou jako Kalkulačka.
   Názvy pozic a variant zadává jezdec (i ze zálohy), proto se tu převádějí na bezpečný text pro HTML. */
(function (koren) {
  'use strict';
  const V = koren.wattifVypocet;
  const { t } = koren.wattifJazyk;
  const LIMIT = 0.85; // pozice smí využít nejvýš 85 % rozsahu (pos.js)
  const PORADI = ['pozice', 'plocha', 'vykon', 'jizda'];

  const cislo = (x) => typeof x === 'number' && Number.isFinite(x);
  // Den podle hodin v telefonu: uložený čas je světový, po půlnoci by jinak platil včerejšek ('sv' píše RRRR-MM-DD)
  const den = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? (s.length > 10 && Date.parse(s) ? new Date(s).toLocaleDateString('sv') : s.slice(0, 10)) : null);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Statistika (jako aero.js) ----------
  const tq = (df) => {
    const T = [[1, 12.71], [2, 4.30], [3, 3.18], [4, 2.78], [5, 2.57], [6, 2.45], [7, 2.36], [8, 2.31], [9, 2.26], [10, 2.23], [12, 2.18], [15, 2.13], [20, 2.09], [30, 2.04], [60, 2.00]];
    for (const [d, x] of T) if (df <= d) return x;
    return 1.96;
  };
  // Rozdíl CdA a − b s 95% nejistotou (t-test se společným rozptylem jako tTest v aero.js), ze souhrnu kol {n, prumer, sd}
  function tTest(a, b) {
    if (!a || !b || a.n < 2 || b.n < 2 || !cislo(a.sd) || !cislo(b.sd)) return null;
    const df = a.n + b.n - 2, sp = Math.sqrt(((a.n - 1) * a.sd * a.sd + (b.n - 1) * b.sd * b.sd) / df);
    const d = a.prumer - b.prumer, pul = tq(df) * sp * Math.sqrt(1 / a.n + 1 / b.n);
    let potreba = Infinity;
    for (let n = 2; n <= 30; n++) if (tq(2 * n - 2) * sp * Math.sqrt(2 / n) < Math.abs(d)) { potreba = n; break; }
    return { d, pul, prukazne: Math.abs(d) > pul, potreba };
  }
  // 95% nejistota CdA jedné pozice z rozptylu kol
  const pulPrumeru = (j) => (j.n > 1 && cislo(j.sd) ? tq(j.n - 1) * j.sd / Math.sqrt(j.n) : null);

  // Odhad CdA z čelní plochy (aero.js): 1 měření přímá úměra, od 2 přímka CdA = a + b × plocha,
  // od 3 s nejistotou. Mimo změřený rozsah (o víc než 10 % rozpětí) je odhad jen orientační.
  function odhadZPlochy(zmerene, m2) {
    if (!zmerene.length) return null;
    if (zmerene.length === 1) return { cda: zmerene[0].cda / zmerene[0].m2 * m2, pul: null, mimo: true, z: 1 };
    const n = zmerene.length;
    const mx = zmerene.reduce((s, p) => s + p.m2, 0) / n, my = zmerene.reduce((s, p) => s + p.cda, 0) / n;
    const Sxx = zmerene.reduce((s, p) => s + (p.m2 - mx) ** 2, 0), Sxy = zmerene.reduce((s, p) => s + (p.m2 - mx) * (p.cda - my), 0);
    if (!(Sxx > 0)) return { cda: my / mx * m2, pul: null, mimo: m2 !== mx, z: n }; // všechny plochy stejné: přímá úměra
    const b = Sxy / Sxx, a = my - b * mx;
    const lo = Math.min(...zmerene.map((p) => p.m2)), hi = Math.max(...zmerene.map((p) => p.m2));
    let pul = null;
    if (n >= 3) {
      const s = Math.sqrt(zmerene.reduce((x, p) => x + (p.cda - a - b * p.m2) ** 2, 0) / (n - 2));
      pul = tq(n - 2) * s * Math.sqrt(1 + 1 / n + (m2 - mx) ** 2 / Sxx);
    }
    return { cda: a + b * m2, pul, mimo: m2 < lo - 0.1 * (hi - lo) || m2 > hi + 0.1 * (hi - lo), z: n };
  }

  // ---------- Mobilita (pos.js) ----------
  // Kyčel: test m1 je nejmenší úhel trup–stehno; limit úhlu kyčle v pozici = 180 − 85 % rozsahu, využití = (180 − úhel) / rozsah
  function mobilitaKycle(uhel, max) {
    const rozsah = 180 - max, limit = 180 - LIMIT * rozsah;
    return { limit, rezerva: cislo(uhel) ? uhel - limit : null, vyuziti: cislo(uhel) ? (180 - uhel) / rozsah : null };
  }
  // Rameno: test m2 je největší zvednutí paže; limit v pozici = 85 % maxima
  function mobilitaRamene(uhel, max) {
    const limit = LIMIT * max;
    return { limit, rezerva: cislo(uhel) ? limit - uhel : null, vyuziti: cislo(uhel) ? uhel / max : null };
  }

  // ---------- Uložená pozice (aero.pos.v1, history.js) → co o ní víme ----------
  const UHLY = { trup: 'trunk', loket: 'elbow', rameno: 'arm', kycel: 'hip', koleno: 'knee' };
  const strana = (r, s, k) => { const x = r.side && r.side[s] && r.side[s][k]; return x && cislo(x.mean) ? x.mean : null; };
  const prumer = (a) => { const v = a.filter(cislo); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
  // Pro mobilitu jako pos.js: z videa nejvíc zavřená kyčel a nejvíc zvednutá paže, z fotky jediná hodnota
  function krajni(r, k, pole, fn) {
    const v = ['left', 'right'].map((s) => { const x = r.side && r.side[s]; if (!x || !x[k]) return null; return x.n > 1 ? x[k][pole] : x[k].mean; }).filter(cislo);
    return v.length ? fn(...v) : null;
  }
  function uhly(r) {
    const u = { datum: den(r.date), video: Array.isArray(r.views) && r.views.some((v) => v && v.video && !/^m\d$/.test(v.view)) };
    for (const [k, en] of Object.entries(UHLY)) { u[k] = [strana(r, 'left', en), strana(r, 'right', en)]; u[k + 'P'] = prumer(u[k]); }
    const e = r.front && r.front.elbW;
    u.lokty = e && cislo(e.mean) ? e.mean : null;
    u.kycelMin = krajni(r, 'hip', 'min', Math.min);
    u.ramenoMax = krajni(r, 'arm', 'max', Math.max);
    return Object.keys(UHLY).some((k) => cislo(u[k + 'P'])) || cislo(u.lokty) ? u : null;
  }
  /** Rada na příště z Měřit { zmena: id z ../merit/zmeny.js, mm } slovy, neznámá změna nic. */
  function priste(x) {
    const klic = `n.${x && x.zmena}`, co = t(klic, { mm: `${x && cislo(x.mm) ? x.mm : ''}\u00a0mm` });
    return co === klic ? '' : esc(t('e.priste', { co }));
  }
  function pozice(r, i) {
    // Název z Měřit, který jezdec nezměnil, se skládá znovu v jazyce aplikace
    const mr = r.merit && typeof r.merit === 'object' ? r.merit : null;
    const zMeritu = mr && mr.nazev && mr.nazev === r.name ? koren.wattifNazevPozice(mr.zmena) : '';
    const p = { id: 'p' + i, nazev: esc(zMeritu || String(r.name || '').trim() || t('v.pozice')), datum: den(r.date) };
    const u = uhly(r);
    if (u) p.uhly = u;
    if (r.area && cislo(r.area.m2) && r.area.m2 > 0) p.plocha = { m2: r.area.m2 }; // plocha nemá vlastní datum, patří ke dni uložení pozice
    const c = r.cda;
    if (c && cislo(c.value) && c.value > 0) {
      if (c.source === 'jízda') {
        p.jizda = { datum: den(c.date) || p.datum, prumer: c.value, sd: cislo(c.sd) ? c.sd : null, n: cislo(c.laps) ? c.laps : 1 };
        p.jizda.pul = pulPrumeru(p.jizda);
      } else p.cdaJinak = { hodnota: c.value, zdroj: t(c.source === 'plocha' ? 'v.zPlochy' : 'v.rucne') };
    }
    const m = r.mobility || {};
    // Z obrazovky Měřit (../merit/): komfort, úhly z boku { koleno, rameno, kycel, predlokti }, nebo čelní plocha proti pozici 1 téhož měření
    if (mr) p.merit = { komfort: mr.komfort, uhly: mr.uhly || null, plocha: mr.plocha, priste: priste(mr.priste) };
    if (cislo(m.m1) || cislo(m.m2)) p.mob = { kycel: cislo(m.m1) && m.m1 < 180 ? m.m1 : null, rameno: cislo(m.m2) && m.m2 > 0 ? m.m2 : null };
    return p;
  }

  // ---------- Všechna uložená měření → co jezdec ví ----------
  // ulozene: aero.pos.v1, aero: aero.v1, kalk: hodnoty Kalkulačky (výkon, závod, hmotnost …) pro čas na kole
  function data(ulozene, aero, kalk) {
    aero = aero && typeof aero === 'object' ? aero : {};
    const casNaKole = (cda) => V.jizda(V.parametry(Object.assign({}, kalk, { cda }))).cas;
    const P = (Array.isArray(ulozene) ? ulozene : []).filter((r) => r && typeof r === 'object' && den(r.date))
      .sort((a, b) => String(a.date).localeCompare(String(b.date))).map(pozice)
      .filter((p) => p.uhly || p.plocha || p.jizda || p.cdaJinak || p.mob);

    const zmerene = P.filter((p) => p.jizda && p.plocha).map((p) => ({ m2: p.plocha.m2, cda: p.jizda.prumer }));
    for (const p of P) {
      if (p.jizda) p.cda = { hodnota: p.jizda.prumer, typ: 'jizda' };
      else if (p.plocha) {
        const o = odhadZPlochy(zmerene, p.plocha.m2);
        if (o) p.cda = { hodnota: o.cda, typ: 'odhad', pul: o.pul, mimo: o.mimo, z: o.z };
      }
      if (p.cda) p.cas = casNaKole(p.cda.hodnota);
    }
    // Výchozí je nejstarší pozice s CdA z jízdy, nejlepší ta s nejnižším CdA z jízdy
    const sJizdou = P.filter((p) => p.jizda);
    const vychozi = sJizdou[0] || null;
    const nejlepsi = sJizdou.length ? sJizdou.reduce((a, b) => (b.jizda.prumer < a.jizda.prumer ? b : a)) : null;
    const refPlocha = P.find((p) => p.plocha) || null;

    // Mobilita z posledního měření, které ji má (pos.js ji ukládá spolu s úhly téže pozice)
    const mp = P.filter((p) => p.mob).pop();
    const mobilita = mp ? {
      datum: mp.datum, pozice: mp, kycelMax: mp.mob.kycel, ramenoMax: mp.mob.rameno, video: !!(mp.uhly && mp.uhly.video),
      kycel: mp.mob.kycel != null ? mobilitaKycle(mp.uhly ? mp.uhly.kycelMin : null, mp.mob.kycel) : null,
      rameno: mp.mob.rameno != null ? mobilitaRamene(mp.uhly ? mp.uhly.ramenoMax : null, mp.mob.rameno) : null,
    } : null;

    // Test výkonu a varianty čelní plochy (aero.v1)
    const pwr = aero.pwr || {};
    // Každý test se hodnotí i s předchozím (opačné pořadí se spojí). Test ze současné aplikace má jen datum.
    const testy = koren.wattifVykon.testy(pwr);
    const vykon = testy.length ? testy.map((x, i) => ({ datum: den(x.datum), vysledek: koren.wattifVykon.porovnej(testy.slice(0, i + 1)) })).filter((x) => x.vysledek.plati)
      : pwr.hotovo ? [{ datum: den(pwr.hotovo), vysledek: null }] : [];
    const areas = Array.isArray(aero.areas) ? aero.areas : [];
    const ref = areas[aero.refIdx] || areas[0];
    const varianty = areas.filter((a) => a && cislo(a.area) && a.area > 0).map((a) => ({
      nazev: esc(String(a.name || '').trim() || t('v.varianta')), m2: a.area, ref: a === ref,
      rozdil: ref && ref !== a && ref.area > 0 ? (a.area - ref.area) / ref.area : null, cda: cislo(a.mcda) && a.mcda > 0 ? a.mcda : null,
    }));

    // Deník: události po dnech, nejnovější nahoře
    const udalosti = [];
    for (const p of P) {
      if (p.uhly || p.cdaJinak) udalosti.push({ datum: p.datum, typ: 'pozice', pozice: p });
      if (p.plocha) udalosti.push({ datum: p.datum, typ: 'plocha', pozice: p });
      if (p.jizda) udalosti.push({ datum: p.jizda.datum, typ: 'jizda', pozice: p });
    }
    for (const x of vykon) if (x.datum) udalosti.push({ datum: x.datum, typ: 'vykon', pozice: x.vysledek });
    const datumy = udalosti.map((u) => u.datum).concat(mobilita ? [mobilita.datum] : []);
    const dny = [...new Set(datumy)].sort().reverse().map((datum) => {
      const u = udalosti.filter((x) => x.datum === datum);
      const typy = PORADI.filter((typ) => u.some((x) => x.typ === typ));
      return { datum, zaznamy: typy.map((typ) => ({ typ, pozice: u.filter((x) => x.typ === typ).map((x) => x.pozice) })), mobilita: !!mobilita && datum === mobilita.datum };
    });

    // Srovnání dvou pozic: rozdíl CdA (s průkazností, když jsou obě z jízdy) a času na kole
    function srovnej(pred, po) {
      if (!pred || !po || !pred.cda || !po.cda) return null;
      const t = pred.jizda && po.jizda ? tTest(po.jizda, pred.jizda) : null;
      const d = po.cda.hodnota - pred.cda.hodnota;
      const out = { d, t, odhad: pred.cda.typ === 'odhad' || po.cda.typ === 'odhad', rozdilCasu: po.cas - pred.cas }; // záporný = Po je rychlejší
      if (t) {
        // Rozsah ušetřeného času z 95% nejistoty rozdílu CdA
        out.casOd = casNaKole(pred.cda.hodnota + d + t.pul) - pred.cas;
        out.casDo = casNaKole(pred.cda.hodnota + d - t.pul) - pred.cas;
      }
      out.rychlejsi = d <= 0 ? po : pred;
      out.pomalejsi = d <= 0 ? pred : po;
      return out;
    }

    return {
      pozice: P, vychozi, nejlepsi, refPlocha, mobilita, vykon, varianty, dny, srovnej,
      bezData: { varianty: varianty.length > 0 },
      prazdne: !P.length && !varianty.length && !vykon.length,
    };
  }

  /** „Pozice 1“, nebo „Pozice 2: Sedlo je výš“ (zmena = id z ../merit/zmeny.js). Ukládá ho i Měřit. */
  koren.wattifNazevPozice = (zmena) => (zmena ? `${t('e.pozice', { n: 2 })}: ${t(`h.${zmena}`)}` : t('e.pozice', { n: 1 }));
  koren.wattifVysledky = { LIMIT, data, tTest };
})(typeof globalThis !== 'undefined' ? globalThis : this);
