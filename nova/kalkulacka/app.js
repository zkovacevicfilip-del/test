/* Kalkulačka nové aplikace wattCOUNTS (wattcounts.app/nova/kalkulacka/, krok B2): návrh A Závod z navrhy/kalkulacka
   v repozitáři wattIF, čas na kole podle závodu a kolik dá lepší pozice. Výpočet je ve vypocet.js (stejná fyzika jako aero.js).
   Hodnoty sdílí s kalkulačkou současné aplikace (localStorage aero.v1, calc.c_…). Žádný skript v HTML: aplikace má CSP. */
'use strict';
{
  const V = window.wattifVypocet;
  const { fmt, cas, rozdil, MINUS } = V;

  // ---------- Pole a výchozí hodnoty (jako v aplikaci, jen trať 90 km) ----------
  const POLE = {
    pwr: { popis: 'Výkon na kole', jednotka: 'W', slovy: 've wattech', vychozi: 250, min: 30, max: 2000, mod: 'numeric' },
    mr: { popis: 'Hmotnost jezdce', jednotka: 'kg', slovy: 'v kilogramech', vychozi: 75, min: 20, max: 200 },
    cda: { popis: 'CdA', jednotka: 'm²', slovy: 'v metrech čtverečních', vychozi: 0.24, min: 0.1, max: 0.8 },
    dist: { popis: 'Délka trati', jednotka: 'km', slovy: 'v kilometrech', vychozi: 90, min: 1, max: 1000 },
    mb: { popis: 'Kolo a výbava', jednotka: 'kg', slovy: 'v kilogramech', vychozi: 9, min: 0, max: 40 },
    crr: { popis: 'Valivý odpor Crr', jednotka: '', slovy: '', vychozi: 0.004, min: 0, max: 0.03 },
    eff: { popis: 'Účinnost převodů', jednotka: '%', slovy: 'v procentech', vychozi: 97.5, min: 50, max: 100 },
    temp: { popis: 'Teplota vzduchu', jednotka: '°C', slovy: 've stupních Celsia', vychozi: 20, min: -30, max: 50 },
    alt: { popis: 'Nadmořská výška', jednotka: 'm', slovy: 'v metrech', vychozi: 300, min: -400, max: 5000, mod: 'numeric' },
  };
  const ZAVODY = [
    { id: 'sprint', nazev: 'Sprint', km: 20 },
    { id: 'olymp', nazev: 'Olympijský', km: 40 },
    { id: '703', nazev: '70.3', km: 90 },
    { id: 'ironman', nazev: 'Ironman', km: 180 },
    { id: 'vlastni', nazev: 'Jiná trať', km: null },
  ];

  // Rychlost 40 km/h potřebuje výpočet jen pro watty na rychlost; návrh A ji nezadává.
  const hodnoty = { spd: 40 };
  const texty = {};
  for (const [id, p] of Object.entries(POLE)) { hodnoty[id] = p.vychozi; texty[id] = String(p.vychozi).replace('.', ','); }
  const chybne = new Set();

  // ---------- Uložené hodnoty: stejné jako v kalkulačce současné aplikace (aero.v1, calc.c_pwr …) ----------
  const ULOZISTE = 'aero.v1';
  const cti = () => { try { return JSON.parse(localStorage.getItem(ULOZISTE)) || {}; } catch (e) { return {}; } };
  const ulozene = cti().calc || {};
  for (const id of Object.keys(POLE)) {
    const x = ulozene['c_' + id] == null ? NaN : zkontroluj(id, ulozene['c_' + id]);
    if (Number.isFinite(x)) { hodnoty[id] = x; texty[id] = String(x).replace('.', ','); }
  }
  // Uloží celý záznam aplikace znovu, mění jen jednu hodnotu kalkulačky
  function uloz(id) {
    const s = cti();
    s.calc = Object.assign({}, s.calc, { ['c_' + id]: String(hodnoty[id]) });
    try { localStorage.setItem(ULOZISTE, JSON.stringify(s)); } catch (e) { /* plné úložiště: hodnota platí do zavření */ }
  }
  let zavod = (ZAVODY.find((z) => z.km === hodnoty.dist) || { id: 'vlastni' }).id;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const km = (x) => fmt(x, Number.isInteger(x) ? 0 : 1);
  const jedn = (x, j) => `${x}&nbsp;${j}`;
  const fmtCda = (x) => fmt(x, 3);

  // ---------- Stavební kameny ----------
  function pole(id, { napoveda = '' } = {}) {
    const p = POLE[id];
    const popisy = [napoveda ? `k-${id}-n` : '', `k-${id}-ch`].filter(Boolean).join(' ');
    const chyba = chybne.has(id);
    return `<div class="pole" data-pole="${id}">
      <label class="pole-popis" for="k-${id}">${p.popis}${p.slovy ? `<span class="vh">, ${p.slovy}</span>` : ''}</label>
      <div class="pole-vstup">
        <input id="k-${id}" class="pole-input" data-id="${id}" type="text" inputmode="${p.mod || 'decimal'}" autocomplete="off" spellcheck="false" enterkeyhint="next" value="${esc(texty[id])}" aria-describedby="${popisy}"${chyba ? ' aria-invalid="true"' : ''}>
        ${p.jednotka ? `<span class="pole-jednotka" aria-hidden="true">${p.jednotka}</span>` : ''}
      </div>
      ${napoveda ? `<p class="pole-napoveda" id="k-${id}-n">${napoveda}</p>` : ''}
      <p class="pole-chyba" id="k-${id}-ch"${chyba ? '' : ' hidden'}>${chyba ? textChyby(id) : ''}</p>
    </div>`;
  }

  function zavody() {
    const cipy = ZAVODY.map((z) => `<label class="cip">
      <input type="radio" name="zavod" value="${z.id}"${zavod === z.id ? ' checked' : ''}>
      <span class="cip-text">${z.nazev}${z.km ? ` <span class="cip-km">${z.km}&nbsp;km</span>` : ''}</span>
    </label>`).join('');
    return `<fieldset class="volba-zavodu">
      <legend class="pole-popis">Závod</legend>
      <div class="cipy">${cipy}</div>
      <div class="vlastni-trat"${zavod === 'vlastni' ? '' : ' hidden'}>${pole('dist')}</div>
    </fieldset>`;
  }

  function podminky() {
    return `<details class="podminky" id="podminky">
      <summary class="podminky-hlava"><span class="podminky-nazev">Kolo a podmínky</span><span class="podminky-souhrn" id="souhrn"></span>
        <svg class="ikona podminky-sipka" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></summary>
      <div class="podminky-telo">
        <div class="pole-mrizka">${pole('mb')}${pole('temp')}${pole('alt')}${pole('crr')}${pole('eff')}</div>
        <p class="podminky-hustota">Hustota vzduchu z teploty a výšky: <b id="hustota">–</b></p>
      </div>
    </details>`;
  }

  const sablona = () => `
    <h1 class="nadpis">Tvůj čas na kole</h1>
    <p class="uvod">Vyber závod a zadej výkon, který udržíš. Uvidíš čas na kole a kolik minut ti dá lepší pozice.</p>
    <div class="kalk-mrizka">
      <section class="vstupy" aria-labelledby="vstupy-nadpis">
        <h2 class="vh" id="vstupy-nadpis">Zadání</h2>
        ${zavody()}
        <div class="pole-mrizka">${pole('pwr')}${pole('mr')}</div>
        ${pole('cda', { napoveda: ulozene.c_cda ? 'Tvoje uložená hodnota. Změřené CdA přeneseš z měření CdA z jízdy.' : 'Příklad, ne tvoje hodnota. Své CdA zjistíš měřením CdA z jízdy.' })}
      </section>
      <div class="vysledky">
        <section class="karta vysledek" id="vysledek" aria-labelledby="vysledek-nadpis"></section>
        <section class="karta zlepseni" id="zlepseni" aria-labelledby="zlepseni-nadpis"></section>
      </div>
      <div class="dalsi">
        ${podminky()}
        <p class="poznamka">Bez větru a na rovině, jako v aplikaci. Vítr, kopce a zatáčky čas mění, rozdíly mezi hodnotami CdA ale zůstávají vypovídající.</p>
      </div>
    </div>`;

  // ---------- Výsledek ----------
  function nazevTrate() {
    const z = ZAVODY.find((x) => x.id === zavod);
    return z && z.km ? `${z.nazev} (${z.km}&nbsp;km)` : `${km(hodnoty.dist)}&nbsp;km`;
  }

  function metr(nazev, pod, podil, hodnota) {
    return `<li class="metr">
      <span class="metr-nazev">${nazev}</span>
      <span class="metr-hodnota">${hodnota}</span>
      <span class="metr-pod">${pod}</span>
      <span class="metr-draha" aria-hidden="true"><span class="metr-vypln" data-podil="${Math.max(0, Math.min(1, podil)).toFixed(4)}"></span></span>
    </li>`;
  }

  const VYZVA = `<div class="vyzva">
      <p class="vyzva-text">Kolik máš ty? Bez změřeného CdA je to jen příklad.</p>
      <button type="button" class="tlacitko-druhe" data-zjistit>Zjisti své CdA</button>
    </div>`;

  function vysledek(p) {
    const nadpis = `<h2 class="vysledek-nadpis" id="vysledek-nadpis">Čas na kole, ${nazevTrate()}</h2>`;
    const nadpisZlepseni = '<h3 class="karta-nadpis" id="zlepseni-nadpis">Kolik ti dá lepší pozice</h3>';
    if (!p) {
      return {
        hlavni: `${nadpis}<p class="vysledek-cislo cislo">–</p><p class="vysledek-pod">Oprav zvýrazněné pole.</p>`,
        zlepseni: `${nadpisZlepseni}<p class="karta-pozn">Spočítá se, až budou všechna pole v pořádku.</p>${VYZVA}`,
        kratce: '–', shrnuti: '',
      };
    }
    const j = V.jizda(p);
    const radky = [];
    for (const d of [1, 2, 3]) {
      const c = Math.round((p.cda - d * 0.01) * 1000) / 1000;
      if (c <= 0.05) continue;
      const t = V.jizda(p, c);
      // Náskok v cíli: kolik trati by ti ještě zbývalo, když ten rychlejší dojede
      radky.push({ c, d, usetri: j.cas - t.cas, naskok: (j.cas - t.cas) * j.v / 1000 });
    }
    const nej = Math.max(...radky.map((r) => r.usetri), 1);
    const metry = radky.map((r) => metr(
      `CdA ${fmtCda(r.c)}`,
      `o ${fmt(r.d / 100, 2)} menší, v cíli o ${jedn(fmt(r.naskok, 1), 'km')} dřív`,
      r.usetri / nej,
      `${rozdil(-r.usetri)}&nbsp;min`,
    )).join('');
    return {
      hlavni: `${nadpis}
        <p class="vysledek-cislo cislo">${cas(j.cas)}</p>
        <p class="vysledek-pod">průměr ${jedn(fmt(j.kmh, 1), 'km/h')} při ${jedn(fmt(p.pwr, 0), 'W')}</p>`,
      zlepseni: `${nadpisZlepseni}
        <ul class="metr-seznam">${metry}</ul>
        <p class="karta-pozn">Při ${jedn(fmt(j.kmh, 1), 'km/h')} stojí každých 0,01&nbsp;m² CdA ${jedn(fmt(V.zaSetinu(p, j.v), 1), 'W')}.</p>
        ${VYZVA}`,
      kratce: cas(j.cas),
      shrnuti: `Čas na kole ${cas(j.cas)}, průměr ${fmt(j.kmh, 1)} km/h.`,
    };
  }

  // ---------- Kontrola polí ----------
  function textChyby(id) {
    const p = POLE[id];
    const cz = (x) => String(x).replace('.', ',').replace('-', MINUS);
    return `Zadej číslo od ${cz(p.min)} do ${cz(p.max)}${p.jednotka ? `&nbsp;${p.jednotka}` : ''}.`;
  }

  function zkontroluj(id, text) {
    const x = V.cislo(text);
    const p = POLE[id];
    return Number.isFinite(x) && x >= p.min && x <= p.max ? x : NaN;
  }

  function oznacChybu(id) {
    const vstup = document.getElementById(`k-${id}`);
    const zprava = document.getElementById(`k-${id}-ch`);
    if (!vstup || !zprava) return;
    const chyba = chybne.has(id);
    if (chyba) vstup.setAttribute('aria-invalid', 'true'); else vstup.removeAttribute('aria-invalid');
    zprava.hidden = !chyba;
    zprava.innerHTML = chyba ? textChyby(id) : '';
  }

  // ---------- Řízení ----------
  const obsah = document.getElementById('obsah');
  const ohlaseni = document.getElementById('ohlaseni');
  const hlaseni = document.getElementById('hlaseni');
  const pripnuty = document.getElementById('pripnuty');
  const omezenyPohyb = matchMedia('(prefers-reduced-motion: reduce)');
  let casovacOhlaseni = null;
  let posledniShrnuti = '';

  function prepocitej({ ohlasit = true } = {}) {
    const p = chybne.size ? null : V.parametry(hodnoty);
    const v = vysledek(p);
    document.getElementById('vysledek').innerHTML = v.hlavni;
    document.getElementById('zlepseni').innerHTML = v.zlepseni;
    for (const el of obsah.querySelectorAll('.metr-vypln')) el.style.setProperty('--podil', el.dataset.podil);
    document.getElementById('hustota').textContent = p ? `${fmt(p.rho, 3)} kg/m³` : '–';
    pripnuty.querySelector('.pripnuty-trat').innerHTML = nazevTrate();
    pripnuty.querySelector('.pripnuty-cas').textContent = v.kratce;
    aktualizujSouhrn();
    posledniShrnuti = v.shrnuti;
    if (ohlasit) {
      clearTimeout(casovacOhlaseni);
      casovacOhlaseni = setTimeout(() => { ohlaseni.textContent = posledniShrnuti; }, 900);
    }
  }

  function aktualizujSouhrn() {
    document.getElementById('souhrn').textContent = `${texty.mb} kg, ${texty.temp} °C, ${texty.alt} m, Crr ${texty.crr}, převody ${texty.eff} %`;
  }

  // Klávesa Enter: na posledním viditelném poli „hotovo“, jinak „další“. Pole ve sbalených podmínkách se nepočítají.
  function viditelnaPole() {
    return [...obsah.querySelectorAll('.pole-input')].filter((el) => el.offsetParent !== null && !el.closest('details:not([open])'));
  }
  function nastavEnter() {
    const vsechna = viditelnaPole();
    vsechna.forEach((el, i) => el.setAttribute('enterkeyhint', i === vsechna.length - 1 ? 'done' : 'next'));
  }

  function zmenHodnotu(id, text) {
    texty[id] = text;
    const x = zkontroluj(id, text);
    if (Number.isFinite(x)) { hodnoty[id] = x; chybne.delete(id); uloz(id); } else chybne.add(id);
    oznacChybu(id);
    prepocitej();
  }

  obsah.innerHTML = sablona();
  prepocitej({ ohlasit: false });
  nastavEnter();
  obsah.classList.add('vstup');

  obsah.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('.pole-input')) zmenHodnotu(el.dataset.id, el.value);
  });
  obsah.addEventListener('change', (e) => {
    const el = e.target;
    if (el.name !== 'zavod') return;
    zavod = el.value;
    const z = ZAVODY.find((x) => x.id === el.value);
    obsah.querySelector('.vlastni-trat').hidden = !!z.km;
    if (z.km) {
      texty.dist = String(z.km); hodnoty.dist = z.km; chybne.delete('dist'); uloz('dist');
      document.getElementById('k-dist').value = texty.dist;
      oznacChybu('dist');
    }
    prepocitej();
    nastavEnter();
  });
  // Po opuštění pole se hodnota zapíše česky (0.24 → 0,24). Výsledek se nepřekresluje:
  // klepnutí na tlačítko ve výsledku hned po psaní by jinak trefilo mizející tlačítko.
  obsah.addEventListener('focusout', (e) => {
    const el = e.target;
    if (!el.matches('.pole-input')) return;
    const id = el.dataset.id;
    if (chybne.has(id)) return;
    const text = String(hodnoty[id]).replace('.', ',');
    if (text !== el.value) { texty[id] = text; el.value = text; aktualizujSouhrn(); }
  });
  obsah.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key !== 'Enter' || !el.matches('.pole-input')) return;
    e.preventDefault();
    const vsechna = viditelnaPole();
    const dalsi = vsechna[vsechna.indexOf(el) + 1];
    if (dalsi) dalsi.focus(); else el.blur();
  });
  obsah.addEventListener('toggle', () => nastavEnter(), true);
  obsah.addEventListener('click', (e) => {
    if (e.target.closest('[data-zjistit]')) location.href = '/#aero-cda'; // CdA z jízdy, zastávka 4 trasy
  });

  // Na telefonu: když velký čas zmizí z obrazovky (posouvání, otevřená klávesnice), drží se nahoře proužek s časem.
  // Na tabletu a počítači je výsledek přichycený vpravo, proužek je skrytý v CSS.
  if ('IntersectionObserver' in window) {
    const vyskaProuzku = 60;
    const pozor = new IntersectionObserver(([z]) => {
      pripnuty.classList.toggle('je-videt', z.intersectionRatio < 0.5);
    }, { rootMargin: `-${vyskaProuzku}px 0px -110px 0px`, threshold: [0, 0.5, 1] });
    pozor.observe(document.getElementById('vysledek'));
  }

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

  // Domů a panel Měřit jsou na hlavní stránce nové aplikace, Výsledky zatím v současné aplikaci
  const CIL = { domu: '/nova/', merit: '/nova/#merit', vysledky: '/#hist' };
  const PRIPRAVUJEME = {
    profil: 'Profil v nové podobě se připravuje. Údaje o sobě zatím zadáváš u měření pozice.',
    vice: 'Více (světlý režim, jazyk, Podmínky a Zásady) se připravuje. Podmínky a Zásady jsou zatím dole na stránce měření.',
  };
  for (const b of document.querySelectorAll('[data-cil]')) {
    b.addEventListener('click', () => {
      const cil = b.dataset.cil;
      if (cil === 'kalkulacka') { window.scrollTo({ top: 0, behavior: omezenyPohyb.matches ? 'auto' : 'smooth' }); return; }
      if (CIL[cil]) { location.href = CIL[cil]; return; }
      ukazHlaseni(PRIPRAVUJEME[cil]);
    });
  }
}
