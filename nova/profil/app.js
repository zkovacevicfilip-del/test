/* Profil nové aplikace wattCOUNTS (krok B4): vybraný návrh B Stránka z navrhy/profil v repozitáři wattIF.
   Obrazovka žije v nova/index.html (#obsah-profil, adresa /nova/#profil), otevírá ji kroužek v záhlaví a Více.
   Závod, výkon a hmotnost jsou stejná uložená pole jako v Kalkulačce (../kalkulacka/app.js), statistiky počítá
   ../vysledky/vypocty.js ze skutečných měření. Jméno zůstává jen v telefonu, do sdílení nikdy nejde.
   Pokyn autora 22. 12. 2026: jen nezbytný text. Žádný skript v HTML: aplikace má CSP. */
'use strict';
{
  const V = window.wattifVypocet;
  const K = window.wattifKalkulacka;
  const { fmt, cas, MINUS } = V;
  const NB = '&nbsp;';
  const KLIC_JMENO = 'wattif.jmeno', DELKA_JMENA = 30;
  const ADRESA = 'https://wattcounts.app';

  const cti = (klic) => { try { return localStorage.getItem(klic); } catch (e) { return null; } };
  const ctiJson = (klic) => { try { return JSON.parse(cti(klic)); } catch (e) { return null; } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cz = (x) => String(x).replace('.', ',').replace('-', MINUS);
  const datum = (iso, rok) => { const [y, m, d] = iso.split('-'); return `${+d}.${NB}${+m}.${rok ? NB + y : ''}`; };
  const dnu = (n) => (n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní');

  const ik = (cesta) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${cesta}</svg>`;
  const IK = {
    zpet: '<path d="m15 5-7 7 7 7"/>',
    dal: '<path d="m9 5 7 7-7 7"/>',
    osoba: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20.5a7.2 7.2 0 0 1 14.4 0"/>',
    tuzka: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    zavod: '<path d="M5.5 21V4"/><path d="M5.5 4.5h11l-2.2 4 2.2 4h-11"/>',
    vykon: '<path d="M13.5 3 5.5 13.5h6L10.5 21l8-10.5h-6L13.5 3z"/>',
    hmotnost: '<path d="M8.5 8.5a3.5 3.5 0 1 1 7 0"/><path d="M6.6 8.5h10.8L19 20H5z"/>',
    mobilita: '<circle cx="7" cy="17" r="1.8"/><path d="M8.3 15.7 17.5 6"/><path d="M8.8 17H20"/><path d="M13 17a5.5 5.5 0 0 0-1.6-3.9"/>',
    pozice: '<path d="M3 9h10.5a3 3 0 1 0-3-3"/><path d="M3 15h14a3 3 0 1 1-3 3"/><path d="M3 12h7"/>',
    denik: '<path d="M4 4v16h16"/><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6"/>',
    pozvat: '<circle cx="9.5" cy="8" r="3.5"/><path d="M3 20a6.5 6.5 0 0 1 13 0"/><path d="M18.5 8v6M15.5 11h6"/>',
    kalendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
    trasa: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16"/>',
    hodiny: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    zamek: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  };

  // ---------- Kdo je jezdec: jméno a údaje, které opravdu zadal (NaN = ještě ne) ----------
  function jezdec() {
    const Z = { dist: K.zadane('dist'), pwr: K.zadane('pwr'), mr: K.zadane('mr'), mb: K.zadane('mb') };
    const ma = (id) => Number.isFinite(Z[id]);
    return { jmeno: cti(KLIC_JMENO) || '', Z, ma, chybi: [ma('dist'), ma('pwr'), ma('mr') && ma('mb')].filter((x) => !x).length };
  }
  const udaju = (n) => `${n} ${n === 1 ? 'údaj' : 'údaje'}`; // chybět mohou nejvýš 3
  const tecka = '<span class="tecka" aria-hidden="true"></span>';
  const inicialaNeboPostava = (J) => (J.jmeno ? esc([...J.jmeno][0].toLocaleUpperCase('cs')) : ik(IK.osoba));
  const avatar = (J, trida) => `<span class="avatar ${trida}${J.jmeno ? '' : ' avatar-prazdny'}" aria-hidden="true">${inicialaNeboPostava(J)}</span>`;

  // Kroužek v záhlaví: iniciála, bez jména postava, tečka dokud chybí údaje pro výpočty
  function krouzek() {
    const J = jezdec();
    const tlacitko = document.querySelector('.profil-tlacitko');
    const kruh = tlacitko.querySelector('.avatar');
    kruh.classList.toggle('avatar-prazdny', !J.jmeno);
    kruh.innerHTML = inicialaNeboPostava(J);
    tlacitko.querySelector('.tecka').hidden = !J.chybi;
    tlacitko.setAttribute('aria-label', J.chybi ? `Profil, chybí ${udaju(J.chybi)}` : 'Profil');
  }

  // ---------- Stránka ----------
  const obsah = document.getElementById('obsah-profil');
  let E = null; // údaje z ../app.js (mereni, dalsi, procent, hlaseni, dialog, zpet)

  const nazevZavodu = (z, km) => (z.km ? z.nazev : `trati ${cz(km)}${NB}km`);

  function stranka() {
    const J = jezdec(), { Z, ma } = J;
    const D = window.wattifVysledky.data(ctiJson('aero.pos.v1'), ctiJson('aero.v1'), K.hodnoty);
    const zavod = ma('dist') ? K.zavodPodleKm(Z.dist) : null;
    const od = D.dny.length ? D.dny[D.dny.length - 1].datum : null; // deník je od nejnovějšího dne
    const srovnani = !J.chybi && D.nejlepsi !== D.vychozi ? D.srovnej(D.vychozi, D.nejlepsi) : null;
    const m = D.mobilita;
    const uhly = m && [m.kycelMax != null && `kyčel ${fmt(m.kycelMax, 0)}°`, m.ramenoMax != null && `rameno ${fmt(m.ramenoMax, 0)}°`].filter(Boolean).join(', ');

    // Údaje pro výpočty jezdec upraví (data-upravit), změřené otevřou Výsledky (data-cil)
    const radek = ({ ikona, nazev, hodnota, pod = '', chybi = false, akce }) => `<li><button type="button" class="radek" ${akce}>
      <span class="radek-ikona">${ik(ikona)}</span>
      <span class="radek-text"><span class="radek-nazev">${nazev}</span><span class="radek-hodnota">${hodnota}</span>${pod ? `<span class="radek-pod">${pod}</span>` : ''}</span>
      ${chybi ? tecka : ''}${ik(IK.dal)}</button></li>`;
    const vysledky = 'data-cil="vysledky"';
    const hmotnost = !ma('mr') ? 'Doplň hmotnost' : `${cz(Z.mr)}${NB}kg, ${ma('mb') ? `kolo ${cz(Z.mb)}${NB}kg` : 'doplň kolo'}`;

    const dlazdice = [
      { ikona: IK.kalendar, hodnota: D.dny.length, popis: `${dnu(D.dny.length)} měření` },
      { ikona: IK.trasa, hodnota: E.procent, jednotka: '%', popis: 'trasy za sebou' },
      { ikona: IK.pozice, hodnota: D.nejlepsi && fmt(D.nejlepsi.jizda.prumer, 3), popis: `nejlepší CdA v${NB}m²` },
      { ikona: IK.hodiny, hodnota: srovnani && cas(Math.abs(srovnani.rozdilCasu)), jednotka: 'min', popis: `ušetřeno na ${zavod ? nazevZavodu(zavod, Z.dist) : 'závodě'}` },
    ].map((c) => `<li>${ik(c.ikona)}${c.hodnota == null ? '<b class="cislo je-prazdne">zatím ne</b>'
      : `<b class="cislo">${c.hodnota}${c.jednotka ? `<small class="jednotka">${NB}${c.jednotka}</small>` : ''}</b>`} <span>${c.popis}</span></li>`).join('');

    return `<div class="b-pas"><div class="b-obal">
        <button type="button" class="zpet" data-zpet>${ik(IK.zpet)}<span>Zpět</span></button>
        <div class="b-avatar">${avatar(J, 'avatar-obri')}</div>
      </div></div>
      <div class="b-obal">
        <div class="b-kdo"><h1 class="jmeno">${J.jmeno ? esc(J.jmeno) : 'Tvůj profil'}</h1>
          ${J.chybi ? `<p class="od">Doplň ${udaju(J.chybi)} pro výpočty.</p>` : od ? `<p class="od">Měří od ${datum(od, true)}</p>` : ''}
          <button type="button" class="odkaz" data-upravit="jmeno">${ik(IK.tuzka)}<span>${J.jmeno ? 'Upravit jméno' : 'Přidat jméno'}</span></button></div>
        <section aria-labelledby="b-statistiky"><h2 class="sekce-nadpis" id="b-statistiky">Statistiky</h2>
          <ul class="dlazdice">${dlazdice}</ul></section>
        <section aria-labelledby="b-udaje"><h2 class="sekce-nadpis" id="b-udaje">Údaje pro výpočty</h2>
          <ul class="radky radky-karta">
            ${radek({ ikona: IK.zavod, nazev: 'Můj závod', hodnota: zavod ? `${zavod.nazev}, kolo ${cz(Z.dist)}${NB}km` : 'Vyber závod', chybi: !zavod, akce: 'data-upravit="zavod"' })}
            ${radek({ ikona: IK.vykon, nazev: 'Výkon, který udržíš', hodnota: ma('pwr') ? `${cz(Z.pwr)}${NB}W` : 'Doplň výkon', chybi: !ma('pwr'), akce: 'data-upravit="vykon"' })}
            ${radek({ ikona: IK.hmotnost, nazev: 'Hmotnost', hodnota: hmotnost, chybi: !ma('mr') || !ma('mb'), akce: 'data-upravit="hmotnost"' })}
          </ul></section>
        <section aria-labelledby="b-pozice"><h2 class="sekce-nadpis" id="b-pozice">Pozice a měření</h2>
          <ul class="radky radky-karta">
            ${radek({ ikona: IK.mobilita, nazev: 'Mobilita', hodnota: uhly || 'Zatím nezměřená', pod: m ? `změřeno ${datum(m.datum)}` : '', akce: vysledky })}
            ${radek({ ikona: IK.pozice, nazev: 'Nejlepší pozice', hodnota: D.nejlepsi ? `${D.nejlepsi.nazev}, CdA ${fmt(D.nejlepsi.jizda.prumer, 3)}${NB}m²` : 'Zatím bez CdA z jízdy', akce: vysledky })}
            ${radek({ ikona: IK.denik, nazev: 'Deník měření', hodnota: D.dny.length ? `${D.dny.length} ${dnu(D.dny.length)} měření` : 'Zatím prázdný', pod: E.dalsi ? `další: ${E.mereni[E.dalsi].nazev}` : '', akce: vysledky })}
          </ul></section>
        <section class="pozvat" aria-labelledby="pozvat-nadpis">
          <span class="pozvat-ikona">${ik(IK.pozvat)}</span>
          <h2 class="pozvat-nadpis" id="pozvat-nadpis">Pozvat kamaráda</h2>
          <button type="button" class="tlacitko tlacitko-druhe" data-pozvat>Poslat odkaz</button>
        </section>
      </div>`;
  }
  const vykresli = () => { obsah.innerHTML = stranka(); };

  // ---------- Úprava údajů: panel zespodu se stejnými poli jako Kalkulačka ----------
  const uprava = document.getElementById('uprava');
  let upravuje = null; // který údaj je v panelu

  function pole(id, hodnota, { napoveda = '', dalsi = false, autofocus = false } = {}) {
    const p = K.POLE[id];
    return `<div class="pole">
      <label class="pole-popis" for="u-${id}">${p.popis}<span class="vh">, ${p.slovy}</span></label>
      <div class="pole-vstup">
        <input id="u-${id}" class="pole-input" name="${id}" data-id="${id}" type="text" inputmode="${p.mod || 'decimal'}" autocomplete="off" spellcheck="false" enterkeyhint="${dalsi ? 'next' : 'done'}" value="${Number.isFinite(hodnota) ? cz(hodnota) : ''}" aria-describedby="${napoveda ? `u-${id}-n ` : ''}u-${id}-ch"${autofocus ? ' autofocus' : ''}>
        <span class="pole-jednotka" aria-hidden="true">${p.jednotka}</span>
      </div>
      ${napoveda ? `<p class="pole-napoveda" id="u-${id}-n">${napoveda}</p>` : ''}
      <p class="pole-chyba" id="u-${id}-ch" hidden></p>
    </div>`;
  }

  const UPRAVY = {
    jmeno: {
      nadpis: 'Jméno',
      telo: (J) => `<div class="pole">
          <label class="pole-popis" for="u-jmeno">Jak ti máme říkat</label>
          <input id="u-jmeno" class="pole-input pole-text" name="jmeno" type="text" autocomplete="nickname" maxlength="${DELKA_JMENA}" enterkeyhint="done" value="${esc(J.jmeno)}" aria-describedby="u-jmeno-n" autofocus>
          <p class="pole-napoveda" id="u-jmeno-n">${ik(IK.zamek)}<span>Zůstane jen v tomto telefonu.</span></p>
        </div>`,
    },
    zavod: {
      nadpis: 'Můj závod',
      telo: ({ Z, ma }) => {
        const vybrany = ma('dist') ? K.zavodPodleKm(Z.dist).id : null;
        const vlastni = vybrany === 'vlastni';
        const cipy = K.ZAVODY.map((z) => `<label class="cip">
            <input type="radio" name="zavod" value="${z.id}"${vybrany === z.id ? ' checked autofocus' : ''}>
            <span class="cip-text">${z.nazev}${z.km ? ` <span class="cip-km">${z.km}${NB}km</span>` : ''}</span>
          </label>`).join('');
        return `<fieldset class="volba-zavodu" aria-describedby="u-zavod-ch">
            <legend class="pole-popis">Závod, kolo</legend>
            <div class="cipy">${cipy}</div>
            <p class="pole-chyba" id="u-zavod-ch" hidden></p>
            <div class="vlastni-trat"${vlastni ? '' : ' hidden'}>${pole('dist', vlastni ? Z.dist : NaN)}</div>
          </fieldset>`;
      },
    },
    vykon: { nadpis: 'Výkon, který udržíš', telo: ({ Z }) => pole('pwr', Z.pwr, { napoveda: 'Průměr na celou cyklistickou část.', autofocus: true }) },
    hmotnost: {
      nadpis: 'Hmotnost',
      telo: ({ Z }) => `<div class="pole-mrizka">${pole('mr', Z.mr, { dalsi: true, autofocus: true })}${pole('mb', Z.mb, { napoveda: 'Kolo, lahve, helma a tretry.' })}</div>`,
    },
  };

  function otevriUpravu(id) {
    upravuje = id;
    uprava.innerHTML = `<form class="uprava-formular" novalidate>
      <div class="uprava-hlava"><span class="uchyt" aria-hidden="true"></span>
        <h2 class="uprava-nadpis" id="uprava-nadpis">${UPRAVY[id].nadpis}</h2></div>
      <div class="uprava-telo">${UPRAVY[id].telo(jezdec())}</div>
      <div class="uprava-tlacitka">
        <button type="submit" class="tlacitko">Uložit</button>
        <button type="button" class="tlacitko tlacitko-druhe" data-zrusit>Zrušit</button>
      </div>
    </form>`;
    E.dialog(uprava);
  }

  function oznacChybu(id, text) {
    const vstup = uprava.querySelector(`#u-${id}`); // skupina závodů pole nemá
    if (vstup) { if (text) vstup.setAttribute('aria-invalid', 'true'); else vstup.removeAttribute('aria-invalid'); }
    const zprava = uprava.querySelector(`#u-${id}-ch`);
    zprava.hidden = !text;
    zprava.innerHTML = text;
  }

  // Přečte čísla z polí. Vrátí { pwr: 280 … } nebo null, když je něco špatně (chyby označí a fokus dá na první).
  function precti(ids) {
    const out = {};
    let prvni = null;
    for (const id of ids) {
      const vstup = uprava.querySelector(`#u-${id}`);
      out[id] = K.zkontroluj(id, vstup.value);
      const chyba = !Number.isFinite(out[id]);
      oznacChybu(id, chyba ? K.textChyby(id) : '');
      if (chyba && !prvni) prvni = vstup;
    }
    if (prvni) { prvni.focus(); return null; }
    return out;
  }
  function prectiZavod() {
    const v = uprava.querySelector('input[name="zavod"]:checked');
    oznacChybu('zavod', v ? '' : 'Vyber závod.');
    if (!v) { uprava.querySelector('input[name="zavod"]').focus(); return null; }
    const { km } = K.ZAVODY.find((z) => z.id === v.value);
    return km ? { dist: km } : precti(['dist']);
  }

  uprava.addEventListener('submit', (e) => {
    e.preventDefault();
    if (upravuje === 'jmeno') {
      const jmeno = uprava.querySelector('#u-jmeno').value.trim().replace(/\s+/g, ' ').slice(0, DELKA_JMENA);
      try { if (jmeno) localStorage.setItem(KLIC_JMENO, jmeno); else localStorage.removeItem(KLIC_JMENO); } catch (err) { /* bez úložiště se jméno neuloží */ }
    } else {
      const zmeny = upravuje === 'zavod' ? prectiZavod() : precti(upravuje === 'vykon' ? ['pwr'] : ['mr', 'mb']);
      if (!zmeny) return;
      K.nastav(zmeny);
    }
    uprava.close();
    vykresli();
    obsah.querySelector(`[data-upravit="${upravuje}"]`).focus({ preventScroll: true });
    E.hlaseni('Uloženo.');
  });
  uprava.addEventListener('click', (e) => { if (e.target === uprava || e.target.closest('[data-zrusit]')) uprava.close(); });
  uprava.addEventListener('change', (e) => {
    if (e.target.name !== 'zavod') return;
    oznacChybu('zavod', '');
    const vlastni = uprava.querySelector('.vlastni-trat');
    vlastni.hidden = e.target.value !== 'vlastni';
    if (!vlastni.hidden) uprava.querySelector('#u-dist').focus();
  });
  // Opravené pole chybu hned schová; nová chyba se ukáže až po Uložit, ne při psaní
  uprava.addEventListener('input', (e) => {
    const { id } = e.target.dataset;
    if (id && Number.isFinite(K.zkontroluj(id, e.target.value))) oznacChybu(id, '');
  });
  // Enter v hmotnosti jezdce skočí na hmotnost kola, jinde uloží
  uprava.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'u-mr') { e.preventDefault(); uprava.querySelector('#u-mb').focus(); }
  });

  // Sdílení telefonu; kde není (počítač, okno aplikace pro Android), odkaz zkopíruje, a když nejde ani to, ukáže ho
  async function pozvi() {
    try {
      if (navigator.share) await navigator.share({ title: 'wattCOUNTS', url: ADRESA });
      else { await navigator.clipboard.writeText(ADRESA); E.hlaseni('Odkaz je zkopírovaný.'); }
    } catch (e) {
      if (e.name !== 'AbortError') E.hlaseni(ADRESA); // AbortError: jezdec sdílení zavřel
    }
  }

  obsah.addEventListener('click', (e) => {
    const u = e.target.closest('[data-upravit]');
    if (u) otevriUpravu(u.dataset.upravit);
    else if (e.target.closest('[data-zpet]')) E.zpet();
    else if (e.target.closest('[data-pozvat]')) pozvi();
  });

  window.wattifProfil = {
    zobraz: (udaje) => { E = udaje; vykresli(); },
    krouzek, jezdec, avatar, tecka,
  };
}
