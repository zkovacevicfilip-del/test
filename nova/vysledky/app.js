/* Výsledky nové aplikace wattCOUNTS (krok B3): vybraný návrh A Deník z navrhy/vysledky v repozitáři wattIF.
   Souhrn a další měření nahoře, pod nimi deník měření po dnech, ze skutečných měření v zařízení (vypocty.js).
   Obrazovka žije v nova/index.html (#obsah-vysledky, adresa /nova/#vysledky); ../app.js ji vykreslí při každém
   zobrazení (wattifVysledkyVykresli), aby ukázala i hodnoty změněné v Kalkulačce. Žádný skript v HTML: aplikace má CSP. */
'use strict';
{
  const V = window.wattifVypocet;
  const R = window.wattifVysledky;
  const { fmt, cas, MINUS } = V;
  const NB = '&nbsp;';
  const cislo = (x) => typeof x === 'number' && Number.isFinite(x);

  // ---------- Formáty ----------
  const datum = (iso) => { const [, m, d] = iso.split('-'); return `${+d}.${NB}${+m}.`; };
  const DNY = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
  const denVTydnu = (iso) => DNY[new Date(`${iso}T12:00:00`).getDay()];
  const sgn = (x, d) => (Math.abs(x) < 0.5 * 10 ** -d ? '' : x > 0 ? '+' : MINUS) + fmt(Math.abs(x), d);
  const m2 = (x) => `${fmt(x, 3)}${NB}m²`;
  const stup = (x) => (cislo(x) ? `${fmt(x, 1)}°` : '–');
  const minut = (s) => `${cas(Math.abs(s))}${NB}min`;
  const procenta = (x) => `${sgn(x * 100, 1)}${NB}%`;
  const pocetKol = (n) => `${n} ${n === 1 ? 'kolo' : n < 5 ? 'kola' : 'kol'}`;
  const pocetPozic = (n) => `${n} ${n === 1 ? 'pozici' : n < 5 ? 'pozice' : 'pozic'}`;

  // ---------- Ikony ----------
  const ik = (cesta) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${cesta}</svg>`;
  const IK = {
    ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sum: '<path d="M5 9.5c2.3-2 4.7 2 7 0s4.7-2 7 0"/><path d="M5 15c2.3-2 4.7 2 7 0s4.7-2 7 0"/>',
    odhad: '<circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/>',
    hodiny: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    sipka: '<path d="m6 9 6 6 6-6"/>',
  };

  // Při vykreslení: měření a odkazy z ../app.js, výkon a závod z Kalkulačky
  let M = null, CIL = null, trat = '', pwr = 0;
  const NADPIS = '<h1 class="nadpis">Výsledky</h1>';
  const poznCas = () => `Při ${fmt(pwr, 0)}${NB}W na ${trat}, bez větru a na rovině, stejně jako Kalkulačka. Výkon a závod si změníš v Kalkulačce.`;

  function verdikt(s) {
    if (!s) return '';
    if (s.odhad) return `<span class="verdikt verdikt-odhad">${ik(IK.odhad)}Odhad z čelní plochy</span>`;
    if (!s.t) return '';
    return s.t.prukazne
      ? `<span class="verdikt verdikt-prukazne">${ik(IK.ok)}Průkazné</span>`
      : `<span class="verdikt">${ik(IK.sum)}V šumu měření</span>`;
  }
  const rozsahCasu = (s) => [Math.min(Math.abs(s.casOd), Math.abs(s.casDo)), Math.max(Math.abs(s.casOd), Math.abs(s.casDo))];
  // Věta, co průkaznost znamená (slovy, ne jen značkou)
  function vetaPrukaznosti(s) {
    if (!s) return '';
    if (s.odhad) {
      const o = [s.rychlejsi, s.pomalejsi].find((p) => p.cda.typ === 'odhad');
      return `CdA pozice „${o.nazev}“ je odhad z čelní plochy (ze ${o.cda.z} měření${o.cda.pul ? `, ±${NB}${fmt(o.cda.pul, 3)}` : ', bez nejistoty'})${o.cda.mimo ? ' a je <span class="mimo">mimo změřený rozsah</span>, ber ho spíš orientačně' : ''}. Ověř ho jízdou.`;
    }
    if (!s.t) return 'Průkaznost nejde posoudit, potřebuješ aspoň 2 kola v každé pozici.';
    if (s.t.prukazne) {
      const [od, d] = rozsahCasu(s);
      return `Rozdíl CdA ${sgn(s.d, 3)}${NB}m² je větší než nejistota měření (±${NB}${fmt(s.t.pul, 3)}). S 95% jistotou je to ${cas(od)} až ${cas(d)}${NB}min.`;
    }
    return `Rozdíl CdA ${sgn(s.d, 3)}${NB}m² je menší než nejistota měření (±${NB}${fmt(s.t.pul, 3)}). ` +
      (s.t.potreba <= 12 ? `Pro jistotu jeď asi ${pocetKol(s.t.potreba)} v každé pozici.` : 'Takhle malý rozdíl se z jízdy prakticky prokázat nedá, ber pozice jako rovnocenné.');
  }
  // Krátká věta do souhrnu: co průkaznost znamená v minutách
  function jistota(s) {
    if (!s.t) return vetaPrukaznosti(s);
    const [od, d] = rozsahCasu(s);
    return s.t.prukazne
      ? `Rozdíl je větší než nejistota měření. S 95% jistotou ušetříš ${cas(od)} až ${cas(d)}${NB}min.`
      : 'Rozdíl je menší než nejistota měření, zatím ho neber jako zlepšení.';
  }

  const PROC_DALSI = {
    pozice: 'První výsledek: úhly těla a kolik můžeš snížit trup, než narazíš na svou mobilitu.',
    plocha: 'S plochou uvidíš, o kolik ti úprava pozice zmenší odpor vzduchu.',
    vykon: (D) => (D.pozice.length >= 2 ? `Máš ${pocetPozic(D.pozice.length)}. Test ukáže, jestli tě některá z nich nestojí watty.` : M.vykon.co),
    jizda: 'Z jízdy zjistíš skutečné CdA a s ním čas na kole.',
  };
  const akce = (k) => `<a class="tlacitko" href="${CIL[k]}">Změřit ${M[k].akuzativ}</a>`;
  function dalsiKrok(D, k) {
    if (!k) return '';
    const proc = typeof PROC_DALSI[k] === 'function' ? PROC_DALSI[k](D) : PROC_DALSI[k];
    return `<section class="karta dalsi-krok" aria-labelledby="dalsi-nadpis">
      <p class="dalsi-stitek">Další měření</p>
      <h2 class="karta-nadpis" id="dalsi-nadpis">${M[k].nazev}</h2>
      <p class="dalsi-proc">${proc}</p>
      <p class="doba">${ik(IK.hodiny)}${M[k].doba}</p>
      ${akce(k)}
    </section>`;
  }

  function prazdne(poradi) {
    return `<section class="karta prazdne" aria-labelledby="prazdne-nadpis">
      <h2 class="karta-nadpis" id="prazdne-nadpis">Tady uvidíš, jestli jsi rychlejší</h2>
      <p class="prazdne-text">Zatím nemáš žádné měření. Každé ti sem přidá kus odpovědi:</p>
      <ul class="co-uvidis">${poradi.map((k) => `<li><b>${M[k].nazev}</b><span>${M[k].co}</span></li>`).join('')}</ul>
      <p class="doba">${ik(IK.hodiny)}Začni pozicí z fotek, ${M.pozice.doba}.</p>
      ${akce('pozice')}
    </section>`;
  }

  // Hlavní souhrn: o kolik je nejlepší pozice rychlejší než výchozí (obě s CdA z jízdy); jinak rezerva mobility
  function souhrn(D) {
    if (D.vychozi && D.nejlepsi && D.nejlepsi !== D.vychozi) {
      const s = D.srovnej(D.vychozi, D.nejlepsi);
      const odhad = D.pozice.find((p) => p.cda && p.cda.typ === 'odhad' && p.cas < D.nejlepsi.cas);
      return `<section class="karta hero" aria-labelledby="souhrn-nadpis">
        <h2 class="hero-nadpis" id="souhrn-nadpis">Od ${datum(D.vychozi.datum)} jsi na ${trat} rychlejší o</h2>
        <p class="hero-cislo cislo">${cas(Math.abs(s.rozdilCasu))} <span class="jednotka">min</span></p>
        <p class="hero-pod">${D.nejlepsi.nazev} proti „${D.vychozi.nazev}“, CdA z jízdy ${fmt(D.vychozi.cda.hodnota, 3)} → ${m2(D.nejlepsi.cda.hodnota)}.</p>
        ${verdikt(s)}
        <p class="hero-pod">${jistota(s)}</p>
        ${odhad ? `<p class="hero-pod">${odhad.nazev} může být ještě rychlejší, zatím je to jen odhad z čelní plochy.</p>` : ''}
        <p class="pozn">${poznCas()}</p>
      </section>`;
    }
    const k = D.mobilita && D.mobilita.kycel;
    if (k && cislo(k.rezerva)) {
      const rezerva = k.rezerva >= 0;
      return `<section class="karta hero" aria-labelledby="souhrn-nadpis">
        <h2 class="hero-nadpis" id="souhrn-nadpis">${rezerva ? 'Trup můžeš snížit až o' : 'Trup zvedni aspoň o'}</h2>
        <p class="hero-cislo cislo">${rezerva ? Math.round(k.rezerva) : Math.ceil(-k.rezerva)}°</p>
        <p class="hero-pod">${D.mobilita.pozice.nazev}: kyčel využívá ${Math.round(k.vyuziti * 100)}${NB}% tvého rozsahu. Limit pro celý závod je ${Math.round(R.LIMIT * 100)}${NB}%.</p>
        <p class="pozn">${D.mobilita.video ? '' : 'Úhly z fotek s pedálem dole, odhad je spíš optimistický. '}${D.vychozi ? '' : 'Čas na kole spočítáme, až budeš mít CdA z jízdy.'}</p>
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
    return `<table class="tab"><caption class="vh">Úhly z boku, ${p.nazev}</caption>
      <thead><tr><th scope="col">Z boku</th><th scope="col">Levá</th><th scope="col">Pravá</th><th scope="col">Rozdíl</th></tr></thead>
      <tbody>${radek('Sklon trupu', 'trup')}${radek('Loket', 'loket')}${radek('Rameno', 'rameno')}${radek('Kyčel', 'kycel')}${radek('Koleno dole', 'koleno')}
      ${cislo(U.lokty) ? `<tr><th scope="row">Lokty / ramena</th><td colspan="3">${fmt(U.lokty, 2)}<span class="bunka-pod">šířka loktů proti šířce ramen, zepředu</span></td></tr>` : ''}</tbody></table>
      <p class="pozn">Rozdíl nad 5° je zvýrazněný: může jít o asymetrii, ale i o chybu měření.</p>`;
  }

  // CdA z jízdy každé pozice: pozice ukládá CdA, rozptyl kol a počet kol (jednotlivá kola ne)
  function tabulkaJizdy(P) {
    const radek = (nazev, f) => `<tr><th scope="row">${nazev}</th>${P.map((p) => `<td>${f(p.jizda)}</td>`).join('')}</tr>`;
    return `<table class="tab"><caption class="vh">CdA z jízdy podle pozic</caption>
      <thead><tr><th scope="col">Pozice</th>${P.map((p) => `<th scope="col">${p.nazev}</th>`).join('')}</tr></thead>
      <tbody>${radek('Kola', (j) => j.n)}${radek('CdA (m²)', (j) => `<span class="vyrazne">${fmt(j.prumer, 3)}</span>`)}
      ${radek('Rozptyl kol', (j) => (cislo(j.sd) ? fmt(j.sd, 3) : '–'))}${radek('95% nejistota', (j) => (cislo(j.pul) ? `±${NB}${fmt(j.pul, 3)}` : '–'))}</tbody></table>`;
  }

  // ---------- Deník ----------
  function zaznamPozice(D, p) {
    const pred = p.uhly ? D.pozice.slice(0, D.pozice.indexOf(p)).filter((x) => x.uhly).pop() || null : null; // předchozí pozice s úhly
    // Rozdíl proti předchozí pozici, jen když po zaokrouhlení není nulový
    const r = (k, d = 1) => (pred && cislo(p.uhly[k]) && cislo(pred.uhly[k]) && Math.abs(p.uhly[k] - pred.uhly[k]) >= 0.5 * 10 ** -d ? sgn(p.uhly[k] - pred.uhly[k], d) : '');
    const st = (k) => (r(k) ? `${r(k)}°` : '');
    const U = p.uhly;
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">${U && U.video ? 'Pozice z videa' : 'Pozice z fotek'}</span>${p.nazev}</h4>
      ${U ? `<ul class="hodnoty">
        ${cislo(U.trupP) ? hodnota('Trup', stup(U.trupP), st('trupP')) : ''}
        ${cislo(U.loketP) ? hodnota('Loket', stup(U.loketP), st('loketP')) : ''}
        ${cislo(U.kycelP) ? hodnota('Kyčel', stup(U.kycelP), st('kycelP')) : ''}
        ${cislo(U.lokty) ? hodnota('Lokty / ramena', fmt(U.lokty, 2), r('lokty', 2)) : ''}
      </ul>
      ${pred ? `<p class="pozn">Rozdíl proti „${pred.nazev}“.</p>` : ''}
      ${podrobnosti('Úhly levá a pravá', tabulkaUhlu(p))}` : ''}
      ${p.cdaJinak ? `<p class="zaznam-veta">CdA <b>${m2(p.cdaJinak.hodnota)}</b>, ${p.cdaJinak.zdroj}.</p>` : ''}
    </li>`;
  }

  function zaznamMobilita(D) {
    const mb = D.mobilita, k = mb.kycel, r = mb.rameno;
    const nadpis = k && cislo(k.rezerva) ? (k.rezerva >= 0 ? `Trup můžeš snížit až o ${Math.round(k.rezerva)}°` : `Trup zvedni aspoň o ${Math.ceil(-k.rezerva)}°`) : 'Testy mobility';
    const vyuziti = [k && cislo(k.vyuziti) ? `kyčel <b>${Math.round(k.vyuziti * 100)}${NB}%</b>` : '', r && cislo(r.vyuziti) ? `rameno <b>${Math.round(r.vyuziti * 100)}${NB}%</b>` : ''].filter(Boolean);
    const radky = [
      k ? `<tr><th scope="row">Kyčel, koleno k hrudi</th><td>${stup(mb.kycelMax)}</td><td>≥${NB}${stup(k.limit)}</td></tr>` : '',
      r ? `<tr><th scope="row">Rameno, paže nad hlavu</th><td>${stup(mb.ramenoMax)}</td><td>≤${NB}${stup(r.limit)}</td></tr>` : '',
    ].join('');
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">Mobilita</span>${nadpis}</h4>
      <p class="zaznam-veta">${vyuziti.length ? `V pozici „${mb.pozice.nazev}“ využívá ${vyuziti.join(', ')} tvého rozsahu. ` : ''}Limit pro celý závod je ${Math.round(R.LIMIT * 100)}${NB}% rozsahu.</p>
      ${radky ? podrobnosti('Testy mobility', `<table class="tab"><caption class="vh">Testy mobility</caption>
        <thead><tr><th scope="col">Test</th><th scope="col">Maximum</th><th scope="col">Limit v pozici</th></tr></thead>
        <tbody>${radky}</tbody></table>
        <p class="pozn">Pásma jsou orientační pravidla, ne klinické normy. Při bolesti to nech vyšetřit u fyzioterapeuta.</p>`) : ''}
    </li>`;
  }

  function zaznamPlocha(D, pozice) {
    const ref = D.refPlocha;
    const radky = pozice.map((p) => `<b>${p.nazev}</b> ${m2(p.plocha.m2)}${ref && p !== ref ? ` (${procenta((p.plocha.m2 - ref.plocha.m2) / ref.plocha.m2)})` : ''}`).join(', ');
    const odhad = pozice.find((p) => p.cda && p.cda.typ === 'odhad');
    let odhadHtml = '';
    if (odhad && D.vychozi) {
      const s = D.srovnej(D.vychozi, odhad);
      odhadHtml = `<p class="zaznam-veta">Odhad CdA z plochy <b>${m2(odhad.cda.hodnota)}</b>, na ${trat} asi o ${minut(s.rozdilCasu)} ${s.rozdilCasu <= 0 ? 'rychleji' : 'pomaleji'} než „${D.vychozi.nazev}“${odhad.cda.mimo ? ', <span class="mimo">mimo změřený rozsah</span>' : ''}.</p>${verdikt(s)}`;
    }
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">Čelní plocha</span>${pozice.map((p) => p.nazev).join(' a ')}</h4>
      <p class="zaznam-veta">${radky}${ref && pozice.some((p) => p !== ref) ? ` proti „${ref.nazev}“` : ''}.</p>
      ${odhadHtml}
    </li>`;
  }

  function zaznamJizda(D, pozice) {
    // Stejně jako aero.js: první pozice jízdy je reference, srovnává se s tou s nejnižším CdA
    const [a, ...dalsi] = pozice;
    const b = dalsi.length ? dalsi.reduce((x, y) => (y.jizda.prumer < x.jizda.prumer ? y : x)) : null;
    const s = b ? D.srovnej(a, b) : null;
    const veta = s ? `<p class="zaznam-veta"><b>${s.rychlejsi.nazev}</b> má o ${m2(Math.abs(s.d))} nižší CdA, na ${trat} je o <b>${minut(s.rozdilCasu)}</b> rychlejší.</p>` : '';
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">CdA z jízdy, ${pocetKol(pozice.reduce((x, p) => x + p.jizda.n, 0))}</span>${pozice.map((p) => p.nazev).join(' a ')}</h4>
      <ul class="hodnoty">${pozice.map((p) => hodnota(p.nazev, m2(p.jizda.prumer), cislo(p.jizda.pul) ? `±${NB}${fmt(p.jizda.pul, 3)}` : '')).join('')}</ul>
      ${veta}${verdikt(s)}
      ${podrobnosti('Kola a nejistota', tabulkaJizdy(pozice) + (s ? `<p class="pozn">${vetaPrukaznosti(s)}</p>` : ''))}
    </li>`;
  }

  // Výsledek testu výkonu je zatím jen v současné aplikaci (převede se s měřením)
  const zaznamVykon = () => `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">Test výkonu</span>Srovnání pozic</h4>
      <p class="zaznam-veta">Watty, tep a pohodlí v každé pozici najdeš zatím v testu výkonu. <a class="zaznam-odkaz" href="${CIL.vykon}">Otevřít výsledek testu</a></p>
    </li>`;

  function zaznamVarianty(D) {
    return `<li class="zaznam">
      <h4 class="zaznam-nadpis"><span class="zaznam-typ">Čelní plocha</span>Uložené varianty</h4>
      <ul class="hodnoty">${D.varianty.map((v) => hodnota(v.nazev + (v.ref ? ' (reference)' : ''), m2(v.m2), cislo(v.rozdil) ? procenta(v.rozdil) : '')).join('')}</ul>
      ${D.varianty.some((v) => v.cda) ? `<p class="pozn">${D.varianty.filter((v) => v.cda).map((v) => `${v.nazev}: CdA ${m2(v.cda)}`).join(', ')}.</p>` : ''}
    </li>`;
  }

  function stranka(D, dalsi, poradi) {
    if (D.prazdne) return `${NADPIS}<div class="vys-mrizka"><div class="vys-bok">${prazdne(poradi)}</div></div>`;
    const dny = D.dny.map((den) => {
      const z = [];
      for (const zaz of den.zaznamy) {
        if (zaz.typ === 'pozice') for (const p of zaz.pozice) z.push(zaznamPozice(D, p));
        if (zaz.typ === 'plocha') z.push(zaznamPlocha(D, zaz.pozice));
        if (zaz.typ === 'vykon') z.push(zaznamVykon());
        if (zaz.typ === 'jizda') z.push(zaznamJizda(D, zaz.pozice));
      }
      if (den.mobilita) z.push(zaznamMobilita(D));
      return `<li class="osa-den">
        <h3 class="osa-datum"><time datetime="${den.datum}">${datum(den.datum)}</time><small>${denVTydnu(den.datum)}</small></h3>
        <div class="osa-telo"><ul class="zaznamy">${z.join('')}</ul></div>
      </li>`;
    });
    // Varianty čelní plochy a ručně zadaný test výkonu nemají datum
    if (D.bezData.varianty || D.bezData.vykon) {
      dny.push(`<li class="osa-den">
        <h3 class="osa-datum">Bez data</h3>
        <div class="osa-telo"><ul class="zaznamy">${D.bezData.varianty ? zaznamVarianty(D) : ''}${D.bezData.vykon ? zaznamVykon() : ''}</ul></div>
      </li>`);
    }
    return `${NADPIS}
      <div class="vys-mrizka">
        <div class="vys-bok">${souhrn(D)}${dalsiKrok(D, dalsi)}</div>
        <section class="vys-hlavni" aria-labelledby="denik-nadpis">
          <h2 class="denik-nadpis" id="denik-nadpis">Deník měření</h2>
          <ol class="osa">${dny.join('')}</ol>
          ${D.pozice.length ? `<p class="pozn">Název pozice, čelní plochu a CdA k ní upravíš v <a class="zaznam-odkaz" href="${CIL.mojePozice}">Moje pozice</a>.</p>` : ''}
        </section>
      </div>`;
  }

  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch (e) { return null; } };

  // Vykreslí Výsledky do el. mereni, poradi a cil jsou z ../app.js (texty měření, pořadí trasy, odkazy do současné aplikace),
  // dalsi je další měření trasy (stejné jako na Domů).
  window.wattifVysledkyVykresli = (el, { mereni, poradi, cil, dalsi }) => {
    M = mereni; CIL = cil;
    const kalk = window.wattifKalkulacka;
    trat = kalk.nazevTrate();
    pwr = kalk.hodnoty.pwr;
    el.innerHTML = stranka(R.data(cti('aero.pos.v1'), cti('aero.v1'), kalk.hodnoty), dalsi, poradi);
  };
}
