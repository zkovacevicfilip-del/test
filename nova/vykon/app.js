/* Výkon ve 2 pozicích (adresa /nova/#vykon): vybraný návrh B Profil z navrhy/vykon v repozitáři wattIF. V každé pozici 20 min
   lehkým tempem, mezi nimi změna na kole s videem, pak soubor .fit a výsledek ve wattech. Výpočet i styly jsou z návrhu
   (vypocet.js, styles.css, kopíruje je nastroje/mereni-do-aplikace.mjs), záznam čte /fit.js.
   Test začíná pozicí, která je zrovna na kole. Další test se tak jede v opačném pořadí a růst tepu během jízdy se vyruší.
   Fázi určují hodiny a uložené začátky intervalů, takže test přežije zhasnutý displej i zavřenou aplikaci.
   Výsledek i soubor zůstávají v telefonu. */
'use strict';
{
  const { t, zapis, procent } = window.wattifJazyk;
  const V = window.wattifVykon, N = window.wattifNavod, K = window.wattifKamera, P = window.wattifPole, SOUHLAS = window.wattifMerit.souhlas;
  const $ = (s) => obsah.querySelector(s);
  const NB = '\u00a0', DELKA = V.DELKA * 1000, OPUSTENY = 3 * 3600e3; // ms
  const AERO = 'aero.v1', BEH = 'aero.vykon';
  const MEZE = { w: [50, 600], tep: [60, 220], nastaveni: [50, 500] };
  // Změny z ../merit/zmeny.js, které jdou proti sobě: zpátky do pozice 1 vede ta opačná
  const OPAK = Object.fromEntries([['sedlo-nahoru', 'sedlo-dolu'], ['sedlo-dopredu', 'sedlo-dozadu'], ['operky-nahoru', 'operky-dolu'], ['operky-dozadu', 'operky-dopredu'],
    ['nastavce-nahoru', 'nastavce-dolu'], ['operky-k-sobe', 'operky-od-sebe'], ['spicka-dolu', 'spicka-nahoru'], ['kufry-dozadu', 'kufry-dopredu']].flatMap(([a, b]) => [[a, b], [b, a]]));

  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch { return null; } };
  const uloz = (klic, x) => { try { localStorage.setItem(klic, JSON.stringify(x)); return true; } catch { return false; } };
  const v = (x, [od, po]) => Number.isFinite(x) && x >= od && x <= po;
  const watty = (w) => `${Math.round(w)}${NB}W`;

  /** Pozice z Měřit, mezi kterými se něco změnilo (pozice 2 nese merit.zmena). */
  const zMerit = () => { const p = cti('aero.pos.v1'); return (Array.isArray(p) ? p : []).filter((r) => typeof r?.id === 'string' && Object.hasOwn(OPAK, String(r.merit?.zmena))); };

  // ---------- Rozjetý test: { prvni: pozice, w, mereni: id pozice 2 z Měřit nebo null, od: [začátky intervalů v ms] } ----------
  function nactiBeh() {
    const b = cti(BEH), ted = Date.now();
    const plati = [1, 2].includes(b?.prvni) && v(b.w, MEZE.nastaveni) && Array.isArray(b.od) && [1, 2].includes(b.od.length) && b.od.every((x) => v(x, [0, ted]));
    return plati && (b.od.length === 2 || ted - b.od[0] < OPUSTENY) ? b : null;
  }
  let beh = nactiBeh(), nastaveni = null, vysledek = null, obsah = null, po = {}, ukazano = '', casovac = 0;
  const zahod = () => { beh = vysledek = null; try { localStorage.removeItem(BEH); } catch { /* zakázané úložiště */ } };

  /** Co je nastavené před testem: pozice, která je teď na kole, a lehké watty. */
  function vychozi() {
    const posledni = V.testy(cti(AERO)?.pwr).pop(), mereni = zMerit().pop()?.id ?? null, stejne = posledni && (posledni.mereni ?? null) === mereni;
    return { mereni, prvni: stejne ? posledni.intervaly[1].poz : mereni ? 2 : 1, w: v(posledni?.w, MEZE.nastaveni) ? posledni.w : V.lehce(P.zadane('pwr')) };
  }
  const test = () => beh || nastaveni;
  const poradi = () => [test().prvni, 3 - test().prvni];
  const interval = () => beh.od.length - 1;
  const uplynulo = () => (Date.now() - beh.od[interval()]) / 1000; // s
  function faze() {
    if (!SOUHLAS.dan()) return 'souhlas';
    if (vysledek) return 'vysledek';
    if (!beh) return 'priprava';
    return uplynulo() < V.DELKA ? 'jizda' : interval() ? 'cisla' : 'zmena';
  }
  /** Prvních 5 min první pozice se watty ladí, nepočítají se. */
  const ladi = () => interval() === 0 && uplynulo() < V.USTALENI;
  const obraz = () => { const f = faze(); return f + (f === 'jizda' ? `${interval()}${ladi()}` : ''); };

  /** Změna na kole do pozice poz, nebo null, když ji aplikace nezná. */
  function zmena(poz) {
    const m = zMerit().find((r) => r.id === beh.mereni)?.merit;
    if (!m) return null;
    const id = poz === 2 ? m.zmena : OPAK[m.zmena], vyska = /^sedlo-(nahoru|dolu)$/.test(id);
    return vyska && !v(m.mm, [1, 99]) ? null : N.zmena(id, vyska ? m.mm : null);
  }

  // ---------- Obrazovky ----------
  const hlavni = (akce, text) => `<button type="button" class="tlacitko-hlavni" data-akce="${akce}">${text}</button>`;
  const popis = (text) => `<p class="popis">${text}</p>`;
  const konec = () => `<button type="button" class="tiche" data-akce="konec">${t('x.konec')}</button>`;
  const KLIC = '<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 6.5a4.8 4.8 0 0 1-6.6 5.4L7 18.800a2 2 0 0 1-2.800-2.800l6.900-6.900A4.800 4.800 0 0 1 16.500 2.500L13.800 5.200l.7 3.300 3.300.7z"/></svg>';
  // Pokyn autora 25. 12. 2026: důrazně, kdo to přepálí, měří zbytečně. Před startem i po celou jízdu.
  const prepal = () => `<p class="varovani"><svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5 22 20.5H2z"/><path d="M12 10v5M12 17.8v.01"/></svg>${t('x.prepal')}</p>`;
  /** Profil testu: výška = watty proti závodu (u výsledku už na závodu nezáleží), obsah(poz) = text v intervalu. */
  const profil = (obsahUseku) => {
    const zavod = vysledek ? NaN : P.zadane('pwr');
    return `<div class="profil-testu${zavod > 0 ? '' : ' bez-zavodu'}" aria-hidden="true">${zavod > 0 ? `<span class="zavod">${t('x.zavod', { w: watty(zavod) })}</span>` : ''}
      ${poradi().map((poz, i) => `<span class="usek je-${poz}" data-usek="${i}"><i></i><b>${obsahUseku(poz)}</b></span>`).join(`<span class="mezi">${KLIC}</span>`)}</div>`;
  };
  const nastavWatty = () => `<div class="nasednuti" role="group" aria-label="${t('x.watty')}"><span>${t('x.watty')}</span>
      <button type="button" class="kulate" data-watty="-5" aria-label="${t('x.min')}">−</button>
      <output class="cislo" id="watty"></output>
      <button type="button" class="kulate" data-watty="5" aria-label="${t('x.vic')}">+</button></div>`;
  /** „Pozice 2 bere 9 W“. Používají i Výsledky. */
  const verdikt = (r) => (r.bere ? t(r.bere < 0 ? 'x.bere' : 'x.pridava', { w: watty(Math.abs(r.watty[1] - r.watty[0])) }) : t('x.nebere'));

  const FAZE = {
    souhlas: () => `<h1 class="nadpis" tabindex="-1">${t('m.vykon')}</h1>${SOUHLAS.html('vykon')}`,

    priprava: () => `<h1 class="nadpis" tabindex="-1">${t('m.vykon')}</h1>
      ${profil((poz) => `${poz}<small>${t('x.lehce')}</small>`)}
      ${prepal()}
      <p class="lehce"><strong>${t('x.lehke')}</strong> ${t('x.mluvit')}</p>
      ${nastavWatty()}
      <div class="na-kole" role="group" aria-label="${t('x.naKole')}"><span>${t('x.naKole')}</span>${[1, 2].map((p) => `<button type="button" class="cip" data-prvni="${p}" aria-pressed="${nastaveni.prvni === p}">${t('e.pozice', { n: p })}</button>`).join('')}</div>
      ${popis(t('x.zaznam'))}${hlavni('start', t('x.start'))}`,

    jizda: () => `<h1 class="co" tabindex="-1">${t('e.pozice', { n: poradi()[interval()] })}</h1>
      <p class="cas cislo" role="timer" id="cas"></p>
      ${ladi() ? `<p class="kolik">${t('x.uber')}</p>${nastavWatty()}` : `<p class="kolik">${t('x.tempo', { w: watty(beh.w) })}</p>${popis(t('x.drz'))}`}
      ${prepal()}
      ${profil((poz) => poz)}${konec()}`,

    zmena: () => {
      const poz = poradi()[1], z = zmena(poz);
      return `<h1 class="co" tabindex="-1">${z ? z.nadpis : t('x.prejdi', { n: poz })}</h1>${z ? N.html(z) : profil((p) => p)}${konec()}${hlavni('druha', t('x.druha', { n: poz }))}`;
    },

    cisla: () => `<h1 class="nadpis" tabindex="-1">${t('x.nahraj')}</h1>${popis(t('x.soubor'))}<p class="chyba" id="chyba" role="alert"></p>
      <input type="file" id="fit" multiple hidden>
      <details><summary>${t('x.opsat')}</summary><div class="opis">${poradi().map((poz) => `<fieldset><legend>${t('x.prumer', { n: poz })}</legend>
          <label>${t('x.watty')} <input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" data-cislo="w" data-poz="${poz}"></label>
          <label>${t('x.tep')} <input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" data-cislo="tep" data-poz="${poz}"></label></fieldset>`).join('')}
        <p class="chyba" id="chyba-cisel" role="alert"></p>
        <button type="button" class="tlacitko" data-akce="spocitat">${t('x.spocitat')}</button></div></details>
      ${konec()}${hlavni('soubor', t('x.vybrat'))}`,

    vysledek: () => {
      const r = V.porovnej([...V.testy(cti(AERO)?.pwr), vysledek]), u = (poz) => vysledek.intervaly.find((i) => i.poz === poz);
      if (!r.plati) return `<h1 class="nadpis" tabindex="-1">${t('x.neplati')}</h1>
        ${popis(`${t(`x.vada.${r.vada.co}`, { n: r.vada.poz, o: procent(zapis((r.vada.o || 0).toFixed(0))) })} ${t('x.stejne')}`)}
        ${profil((poz) => watty(u(poz).w))}${hlavni('znovu', t('x.znovu'))}`;
      return `<h1 class="nadpis" tabindex="-1">${verdikt(r)}</h1>
        ${popis(t('x.sum', { n: procent(zapis(Math.abs(r.rozdil).toFixed(1))), m: procent(V.SUM) }))}
        <dl class="dvojice">${r.watty.map((w, i) => `<div class="je-${i + 1}"><dt>${t('e.pozice', { n: i + 1 })}</dt><dd class="cislo">${watty(w)}</dd></div>`).join('')}</dl>
        <p class="popis stred">${t('x.priTepu', { n: Math.round(r.tep) })}</p>
        ${profil((poz) => t('x.tepu', { n: Math.round(u(poz).tep) }))}
        ${popis(t(r.testu === 2 ? 'x.dva' : 'x.jeden'))}${hlavni('ulozit', t('ulozit'))}`;
    },
  };

  // ---------- Vykreslení ----------
  function ukazWatty() {
    const { w } = test(), zavod = P.zadane('pwr'), el = $('#watty');
    if (el) { el.textContent = w; $('[data-watty="-5"]').disabled = w <= MEZE.nastaveni[0]; $('[data-watty="5"]').disabled = w >= MEZE.nastaveni[1]; }
    if (zavod > 0) $('.profil-testu')?.style.setProperty('--vyska', Math.min(1, w / zavod));
  }
  function ukazCas() {
    const zbyva = Math.max(0, Math.ceil(V.DELKA - uplynulo()));
    $('#cas').textContent = `${Math.floor(zbyva / 60)}:${String(zbyva % 60).padStart(2, '0')}`;
    for (const el of obsah.querySelectorAll('[data-usek]')) el.style.setProperty('--hotovo', Math.max(0, Math.min(1, interval() - el.dataset.usek + uplynulo() / V.DELKA)));
  }
  function vykresli(novy = true) {
    const f = faze(), testuje = f === 'jizda' || f === 'zmena';
    ukazano = obraz();
    document.body.dataset.faze = f;
    document.querySelector('.hlavicka').hidden = document.querySelector('.lista').hidden = testuje; // při testu jen test
    K.displej(testuje);
    obsah.innerHTML = f === 'souhlas' ? FAZE[f]() : `<section class="krok${novy ? ' smer-dal' : ''}">${FAZE[f]()}</section>`;
    if (f === 'souhlas') $('[data-akce="souhlasim"]').disabled = true;
    else ukazWatty();
    if (f === 'jizda') ukazCas();
    if ($('#video')) N.spust(obsah, zmena(poradi()[1]));
    if (novy) { $('h1').focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  /** Běží, dokud běží interval, i když je zrovna otevřená jiná obrazovka: konec intervalu se ozve vždy. */
  function tik() {
    const f = faze(), dalsi = obraz();
    if (f !== 'jizda') { clearInterval(casovac); if (ukazano.startsWith('jizda')) K.pip(3); }
    if (obsah.hidden) ukazano = dalsi;
    else if (dalsi !== ukazano) vykresli(f !== 'jizda');
    else if (f === 'jizda') ukazCas();
  }
  const jed = () => { clearInterval(casovac); casovac = setInterval(tik, 250); };
  // Skrytá stránka časovač zpomalí a zámek displeje pustí: po návratu hned srovnat
  document.addEventListener('visibilitychange', () => { if (!document.hidden && beh && obsah?.hidden === false) { tik(); K.displej(/jizda|zmena/.test(faze())); } });

  // ---------- Řízení ----------
  function zacni(i) {
    K.pip(); // zvuk smí začít jen z klepnutí
    if (i) beh.od.push(Date.now()); else beh = { ...nastaveni, od: [Date.now()] };
    uloz(BEH, beh); vykresli(); jed();
  }
  function hotovo(intervaly) { vysledek = { datum: new Date(beh.od[0]).toISOString(), mereni: beh.mereni, w: beh.w, intervaly }; vykresli(); }
  async function zeSouboru(soubory) {
    let I;
    // Kdo záznam o přestávce ukončil, má dva soubory a výběr je dá v libovolném pořadí
    try { I = V.zJizdy((await Promise.all(soubory.map(readFitFile))).flatMap((f) => f.records).sort((a, b) => a.t - b.t), beh.od.map((od, i) => ({ poz: poradi()[i], od, do: od + DELKA })), { zaznam: pwZaznam, prumerZ: avgOf }); } catch { I = { chyba: 'soubor' }; }
    if (faze() !== 'cisla' || !$('#chyba')) return; // jezdec mezitím odešel
    if (I.chyba) $('#chyba').textContent = t(`x.chyba.${I.chyba}`); else hotovo(I);
  }
  function spocitej() {
    const pole = [...obsah.querySelectorAll('[data-cislo]')], cislo = (el) => window.wattifVypocet.cislo(el.value);
    let spatne = null;
    for (const el of pole) {
      const ok = v(cislo(el), MEZE[el.dataset.cislo]);
      if (ok) el.removeAttribute('aria-invalid'); else { el.setAttribute('aria-invalid', 'true'); spatne ||= el; }
    }
    $('#chyba-cisel').textContent = spatne ? t('x.meze') : '';
    if (spatne) spatne.focus();
    else hotovo(poradi().map((poz) => { const [w, tep] = pole.filter((el) => +el.dataset.poz === poz).map(cislo); return { poz, w, tep }; }));
  }
  function ulozVysledek() {
    const s = cti(AERO), a = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    // hotovo čte Domů, testy Výsledky; ostatní v pwr patří testu výkonu v současné aplikaci
    a.pwr = { ...a.pwr, hotovo: vysledek.datum, testy: [...V.testy(a.pwr), vysledek] };
    if (!uloz(AERO, a)) { po.hlaseni(t('e.neulozeno')); return; }
    zahod(); po.ulozeno();
  }
  const AKCE = {
    souhlasim: () => { if (SOUHLAS.uloz()) vykresli(); else po.hlaseni(t('e.neulozeno')); },
    start: () => zacni(0), druha: () => zacni(1),
    konec: (b) => { // ptá se podruhé: při jízdě se displeje dotkne i pot
      if (b.dataset.jiste) { zahod(); clearInterval(casovac); nastaveni = vychozi(); vykresli(); return; }
      b.dataset.jiste = 'ano'; b.textContent = t('x.konecJiste');
      setTimeout(() => { delete b.dataset.jiste; b.textContent = t('x.konec'); }, 5000);
    },
    znovu: () => { zahod(); nastaveni = vychozi(); vykresli(); },
    soubor: () => $('#fit').click(), spocitat: spocitej, ulozit: ulozVysledek,
    'video-zpet': () => N.skoc(-1), 'video-dal': () => N.skoc(1),
  };
  function klepnuti(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.watty) {
      const w = test().w + Number(b.dataset.watty);
      if (v(w, MEZE.nastaveni)) { test().w = w; if (beh) uloz(BEH, beh); ukazWatty(); }
    } else if (b.dataset.prvni) {
      nastaveni.prvni = Number(b.dataset.prvni); vykresli(false); $(`[data-prvni="${nastaveni.prvni}"]`).focus();
    } else AKCE[b.dataset.akce](b);
  }

  window.wattifTestVykonu = {
    verdikt,
    /** Jede se právě test? Po novém spuštění se aplikace otevře rovnou na něm. */
    bezi: () => /jizda|zmena/.test(faze()),
    /** Ukáže test v el. ulozeno() po uložení, hlaseni(text) nad lištou. */
    zobraz(el, volani) {
      po = volani;
      if (!obsah) {
        obsah = el;
        obsah.addEventListener('click', klepnuti);
        obsah.addEventListener('change', (e) => {
          if (e.target.id === 'souhlas') $('[data-akce="souhlasim"]').disabled = !e.target.checked;
          if (e.target.id === 'fit' && e.target.files.length) { zeSouboru([...e.target.files]); e.target.value = ''; }
        });
      }
      nastaveni = vychozi();
      vykresli(false);
      if (faze() === 'jizda') jed();
    },
    odejdi() { K.displej(false); document.querySelector('.hlavicka').hidden = document.querySelector('.lista').hidden = false; delete document.body.dataset.faze; obsah.innerHTML = ''; },
  };
}
