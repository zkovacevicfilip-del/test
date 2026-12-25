/* Měřit (krok B3b): z natočených snímků spočítá úhly, posun sedla v mm a čelní plochu a porovná dvě pozice.
   Snímek = { t: čas v s, b: 33 bodů těla z MediaPipe v pixelech {x, y, v: viditelnost} }, zepředu navíc obrys.
   Úhly mají stejné vzorce jako pos.js (vrchol v kloubu, trup proti vodorovné). Navíc je tu kyčel ke středu klik: střed klik
   je střed kruhu, který opisuje chodidlo, a poloměr kruhu (délka kliky) dává měřítko v mm.
   Plocha je počet pixelů obrysu jako v aero.js, obrys ale vzniká porovnáním se snímkem prázdného kola: telefon stojí na místě
   a rozptyl mezi snímky je asi 1 %, u modelu obrysu z aero.js 3 až 4 % (změřeno 23. 12. 2026). Bez měřítka, proto jen v %.
   Čistý modul bez stránky a bez kamery: potřebuje prevod.js, vyber.js a ../vysledky/vypocty.js, test tests/merit.js. */
(function (koren) {
  'use strict';
  const P = koren.wattifPrevod, V = koren.wattifVyber, { tTest } = koren.wattifVysledky;
  const STRANY = { left: [11, 13, 15, 23, 25, 27, 29, 31], right: [12, 14, 16, 24, 26, 28, 30, 32] };
  const KLOUBY = ['rameno', 'loket', 'zapesti', 'kycel', 'koleno', 'kotnik', 'pata', 'spicka'];
  const KLIKA = 172; // mm, délky klik 165 až 175 mm znamenají chybu měřítka nejvýš 4 %
  // Průměr šířky boků k šířce ramen: 0,83 muži a 0,97 ženy (ANSUR II, 6 068 lidí, spočítáno z dat). MediaPipe šířku boků nedává.
  const BOKY_K_RAMENUM = 0.9;
  const CASTI = 5; // jízda se dělí na úseky, z jejich rozptylu je chyba měření
  // Menší rozdíl aplikace nevyhlásí, i kdyby byl v úsecích jedné jízdy stálý.
  // shortcut: odhad, jak se liší dvě nasednutí do stejné pozice, změnit, až to ukážou skutečná měření testerů
  const NEJMENSI = { uhel: 2, plocha: 0.02 };

  const prumer = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const delka = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const stat = (a) => ({ mean: prumer(a), min: Math.min(...a), max: Math.max(...a) });
  const videt = (b, s) => prumer(STRANY[s].slice(0, 6).map((i) => b[i].v));

  /** Soustava lineárních rovnic A x = y (Gaussova eliminace), null, když nemá jedno řešení. */
  function vyres(A, y) {
    const n = y.length, M = A.map((r, i) => [...r, y[i]]);
    for (let i = 0; i < n; i++) {
      const p = M.reduce((q, r, j) => (j >= i && Math.abs(r[i]) > Math.abs(M[q][i]) ? j : q), i);
      if (Math.abs(M[p][i]) < 1e-9) return null;
      [M[i], M[p]] = [M[p], M[i]];
      for (let j = 0; j < n; j++) if (j !== i) { const k = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= k * M[i][c]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  /** Nejmenší čtverce: koeficienty funkcí f(θ) pro dvojice [θ, hodnota]. */
  const proloz = (body, f) => {
    const F = body.map(([t]) => f(t)), n = F[0].length;
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => F.reduce((s, r) => s + r[i] * r[j], 0)));
    return vyres(A, Array.from({ length: n }, (_, i) => F.reduce((s, r, k) => s + r[i] * body[k][1], 0)));
  };

  /** Kruh, který body opisují: { x, y, r }. Body daleko od kruhu (záměna nohou, skok) se jednou vyřadí. */
  function kruh(body, znovu = true) {
    const mx = prumer(body.map((p) => p.x)), my = prumer(body.map((p) => p.y));
    const X = body.map((p) => [p.x - mx, p.y - my, 1]);
    const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => X.reduce((s, r) => s + r[i] * r[j], 0)));
    const k = vyres(A, [0, 1, 2].map((i) => X.reduce((s, r) => s + r[i] * (r[0] ** 2 + r[1] ** 2), 0)));
    if (!k) return null;
    const c = { x: k[0] / 2 + mx, y: k[1] / 2 + my, r: Math.sqrt(k[2] + (k[0] / 2) ** 2 + (k[1] / 2) ** 2) };
    const blizko = body.filter((p) => Math.abs(delka(p, c) - c.r) < 0.35 * c.r);
    return znovu && blizko.length < body.length && blizko.length >= 12 ? kruh(blizko, false) : c;
  }

  // Křivka úhlu během otáčky klik. Průměr otáčky nezáleží na tom, kolik snímků kde vyšlo, maximum jde určit i mezi snímky.
  const vlna = (t) => [1, Math.cos(t), Math.sin(t), Math.cos(2 * t), Math.sin(2 * t)];
  const maximum = (k) => Math.max(...Array.from({ length: 120 }, (_, i) => vlna(i / 60 * Math.PI).reduce((s, x, j) => s + x * k[j], 0)));
  const otacka = (faze) => new Set(faze.map((t) => Math.floor((t + Math.PI) / (Math.PI / 2)) % 4)).size === 4; // noha je ve všech čtvrtinách

  /** Rozdělí snímky podle času na n úseků. */
  const useky = (s, n) => {
    const od = s[0].t, krok = (s.at(-1).t - od) / n || 1;
    return Array.from({ length: n }, (_, i) => s.filter((x) => Math.min(n - 1, Math.floor((x.t - od) / krok)) === i)).filter((u) => u.length);
  };

  /** Z boku: { strana, uhly, vzorky, zaznam, noha } nebo null, když není vidět celé šlapání. Měří se strana u telefonu. */
  function zBoku(snimky) {
    if (!snimky.length) return null;
    const strana = prumer(snimky.map((s) => videt(s.b, 'left') - videt(s.b, 'right'))) > 0 ? 'left' : 'right';
    const S = snimky.filter((s) => videt(s.b, strana) >= 0.35).map((s) => { // práh viditelnosti jako pos.js
      const q = Object.fromEntries(KLOUBY.map((k, i) => [k, s.b[STRANY[strana][i]]]));
      return { ...q, t: s.t, pedal: { x: q.spicka.x + 0.2 * (q.pata.x - q.spicka.x), y: q.spicka.y + 0.2 * (q.pata.y - q.spicka.y) } };
    });
    if (S.length < 20) return null;
    const stred = kruh(S.map((s) => s.pedal));
    const stehno = median(S.map((s) => delka(s.kycel, s.koleno))), lytko = median(S.map((s) => delka(s.koleno, s.kotnik)));
    // Klika je asi pětina délky nohy. Jiný poměr = noha nešlape nebo není vidět.
    if (!stred || !(stred.r > 0.12 * (stehno + lytko) && stred.r < 0.3 * (stehno + lytko))) return null;
    for (const s of S) {
      s.faze = Math.atan2(s.pedal.y - stred.y, s.pedal.x - stred.x);
      s.u = { ...V.uhly({ ...s, stred }), loket: P.uhel(s.rameno, s.loket, s.zapesti), trupStehno: P.uhel(s.rameno, s.kycel, s.koleno),
        trup: Math.atan2(Math.abs(s.rameno.y - s.kycel.y), Math.abs(s.rameno.x - s.kycel.x)) * 180 / Math.PI };
    }
    const zmer = (cast) => {
      if (cast.length < 10 || !otacka(cast.map((s) => s.faze))) return null;
      const k = Object.fromEntries(['koleno', 'rameno', 'kycel', 'predlokti'].map((u) => [u, proloz(cast.map((s) => [s.faze, s.u[u]]), vlna)]));
      return Object.values(k).every(Boolean) ? { koleno: maximum(k.koleno), rameno: k.rameno[0], kycel: k.kycel[0], predlokti: k.predlokti[0] } : null;
    };
    const uhly = zmer(S);
    let casti = [];
    for (let n = CASTI; n > 1 && casti.length < n; n--) casti = useky(S, n).map(zmer).filter(Boolean); // pomalý telefon stihne míň snímků: méně delších úseků
    if (!uhly || casti.length < 2) return null;
    const st = (k) => stat(S.map((s) => s.u[k]));
    return {
      strana, uhly, vzorky: Object.fromEntries(Object.keys(uhly).map((k) => [k, casti.map((c) => c[k])])),
      noha: { stehno: stehno * KLIKA / stred.r, lytko: lytko * KLIKA / stred.r },
      stred: { x: stred.x, y: stred.y },
      // Stejná pole jako pos.js, aby pozici uměly přečíst Výsledky i Moje pozice. Koleno je dole, ostatní průměr jízdy.
      zaznam: { n: S.length, knee: { ...st('koleno'), mean: uhly.koleno, max: uhly.koleno }, hip: st('trupStehno'), elbow: st('loket'), arm: st('rameno'), trunk: st('trup') },
    };
  }

  /** O kolik mm hnout sedlem, aby koleno došlo do pásma (kvůli bolesti kolena jen k jeho středu). Po 5 mm, nejvýš 15 jako ve videu. */
  function sedloMm(m) {
    if (!m.noha) return 5; // zepředu koleno není vidět, stačí malý krok
    const { stehno, lytko } = m.noha, [od, po] = V.PASMA.koleno;
    const cil = P.cilKolena(m.uhly.koleno, V.PASMA.koleno) ?? (od + po) / 2;
    const mm = Math.abs(P.rozpeti(stehno, lytko, cil) - P.rozpeti(stehno, lytko, m.uhly.koleno));
    return Math.min(15, Math.max(5, Math.ceil(mm / 5) * 5));
  }

  // ---------- Zepředu ----------
  const PRAH = 36; // součet rozdílů tří barev (0 až 765), šum kamery je po zprůměrování 2 × 2 px několikrát menší
  /** Obrys: co se na snímku liší od prázdného kola. Obrazy RGBA stejné velikosti. Vrací { maska: 1 = jiné, po 2 × 2 px, sirka }. */
  function obrys(pozadi, snimek, w, h) {
    // Kamera si během jízdy upraví jas i barvy: srovnat podle mediánu celého obrazu
    const zisk = [0, 1, 2].map((k) => { const a = []; for (let i = k; i < pozadi.length; i += 4 * 97) a.push((snimek[i] + 1) / (pozadi[i] + 1)); return median(a); });
    const sirka = w >> 1, vyska = h >> 1, maska = new Uint8Array(sirka * vyska), radek = w * 4;
    for (let r = 0; r < vyska; r++) {
      for (let s = 0; s < sirka; s++) {
        const i = r * 2 * radek + s * 8;
        let d = 0;
        for (let k = i; k < i + 3; k++) d += Math.abs((snimek[k] + snimek[k + 4] + snimek[k + radek] + snimek[k + radek + 4]) / zisk[k - i] - (pozadi[k] + pozadi[k + 4] + pozadi[k + radek] + pozadi[k + radek + 4])) / 4;
        if (d > PRAH) maska[r * sirka + s] = 1;
      }
    }
    return { maska, sirka };
  }

  /** Zepředu: { plocha, lokty, boky, vzorky } nebo { chyba: nevidim | kolo | pohnul }. Snímky mají navíc obrys. */
  function zepredu(snimky) {
    const S = snimky.filter((s) => prumer([11, 12, 13, 14].map((i) => s.b[i].v)) >= 0.35);
    if (S.length < 10) return { chyba: 'nevidim' };
    // Okolí těla společné pro celou jízdu, aby jeden špatně poznaný snímek plochu neořízl. Body těla končí u očí, kotníků a kloubů.
    const kraj = (f, osa) => median(S.map((s) => f(...s.b.map((p) => p[osa])))) / 2;
    const [x0, x1, y0, y1] = [kraj(Math.min, 'x'), kraj(Math.max, 'x'), kraj(Math.min, 'y'), kraj(Math.max, 'y')], w = x1 - x0, h = y1 - y0;
    for (const s of S) {
      const { maska, sirka } = s.obrys, klouby = [0, 11, 12, 13, 14, 23, 24, 25, 26].map((i) => s.b[i]);
      let telo = 0, venku = 0, okoli = 0;
      maska.forEach((v, i) => {
        const x = i % sirka, y = (i / sirka) | 0, uTela = x > x0 - 0.4 * w && x < x1 + 0.4 * w && y > y0 - 0.2 * h && y < y1 + 0.1 * h;
        if (uTela) telo += v; else { venku += v; okoli++; }
      });
      s.telo = telo;
      s.mimo = okoli ? venku / okoli : 0;
      s.kryje = klouby.filter((p) => maska[(p.y >> 1) * sirka + (p.x >> 1)]).length / klouby.length;
    }
    if (median(S.map((s) => s.mimo)) > 0.15) return { chyba: 'pohnul' };
    if (median(S.map((s) => s.kryje)) < 0.7) return { chyba: 'kolo' }; // tělo se od „prázdného“ kola neliší: jezdec na něm už seděl
    const pomer = S.map((s) => delka(s.b[13], s.b[14]) / delka(s.b[11], s.b[12]));
    return { plocha: median(S.map((s) => s.telo)), lokty: median(pomer), boky: BOKY_K_RAMENUM,
      vzorky: { lokty: useky(S, CASTI).map((u) => median(u.map((s) => s.telo))) }, zaznam: { n: S.length, elbW: stat(pomer) } };
  }

  // ---------- Dvě pozice ----------
  /** Hnul se telefon mezi pozicemi? a, b = šedé zmenšeniny (sirka × vyska) prázdného kola. Hledá posun, který je srovná líp. */
  function pohnul(a, b, sirka, vyska) {
    const zisk = median(Array.from(a, (x, i) => (b[i] + 1) / (x + 1)));
    const rozdil = (dx, dy) => { const d = []; for (let y = 8; y < vyska - 8; y += 2) for (let x = 8; x < sirka - 8; x += 2) d.push(Math.abs(b[(y + dy) * sirka + x + dx] / zisk - a[y * sirka + x])); return prumer(d); };
    let nej = { d: rozdil(0, 0), o: 0 };
    const stoji = nej.d;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const d = rozdil(dx, dy); if (d < nej.d) nej = { d, o: Math.hypot(dx, dy) }; }
    return nej.o >= 2 && nej.d < 0.8 * stoji;
  }

  /** Jak dopadla pozice 2 proti 1. n = nález (vyber.js), m = [měření 1, 2], k = [komfort 1, 2].
      nepohodlna | stejna (komfort po změně kvůli potíži) | pohodlna | lepsi | horsi | nejiste (rozdíl je v chybě měření) |
      sedi (změna kvůli vzduchu: úhly zůstaly v pásmu, jestli je rychlejší, ukáže až test doma, nebo venku) */
  function porovnej(n, m, k) {
    if (k[1] < k[0]) return 'nepohodlna';
    if (n.potiz) return k[1] === k[0] ? 'stejna' : 'pohodlna';
    if (n.aero) return Object.entries(V.PASMA).some(([u, [od, po]]) => Math.max(od - m[1].uhly[u], m[1].uhly[u] - po) > NEJMENSI.uhel) ? 'horsi' : 'sedi';
    const [a, b] = m.map((x) => x.vzorky[n.co]).map((v) => ({ n: v.length, prumer: prumer(v), sd: Math.sqrt(v.reduce((s, x) => s + (x - prumer(v)) ** 2, 0) / Math.max(1, v.length - 1)) }));
    const pul = tTest(b, a)?.pul ?? Infinity;
    const [od, po] = V.PASMA[n.co] || [0, Infinity]; // předloktí nemá mířit dolů, horní mez není
    const mimo = (u) => Math.max(od - u, u - po, 0);
    const [zlepseni, chyba] = n.co === 'lokty' ? [1 - b.prumer / a.prumer, Math.max(pul / a.prumer, NEJMENSI.plocha)]
      : [mimo(m[0].uhly[n.co]) - mimo(m[1].uhly[n.co]), Math.max(pul, NEJMENSI.uhel)];
    return Math.abs(zlepseni) < chyba ? 'nejiste' : zlepseni > 0 ? 'lepsi' : 'horsi';
  }

  koren.wattifMereni = { zBoku, zepredu, obrys, pohnul, sedloMm, porovnej, kruh };
})(typeof globalThis !== 'undefined' ? globalThis : this);
