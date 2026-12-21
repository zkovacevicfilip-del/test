// Nová aplikace wattCOUNTS (wattcounts.app/nova/), krok B1 plánu vydání: kostra a domovská obrazovka
// podle návrhu B Trasa s ukazatelem postupu A (navrhy/domovska v repozitáři wattIF).
// Postup se počítá ze skutečných měření v zařízení (localStorage současné aplikace). Samotné měření
// a obrazovky, které ještě nejsou převedené, otevírá současná aplikace na wattcounts.app (odkazy CIL).
// Převedené obrazovky (Domů, Kalkulačka z kalkulacka/app.js, Výsledky z vysledky/) jsou v jedné stránce a přepínají se bez načítání.
'use strict';
{
  // ---------- Naše měření (doby označené „asi“ jsou odhad) ----------
  const MERENI = {
    pozice: {
      nazev: 'Pozice z fotek', akuzativ: 'pozici z fotek',
      co: 'Úhly těla ze 4 pohledů a co na pozici změnit.',
      doba: 'asi 15 min',
      potreba: ['kolo na trenažéru', 'telefon na stativu nebo podložce', 'svoji výšku a hmotnost'],
    },
    plocha: {
      nazev: 'Čelní plocha', akuzativ: 'čelní plochu',
      co: 'Kolik vzduchu rozrážíš: plocha z jedné fotky zepředu.',
      doba: 'asi 5 min',
      potreba: ['list A4 pro měřítko', '5 až 10 m místa před kolem', 'stativ nebo někoho, kdo vyfotí'],
    },
    vykon: {
      nazev: 'Test výkonu ve 3 pozicích', akuzativ: 'test výkonu ve 3 pozicích',
      co: 'Jestli tě aero pozice nestojí watty.',
      doba: 'asi 70 min',
      potreba: ['trenažér', 'wattmetr nebo chytrý trenažér'],
    },
    jizda: {
      nazev: 'CdA z jízdy', akuzativ: 'CdA z jízdy',
      co: 'Skutečný odpor vzduchu z tvé jízdy venku.',
      doba: 'jízda venku, 4 až 6 kol',
      potreba: ['wattmetr a snímač rychlosti', 'okruh bez brzdění, bezvětří', 'soubor .fit z jízdy'],
    },
  };
  const PORADI = ['pozice', 'plocha', 'vykon', 'jizda'];

  // Kam vede měření a obrazovky, které nová aplikace zatím nemá (současná aplikace, odkaz.js tam otevře část)
  const CIL = {
    pozice: '/', plocha: '/#aero-area', vykon: '/#aero-pow', jizda: '/#aero-cda',
    mojePozice: '/#hist',
  };

  // ---------- Co je změřené (jen čtení, zápis dělá současná aplikace) ----------
  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch (e) { return null; } };
  const den = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
  const posledni = (data) => data.map(den).filter(Boolean).sort().pop() || null;
  function zmerene() {
    const ulozene = cti('aero.pos.v1');
    const pozice = (Array.isArray(ulozene) ? ulozene : []).filter((r) => r && typeof r === 'object');
    const aero = cti('aero.v1') || {};
    const pwr = aero.pwr || {};
    const sPohledy = pozice.filter((r) => Array.isArray(r.views) && r.views.length);
    const sPlochou = pozice.filter((r) => r.area && r.area.m2 > 0);
    const zJizdy = pozice.filter((r) => r.cda && r.cda.source === 'jízda');
    const intervaly = Array.isArray(pwr.man) && pwr.man.some((r) => r && r.pos && r.min > 0 && r.p > 0);
    const hotovo = {};
    if (sPohledy.length) hotovo.pozice = posledni(sPohledy.map((r) => r.date));
    if (sPlochou.length || (Array.isArray(aero.areas) && aero.areas.length)) hotovo.plocha = posledni(sPlochou.map((r) => r.date));
    if (pwr.hotovo || intervaly) hotovo.vykon = den(pwr.hotovo);
    if (zJizdy.length) hotovo.jizda = posledni(zJizdy.map((r) => r.cda.date));
    return { hotovo, dalsi: PORADI.find((k) => !(k in hotovo)) || null };
  }
  const datum = (d) => (d ? `${+d.slice(8, 10)}. ${+d.slice(5, 7)}.` : '');

  // ---------- Postup trasy ----------
  // Trasa má 5 kroků: Start a 4 měření. Start je hotový hned po otevření aplikace,
  // takže ukazatel nikdy nezačíná z prázdna (nový jezdec 20 %), a přitom nic nepřikrašluje.
  const KROKU = PORADI.length + 1;
  const procent = (n) => Math.round((n / KROKU) * 100);
  function postup(s) {
    const hotovo = 1 + Object.keys(s.hotovo).length;
    return {
      hotovo,
      procent: procent(hotovo),
      poDalsim: procent(hotovo + 1),
      text: `${procent(hotovo)} %, hotovo ${hotovo} z ${KROKU} kroků trasy`,
    };
  }
  function vetaPostupu(s, p) {
    if (!s.dalsi) return 'Máš za sebou celou trasu. Měřit můžeš znovu kdykoli, třeba po změně pozice.';
    const zacatek = Object.keys(s.hotovo).length ? '' : 'Start máš za sebou. ';
    return `${zacatek}${MERENI[s.dalsi].nazev} tě posune na ${p.poDalsim}&nbsp;%.`;
  }

  // Souvislý pruh s procenty pod úvodem (vybraná podoba A)
  function ukazatel(s) {
    const p = postup(s);
    return `
      <section class="postup" aria-labelledby="postup-nadpis">
        <div class="postup-radek">
          <h2 class="postup-nadpis" id="postup-nadpis">Postup trasy</h2>
          <p class="postup-cislo" aria-hidden="true"><span class="cislo">${p.procent}</span><span class="jednotka">%</span></p>
        </div>
        <div class="postup-draha" role="progressbar" aria-labelledby="postup-nadpis" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.procent}" aria-valuetext="${p.text}">
          <span class="postup-vypln"></span>
        </div>
        <p class="postup-pod">${vetaPostupu(s, p)}</p>
      </section>`;
  }

  // ---------- Pomůcky ----------
  const IKONY = {
    fajfka: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    hodiny: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    sipka: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    vlajka: '<path d="M6 21V4"/><path d="M6 4h12v9H6"/><path d="M6 8.5h12M10 4v9M14 4v9" class="sachovnice"/>',
  };
  const ikona = (jmeno, trida = '') => `<svg class="ikona ${trida}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IKONY[jmeno]}</svg>`;
  const potrebaSeznam = (k) => `<ul class="potreba">${MERENI[k].potreba.map((x) => `<li>${ikona('fajfka')}<span>${x}</span></li>`).join('')}</ul>`;
  const hotovoText = (s, k) => `Hotovo${s.hotovo[k] ? ' ' + datum(s.hotovo[k]) : ''}`;

  // ---------- Trasa ----------
  // Uvnitř seznamu zastávek je „Připrav si“ nadpis 2. úrovně, v kartě vedle trasy (od 900 px) 3. úrovně
  function detailZastavky(k, trida, uroven) {
    const d = MERENI[k];
    return `
      <div class="detail ${trida}">
        <p class="detail-co">${d.co}</p>
        <h${uroven} class="detail-nadpis">Připrav si</h${uroven}>
        ${potrebaSeznam(k)}
      </div>`;
  }
  function trasa(s) {
    const pocet = Object.keys(s.hotovo).length;
    const cisloDalsi = PORADI.indexOf(s.dalsi) + 1;
    const zastavky = PORADI.map((k, i) => {
      const stavZ = k in s.hotovo ? 'hotovo' : (k === s.dalsi ? 'ted' : 'ceka');
      const uzel = stavZ === 'hotovo' ? `${ikona('fajfka')}<span class="vh">hotovo</span>` : `<span>${i + 1}</span>`;
      const pod = stavZ === 'hotovo' ? hotovoText(s, k) : MERENI[k].doba;
      return `
        <li class="zastavka je-${stavZ}"${stavZ === 'ted' ? ' aria-current="step"' : ''}>
          <span class="uzel">${uzel}</span>
          <div class="zastavka-text">
            <p class="zastavka-nazev">${MERENI[k].nazev}${stavZ === 'ted' ? ' <span class="jsi-tady">Jsi tady</span>' : ''}</p>
            <p class="zastavka-pod">${pod}</p>
            ${stavZ === 'ted' ? detailZastavky(k, 'detail-uvnitr', 2) : ''}
          </div>
        </li>`;
    }).join('');
    let nadpis = 'Tvoje měřicí trasa';
    let uvod = 'Čtyři zastávky k přesnému číslu, kolik tě stojí vzduch. Začni první, další se odemknou postupně.';
    if (!s.dalsi) {
      nadpis = 'Trasa je hotová';
      uvod = 'Máš všechna čtyři měření. Výsledky najdeš ve Výsledcích.';
    } else if (pocet) {
      nadpis = pocet === 1 ? '1 zastávka je hotová' : `${pocet} zastávky jsou hotové`;
      uvod = `Další zastávka je ${MERENI[s.dalsi].nazev.toLowerCase()}, ${MERENI[s.dalsi].doba}. Klidně zítra.`;
    }
    return `
      <h1 class="nadpis">${nadpis}</h1>
      <p class="uvod">${uvod}</p>
      ${ukazatel(s)}
      <ol class="trasa" aria-label="Zastávky měření">
        <li class="zastavka je-hotovo je-start">
          <span class="uzel">${ikona('fajfka')}<span class="vh">hotovo</span></span>
          <div class="zastavka-text"><p class="zastavka-nazev">Start</p><p class="zastavka-pod">Aplikace je otevřená</p></div>
        </li>
        ${zastavky}
        <li class="zastavka je-cil${s.dalsi ? '' : ' je-hotovo'}">
          <span class="uzel">${ikona(s.dalsi ? 'vlajka' : 'fajfka')}</span>
          <div class="zastavka-text"><p class="zastavka-nazev">Cíl</p><p class="zastavka-pod">Watty a minuty na tvé trati</p></div>
        </li>
      </ol>
      ${s.dalsi ? `<section class="karta detail-karta" aria-labelledby="b-zastavka">
        <h2 class="karta-nadpis" id="b-zastavka">Zastávka ${cisloDalsi}: ${MERENI[s.dalsi].nazev}</h2>
        ${detailZastavky(s.dalsi, 'detail-pod', 3)}
      </section>
      <p class="k-fab">Klepni na <b>Měřit</b> a vyraz na zastávku ${cisloDalsi}.</p>` : '<p class="k-fab">Klepni na <b>Měřit</b> a změř cokoli znovu.</p>'}`;
  }

  // ---------- Panel Měřit ----------
  function panelObsah(s) {
    const ostatni = PORADI.filter((k) => k !== s.dalsi).map((k) => `
        <li><a class="jine" href="${CIL[k]}">
          <span class="jine-text"><span class="jine-nazev">${MERENI[k].nazev}</span><span class="jine-pod">${k in s.hotovo ? `${hotovoText(s, k)}, změřit znovu` : MERENI[k].co}</span></span>
          <span class="jine-doba">${MERENI[k].doba.replace('jízda venku, ', '')}</span>${ikona('sipka')}
        </a></li>`).join('');
    const d = s.dalsi && MERENI[s.dalsi];
    return `${d ? `
      <section class="doporucene" aria-labelledby="doporucene-nadpis">
        <p class="doporucene-stitek">Doporučujeme teď</p>
        <h3 class="doporucene-nadpis" id="doporucene-nadpis">${d.nazev}</h3>
        <p>${d.co}</p>
        <p class="doba">${ikona('hodiny')}<span>${d.doba}, posune trasu na ${postup(s).poDalsim}&nbsp;%</span></p>
        <p class="doporucene-maly">Připrav si</p>
        ${potrebaSeznam(s.dalsi)}
        <a class="tlacitko-hlavni" href="${CIL[s.dalsi]}">Změřit ${d.akuzativ}</a>
      </section>
      <h3 class="jine-nadpis">Jiné měření</h3>` : '<h3 class="jine-nadpis">Změřit znovu</h3>'}
      <ul class="jine-seznam">${ostatni}</ul>`;
  }

  // ---------- Řízení ----------
  const obsah = document.getElementById('obsah');
  const panel = document.getElementById('panel');
  const fab = document.getElementById('fab');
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

  const PRIPRAVUJEME = {
    profil: 'Profil v nové podobě se připravuje. Údaje o sobě zatím zadáváš u měření pozice.',
    vice: 'Více (světlý režim, jazyk, Podmínky a Zásady) se připravuje. Podmínky a Zásady jsou zatím dole na stránce měření.',
  };

  // ---------- Přepínání obrazovek bez načítání: /nova/ je Domů, /nova/#kalkulacka Kalkulačka, /nova/#vysledky Výsledky ----------
  // Každá obrazovka má CSS ze svého návrhu; platí jen to její (media), aby se návrhy nepřepisovaly navzájem.
  const OBRAZOVKY = {
    domu: { main: obsah, css: document.getElementById('css-domu'), titulek: 'wattCOUNTS' },
    kalkulacka: { main: document.getElementById('obsah-kalkulacka'), css: document.getElementById('css-kalkulacka'), titulek: 'Kalkulačka wattCOUNTS' },
    vysledky: { main: document.getElementById('obsah-vysledky'), css: document.getElementById('css-vysledky'), titulek: 'Výsledky wattCOUNTS' },
  };
  let aktualni = null;
  function ukaz(jmeno) {
    if (jmeno === aktualni) return;
    aktualni = jmeno;
    if (panel.open) panel.close(); // panel má styl jen na Domů (Zpět z panelu na Kalkulačku)
    for (const [k, o] of Object.entries(OBRAZOVKY)) {
      o.main.hidden = k !== jmeno;
      o.css.media = k === jmeno ? 'all' : 'not all';
    }
    pripnuty.hidden = jmeno !== 'kalkulacka';
    for (const b of document.querySelectorAll('nav.lista [data-cil]')) {
      if (b.dataset.cil === jmeno) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    document.title = OBRAZOVKY[jmeno].titulek;
    const el = OBRAZOVKY[jmeno].main;
    // Výsledky se skládají při každém zobrazení: mohly přibýt hodnoty z Kalkulačky
    if (jmeno === 'vysledky') window.wattifVysledkyVykresli(el, { mereni: MERENI, poradi: PORADI, cil: CIL, dalsi: stav.dalsi });
    window.scrollTo(0, 0);
    el.classList.remove('vstup');
    void el.offsetWidth; // nový začátek animace příchodu
    el.classList.add('vstup');
  }
  const zAdresy = () => { const h = location.hash.slice(1); return h !== 'domu' && Object.prototype.hasOwnProperty.call(OBRAZOVKY, h) ? h : 'domu'; };
  function prejdi(jmeno) {
    if (jmeno !== zAdresy()) history.pushState(null, '', jmeno === 'domu' ? location.pathname : `#${jmeno}`);
    ukaz(jmeno);
  }
  window.addEventListener('popstate', () => ukaz(zAdresy()));

  for (const b of document.querySelectorAll('[data-cil]')) {
    b.addEventListener('click', () => {
      const cil = b.dataset.cil;
      if (cil === aktualni) { window.scrollTo({ top: 0, behavior: omezenyPohyb.matches ? 'auto' : 'smooth' }); return; }
      if (OBRAZOVKY[cil]) { prejdi(cil); return; }
      if (CIL[cil]) { location.href = CIL[cil]; return; }
      ukazHlaseni(PRIPRAVUJEME[cil]);
    });
  }

  function otevriPanel() {
    skryjHlaseni();
    document.getElementById('panel-obsah').innerHTML = panelObsah(stav);
    panel.showModal();
  }
  fab.addEventListener('click', () => { prejdi('domu'); otevriPanel(); });
  document.getElementById('panel-zavrit').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });

  vykresli();
  ukaz(zAdresy());
}
