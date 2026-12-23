/* Více nové aplikace wattCOUNTS (krok B4): vybraný návrh C Náhledy z navrhy/vice v repozitáři wattIF.
   Karta Profil, tmavý a světlý režim (../rezim.js), jazyk (52 jazyků v jazyky.js), skutečný stav souhlasů, odhlášení a smazání
   účtu (../ucet/ucet.js) a právní stránky.
   Obrazovka žije v nova/index.html (#obsah-vice, adresa /nova/#vice). Odkazy se otevírají ve stejném okně: v aplikaci pro
   Android by nové okno byl jiný prohlížeč, který údaje z aplikace nemá (Moje data v databázi).
   Pokyn autora 22. 12. 2026: jen nezbytný text. Žádný skript v HTML: aplikace má CSP. */
'use strict';
{
  const J = window.wattifJazyky;
  const P = window.wattifProfil;
  const U = window.wattifUcet;
  const NB = '&nbsp;';
  const VERZE = `24.${NB}12.${NB}2026`;
  const KONTAKT = 'aeroanalysisapp@gmail.com'; // stejná adresa jako v soukromi.html
  // Podle zvoleného jazyka se právní stránky samy otevřou česky, nebo anglicky (/legal.js čte stejný klíč)
  const KLIC_JAZYK = 'wattif.jazyk';

  const cti = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const jazyku = (n) => (n === 1 ? 'jazyk' : n >= 2 && n <= 4 ? 'jazyky' : 'jazyků');

  const ik = (cesta) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${cesta}</svg>`;
  const IK = {
    dal: '<path d="m9 5 7 7-7 7"/>',
    zpet: '<path d="m15 5-7 7 7 7"/>',
    fajfka: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    hledat: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    jazyk: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>',
    sdileni: '<path d="M4 4v16h16"/><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6"/>',
    databaze: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    dokument: '<path d="M6.5 3h7l4 4v14h-11z"/><path d="M13.5 3v4h4"/><path d="M9 12.5h6M9 16h4"/>',
    zprava: '<path d="M4 5.5h16v11H9l-5 4z"/>',
    ucet: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>',
    odhlasit: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9.5"/>',
    kos: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5"/>',
  };

  const obsah = document.getElementById('obsah-vice');
  let E = null; // pomůcky z ../app.js (hlaseni, dialog)
  const zvolenyJazyk = () => J.najdi(cti(KLIC_JAZYK)) || J.najdi('cs');

  // ---------- Stránka ----------
  const text = (nazev, pod = '') => `<span class="radek-text"><span class="radek-nazev">${nazev}</span>${pod ? `<span class="radek-pod">${pod}</span>` : ''}</span>`;
  const ikona = (cesta) => `<span class="radek-ikona">${ik(cesta)}</span>`;
  const odkaz = (cesta, href, nazev, pod) => `<li><a class="radek" href="${href}">${ikona(cesta)}${text(nazev, pod)}${ik(IK.dal)}</a></li>`;
  const sekce = (id, nadpis, telo) => `<section aria-labelledby="${id}"><h2 class="sekce-nadpis" id="${id}">${nadpis}</h2>${telo}</section>`;

  // Karta Profil: stejný kroužek jako vlevo nahoře
  function profil() {
    const K = P.jezdec();
    return `<button type="button" class="profil-karta" data-cil="profil">${P.avatar(K, 'avatar-velky')}
      <span class="radek-text"><span class="profil-jmeno"></span>${K.jmeno ? '<span class="radek-pod">Profil</span>' : ''}</span>
      ${ik(IK.dal)}</button>`;
  }

  // Vzhled: dva náhledy obrazovky jako přepínač (radio), vybraný má rámeček a fajfku
  const nahled = (hodnota, nazev) => `<label class="nahled nahled-${hodnota}">
      <input type="radio" name="rezim" value="${hodnota}"${(hodnota === 'svetly') === window.wattifRezim.svetly() ? ' checked' : ''}>
      <span class="mini" aria-hidden="true"><span class="mini-hlava"></span><span class="mini-cislo"></span><span class="mini-radek"></span><span class="mini-karta"></span><span class="mini-lista"><span class="mini-fab"></span></span></span>
      <span class="nahled-popis">${ik(IK.fajfka)}<span>${nazev}</span></span>
    </label>`;

  function jazyk() {
    const j = zvolenyJazyk();
    return `<button type="button" class="c-jazyk" data-jazyky aria-haspopup="dialog">
      <span class="c-jazyk-ikona">${ik(IK.jazyk)}</span>
      <span class="radek-text"><span class="c-jazyk-nazev" lang="${j.kod}" dir="auto">${j.nazev}</span></span>
      ${ik(IK.dal)}</button>
      ${j.kod === 'cs' ? '' : '<p class="pozn">Aplikace je zatím jen česky, Podmínky a Zásady anglicky.</p>'}`;
  }

  // Souhlas s Podmínkami ukládá Měřit a současná aplikace: { v: verze, at: čas }
  function podminky() {
    let t = null;
    try { t = JSON.parse(cti('aero.terms')); } catch (e) { /* poškozený záznam: jako bez souhlasu */ }
    const kdy = t && new Date(t.at);
    return kdy && !isNaN(kdy) ? `${kdy.getDate()}.${NB}${kdy.getMonth() + 1}.${NB}${kdy.getFullYear()}` : 'zatím ne';
  }

  // Účet (krok B5): jen když je aplikace na účty zapnutá
  const tlacitko = (cesta, data, nazev) => `<li><button type="button" class="radek" ${data}>${ikona(cesta)}${text(nazev)}${ik(IK.dal)}</button></li>`;
  const ucet = () => (U.zapnuto ? sekce('v-ucet', 'Účet', `<ul class="radky karta-seznam">
      <li class="radek">${ikona(IK.ucet)}<span class="radek-text"><span class="radek-nazev ucet-email"></span></span></li>
      ${tlacitko(IK.odhlasit, 'data-odhlasit', 'Odhlásit se')}
      ${tlacitko(IK.kos, 'data-smazat aria-haspopup="dialog"', 'Smazat účet')}</ul>`) : '');

  const stranka = () => `<div class="vice"><h1 class="vh">Více</h1>${profil()}
    ${sekce('v-vzhled', 'Vzhled', `<fieldset class="nahledy"><legend class="vh">Vzhled aplikace</legend>${nahled('tmavy', 'Tmavý')}${nahled('svetly', 'Světlý')}</fieldset>`)}
    ${sekce('v-jazyk', 'Jazyk', jazyk())}
    ${sekce('v-soukromi', 'Soukromí a data', `<ul class="radky karta-seznam">
      <li class="radek" id="sdileni" tabindex="-1">${ikona(IK.sdileni)}${text('Sdílení pro výzkum')}${window.aeroShare.consent()
        ? '<button type="button" class="vypnout" data-vypnout>Vypnout</button>' : '<span class="radek-hodnota">vypnuté</span>'}</li>
      ${odkaz(IK.databaze, '/soukromi.html?zpet=vice#moje-data', 'Moje data v databázi', 'Stáhnout nebo smazat')}
      <li class="radek">${ikona(IK.dokument)}${text('Souhlas s podmínkami')}<span class="radek-hodnota">${podminky()}</span></li>
    </ul>`)}
    ${ucet()}
    ${sekce('v-podpora', 'Podpora', `<ul class="radky karta-seznam">${odkaz(IK.zprava, `mailto:${KONTAKT}`, 'Napiš nám')}</ul>`)}
    <div class="paticka">
      <nav aria-label="Právní informace"><ul class="pravni">
        <li><a href="/podminky.html?zpet=vice">Podmínky použití</a></li>
        <li><a href="/soukromi.html?zpet=vice">Zásady ochrany osobních údajů</a></li>
        <li><a href="/licence.html?zpet=vice">Licence</a></li>
        <li><button type="button" class="odkaz-tlacitko" data-podekovani aria-haspopup="dialog">Poděkování</button></li>
      </ul></nav>
      <p class="verze">Verze ${VERZE}</p>
    </div></div>`;

  function vykresli() {
    obsah.innerHTML = stranka();
    obsah.querySelector('.profil-jmeno').textContent = P.jezdec().jmeno || 'Profil';
    if (U.zapnuto) obsah.querySelector('.ucet-email').textContent = (U.cti() || {}).email || '';
  }

  // ---------- Výběr jazyka ----------
  const jazyky = document.getElementById('jazyky');
  const telefon = () => (navigator.languages || [navigator.language]).map(J.najdi).filter(Boolean).map((j) => j.kod);
  function polozkaJazyka(j) {
    const vybrany = j === zvolenyJazyk();
    return `<li data-kod="${j.kod}"><button type="button" class="radek jazyk"${vybrany ? ' aria-current="true"' : ''}>
        <span class="radek-text"><span class="radek-nazev" lang="${j.kod}" dir="auto">${j.nazev}</span><span class="radek-pod">${j.cesky}</span></span>
        ${vybrany ? `<span class="jazyk-vybrany">${ik(IK.fajfka)}<span class="vh">, vybraný</span></span>` : ''}</button></li>`;
  }
  function otevriJazyky() {
    const navrzene = [...new Set([zvolenyJazyk().kod, ...telefon(), 'cs', 'en'])].map(J.najdi);
    jazyky.innerHTML = `<div class="s-hlava"><button type="button" class="zpet" data-zavrit>${ik(IK.zpet)}<span>Zpět</span></button></div>
      <div class="svitek"><div class="s-obal">
        <h2 class="s-nadpis" id="jazyky-nadpis">Jazyk aplikace</h2>
        <p class="s-pod">Zatím je hotová čeština, ostatní připravujeme.</p>
        <div class="hledani">${ik(IK.hledat)}
          <label class="vh" for="hledat-jazyk">Hledat jazyk</label>
          <input type="search" id="hledat-jazyk" class="hledani-pole" placeholder="Hledat jazyk" autocomplete="off" spellcheck="false" enterkeyhint="search">
        </div>
        <p class="vh" id="jazyky-pocet" role="status" aria-live="polite"></p>
        <section id="jazyky-navrzene" aria-labelledby="jazyky-navrzene-nadpis"><h3 class="sekce-nadpis" id="jazyky-navrzene-nadpis">Navržené</h3>
          <ul class="radky karta-seznam">${navrzene.map(polozkaJazyka).join('')}</ul></section>
        <section id="jazyky-vse" aria-labelledby="jazyky-vse-nadpis"><h3 class="sekce-nadpis" id="jazyky-vse-nadpis">Všechny jazyky</h3>
          <ul class="radky karta-seznam">${J.serazene().map(polozkaJazyka).join('')}</ul></section>
        <p class="jazyky-nic" id="jazyky-nic" hidden>Žádný takový jazyk.</p>
      </div></div>`;
    E.dialog(jazyky);
  }
  function filtrujJazyky(dotaz) {
    let n = 0;
    for (const li of jazyky.querySelectorAll('#jazyky-vse li')) {
      li.hidden = !J.sedi(J.najdi(li.dataset.kod), dotaz);
      if (!li.hidden) n++;
    }
    jazyky.querySelector('#jazyky-navrzene').hidden = !!dotaz.trim();
    jazyky.querySelector('#jazyky-vse').hidden = !n;
    jazyky.querySelector('#jazyky-nic').hidden = n > 0;
    jazyky.querySelector('#jazyky-pocet').textContent = n ? `${n} ${jazyku(n)}` : 'Žádný takový jazyk.';
  }
  function zmenJazyk(kod) {
    try { localStorage.setItem(KLIC_JAZYK, kod); } catch (e) { /* bez úložiště zůstane čeština */ }
    jazyky.close();
    vykresli();
    obsah.querySelector('[data-jazyky]').focus({ preventScroll: true });
  }
  jazyky.addEventListener('input', (e) => { filtrujJazyky(e.target.value); });
  jazyky.addEventListener('click', (e) => {
    const li = e.target.closest('[data-kod]');
    if (li) zmenJazyk(li.dataset.kod); else if (e.target.closest('[data-zavrit]')) jazyky.close();
  });

  // ---------- Poděkování ----------
  const podekovani = document.getElementById('podekovani');
  podekovani.innerHTML = `<div class="panel-obal">
      <span class="uchyt" aria-hidden="true"></span>
      <h2 class="panel-nadpis" id="podekovani-nadpis">Poděkování</h2>
      <ul class="dik">
        <li><b>Jezdcům</b>, kteří aplikaci zkoušejí.</li>
        <li><b>MediaPipe</b> od Googlu, najde tělo na videu přímo v telefonu.</li>
        <li><b>Písmu Unbounded</b>, je z něj logo a nadpisy.</li>
        <li><b>Cloudflare</b> a <b>Supabase</b>, běží na nich aplikace a databáze.</li>
      </ul>
      <button type="button" class="tlacitko" data-zavrit>Zavřít</button>
    </div>`;
  podekovani.addEventListener('click', (e) => { if (e.target === podekovani || e.target.closest('[data-zavrit]')) podekovani.close(); });

  // ---------- Smazání účtu ----------
  const smazani = document.getElementById('smazat-ucet');
  smazani.innerHTML = `<div class="panel-obal">
      <span class="uchyt" aria-hidden="true"></span>
      <h2 class="panel-nadpis" id="smazat-ucet-nadpis">Smazat účet?</h2>
      <p>Účet zmizí hned a nejde vrátit. Měření v tomhle telefonu zůstanou.</p>
      <p class="chyba" role="alert"></p>
      <button type="button" class="tlacitko" data-ano>Smazat účet</button>
      <button type="button" class="textove" data-zavrit>Nechat účet</button>
    </div>`;
  smazani.addEventListener('click', async (e) => {
    if (e.target === smazani || e.target.closest('[data-zavrit]')) { smazani.close(); return; }
    const ano = e.target.closest('[data-ano]'), chyba = smazani.querySelector('.chyba');
    if (!ano) return;
    ano.disabled = true;
    chyba.textContent = '';
    try { await U.smazUcet(); } catch (x) {
      chyba.textContent = x.kod === 'spojeni' ? 'Nejde se připojit. Zkontroluj internet a zkus to znovu.' : `Účet se smazat nepovedlo. Napiš na ${KONTAKT}.`;
    }
    ano.disabled = false;
    if (!U.cti()) U.vstup(); // smazaný, nebo mezitím odhlášený
  });

  obsah.addEventListener('click', (e) => {
    if (e.target.closest('[data-jazyky]')) otevriJazyky();
    else if (e.target.closest('[data-podekovani]')) E.dialog(podekovani);
    else if (e.target.closest('[data-smazat]')) E.dialog(smazani);
    else if (e.target.closest('[data-odhlasit]')) { e.target.closest('button').disabled = true; U.odhlas().then(U.vstup); }
    else if (e.target.closest('[data-vypnout]')) {
      window.aeroShare.revoke(); // jen odvolá souhlas; odeslaná čísla smaže Moje data v databázi
      vykresli();
      obsah.querySelector('#sdileni').focus({ preventScroll: true });
      E.hlaseni('Sdílení je vypnuté.');
    }
  });
  obsah.addEventListener('change', (e) => { if (e.target.name === 'rezim') window.wattifRezim.nastav(e.target.value === 'svetly'); });

  window.wattifVice = { zobraz: (pomucky) => { E = pomucky; vykresli(); } };
}
