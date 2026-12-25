/* CdA z jízdy (adresa /nova/#cda): vybraný návrh A Kroky z navrhy/cda v repozitáři wattIF. Začíná volbou Doma, nebo Venku a na trase stačí
   jedno z nich (pokyn autora 25. 12. 2026, je zima). Doma vede na výkon 2 × 20 min (../vykon/). Venku se jede 8 kol v pořadí 2, 4 a 2,
   mezi nimi změna na kole s videem, pak soubor .fit a výsledek v minutách. Hledání kol a porovnání jsou z návrhu (vypocet.js, styles.css,
   kopíruje je nastroje/mereni-do-aplikace.mjs), záznam čte /fit.js, CdA každého kola počítá /jizda.js jako současná aplikace.
   Telefon je při jízdě v kapse: ukládají se jen časy klepnutí, takže test přežije zavřenou aplikaci. Soubor zůstává v telefonu. */
'use strict';
{
  const { t, zapis, procent } = window.wattifJazyk;
  const C = window.wattifCda, N = window.wattifNavod, P = window.wattifPole, V = window.wattifVypocet, KALK = window.wattifKalkulacka, KRESBY = window.wattifKresby;
  const MERIT = window.wattifMerit, SOUHLAS = MERIT.souhlas, VYKON = window.wattifTestVykonu;
  const $ = (s) => obsah.querySelector(s);
  const NB = '\u00a0', OPUSTENY = 3 * 3600e3; // ms
  const POZICE = 'aero.pos.v1', BEH = 'aero.cda';
  const OBVYKLE = [0.15, 0.45], HMOTNOST = [30, 250]; // m² jako v aero.js, kg jezdce s kolem

  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch { return null; } };
  const uloz = (klic, x) => { try { localStorage.setItem(klic, JSON.stringify(x)); return true; } catch { return false; } };
  const min = (s) => `${V.cas(s)}${NB}min`;

  // ---------- Rozjetý test: { prvni: pozice, mereni: id pozice 2 z Měřit nebo null, casy: [klepnutí v ms: začátek, konec, začátek …] } ----------
  function nactiBeh() {
    const b = cti(BEH), ted = Date.now();
    const plati = [1, 2].includes(b?.prvni) && Array.isArray(b.casy) && b.casy.length > 0 && b.casy.length <= 2 * C.BLOKY.length && b.casy.every((x, i) => x > (b.casy[i - 1] ?? 0) && x <= ted);
    return plati && (b.casy.length === 2 * C.BLOKY.length || ted - b.casy.at(-1) < OPUSTENY) ? b : null;
  }
  let beh = nactiBeh(), krok = -1, nastaveni = null, zaznam = null, obsah = null, po = {}; // krok -1 je volba Doma, nebo Venku
  const zahod = () => { beh = zaznam = null; krok = 0; nastaveni = VYKON.vychozi(); try { localStorage.removeItem(BEH); } catch { /* zakázané úložiště */ } };
  function faze() {
    if (!SOUHLAS.dan()) return 'souhlas';
    if (zaznam) return 'vysledek';
    if (!beh) return krok < 0 ? 'kde' : 'priprava';
    return beh.casy.length === 2 * C.BLOKY.length ? 'nahraj' : beh.casy.length % 2 ? 'jizda' : 'zmena';
  }
  const cast = () => (beh.casy.length - 1) >> 1; // která ze 3 částí se jede, nebo je právě dojetá
  const poz = (i) => { const { prvni } = beh || nastaveni; return i % 2 ? 3 - prvni : prvni; };
  /** Návod ke změně do pozice p. Krok „Nech kolo v trenažéru“ (s.1) venku neplatí. */
  const navod = (p) => { const z = N.doPozice(beh.mereni, p); return z && { ...z, kroky: z.kroky.filter((k) => k.id !== 's.1') }; };

  // ---------- Obrazovky ----------
  const ik = (d) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
  const NARADI = '<path d="M20.5 6.5a4.8 4.8 0 0 1-6.6 5.4L7 18.8a2 2 0 0 1-2.8-2.8l6.9-6.9A4.8 4.8 0 0 1 16.5 2.5L13.8 5.2l.7 3.3 3.3.7z"/>';
  const VECI = [
    ['c.wattmetr', '<circle cx="12" cy="12" r="5"/><path d="M12 12 20 4M12 12l-8 8"/><path d="M18.5 2.5l3 3M2.5 18.5l3 3"/>'],
    ['c.snimac', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 10V3.5M10.3 13l-5.7 3.3M13.7 13l5.7 3.3"/>'],
    ['c.pocitac', '<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M8.5 14.5l2.5-3 2 2 2.5-3.5"/>'],
    ['p.naradi', NARADI],
  ];
  const nadpis = (text, trida = 'nadpis') => `<h1 class="${trida}" tabindex="-1">${text}</h1>`;
  const popis = (text) => `<p class="popis">${text}</p>`;
  const hlavni = (akce, text) => `<button type="button" class="tlacitko-hlavni" data-akce="${akce}">${text}</button>`;
  const konec = () => `<button type="button" class="tiche" data-akce="konec">${t('x.konec')}</button>`;
  /** Pruh kroků: 3 kroky přípravy, 5 kroků venku, soubor a výsledek. */
  function pruh(f) {
    if (f === 'kde') return '';
    const k = { priprava: krok, jizda: 3 + 2 * (beh && cast()), zmena: 4 + 2 * (beh && cast()), nahraj: 8, vysledek: 9 }[f];
    return `<div class="pruh">${f === 'priprava' ? `<button type="button" class="kulate" data-akce="zpet" aria-label="${t('zpet')}">${ik('<path d="M14.5 5 8 12l6.5 7"/>')}</button>` : ''}
      <ol class="useky" aria-label="${t('krok', { n: k + 1, m: 10 })}">${Array.from({ length: 10 }, (_, j) => `<li${j <= k ? ' class="je-plny"' : ''}></li>`).join('')}</ol></div>`;
  }
  // Okruh shora. Jedna dráha = jedno kolo, od vnější k vnitřní, barva je pozice.
  const cesta = (o) => { const p = 360 - o, d = 280 - o, r = Math.min(118 - o, 140 - o); return `M180 ${d}H${o + r}A${r} ${r} 0 0 1 ${o} ${d - r}V${o + r}A${r} ${r} 0 0 1 ${o + r} ${o}H${p - r}A${r} ${r} 0 0 1 ${p} ${o + r}V${d - r}A${r} ${r} 0 0 1 ${p - r} ${d}Z`; };
  const drahy = () => C.BLOKY.flatMap((n, i) => Array(n).fill(i)).map((i, n) => `<path class="draha je-${poz(i)}" d="${cesta(8 + n * 10.5 + i * 7)}"/>`).join('');
  const karta = (obraz, misto) => `<span class="volba-obraz"><span class="vrstva">${obraz}</span></span><span class="volba-nazev">${t(`c.misto.${misto}`)}<small>${t(`c.meri.${misto}`)}</small></span>`;

  const FAZE = {
    souhlas: () => `${nadpis(t('m.jizda'))}${SOUHLAS.html('cda')}`,

    kde: () => `${nadpis(t('c.kde'))}<div class="volby">
      <a class="volba" href="#vykon">${karta(KRESBY.bok, 'doma')}</a>
      <button type="button" class="volba" data-akce="venku">${karta(`<svg viewBox="0 0 360 280" aria-hidden="true">${drahy()}<path class="cara" d="M180 167V280"/></svg>`, 'venku')}</button></div>`,

    priprava: () => [
      () => `${nadpis(t('m.jizda'))}${popis(t('c.potrebujes'))}<ul class="veci">${VECI.map(([n, d]) => `<li>${ik(d)}<span>${t(n)}</span></li>`).join('')}</ul>${hlavni('dal', t('c.mam'))}`,
      () => `${nadpis(t('c.kudy'))}<div class="okruh"><svg viewBox="0 0 360 280" aria-hidden="true"><path class="silnice" d="${cesta(22)}"/><path class="cara" d="M180 244V272"/></svg><p class="okruh-stred"><b class="cislo">${t('c.okruh')}</b><span>${t('c.bezBrzdeni')}</span></p></div>
        <p class="dulezite"><strong>${t('c.bezVetru')}</strong> ${t('c.vitr')}</p>${hlavni('dal', t('c.mamOkruh'))}`,
      () => `${nadpis(t('c.jak'))}<ol class="poradi">${C.BLOKY.map((n, i) => `<li class="je-${poz(i)}" data-n="${n}"><b>${n}</b><span>${t(`c.kola.${n}`)}</span><span>${t('e.pozice', { n: poz(i) })}</span></li>`).join(`<li class="mezi" aria-label="${t('c.zmena')}">${ik(NARADI)}</li>`)}</ol>
        ${popis(t('c.tempo'))}
        <div class="na-kole" role="group" aria-label="${t('x.naKole')}"><span>${t('x.naKole')}</span>${[1, 2].map((p) => `<button type="button" class="cip" data-prvni="${p}" aria-pressed="${nastaveni.prvni === p}">${t('e.pozice', { n: p })}</button>`).join('')}</div>
        ${hlavni('start', t('d.zacit'))}`,
    ][krok](),

    jizda: () => { const n = C.BLOKY[cast()]; return `${nadpis(t('e.pozice', { n: poz(cast()) }), 'co')}
      <p class="kolik-kol"><b class="cislo">${n}</b>${t(`c.kola.${n}`)}</p><p class="popis stred">${t('c.telefon')}</p>${konec()}${hlavni('klepnuto', t('c.odjeto'))}`; },

    zmena: () => {
      const p = poz(cast() + 1), z = navod(p);
      return `${nadpis(z ? z.nadpis : t('x.prejdi', { n: p }), 'co')}${z ? N.html(z) : ''}${konec()}${hlavni('klepnuto', t('x.druha', { n: p }))}`;
    },

    nahraj: () => `${nadpis(t('x.nahraj'))}${popis(t('c.soubor'))}<p class="chyba" id="chyba" role="alert"></p><input type="file" id="fit" multiple hidden>${konec()}${hlavni('soubor', t('x.vybrat'))}`,

    vysledek: () => {
      const { m, temp, naboj } = zaznam.vstup, v = vysledek();
      // Teplotu, kterou cyklopočítač nezapsal, a hmotnost, kterou jezdec nezadal, má výsledek rovnou na očích
      return `<div id="verdikt" aria-live="polite">${verdikt(v)}</div><details${zaznam.doplnit || v.mimo ? ' open' : ''}><summary>${t('c.upresnit')}</summary><div class="upresnit">
        <label>${t('pole.temp')} (°C) <input type="text" inputmode="decimal" autocomplete="off" value="${zapis(temp)}" data-upresnit="temp"></label>
        <label>${t('c.hmotnost')} (kg) <input type="text" inputmode="decimal" autocomplete="off" value="${zapis(m)}" data-upresnit="m"></label>
        <label>${t('c.meric')} <select data-upresnit="naboj"><option value="">${t('c.klika')}</option><option value="1"${naboj ? ' selected' : ''}>${t('c.naboj')}</option></select></label></div></details>
        ${v.plati ? hlavni('ulozit', t('ulozit')) : hlavni('znovu', t('x.znovu'))}`;
    },
  };

  // ---------- Výpočet ----------
  /** CdA každého kola a porovnání pozic. { plati: false, mimo } = číslo, které u jezdce na kole nevychází. */
  function vysledek() {
    const { kola, alt, vstup: { m, temp, naboj } } = zaznam, p = V.parametry({ ...KALK.hodnoty, mr: m, mb: 0, temp, alt, ...(naboj && { eff: 100 }) });
    const laps = kola.map((k) => ({ recs: k.recs, label: k.poz })), useky = buildSegs(laps, p.eff, p.m, p.rho, null);
    const v = C.porovnej(laps.map((l) => ({ poz: l.label, cda: fitVE(useky.filter((u) => u.lap === l), [l.label], p.crr)?.cda[0] })), KALK.hodnoty); // čas je na závodě z Kalkulačky, ne v podmínkách testu
    const mimo = v.cda.find((x) => !(x >= OBVYKLE[0] && x <= OBVYKLE[1]));
    return { ...v, mimo, plati: mimo === undefined && !v.foukalo };
  }
  function verdikt(v) {
    if (v.mimo !== undefined) return `${nadpis(t('x.neplati'))}${popis(t('c.mimo', { n: `${V.fmt(v.mimo, 3)}${NB}m²` }))}`;
    if (v.foukalo) return `${nadpis(t('x.neplati'))}${popis(t('c.foukalo', { n: procent(V.fmt(v.rozptyl, 0)) }))}`;
    const [h, text] = v.prukazne ? [t('c.rychlejsi', { p: v.lepsi, n: min(v.usetreno) }), t('c.rozsah', { trat: KALK.nazevTrate(), od: V.cas(v.od), do: min(v.do) })]
      : [t('c.stejne'), t('c.nejvys', { n: procent(V.fmt(v.nejvys, 1)) })];
    return `${nadpis(h)}${popis(text + (v.prukazne && v.lepsi !== beh.prvni ? ` ${t('x.prejdi', { n: v.lepsi })}.` : ''))}
      <dl class="dvojice">${v.cda.map((c, i) => `<div class="je-${i + 1}"><dt>${t('c.cda', { n: i + 1 })}</dt><dd class="cislo">${V.fmt(c, 3)}<small> m²</small></dd></div>`).join('')}</dl>`;
  }
  const median = (a) => (a.length ? a.sort((x, y) => x - y)[a.length >> 1] : null);
  async function zeSouboru(soubory) {
    let r;
    try {
      const R = (await Promise.all(soubory.map(readFitFile))).flatMap((f) => f.records).sort((a, b) => a.t - b.t);
      r = C.najdiKola(R, C.BLOKY.map((_, i) => ({ poz: poz(i), od: beh.casy[2 * i], do: beh.casy[2 * i + 1] })));
    } catch { r = { chyba: 'soubor' }; }
    if (faze() !== 'nahraj' || !$('#chyba')) return; // jezdec mezitím odešel
    if (r.chyba) {
      $('#chyba').textContent = r.chyba === 'chybi' ? t('c.chybi', { co: r.co.map((k) => t(`c.co.${k}`)).join(', ') }) : r.chyba === 'malo' ? t('c.malo', { n: r.poz }) : t(r.chyba === 'mezery' ? 'c.mezery' : `x.chyba.${r.chyba}`);
      return;
    }
    const vse = r.kola.flatMap((k) => k.recs), temp = median(vse.map((x) => x.temp).filter((x) => x != null)), { mr, mb } = KALK.hodnoty;
    zaznam = { kola: r.kola, alt: median(vse.map((x) => x.alt)), doplnit: temp === null || !(P.zadane('mr') > 0), vstup: { temp: temp ?? KALK.hodnoty.temp, m: mr + mb, naboj: false } };
    vykresli();
  }
  /** Jen přepočítá, pole zůstanou: klepnutí na Uložit hned po opravě čísla se nesmí ztratit. */
  function upresni(el) {
    const co = el.dataset.upresnit, x = co === 'naboj' ? el.value === '1' : co === 'temp' ? P.zkontroluj('temp', el.value) : V.cislo(el.value);
    if (co === 'temp' && !Number.isFinite(x) || co === 'm' && !(x >= HMOTNOST[0] && x <= HMOTNOST[1])) { el.setAttribute('aria-invalid', 'true'); return; }
    el.removeAttribute('aria-invalid');
    zaznam.vstup[co] = x;
    const v = vysledek(), b = $('.krok > .tlacitko-hlavni');
    $('#verdikt').innerHTML = verdikt(v);
    // Safari zahodí klepnutí, během kterého se text tlačítka vymění, proto jen když se opravdu mění
    if (v.plati !== (b.dataset.akce === 'ulozit')) [b.dataset.akce, b.textContent] = v.plati ? ['ulozit', t('ulozit')] : ['znovu', t('x.znovu')];
  }
  /** CdA patří k pozicím z Měřit do stejného pole jako ze současné aplikace, takže ho vidí Výsledky, Profil i Moje pozice. */
  function ulozVysledek() {
    const v = vysledek(), ulozene = cti(POZICE), pozice = Array.isArray(ulozene) ? ulozene : [], i = pozice.findIndex((r) => beh.mereni && r?.id === beh.mereni);
    const nova = (n) => MERIT.novaPozice(t('e.pozice', { n }), new Date(beh.casy[0]).toISOString());
    const kam = i < 0 ? [nova(1), nova(2)] : [pozice[i - 1]?.merit && !pozice[i - 1].merit.zmena ? pozice[i - 1] : nova(1), pozice[i]]; // Měřit ukládá pozici 1 hned před pozicí 2
    kam.forEach((r, k) => {
      const { n, prumer, sd } = v.pozice[k], z = (x) => Math.round(x * 1e6) / 1e6; // 4 místa by ve Výsledcích posunula čas o sekundu
      r.cda = { value: z(prumer), sd: z(sd), laps: n, source: 'jízda', wind: false, date: new Date(beh.casy[0]).toLocaleDateString('sv') };
      if (!pozice.includes(r)) pozice.push(r);
    });
    if (!uloz(POZICE, pozice)) { po.hlaseni(t('e.neulozeno')); return; }
    KALK.nastav({ cda: Math.round(v.cda[v.lepsi - 1] * 1000) / 1000 }); // Kalkulačka počítá čas s tím, co je změřené
    zahod(); krok = -1; po.ulozeno();
  }

  // ---------- Vykreslení a řízení ----------
  function vykresli(novy = true, zpet = false) {
    const f = faze();
    document.body.dataset.faze = f;
    document.querySelector('.hlavicka').hidden = document.querySelector('.lista').hidden = f === 'jizda' || f === 'zmena'; // venku jen test
    obsah.innerHTML = f === 'souhlas' ? FAZE[f]() : `${pruh(f)}<section class="krok${novy ? ` smer-${zpet ? 'zpet' : 'dal'}` : ''}">${FAZE[f]()}</section>`;
    if (f === 'souhlas') $('[data-akce="souhlasim"]').disabled = true;
    if ($('#video')) N.spust(obsah, navod(poz(cast() + 1)));
    if (novy) { $('h1').focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  const AKCE = {
    souhlasim: () => { if (SOUHLAS.uloz()) vykresli(); else po.hlaseni(t('e.neulozeno')); },
    venku: () => { krok = 0; vykresli(); }, dal: () => { krok++; vykresli(); }, zpet: () => { krok--; vykresli(true, true); },
    start: () => { beh = { prvni: nastaveni.prvni, mereni: nastaveni.mereni, casy: [Date.now()] }; uloz(BEH, beh); vykresli(); },
    klepnuto: () => { beh.casy.push(Date.now()); uloz(BEH, beh); vykresli(); },
    konec: (b) => { // ptá se podruhé: v kapse se displeje dotkne cokoli
      if (b.dataset.jiste) { zahod(); vykresli(); return; }
      b.dataset.jiste = 'ano'; b.textContent = t('x.konecJiste');
      setTimeout(() => { delete b.dataset.jiste; b.textContent = t('x.konec'); }, 5000);
    },
    znovu: () => { zahod(); vykresli(); },
    soubor: () => $('#fit').click(), ulozit: ulozVysledek,
    'video-zpet': () => N.skoc(-1), 'video-dal': () => N.skoc(1),
  };
  let minule = null;
  function klepnuti(e) {
    const b = e.target.closest('button');
    // Dvojí klepnutí na Mám odjeto by přeskočilo změnu na kole: tlačítko dalšího kroku je na stejném místě
    if (!b || (b.dataset.akce === 'klepnuto' && minule && !minule.b.isConnected && performance.now() - minule.cas < 600)) return;
    minule = { b, cas: performance.now() };
    if (b.dataset.prvni) { nastaveni.prvni = Number(b.dataset.prvni); vykresli(false); $(`[data-prvni="${nastaveni.prvni}"]`).focus(); minule = null; } else AKCE[b.dataset.akce](b);
  }

  window.wattifJizda = {
    /** Čeká rozjetý test na jezdce? Po novém spuštění se aplikace otevře rovnou na něm. */
    bezi: () => !!beh && Date.now() - beh.casy.at(-1) < OPUSTENY,
    /** Ukáže test v el. ulozeno() po uložení, hlaseni(text) nad lištou. kam = venku přeskočí volbu, kde se bude měřit. */
    zobraz(el, volani, kam) {
      po = volani;
      if (!obsah) {
        obsah = el;
        obsah.addEventListener('click', klepnuti);
        obsah.addEventListener('change', (e) => {
          if (e.target.id === 'souhlas') $('[data-akce="souhlasim"]').disabled = !e.target.checked;
          if (e.target.id === 'fit' && e.target.files.length) { zeSouboru([...e.target.files]); e.target.value = ''; }
          if (e.target.dataset.upresnit) upresni(e.target);
        });
      }
      nastaveni = VYKON.vychozi();
      krok = kam === 'venku' ? 0 : -1;
      vykresli(false);
    },
    odejdi() { document.querySelector('.hlavicka').hidden = document.querySelector('.lista').hidden = false; delete document.body.dataset.faze; obsah.innerHTML = ''; },
  };
}
