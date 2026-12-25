// Nová aplikace wattCOUNTS (wattcounts.app/nova/), krok B1 plánu vydání: kostra a domovská obrazovka
// podle návrhu B Trasa s ukazatelem postupu A (navrhy/domovska v repozitáři wattIF).
// Postup se počítá ze skutečných měření v zařízení (localStorage společné se současnou aplikací). Pozici a čelní plochu
// měří Měřit (merit/), pak stačí jeden test: doma výkon ve 2 pozicích (vykon/), nebo venku CdA z jízdy (cda/, tam je i volba).
// Obrazovky (Domů, Kalkulačka, Výsledky, Měřit, Výkon, CdA, Profil, Více) jsou v jedné stránce a přepínají se bez načítání.
'use strict';
{
  // ---------- Naše měření (doby označené „asi“ jsou odhad) ----------
  // Pokyn autora 22. 12. 2026: v aplikaci je jen nezbytný text a další krok je vždy jasný. Vysvětlivky sem nevracet.
  const { t, procent: sProcenty, datum } = window.wattifJazyk;
  const mereni = (id, doba, potreba) => ({ nazev: t(`m.${id}`), akce: t(`m.${id}.akce`), doba, potreba: potreba.map((p) => t(`p.${p}`)) });
  const MERENI = {
    pozice: mereni('pozice', t('m.doba', { n: 15 }), ['trenazer', 'stativ', 'naradi']),
    plocha: mereni('plocha', t('m.doba', { n: 15 }), ['trenazer', 'stativ', 'misto']),
    // Pokyn autora 25. 12. 2026: buď doma, nebo venku, v zimě se nikomu ven chtít nebude. Na jaře se to může změnit.
    test: mereni('test', t('m.testDoba'), ['wattmetr', 'naradi']),
  };
  const PORADI = ['pozice', 'plocha', 'test'];

  // Kam vede měření, za lomítkem místo telefonu. Co nová aplikace zatím nemá, otevře současná (odkaz.js tam najde část).
  const CIL = {
    pozice: '#merit/bok', plocha: '#merit/predek', test: '#cda',
    vykonDrive: '/#aero-pow', mojePozice: '/#hist',
  };

  // ---------- Co je změřené (jen čtení, zapisuje Měřit a současná aplikace) ----------
  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch (e) { return null; } };
  // Den podle hodin v telefonu: uložený čas je světový, po půlnoci by jinak platil včerejšek ('sv' píše RRRR-MM-DD)
  const den = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? (s.length > 10 && Date.parse(s) ? new Date(s).toLocaleDateString('sv') : s.slice(0, 10)) : null);
  const posledni = (data) => data.map(den).filter(Boolean).sort().pop() || null;
  function zmerene() {
    const ulozene = cti('aero.pos.v1');
    const pozice = (Array.isArray(ulozene) ? ulozene : []).filter((r) => r && typeof r === 'object');
    const aero = cti('aero.v1') || {};
    const pwr = aero.pwr || {};
    // Jen zepředu natočená pozice je čelní plocha (merit.plocha), ne úhly
    const sPohledy = pozice.filter((r) => Array.isArray(r.views) && r.views.some((v) => v && v.view !== 'front'));
    const sPlochou = pozice.filter((r) => (r.area && r.area.m2 > 0) || (r.merit && r.merit.plocha > 0));
    const zJizdy = pozice.filter((r) => r.cda && r.cda.source === 'jízda');
    const hotovo = {};
    if (sPohledy.length) hotovo.pozice = posledni(sPohledy.map((r) => r.date));
    if (sPlochou.length || (Array.isArray(aero.areas) && aero.areas.length)) hotovo.plocha = posledni(sPlochou.map((r) => r.date));
    if (pwr.hotovo || zJizdy.length) hotovo.test = posledni([pwr.hotovo, ...zJizdy.map((r) => r.cda.date)]);
    return { hotovo, dalsi: PORADI.find((k) => !(k in hotovo)) || null };
  }

  // ---------- Postup trasy ----------
  // Trasa má 4 kroky: Start a 3 měření. Start je hotový hned po otevření aplikace,
  // takže ukazatel nikdy nezačíná z prázdna (nový jezdec 25 %), a přitom nic nepřikrašluje.
  const KROKU = PORADI.length + 1;
  const procent = (n) => Math.round((n / KROKU) * 100);
  function postup(s) {
    const hotovo = 1 + Object.keys(s.hotovo).length;
    return {
      hotovo,
      procent: procent(hotovo),
      text: `${sProcenty(procent(hotovo))}, ${t('d.postup', { n: hotovo, m: KROKU })}`,
    };
  }
  // Souvislý pruh s procenty pod úvodem (vybraná podoba A)
  function ukazatel(s) {
    const p = postup(s);
    return `
      <section class="postup" aria-labelledby="postup-nadpis">
        <div class="postup-radek">
          <h2 class="postup-nadpis" id="postup-nadpis">${t('hotovo')}</h2>
          <p class="postup-cislo" aria-hidden="true"><span class="cislo">${p.procent}</span><span class="jednotka">%</span></p>
        </div>
        <div class="postup-draha" role="progressbar" aria-labelledby="postup-nadpis" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.procent}" aria-valuetext="${p.text}">
          <span class="postup-vypln"></span>
        </div>
      </section>`;
  }

  // ---------- Pomůcky ----------
  const IKONY = {
    fajfka: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    vlajka: '<path d="M6 21V4"/><path d="M6 4h12v9H6"/><path d="M6 8.5h12M10 4v9M14 4v9" class="sachovnice"/>',
  };
  const ikona = (jmeno, trida = '') => `<svg class="ikona ${trida}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IKONY[jmeno]}</svg>`;
  const potrebaSeznam = (k) => `<ul class="potreba">${MERENI[k].potreba.map((x) => `<li>${ikona('fajfka')}<span>${x}</span></li>`).join('')}</ul>`;
  const hotovoText = (s, k) => `${t('hotovo')}${s.hotovo[k] ? ' ' + datum(s.hotovo[k]) : ''}`;

  // ---------- Trasa ----------
  // Uvnitř seznamu zastávek je „Připrav si“ nadpis 2. úrovně, v kartě vedle trasy (od 900 px) 3. úrovně
  const pripravSi = (k, uroven) => `<h${uroven} class="detail-nadpis">${t('d.pripravSi')}</h${uroven}>${potrebaSeznam(k)}${CIL[k].startsWith('#merit') ? `<p class="k-fab">${t('d.klepni', { merit: `<b>${t('merit')}</b>` })}</p>` : `<a class="tlacitko-hlavni" href="${CIL[k]}">${t('d.zacit')}</a>`}`;
  function trasa(s) {
    const zastavky = PORADI.map((k, i) => {
      const stavZ = k in s.hotovo ? 'hotovo' : (k === s.dalsi ? 'ted' : 'ceka');
      const uzel = stavZ === 'hotovo' ? `${ikona('fajfka')}<span class="vh">${t('hotovo')}</span>` : `<span>${i + 1}</span>`;
      const pod = stavZ === 'hotovo' ? hotovoText(s, k) : MERENI[k].doba;
      return `
        <li class="zastavka je-${stavZ}"${stavZ === 'ted' ? ' aria-current="step"' : ''}>
          <span class="uzel">${uzel}</span>
          <div class="zastavka-text">
            <p class="zastavka-nazev"><a class="zastavka-odkaz" href="${CIL[k]}">${MERENI[k].nazev}</a>${stavZ === 'ted' ? ` <span class="jsi-tady">${t('d.jsiTady')}</span>` : ''}</p>
            <p class="zastavka-pod">${pod}</p>
            ${stavZ === 'ted' ? `<div class="detail-uvnitr">${pripravSi(k, 2)}</div>` : ''}
          </div>
        </li>`;
    }).join('');
    return `
      <h1 class="nadpis">${t(s.dalsi ? 'd.trasa' : 'd.trasaHotova')}</h1>
      ${ukazatel(s)}
      <ol class="trasa" aria-label="${t('d.zastavky')}">
        <li class="zastavka je-hotovo je-start">
          <span class="uzel">${ikona('fajfka')}<span class="vh">${t('hotovo')}</span></span>
          <div class="zastavka-text"><p class="zastavka-nazev">${t('d.start')}</p></div>
        </li>
        ${zastavky}
        <li class="zastavka je-cil${s.dalsi ? '' : ' je-hotovo'}">
          <span class="uzel">${ikona(s.dalsi ? 'vlajka' : 'fajfka')}</span>
          <div class="zastavka-text"><p class="zastavka-nazev">${t('d.cil')}</p><p class="zastavka-pod">${t('d.cilPod')}</p></div>
        </li>
      </ol>
      ${s.dalsi ? `<section class="karta detail-karta" aria-labelledby="b-zastavka">
        <h2 class="karta-nadpis" id="b-zastavka">${MERENI[s.dalsi].nazev}</h2>
        ${pripravSi(s.dalsi, 3)}
      </section>` : ''}`;
  }

  // ---------- Řízení ----------
  const obsah = document.getElementById('obsah');
  const hlaseni = document.getElementById('hlaseni');
  const pripnuty = document.getElementById('pripnuty');
  const omezenyPohyb = matchMedia('(prefers-reduced-motion: reduce)');
  let stav = zmerene();

  function vykresli() {
    stav = zmerene();
    obsah.innerHTML = trasa(stav);
    for (const el of document.querySelectorAll('.postup-draha')) el.style.setProperty('--postup', String(postup(stav).procent / 100));
  }
  // Po návratu z měření tlačítkem Zpět může prohlížeč vrátit stránku z paměti: načíst znovu, aby Domů
  // i Kalkulačka ukázaly nově uložená data (např. CdA z jízdy přenesené do kalkulačky)
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  window.addEventListener('storage', (e) => { if (!e.key || e.key.startsWith('aero.')) vykresli(); });

  // Hlášení nad lištou: zmizí po 5 s, při najetí myší čeká
  let casovac = null;
  const skryjHlaseni = () => { hlaseni.classList.remove('je-videt'); };
  function ukazHlaseni(text) {
    hlaseni.textContent = text;
    hlaseni.classList.add('je-videt');
    clearTimeout(casovac);
    casovac = setTimeout(skryjHlaseni, 5000);
  }
  hlaseni.addEventListener('pointerenter', () => clearTimeout(casovac));
  hlaseni.addEventListener('pointerleave', () => { casovac = setTimeout(skryjHlaseni, 2500); });

  // ---------- Přepínání obrazovek bez načítání: /nova/ je Domů, ostatní mají v adrese # a jméno z OBRAZOVKY ----------
  // Každá obrazovka má CSS ze svého návrhu; platí jen to její (media), aby se návrhy nepřepisovaly navzájem.
  // Výkon ve 2 pozicích a CdA z jízdy berou společné kusy z Měřit a přidávají svoje.
  const OBRAZOVKY = {
    domu: { main: obsah, css: document.getElementById('css-domu'), titulek: 'wattCOUNTS' },
    kalkulacka: { main: document.getElementById('obsah-kalkulacka'), css: document.getElementById('css-kalkulacka'), titulek: `${t('kalkulacka')} wattCOUNTS` },
    vysledky: { main: document.getElementById('obsah-vysledky'), css: document.getElementById('css-vysledky'), titulek: `${t('vysledky')} wattCOUNTS` },
    merit: { main: document.getElementById('obsah-merit'), css: document.getElementById('css-merit'), titulek: `${t('merit')} wattCOUNTS` },
    vykon: { main: document.getElementById('obsah-vykon'), css: [document.getElementById('css-merit'), document.getElementById('css-vykon')], titulek: `${t('m.vykon')} wattCOUNTS` },
    cda: { main: document.getElementById('obsah-cda'), css: [document.getElementById('css-merit'), document.getElementById('css-cda')], titulek: `${t('m.jizda')} wattCOUNTS` },
    profil: { main: document.getElementById('obsah-profil'), css: document.getElementById('css-profil'), titulek: `${t('profil')} wattCOUNTS` },
    vice: { main: document.getElementById('obsah-vice'), css: document.getElementById('css-vice'), titulek: `${t('vice')} wattCOUNTS` },
  };
  let aktualni = null;
  function ukaz(jmeno) {
    if (jmeno === aktualni) return;
    if (aktualni === 'merit') window.wattifMerit.odejdi(); // vypne kameru
    if (aktualni === 'vykon') window.wattifTestVykonu.odejdi(); // test běží dál
    if (aktualni === 'cda') window.wattifJizda.odejdi();
    const drive = aktualni;
    aktualni = jmeno;
    for (const [k, o] of Object.entries(OBRAZOVKY)) o.main.hidden = k !== jmeno;
    const styly = [OBRAZOVKY[jmeno].css].flat();
    for (const css of document.querySelectorAll('link[id^="css-"]')) {
      // Safari při změně atributu media styl načítá znovu a obrazovka problikne bez stylů, načtený list se přepne hned
      const media = styly.includes(css) ? 'all' : 'not all';
      if (css.sheet) css.sheet.media.mediaText = media; else css.media = media;
    }
    pripnuty.hidden = jmeno !== 'kalkulacka';
    for (const b of document.querySelectorAll('nav.lista [data-cil]')) {
      if (b.dataset.cil === (['vykon', 'cda'].includes(jmeno) ? 'merit' : jmeno)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    document.title = OBRAZOVKY[jmeno].titulek;
    const el = OBRAZOVKY[jmeno].main;
    // Výsledky se skládají při každém zobrazení: mohly přibýt hodnoty z Kalkulačky
    if (jmeno === 'vysledky') window.wattifVysledkyVykresli(el, { mereni: MERENI, cil: CIL, dalsi: stav.dalsi });
    const volani = { hlaseni: ukazHlaseni, ulozeno: () => { vykresli(); prejdi('vysledky'); ukazHlaseni(t('ulozeno')); } };
    if (jmeno === 'merit') window.wattifMerit.zobraz(el, volani, location.hash.split('/')[1]);
    if (jmeno === 'vykon') window.wattifTestVykonu.zobraz(el, volani);
    if (jmeno === 'cda') window.wattifJizda.zobraz(el, volani, location.hash.split('/')[1]);
    if (jmeno === 'profil') window.wattifProfil.zobraz({ mereni: MERENI, dalsi: stav.dalsi, procent: postup(stav).procent, hlaseni: ukazHlaseni, dialog: otevriDialog, zpet: zpetZProfilu });
    if (jmeno === 'vice') window.wattifVice.zobraz({ hlaseni: ukazHlaseni, dialog: otevriDialog });
    window.wattifProfil.krouzek();
    // Profil zakrývá záhlaví i lištu: fokus jde na jeho Zpět a po návratu na tlačítko, které ho otevírá
    if (drive && jmeno === 'profil') el.querySelector('[data-zpet]').focus({ preventScroll: true });
    else if (drive === 'profil') (el.querySelector('[data-cil="profil"]') || document.querySelector('.profil-tlacitko')).focus({ preventScroll: true });
    window.scrollTo(0, 0);
    el.classList.remove('vstup');
    void el.offsetWidth; // nový začátek animace příchodu
    el.classList.add('vstup');
  }
  const zAdresy = () => { const h = location.hash.slice(1).split('/')[0]; return h !== 'domu' && Object.prototype.hasOwnProperty.call(OBRAZOVKY, h) ? h : 'domu'; };
  function prejdi(jmeno) {
    if (jmeno !== zAdresy()) history.pushState({ zAplikace: true }, '', jmeno === 'domu' ? location.pathname : `#${jmeno}`);
    ukaz(jmeno);
  }
  // Profil otevřený rovnou z adresy nemá v historii kam se vrátit
  const zpetZProfilu = () => { if (history.state && history.state.zAplikace) history.back(); else prejdi('domu'); };

  // Dialog má vlastní krok v historii: tlačítko Zpět na telefonu ho zavře a obrazovka zůstane
  function otevriDialog(dialog) { history.pushState({ dialog: true }, ''); dialog.showModal(); }
  document.addEventListener('close', () => { if (history.state && history.state.dialog) history.back(); }, true);
  window.addEventListener('popstate', () => {
    const dialog = document.querySelector('dialog[open]');
    if (dialog) dialog.close(); else ukaz(zAdresy());
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cil]');
    if (!b) return;
    if (b.dataset.cil === aktualni) window.scrollTo({ top: 0, behavior: omezenyPohyb.matches ? 'auto' : 'smooth' });
    else prejdi(b.dataset.cil);
  });

  vykresli();
  ukaz(zAdresy());
  // Telefon aplikaci při testu zavřel
  if (aktualni === 'domu') { if (window.wattifTestVykonu.bezi()) prejdi('vykon'); else if (window.wattifJizda.bezi()) prejdi('cda'); }
}
