/* Výsledky nové aplikace wattCOUNTS (krok B3): vybraný návrh A Deník z navrhy/vysledky v repozitáři wattIF.
   Souhrn a další měření nahoře, pod nimi deník měření po dnech, ze skutečných měření v zařízení (vypocty.js).
   Obrazovka žije v nova/index.html (#obsah-vysledky, adresa /nova/#vysledky); ../app.js ji vykreslí při každém
   zobrazení (wattifVysledkyVykresli), aby ukázala i hodnoty změněné v Kalkulačce. Žádný skript v HTML: aplikace má CSP.
   Pokyn autora 22. 12. 2026: navrch jen výsledek a další krok, vysvětlení patří do sbalených podrobností. */
'use strict';
{
  const V = window.wattifVypocet;
  const R = window.wattifVysledky;
  const { t, procent, datum, denVTydnu } = window.wattifJazyk;
  const { fmt, cas, MINUS } = V;
  const NB = '&nbsp;';
  const cislo = (x) => typeof x === 'number' && Number.isFinite(x);

  // ---------- Formáty ----------
  const sgn = (x, d) => (Math.abs(x) < 0.5 * 10 ** -d ? '' : x > 0 ? '+' : MINUS) + fmt(Math.abs(x), d);
  const m2 = (x) => `${fmt(x, 3)}${NB}m²`;
  const stup = (x) => (cislo(x) ? `${fmt(x, 1)}°` : '–');
  const minut = (s) => `${cas(Math.abs(s))}${NB}min`;
  const procenta = (x) => procent(sgn(x * 100, 1));

  // ---------- Ikony ----------
  const ik = (cesta) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${cesta}</svg>`;
  const IK = {
    ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sum: '<path d="M5 9.5c2.3-2 4.7 2 7 0s4.7-2 7 0"/><path d="M5 15c2.3-2 4.7 2 7 0s4.7-2 7 0"/>',
    odhad: '<circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/>',
    sipka: '<path d="m6 9 6 6 6-6"/>',
  };

  // Při vykreslení: měření a odkazy z ../app.js, výkon a závod z Kalkulačky
  let M = null, CIL = null, trat = '', pwr = 0;
  const NADPIS = `<h1 class="nadpis">${t('vysledky')}</h1>`;

  function verdikt(s) {
    if (!s) return '';
    if (s.odhad) return `<span class="verdikt verdikt-odhad">${ik(IK.odhad)}${t('v.odhad')}</span>`;
    if (!s.t) return `<span class="verdikt verdikt-odhad">${ik(IK.odhad)}${t('v.neovereno')}</span>`; // jen 1 kolo v některé pozici
    return s.t.prukazne
      ? `<span class="verdikt verdikt-prukazne">${ik(IK.ok)}${t('v.prukazne')}</span>`
      : `<span class="verdikt">${ik(IK.sum)}${t('v.vRamci')}</span>`;
  }
  const rozsahCasu = (s) => [Math.min(Math.abs(s.casOd), Math.abs(s.casDo)), Math.max(Math.abs(s.casOd), Math.abs(s.casDo))];
  // Věta, co průkaznost znamená (slovy, ne jen značkou)
  function vetaPrukaznosti(s) {
    if (!s) return '';
    if (s.odhad) {
      const o = [s.rychlejsi, s.pomalejsi].find((p) => p.cda.typ === 'odhad');
      return [t('v.odhadVeta', { p: o.nazev, n: o.cda.z }), o.cda.pul && t('v.nejistota', { x: fmt(o.cda.pul, 3) }),
        o.cda.mimo && `<span class="mimo">${t('v.mimo')}</span>`, t('v.overJizdou')].filter(Boolean).join(' ');
    }
    if (!s.t) return t('v.nejde');
    const d = `${sgn(s.d, 3)}${NB}m²`, x = fmt(s.t.pul, 3);
    if (s.t.prukazne) {
      const [od, po] = rozsahCasu(s);
      return t('v.jiste', { d, x, od: cas(od), do: `${cas(po)}${NB}min` });
    }
    return `${t('v.nejiste', { d, x })} ${s.t.potreba <= 12 ? t('v.potreba', { n: s.t.potreba }) : t('v.rovnocenne')}`;
  }
  const akce = (k) => `<a class="tlacitko" href="${CIL[k]}">${M[k].akce}</a>`;
  function dalsiKrok(k) {
    if (!k) return '';
    return `<section class="karta dalsi-krok" aria-labelledby="dalsi-nadpis">
      <p class="dalsi-stitek">${t('v.dalsi')}</p>
      <h2 class="karta-nadpis" id="dalsi-nadpis">${M[k].nazev}</h2>
      <p class="doba">${M[k].doba}</p>
      ${akce(k)}
    </section>`;
  }

  const prazdne = () => `<section class="karta prazdne" aria-labelledby="prazdne-nadpis">
      <h2 class="karta-nadpis" id="prazdne-nadpis">${t('v.zadne')}</h2>
      ${akce('pozice')}
    </section>`;

  // Číslo je uprostřed věty velké na vlastním řádku; kde ve větě stojí, určuje jazyk
  const velke = (x) => `<span class="hero-cislo cislo">${x}</span>`;
  const vetaTrupu = (k, obal = (x) => x) => (k.rezerva >= 0 ? t('v.trupDolu', { n: obal(`${Math.round(k.rezerva)}°`) }) : t('v.trupNahoru', { n: obal(`${Math.ceil(-k.rezerva)}°`) }));
  // Hlavní souhrn: o kolik je nejlepší pozice rychlejší než výchozí (obě s CdA z jízdy); jinak rezerva mobility
  function souhrn(D) {
    if (D.vychozi && D.nejlepsi && D.nejlepsi !== D.vychozi) {
      const s = D.srovnej(D.vychozi, D.nejlepsi);
      return `<section class="karta hero" aria-labelledby="souhrn-nadpis">
        <h2 class="hero-nadpis" id="souhrn-nadpis">${t('v.rychlejsi', { trat, n: velke(`${cas(Math.abs(s.rozdilCasu))} <span class="jednotka">min</span>`) })}</h2>
        <p class="hero-pod">${t('v.proti', { a: D.nejlepsi.nazev, b: D.vychozi.nazev, w: `${fmt(pwr, 0)}${NB}W` })}</p>
        ${verdikt(s)}
      </section>`;
    }
    const k = D.mobilita && D.mobilita.kycel;
    if (k && cislo(k.rezerva)) {
      return `<section class="karta hero" aria-labelledby="souhrn-nadpis">
        <h2 class="hero-nadpis" id="souhrn-nadpis">${vetaTrupu(k, velke)}</h2>
        ${D.mobilita.video ? '' : `<p class="hero-pod">${t('v.zFotek')}</p>`}
      </section>`;
    }
    return '';
  }

  const hodnota = (popis, val, rozdil) => `<li><span class="h-popis">${popis}</span><span class="h-hodnota">${val}${rozdil ? `<span class="h-rozdil">${rozdil}</span>` : ''}</span></li>`;
  const podrobnosti = (nazev, telo) => `<details class="podrobnosti"><summary>${nazev}${ik(IK.sipka)}</summary><div class="podrobnosti-telo">${telo}</div></details>`;

  function tabulkaUhlu(p) {
    const U = p.uhly;
    const radek = (nazev, k) => {
      const [l, r] = U[k];
      if (!cislo(l) && !cislo(r)) return '';
      const d = cislo(l) && cislo(r) ? Math.abs(l - r) : null;
      return `<tr><th scope="row">${nazev}</th><td>${stup(l)}</td><td>${stup(r)}</td><td${d > 5 ? ' class="vyrazne"' : ''}>${stup(d)}</td></tr>`;
    };
    return `<table class="tab"><caption class="vh">${t('v.uhlyBok', { p: p.nazev })}</caption>
      <thead><tr><th scope="col">${t('v.zBoku')}</th><th scope="col">${t('v.leva')}</th><th scope="col">${t('v.prava')}</th><th scope="col">${t('v.rozdil')}</th></tr></thead>
      <tbody>${['trup', 'loket', 'rameno', 'kycel', 'koleno'].map((k) => radek(t(`u.${k}`), k)).join('')}
      ${cislo(U.lokty) ? `<tr><th scope="row">${t('u.lokty')}</th><td colspan="3">${fmt(U.lokty, 2)}<span class="bunka-pod">${t('u.loktyPod')}</span></td></tr>` : ''}</tbody></table>
      <p class="pozn">${t('v.nad5')}</p>`;
  }

  // CdA z jízdy každé pozice: pozice ukládá CdA, rozptyl kol a počet kol (jednotlivá kola ne)
  function tabulkaJizdy(P) {
    const radek = (nazev, f) => `<tr><th scope="row">${nazev}</th>${P.map((p) => `<td>${f(p.jizda)}</td>`).join('')}</tr>`;
    return `<table class="tab"><caption class="vh">${t('m.jizda')}</caption>
      <thead><tr><th scope="col">${t('v.pozice')}</th>${P.map((p) => `<th scope="col">${p.nazev}</th>`).join('')}</tr></thead>
      <tbody>${radek(t('v.kola'), (j) => j.n)}${radek('CdA (m²)', (j) => `<span class="vyrazne">${fmt(j.prumer, 3)}</span>`)}
      ${radek(t('v.rozptyl'), (j) => (cislo(j.sd) ? fmt(j.sd, 3) : '–'))}${radek(t('v.nejistota95'), (j) => (cislo(j.pul) ? `±${NB}${fmt(j.pul, 3)}` : '–'))}</tbody></table>`;
  }

  // ---------- Deník ----------
  function zaznamPozice(D, p) {
    const pred = p.uhly ? D.pozice.slice(0, D.pozice.indexOf(p)).filter((x) => x.uhly).pop() || null : null; // předchozí pozice s úhly
    // Rozdíl proti předchozí pozici, jen když po zaokrouhlení není nulový
    const r = (k, d = 1) => (pred && cislo(p.uhly[k]) && cislo(pred.uhly[k]) && Math.abs(p.uhly[k] - pred.uhly[k]) >= 0.5 * 10 ** -d ? sgn(p.uhly[k] - pred.uhly[k], d) : '');
    const st = (k) => (r(k) ? `${r(k)}°` : '');
    const U = p.uhly;
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t(U && U.video ? 'm.pozice' : 'v.poziceFotky')}</span>${p.nazev}</h4>
      ${U ? `<ul class="hodnoty">
        ${cislo(U.trupP) ? hodnota(t('u.trup'), stup(U.trupP), st('trupP')) : ''}
        ${cislo(U.loketP) ? hodnota(t('u.loket'), stup(U.loketP), st('loketP')) : ''}
        ${cislo(U.kycelP) ? hodnota(t('u.kycel'), stup(U.kycelP), st('kycelP')) : ''}
        ${cislo(U.lokty) ? hodnota(t('u.lokty'), fmt(U.lokty, 2), r('lokty', 2)) : ''}
      </ul>
      ${pred ? `<p class="pozn">${t('v.protiP', { p: pred.nazev })}</p>` : ''}
      ${podrobnosti(t('v.uhly'), tabulkaUhlu(p))}` : ''}
      ${p.cdaJinak ? `<p class="zaznam-veta">CdA <b>${m2(p.cdaJinak.hodnota)}</b>, ${p.cdaJinak.zdroj}.</p>` : ''}
    </li>`;
  }

  /** Pozice z obrazovky Měřit: stejná čísla, jaká ukázal výsledek měření. */
  function zaznamMerit(D, p) {
    const { komfort, uhly, plocha, priste } = p.merit;
    const nejnovejsi = D.pozice.filter((x) => x.merit && !x.merit.uhly === !uhly).pop() === p; // radu starším měřením už nahradilo nové
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t(uhly ? 'm.pozice' : 'm.plocha')}</span>${p.nazev}</h4>
      <ul class="hodnoty">
        ${uhly ? ['koleno', 'rameno', 'kycel', 'predlokti'].map((k) => hodnota(t(`u.${k}`), stup(uhly[k]))).join('') : ''}
        ${cislo(plocha) ? hodnota(t('v.plocha'), procent(fmt(plocha * 100, 0))) : ''}
        ${cislo(komfort) ? hodnota(t('v.komfort'), `${fmt(komfort, 0)}/10`) : ''}
      </ul>
      ${priste && nejnovejsi ? `<p class="zaznam-veta"><b>${priste}</b></p>` : ''}
    </li>`;
  }

  function zaznamMobilita(D) {
    const mb = D.mobilita, k = mb.kycel, r = mb.rameno;
    const nadpis = k && cislo(k.rezerva) ? vetaTrupu(k) : t('v.testy');
    const vyuziti = [['u.kycel', k], ['u.rameno', r]].map(([nazev, x]) => (x && cislo(x.vyuziti) ? `${t(nazev)} <b>${procent(Math.round(x.vyuziti * 100))}</b>` : '')).filter(Boolean);
    const radky = [
      k ? `<tr><th scope="row">${t('v.testKycel')}</th><td>${stup(mb.kycelMax)}</td><td>≥${NB}${stup(k.limit)}</td></tr>` : '',
      r ? `<tr><th scope="row">${t('v.testRameno')}</th><td>${stup(mb.ramenoMax)}</td><td>≤${NB}${stup(r.limit)}</td></tr>` : '',
    ].join('');
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t('v.mobilita')}</span>${nadpis}</h4>
      ${radky ? podrobnosti(t('v.testy'), `${vyuziti.length ? `<p class="zaznam-veta">${t('v.vyuziva', { p: mb.pozice.nazev, co: vyuziti.join(', '), limit: procent(Math.round(R.LIMIT * 100)) })}</p>` : ''}<table class="tab"><caption class="vh">${t('v.testy')}</caption>
        <thead><tr><th scope="col">${t('v.test')}</th><th scope="col">${t('v.maximum')}</th><th scope="col">${t('v.limit')}</th></tr></thead>
        <tbody>${radky}</tbody></table>
        <p class="pozn">${t('v.bolest')}</p>`) : ''}
    </li>`;
  }

  function zaznamPlocha(D, pozice) {
    const ref = D.refPlocha;
    const radky = pozice.map((p) => `${pozice.length > 1 ? `${p.nazev} ` : ''}<b>${m2(p.plocha.m2)}</b>${ref && p !== ref ? ` (${procenta((p.plocha.m2 - ref.plocha.m2) / ref.plocha.m2)})` : ''}`).join(', ');
    const odhad = pozice.find((p) => p.cda && p.cda.typ === 'odhad');
    let odhadHtml = '';
    if (odhad && D.vychozi) {
      const s = D.srovnej(D.vychozi, odhad);
      odhadHtml = `<p class="zaznam-veta">${t(s.rozdilCasu <= 0 ? 'v.asiRychlejsi' : 'v.asiPomalejsi', { n: minut(s.rozdilCasu), p: D.vychozi.nazev })}</p>${verdikt(s)}
        ${podrobnosti(t('v.jakOdhad'), `<p class="pozn">${vetaPrukaznosti(s)}</p>`)}`;
    }
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t('m.plocha')}</span>${pozice.map((p) => p.nazev).join(', ')}</h4>
      <p class="zaznam-veta">${radky}</p>${ref && pozice.some((p) => p !== ref) ? `<p class="pozn">${t('v.protiP', { p: ref.nazev })}</p>` : ''}
      ${odhadHtml}
    </li>`;
  }

  function zaznamJizda(D, pozice) {
    // Stejně jako aero.js: první pozice jízdy je reference, srovnává se s tou s nejnižším CdA
    const [a, ...dalsi] = pozice;
    const b = dalsi.length ? dalsi.reduce((x, y) => (y.jizda.prumer < x.jizda.prumer ? y : x)) : null;
    const s = b ? D.srovnej(a, b) : null;
    const veta = s ? `<p class="zaznam-veta">${t('v.jizdaVeta', { p: `<b>${s.rychlejsi.nazev}</b>`, trat, n: `<b>${minut(s.rozdilCasu)}</b>` })}</p>` : '';
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t('m.jizda')}</span>${pozice.map((p) => p.nazev).join(', ')}</h4>
      <ul class="hodnoty">${pozice.map((p) => hodnota(p.nazev, m2(p.jizda.prumer), cislo(p.jizda.pul) ? `±${NB}${fmt(p.jizda.pul, 3)}` : '')).join('')}</ul>
      ${veta}${verdikt(s)}
      ${podrobnosti(t('v.kolaNejistota'), tabulkaJizdy(pozice) + (s ? `<p class="pozn">${vetaPrukaznosti(s)}</p>` : ''))}
    </li>`;
  }

  // v = výsledek z ../vykon/vypocet.js, nebo null u testu ze současné aplikace
  const zaznamVykon = (v) => `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t('v.testVykonu')}</span>${v ? window.wattifTestVykonu.verdikt(v) : t('v.srovnani')}</h4>
      ${v ? `<ul class="hodnoty">${v.watty.map((w, i) => hodnota(t('e.pozice', { n: i + 1 }), `${fmt(w, 0)}${NB}W`, '')).join('')}</ul><p class="pozn">${t('x.priTepu', { n: fmt(v.tep, 0) })}</p>`
        : `<p class="zaznam-veta"><a class="zaznam-odkaz" href="${CIL.vykonDrive}">${t('v.otevrit')}</a></p>`}
    </li>`;

  function zaznamVarianty(D) {
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${t('m.plocha')}</span>${t('v.varianty')}</h4>
      <ul class="hodnoty">${D.varianty.map((v) => hodnota(v.nazev + (v.ref ? ` (${t('v.reference')})` : ''), m2(v.m2), cislo(v.rozdil) ? procenta(v.rozdil) : '')).join('')}</ul>
      ${D.varianty.some((v) => v.cda) ? `<p class="pozn">${D.varianty.filter((v) => v.cda).map((v) => `${v.nazev}: CdA ${m2(v.cda)}`).join(', ')}.</p>` : ''}
    </li>`;
  }

  function stranka(D, dalsi) {
    if (D.prazdne) return `${NADPIS}<div class="vys-mrizka"><div class="vys-bok">${prazdne()}</div></div>`;
    const dny = D.dny.map((den) => {
      const z = [];
      for (const zaz of den.zaznamy) {
        if (zaz.typ === 'pozice') for (const p of zaz.pozice) z.push(p.merit && !p.cdaJinak ? zaznamMerit(D, p) : zaznamPozice(D, p));
        if (zaz.typ === 'plocha') z.push(zaznamPlocha(D, zaz.pozice));
        if (zaz.typ === 'vykon') z.push(...zaz.pozice.map(zaznamVykon));
        if (zaz.typ === 'jizda') z.push(zaznamJizda(D, zaz.pozice));
      }
      if (den.mobilita) z.push(zaznamMobilita(D));
      return `<li class="osa-den">
        <h3 class="osa-datum"><time datetime="${den.datum}">${datum(den.datum).replace(/\u00a0/g, ' ')}</time><small>${denVTydnu(den.datum)}</small></h3>
        <div class="osa-telo"><ul class="zaznamy">${z.join('')}</ul></div>
      </li>`;
    });
    // Varianty čelní plochy nemají datum
    if (D.bezData.varianty) {
      dny.push(`<li class="osa-den">
        <h3 class="osa-datum">${t('v.bezData')}</h3>
        <div class="osa-telo"><ul class="zaznamy">${zaznamVarianty(D)}</ul></div>
      </li>`);
    }
    return `${NADPIS}
      <div class="vys-mrizka">
        <div class="vys-bok">${souhrn(D)}${dalsiKrok(dalsi)}</div>
        <section class="vys-hlavni" aria-labelledby="denik-nadpis">
          <h2 class="denik-nadpis" id="denik-nadpis">${t('v.denik')}</h2>
          <ol class="osa">${dny.join('')}</ol>
          ${D.pozice.length ? `<p class="pozn"><a class="zaznam-odkaz" href="${CIL.mojePozice}">${t('v.upravit')}</a></p>` : ''}
        </section>
      </div>`;
  }

  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch (e) { return null; } };

  // Vykreslí Výsledky do el. mereni a cil jsou z ../app.js (texty měření, odkazy do současné aplikace),
  // dalsi je další měření trasy (stejné jako na Domů).
  window.wattifVysledkyVykresli = (el, { mereni, cil, dalsi }) => {
    M = mereni; CIL = cil;
    const kalk = window.wattifKalkulacka;
    trat = kalk.nazevTrate();
    pwr = kalk.hodnoty.pwr;
    el.innerHTML = stranka(R.data(cti('aero.pos.v1'), cti('aero.v1'), kalk.hodnoty), dalsi);
  };
}
