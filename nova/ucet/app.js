/* Úvod, registrace a přihlášení nové aplikace wattCOUNTS (krok B5): vybraný návrh B Kroky z navrhy/onboarding v repozitáři
   wattIF. Jedna věc na obrazovku, nahoře šipka zpět a pruh postupu. Účet vede Supabase Auth (ucet.js), roboty hlídá Cloudflare
   Turnstile. Co musí účty splnit po zkoušce útoků, je v navrhy/onboarding/ZADANI.md. Žádný skript v HTML: stránka má CSP. */
'use strict';
{
  const U = window.wattifUcet;
  const P = window.wattifPole;
  const J = window.wattifJazyky;
  const { t, kod, zapis, zmen } = window.wattifJazyk;
  const O = window.wattifOvereni;
  const KLIC_KOD = 'wattif.ucet.kod';
  const KOD_PLATI = 3600e3; // Supabase: Email OTP expiration 1 hodina
  const ROBOT = '0x4AAAAAAGloU-1u2TI1Qd-R'; // Turnstile Site Key, veřejný
  // Podmínky a Zásady v jazyce zvoleném v rohu: čeština česky, jiný jazyk anglicky
  const PRAVNI = { cs: { podminky: '/podminky.html', zasady: '/soukromi.html' }, en: { podminky: '/terms.html', zasady: '/privacy.html' } };
  // Google přihlášení ve vestavěném okně aplikace pro Android zakazuje: tam je tlačítko až s nativním doplňkem (krok C2)
  const GOOGLE = !/; wv\)/.test(navigator.userAgent);
  const JAK = ['misto', 'pozice', 'srovnani']; // jak aplikace funguje, id kroku je i název videa
  const KROKY = {
    registrace: [...JAK, 'email', 'heslo', 'kod', 'zustat'],
    prihlaseni: ['email', 'heslo', 'zustat'],
    obnova: ['kod', 'noveHeslo', 'zustat'],
    google: ['souhlas', 'zustat'],
    jak: JAK, // nápověda z Více: totéž znovu, bez registrace
  };
  // Závod, výkon a hmotnost: po registraci vždy, po přihlášení, jen když v telefonu ještě nejsou. Zjistí se jednou, ať se
  // seznam kroků nezmění, když je jezdec právě vyplní.
  const UDAJE = ['zavod', 'vykon', 'vaha'];
  const chybiUdaje = ['dist', 'pwr', 'mr'].some((id) => Number.isNaN(P.zadane(id)));
  const kroky = () => [...KROKY[stav.tok], ...(stav.tok === 'registrace' || (chybiUdaje && stav.tok !== 'jak') ? UDAJE : [])];

  const uloz = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* bez úložiště platí do zavření */ } };
  const nacti = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));

  // ---------- Ikony ----------
  const ik = (cesta, trida = 'ikona') => `<svg class="${trida}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${cesta}</svg>`;
  const IK = {
    zpet: '<path d="m15 5-7 7 7 7"/>',
    oko: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    fajfka: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    kruh: '<circle cx="12" cy="12" r="7"/>',
    prehrat: '<path d="M8 5.5v13l10.5-6.5z"/>',
    hledat: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  };

  // ---------- Stav ----------
  const html = document.documentElement;
  const stav = {
    tok: null, // klíč z KROKY
    krok: null, // null = úvod
    email: '',
    heslo: '', // jen v paměti: po ověření kódu se nastaví znovu
    souhlas: false,
  };
  const pravni = (co) => PRAVNI[kod === 'cs' ? 'cs' : 'en'][co];

  const uvod = document.getElementById('uvod');
  const obrazovka = document.getElementById('obrazovka');
  const jazykyDialog = document.getElementById('jazyky');
  const hlaseni = document.getElementById('hlaseni');
  function dovnitr() {
    const vymen = () => location.replace(`../${location.hash}`);
    if (cesta.length === 1) { vymen(); return; }
    window.addEventListener('popstate', vymen, { once: true }); // z první stránky, ať Zpět z aplikace nevede do registrace
    history.go(1 - cesta.length);
    cesta.length = 1;
  }

  let casovacHlaseni = 0;
  function ukazHlaseni(text) {
    hlaseni.textContent = text;
    hlaseni.classList.add('je-videt');
    clearTimeout(casovacHlaseni);
    casovacHlaseni = setTimeout(() => hlaseni.classList.remove('je-videt'), 5000);
  }

  // Poslaný kód přežije zavření aplikace: jezdec odejde do e-mailu a telefon ji mezitím může ukončit
  const zapamatujKod = () => uloz(KLIC_KOD, JSON.stringify({ tok: stav.tok, email: stav.email, souhlas: stav.souhlas, kdy: Date.now() }));
  const zapomenKod = () => { try { localStorage.removeItem(KLIC_KOD); } catch (e) { /* bez úložiště nic nezůstalo */ } };
  function poslanyKod() {
    let k = null;
    try { k = JSON.parse(nacti(KLIC_KOD)); } catch (e) { /* poškozený záznam */ }
    return k && (k.tok === 'registrace' || k.tok === 'obnova') && O.email(k.email) && Date.now() - k.kdy < KOD_PLATI ? k : null;
  }

  // ---------- Stavební kameny formulářů ----------
  const odkaz = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}<span class="vh"> (${t('noveOkno')})</span></a>`;
  const google = () => (GOOGLE ? `<button type="button" class="google" data-akce="google"><img src="google-g.svg" alt="" width="20" height="20"><span>${t('google')}</span></button><p class="nebo">${t('nebo')}</p>` : '');
  const poleEmail = (enter) => `<div class="pole">
      <label for="email">${t('email')}</label>
      <input class="vstup" id="email" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" enterkeyhint="${enter}" value="${esc(stav.email)}" aria-describedby="email-chyba">
      <p class="chyba" id="email-chyba"></p></div>`;
  function poleHeslo(nove, enter) {
    const popis = nove ? 'heslo-pravidla heslo-chyba' : 'heslo-chyba';
    const pravidla = nove ? `<p class="vh" id="heslo-pravidla-nadpis">${t('pravidlaNadpis')}</p>
      <ul class="pravidla" id="heslo-pravidla" aria-labelledby="heslo-pravidla-nadpis">${O.PRAVIDLA.map((p) => `<li data-pravidlo="${p.id}" data-splneno="false">${ik(IK.kruh, 'ikona ne')}${ik(IK.fajfka, 'ikona ok')}<span>${t(`pravidla.${p.id}`)}<span class="vh" data-stav></span></span></li>`).join('')}</ul>` : '';
    return `<div class="pole">
      <label for="heslo">${nove ? t('hesloNove') : t('heslo')}</label>
      <div class="heslo-obal">
        <input class="vstup" id="heslo" name="heslo" type="password" autocomplete="${nove ? 'new-password' : 'current-password'}" autocapitalize="none" spellcheck="false" enterkeyhint="${enter}" aria-describedby="${popis}">
        <button type="button" class="ukaz-heslo" data-akce="ukaz-heslo" aria-pressed="false" aria-label="${t('ukazHeslo')}">${ik(IK.oko)}</button>
      </div>${pravidla}
      <p class="chyba" id="heslo-chyba"></p></div>`;
  }
  // Skryté pole s e-mailem: správce hesel podle něj uloží heslo ke správnému účtu
  const emailProSpravce = () => `<input type="text" hidden readonly name="username" autocomplete="username" value="${esc(stav.email)}">`;
  const souhlas = () => `<div class="pole">
      <div class="souhlas"><label class="souhlas-popisek"><input type="checkbox" id="souhlas" name="souhlas"${stav.souhlas ? ' checked' : ''} aria-describedby="souhlas-chyba"><span class="souhlas-text">${t('souhlas', { podminky: odkaz(pravni('podminky'), t('podminky')) })}</span></label></div>
      <p class="chyba" id="souhlas-chyba"></p>
      <p class="zasady">${t('zasadyVeta', { zasady: odkaz(pravni('zasady'), t('zasady')) })}</p></div>`;
  const mistoRobota = '<div class="robot"></div>';
  const tlacitko = (text) => `<button type="submit" class="tlacitko">${text}</button>`;
  const prepnoutNa = (tok) => (tok === 'prihlaseni'
    ? `<p class="paticka"><span>${t('masUcet')}</span> <button type="button" class="odkaz-tlacitko" data-akce="prihlasit">${t('prihlasitSe')}</button></p>`
    : `<p class="paticka"><span>${t('novy')}</span> <button type="button" class="odkaz-tlacitko" data-akce="na-registraci">${t('vytvoritUcet')}</button></p>`);

  // ---------- Telefon s videem, jak měření vypadá ----------
  // Hraje samo ve smyčce, klepnutí na telefon ho zastaví a pustí (WCAG 2.2.2). Slova jsou vždy pod telefonem, ve videu jen čísla.
  // Videa kreslí a skládá repozitář wattIF (navrhy/onboarding/video), přenáší je nastroje/mereni-do-aplikace.mjs.
  const telefonSVideem = (klip) => `<button type="button" class="telefon" data-akce="video" aria-label="${t('videoPrehrat')}"><span class="displej">
      <video class="klip" data-klip="${klip}" muted loop playsinline preload="none" poster="video/${klip}.jpg" width="540" height="1174" tabindex="-1" aria-hidden="true">
        <source src="video/${klip}.mp4" type="video/mp4"><source src="video/${klip}.webm" type="video/webm"></video>
      <span class="ostruvek"></span><span class="prehrat">${ik(IK.prehrat)}</span></span></button>`;
  // Nic nesmí bliknout (pokyn autora 25. 12. 2026): náhled je první snímek videa a přes novou scénu se prolne poslední snímek té minulé.
  const KLID = { uvod: 3.9, misto: 4, pozice: 3.9, srovnani: 4.6 }; // s omezeným pohybem video stojí v čase, kdy je v obraze všechno
  let obrazky; // dalších stránek, stažené předem, ale až po načtení téhle
  window.addEventListener('load', () => { obrazky = [...Object.keys(KLID).map((klip) => `video/${klip}.jpg`), 'google-g.svg'].map((src) => Object.assign(new Image(), { src })); });
  const bezPohybu = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function snimekTelefonu() {
    const v = [...document.querySelectorAll('video')].find((x) => x.offsetParent);
    if (!v || v.readyState < 2 || bezPohybu()) return null;
    const c = Object.assign(document.createElement('canvas'), { className: 'klip minuly', width: v.videoWidth, height: v.videoHeight });
    c.getContext('2d').drawImage(v, 0, 0);
    return c;
  }
  function pustVideo(kde, minuly) {
    const v = kde.querySelector('video'), tel = v.closest('.telefon');
    if (minuly) { v.after(minuly); minuly.addEventListener('animationend', () => minuly.remove()); }
    tel.classList.toggle('hraje', !bezPohybu()); // trojúhelník se neukáže jen na chvilku, než se video stáhne
    window.wattifVideo(v).then(() => {
      if (!v.isConnected || !v.offsetParent) return;
      if (bezPohybu()) v.currentTime = KLID[v.dataset.klip];
      else v.play().catch(() => tel.classList.remove('hraje'));
    });
  }

  // ---------- Údaje pro výpočet: závod, výkon, hmotnost ----------
  const cislem = (x) => (Number.isNaN(x) ? '' : zapis(x));
  function poleCislo(id, { pod = '', enter = 'done' } = {}) {
    const p = P.POLE[id];
    return `<div class="pole"><label for="${id}">${p.popis}</label>
      <div class="vstup-obal"><input class="vstup" id="${id}" name="${id}" type="text" inputmode="${p.mod || 'decimal'}" autocomplete="off" enterkeyhint="${enter}" value="${cislem(P.zadane(id))}" aria-describedby="${pod ? `${id}-pod ` : ''}${id}-chyba"><span class="jednotka">${p.jednotka}</span></div>
      ${pod ? `<p class="pole-pod" id="${id}-pod">${pod}</p>` : ''}<p class="chyba" id="${id}-chyba"></p></div>`;
  }
  function poleZavod() {
    const km = P.zadane('dist'), vybrany = Number.isNaN(km) ? null : P.zavodPodleKm(km).id;
    return `<fieldset class="zavody" id="zavod" aria-describedby="zavod-chyba"><legend class="vh">${t('zavodNadpis')}</legend>
        ${P.ZAVODY.map((z) => `<label class="zavod"><input type="radio" name="zavod" value="${z.id}"${vybrany === z.id ? ' checked' : ''}><span>${z.nazev}</span>${z.km ? `<span class="zavod-km">${z.km} km</span>` : ''}</label>`).join('')}</fieldset>
      <p class="chyba" id="zavod-chyba"></p>
      <div id="vlastni-trat"${vybrany === 'vlastni' ? '' : ' hidden'}>${poleCislo('dist')}</div>`;
  }
  // Prázdné kolo a výbava nevadí, ostatní pole kroku jsou povinná; kdo údaj nezná, krok přeskočí
  function overUdaje(ids) {
    const nove = {};
    for (const id of ids) {
      const text = hodnota(id), x = P.zkontroluj(id, text), prazdne = id === 'mb' && !text.trim();
      ukazChybu(id, prazdne || Number.isFinite(x) ? '' : t('pole.chyba', { od: cislem(P.POLE[id].min), po: `${cislem(P.POLE[id].max)}\u00a0${P.POLE[id].jednotka}` }));
      if (!prazdne) nove[id] = x;
    }
    if (Object.values(nove).some(Number.isNaN)) return false;
    for (const [id, x] of Object.entries(nove)) P.uloz(id, x);
    return true;
  }
  function overZavod() {
    const v = najdi('input[name="zavod"]:checked');
    ukazChybu('zavod', v ? '' : t('zavodChyba'));
    if (!v) return false;
    const { km } = P.ZAVODY.find((z) => z.id === v.value);
    if (!km) return overUdaje(['dist']);
    P.uloz('dist', km);
    return true;
  }

  // Obsah kroku: { nadpis, pod, telo }. Formuláře mají novalidate, chyby ukazuje skript u pole.
  function obsahKroku() {
    const { tok, krok } = stav;
    const form = (telo) => `<form class="formular" novalidate>${telo}</form>`;
    const tucne = `<b>${esc(stav.email)}</b>`;
    const preskocit = `<button type="button" class="textove" data-akce="preskocit">${t('preskocit')}</button>`;
    if (krok === 'zavod') return { nadpis: t('zavodNadpis'), pod: t('zavodPod'), telo: form(`${poleZavod()}${tlacitko(t('pokracovat'))}${preskocit}`) };
    if (krok === 'vykon') return { nadpis: t('vykonNadpis'), pod: t('vykonPod'), telo: form(`${poleCislo('pwr')}${tlacitko(t('pokracovat'))}${preskocit}`) };
    if (krok === 'vaha') return { nadpis: t('vahaNadpis'), pod: t('vahaPod'), telo: form(`${poleCislo('mr', { enter: 'next' })}${poleCislo('mb', { pod: t('mbPod') })}${tlacitko(t('hotovo'))}${preskocit}`) };
    if (krok === 'email' && tok === 'registrace') {
      return { nadpis: t('regNadpis'), pod: GOOGLE ? t('pres') : '', telo: form(`${google()}${poleEmail('next')}${souhlas()}${tlacitko(t('pokracovat'))}`) + prepnoutNa('prihlaseni') };
    }
    if (krok === 'email') return { nadpis: t('priNadpis'), pod: GOOGLE ? t('pres') : '', telo: form(`${google()}${poleEmail('go')}${tlacitko(t('pokracovat'))}`) + prepnoutNa('registrace') };
    if (krok === 'heslo' && tok === 'registrace') return { nadpis: t('hesloNove'), pod: t('hesloPro', { e: esc(stav.email) }), telo: form(`${emailProSpravce()}${poleHeslo(true, 'done')}${mistoRobota}${tlacitko(t('vytvorit'))}`) };
    if (krok === 'heslo') return { nadpis: t('priHesloNadpis'), pod: t('hesloPro', { e: esc(stav.email) }), telo: form(`${emailProSpravce()}${poleHeslo(false, 'go')}<button type="button" class="textove" data-akce="zapomenute">${t('zapomenute')}</button>${mistoRobota}${tlacitko(t('prihlasitSe'))}`) };
    if (krok === 'kod') {
      return {
        nadpis: t('kodNadpis'),
        pod: t(tok === 'obnova' ? 'zapomenuteHlaseni' : 'kodPod', { e: tucne }),
        // Kdo už účet má, žádný kód nedostane (Supabase to neprozradí): proto je tu i přihlášení
        telo: form(`<div class="pole"><label for="kod">${t('kodPole')}</label>
            <input class="vstup kod-pole" id="kod" name="kod" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="${O.KOD_DELKA}" enterkeyhint="done" aria-describedby="kod-chyba">
            <p class="chyba" id="kod-chyba"></p></div>
          ${mistoRobota}${tlacitko(t('potvrdit'))}
          <button type="button" class="textove" data-akce="znovu-kod" id="znovu-kod"></button>
          <button type="button" class="textove" data-akce="jiny-email">${t('jinyEmail')}</button>`) + (tok === 'registrace' ? prepnoutNa('prihlaseni') : ''),
      };
    }
    if (krok === 'noveHeslo') return { nadpis: t('hesloNove'), pod: t('hesloPro', { e: esc(stav.email) }), telo: form(`${emailProSpravce()}${poleHeslo(true, 'done')}${tlacitko(t('hesloUlozit'))}`) };
    if (krok === 'souhlas') return { nadpis: t('podminky'), pod: '', telo: form(`${souhlas()}${tlacitko(t('pokracovat'))}`) };
    return {
      nadpis: t('zustatNadpis'), pod: t('zustatPod'),
      telo: `<div class="zustat"><button type="button" class="tlacitko" data-akce="zustat-ano">${t('zustatAno')}</button>
          <button type="button" class="tlacitko-2" data-akce="zustat-ne">${t('zustatNe')}</button></div>`,
    };
  }

  // ---------- Vykreslení ----------
  let naposledy = 0; // kolikátý krok byl vykreslený minule, podle toho přijede další zprava, nebo zleva
  function vykresli({ fokus = true } = {}) {
    const { krok } = stav, minuly = snimekTelefonu();
    clearInterval(casovacOdpoctu);
    uvod.hidden = !!krok;
    document.getElementById('ukazka-mereni').innerHTML = krok ? '' : telefonSVideem('uvod'); // schovaný úvod nehraje
    obrazovka.hidden = !krok;
    if (!krok) { obrazovka.innerHTML = ''; naposledy = 0; pustVideo(uvod, minuly); return; }
    const i = kroky().indexOf(krok), z = kroky().length;
    const zpetTlacitko = krok === 'zustat' || krok === 'zavod' ? '<span class="zpet" aria-hidden="true"></span>' : `<button type="button" class="zpet" data-akce="zpet" aria-label="${t('zpet')}">${ik(IK.zpet)}</button>`;
    const hlava = `<div class="o-hlava">${zpetTlacitko}<progress class="postup" max="${z}" value="${i + 1}" aria-label="${t('krok', { n: i + 1, m: z })}"></progress></div>`;
    if (JAK.includes(krok)) {
      obrazovka.innerHTML = `${hlava}<div class="jak">${telefonSVideem(krok)}<div class="uvod-spodek"><h1 class="o-nadpis" id="o-nadpis" tabindex="-1">${t(`jak.${krok}`)}</h1><p class="o-pod">${t(`jak.${krok}.pod`)}</p>
          <button type="button" class="tlacitko" data-akce="dalsi">${t(stav.tok === 'jak' && i + 1 === z ? 'hotovo' : 'pokracovat')}</button></div></div>`;
      pustVideo(obrazovka, minuly);
    } else {
      const o = obsahKroku();
      obrazovka.innerHTML = `${hlava}<div class="o-obal"><h1 class="o-nadpis" id="o-nadpis" tabindex="-1">${o.nadpis}</h1>${o.pod ? `<p class="o-pod">${o.pod}</p>` : ''}${o.telo}</div>`;
    }
    // Mezi stránkami s telefonem se posune jen text, telefon a tlačítko stojí
    const jede = JAK.includes(krok) ? obrazovka.querySelectorAll('.o-nadpis, .o-pod') : [obrazovka.lastElementChild];
    if (i + 1 !== naposledy) for (const cast of jede) cast.classList.add(i + 1 > naposledy ? 'smer-dal' : 'smer-zpet');
    naposledy = i + 1;
    if (fokus) obrazovka.querySelector('h1').focus();
    window.scrollTo(0, 0);
    if (krok === 'kod') spustOdpocet();
  }

  // Video na úvodu a čip jazyka v rohu
  function ukazUvod() {
    const j = J.najdi(kod);
    document.getElementById('cip-kod').textContent = j.kod.split('-')[0].toUpperCase();
    // Čtečka přečte „Language: EN (English)“: viditelný kód je součástí názvu (WCAG 2.5.3)
    document.getElementById('cip-pred').textContent = `${t('jazyk')}: `;
    document.getElementById('cip-po').textContent = ` (${j.nazev})`;
  }

  // ---------- Průchod ----------
  // Navštívené kroky [tok, krok], každý má svůj záznam v historii a history.state.krok je jeho pořadí (0 = úvod).
  // Záznam přibude jen při cestě dopředu, tedy po klepnutí: ten, který by přidalo Zpět, Chrome při dalším Zpět přeskočí.
  const cesta = [null];
  function jdi(tok, krok = KROKY[tok][0], misto = cesta.findIndex((c) => c && c[0] === tok && c[1] === krok)) {
    const ted = cesta.length - 1, cil = misto < 0 ? ted + 1 : misto;
    if (cil > ted) history.pushState({ krok: cil }, ''); else if (cil < ted) history.go(cil - ted); // tenhle krok už v historii je
    cesta.splice(cil, Infinity, [tok, krok]);
    stav.tok = tok;
    stav.krok = krok;
    vykresli();
  }
  function dalsi() {
    const s = kroky(), krok = s[s.indexOf(stav.krok) + 1];
    if (krok) jdi(stav.tok, krok); else if (stav.tok === 'jak') history.go(-cesta.length); else dovnitr(); // nápověda: zpátky do Více
  }
  /** Prohlížeč je na jiném kroku (Zpět v telefonu nebo šipka): cil je jeho pořadí v cestě. */
  function zpet(cil) {
    const ted = cesta.length - 1, { krok } = stav;
    // Volbu je potřeba udělat a pak už platí, rozdělaná práce se dokončí a dopředu vede jen tlačítko
    if (cil > ted || pracuje || krok === 'zustat' || krok === 'zavod') { history.go(ted - cil); return; }
    if (krok === 'noveHeslo' || krok === 'souhlas') { // bez hesla nebo souhlasu dál nejde
      U.odhlas();
      if (cil) history.go(-cil);
      cil = 0;
    }
    cesta.length = cil + 1;
    [stav.tok, stav.krok] = cesta[cil] || [null, null];
    vykresli();
    if (!stav.krok) uvod.querySelector('[data-akce="zacit"]').focus();
  }

  // ---------- Kontroly polí ----------
  const najdi = (vyber) => obrazovka.querySelector(vyber);
  const hodnota = (id) => { const el = najdi(`#${id}`); return el ? el.value : ''; };
  function ukazChybu(id, text) {
    const pole = najdi(`#${id}`);
    najdi(`#${id}-chyba`).textContent = text || '';
    if (text) pole.setAttribute('aria-invalid', 'true'); else pole.removeAttribute('aria-invalid');
    return !text;
  }
  function overEmail() {
    stav.email = hodnota('email').trim().toLowerCase(); // jako Supabase: Jan@ a jan@ je jedna adresa
    return ukazChybu('email', O.email(stav.email) ? '' : t('emailChyba'));
  }
  function overSouhlas() {
    stav.souhlas = najdi('#souhlas').checked;
    return ukazChybu('souhlas', stav.souhlas ? '' : t('souhlasChyba'));
  }
  function overHeslo(nove) {
    stav.heslo = hodnota('heslo');
    if (!stav.heslo) return ukazChybu('heslo', t('hesloPrazdne'));
    if (nove && new TextEncoder().encode(stav.heslo).length > 72) return ukazChybu('heslo', t('hesloDlouhe')); // víc Supabase nevezme
    return ukazChybu('heslo', !nove || O.heslo(stav.heslo) ? '' : t('hesloChyba'));
  }
  // Pole s první chybou dostane fokus (u souhlasu zaškrtávátko)
  function fokusNaChybu() {
    const prvni = najdi('[aria-invalid="true"]');
    if (prvni) { (prvni.matches('fieldset') ? prvni.querySelector('input') : prvni).focus(); prvni.scrollIntoView({ block: 'center' }); }
  }
  function aktualizujPravidla(h) {
    for (const p of O.PRAVIDLA) {
      const li = najdi(`[data-pravidlo="${p.id}"]`);
      if (!li) continue;
      const ok = p.splneno(h);
      li.dataset.splneno = String(ok);
      li.querySelector('[data-stav]').textContent = ok ? `, ${t('splneno')}` : '';
    }
  }

  // ---------- Ověření, že nejde o robota (Turnstile): ukáže se, jen když chce klepnutí ----------
  let skriptRobota = null;
  function nactiRobota() {
    skriptRobota = skriptRobota || new Promise((hotovo, chyba) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = hotovo;
      s.onerror = () => { skriptRobota = null; s.remove(); chyba({ kod: navigator.onLine ? 'captcha_failed' : 'spojeni' }); }; // na síti ho blokuje blokátor reklam
      document.head.append(s);
    });
    return skriptRobota;
  }
  async function robot() {
    await nactiRobota();
    const kde = najdi('.robot');
    let id;
    return new Promise((hotovo, chyba) => {
      const nejde = () => { chyba({ kod: 'captcha_failed' }); return true; };
      id = window.turnstile.render(kde, {
        sitekey: ROBOT, appearance: 'interaction-only', theme: html.dataset.rezim === 'svetly' ? 'light' : 'dark', language: kod.split('-')[0],
        callback: hotovo, 'error-callback': nejde, 'timeout-callback': nejde, 'unsupported-callback': nejde,
      });
      setTimeout(nejde, 90000); // kdyby neodpovědělo vůbec, tlačítka se zase zapnou
    }).finally(() => { window.turnstile.remove(id); kde.replaceChildren(); });
  }

  // ---------- Odesílání ----------
  const CHYBY = { captcha_failed: 'robot', invalid_credentials: 'prihlaseni', otp_expired: 'kod', google: 'google' };
  function textChyby(e) {
    if (e.kod === 'weak_password') return t('hesloChyba');
    if (e.kod === 'email_address_invalid') return t('emailChyba');
    if (e.status === 429) return t('chyba.moc');
    // Hlídač účtů (databaze/ucty.sql) odmítne druhý účet pro stejnou schránku
    if (e.status === 403 && stav.tok === 'registrace' && stav.krok === 'heslo') return t('chyba.emailNelze');
    return e.kod === 'spojeni' ? t('spojeni') : t(`chyba.${CHYBY[e.kod] || 'jina'}`);
  }
  // Jedna práce najednou: tlačítka se vypnou, chyba se ukáže u pole kroku
  let pracuje = false;
  async function pracuj(prace) {
    if (pracuje) return;
    pracuje = true;
    const krok = stav.krok, vypnuta = [...obrazovka.querySelectorAll('button:not(:disabled)')];
    for (const b of vypnuta) b.disabled = true;
    let chyba = null;
    try { await prace(); } catch (e) { chyba = e; }
    pracuje = false;
    for (const b of vypnuta) b.disabled = false;
    if (stav.krok === 'kod') popisOdpoctu();
    if (!chyba) return;
    if ((stav.krok === 'noveHeslo' || stav.krok === 'souhlas') && !U.cti()) { jdi('prihlaseni', 'email', 1); ukazHlaseni(textChyby(chyba)); return; } // přihlášení mezitím skončilo
    const pole = ['heslo', 'kod', 'email', 'souhlas'].find((id) => najdi(`#${id}`));
    if (pole && stav.krok === krok) { ukazChybu(pole, textChyby(chyba)); fokusNaChybu(); } else ukazHlaseni(textChyby(chyba));
  }

  // Kód z registrace platí hodinu, i když se jezdec vrátí o krok nebo aplikaci zavře: nový by ten v e-mailu zrušil a pošle ho
  // tlačítko u kódu. Nové heslo si o kód řeklo teď, ale dřív než za minutu ho Supabase znovu neposlala.
  async function posliKod(tok, posli) {
    const k = poslanyKod();
    if (!(k && k.tok === tok && k.email === stav.email && (tok === 'registrace' || Date.now() - k.kdy < O.ODPOCET_S * 1000))) {
      await posli(stav.email, await robot());
      stav.tok = tok;
      zapamatujKod();
    }
    jdi(tok, 'kod');
  }
  function prihlaseno() {
    U.zbyva('');
    jdi(stav.tok, 'zustat');
  }
  // Souhlas s Podmínkami patří k účtu. Kdo ho tam nemá nebo se neuložil, dá ho v samostatném kroku.
  async function poPrihlaseni(souhlasDan) {
    zapomenKod();
    U.zbyva('souhlas');
    try { if (souhlasDan) await U.ulozSouhlas(); else if (!await U.prevezmiSouhlas()) throw new Error('souhlas'); } catch (e) { jdi('google', 'souhlas'); return; }
    prihlaseno();
  }
  // [kontrola polí, práce] podle toku a kroku
  const ODESLANI = {
    registrace: {
      email: [() => [overEmail(), overSouhlas()].every(Boolean), () => jdi('registrace', 'heslo')],
      heslo: [() => overHeslo(true), () => posliKod('registrace', (email, captcha) => U.registruj(email, stav.heslo, captcha))],
      kod: [overKod, async () => {
        await U.over(stav.email, hodnota('kod'), 'email');
        zapomenKod();
        // Heslo hned znovu nastavit. Když ho aplikace už nemá (zavřela se před kódem) nebo to nevyjde, zeptá se na nové.
        const { heslo } = stav;
        stav.heslo = '';
        try { if (!heslo) throw new Error('heslo'); await U.nastavHeslo(heslo); } catch (e) { jdi('obnova', 'noveHeslo'); return; }
        await poPrihlaseni(stav.souhlas);
      }],
    },
    prihlaseni: {
      email: [overEmail, () => jdi('prihlaseni', 'heslo')],
      heslo: [() => overHeslo(false), async () => {
        try { await U.prihlasHeslem(stav.email, stav.heslo, await robot()); } catch (e) {
          if (e.kod !== 'email_not_confirmed') throw e;
          await posliKod('registrace', U.kodZnovu); // registrace nedokončená: potvrdit e-mail
          return;
        }
        stav.heslo = '';
        await poPrihlaseni(false);
      }],
    },
    obnova: {
      kod: [overKod, async () => { await U.over(stav.email, hodnota('kod'), 'recovery'); zapomenKod(); jdi('obnova', 'noveHeslo'); }],
      noveHeslo: [() => overHeslo(true), async () => { await U.nastavHeslo(stav.heslo); stav.heslo = ''; await poPrihlaseni(stav.souhlas); }],
    },
    udaje: { zavod: [overZavod, dalsi], vykon: [() => overUdaje(['pwr']), dalsi], vaha: [() => overUdaje(['mr', 'mb']), dalsi] },
    google: { souhlas: [overSouhlas, async () => { await U.ulozSouhlas(); prihlaseno(); }] },
  };
  function overKod() { return ukazChybu('kod', O.kod(hodnota('kod')) ? '' : t('kodChyba')); }

  // Nový kód jde poslat jednou za 60 s (limit Supabase)
  let casovacOdpoctu = 0;
  function popisOdpoctu() {
    const b = najdi('#znovu-kod');
    if (!b) return 0;
    const k = poslanyKod(), zbyva = k ? Math.max(0, Math.ceil(O.ODPOCET_S - (Date.now() - k.kdy) / 1000)) : 0;
    b.disabled = zbyva > 0 || pracuje;
    b.textContent = zbyva > 0 ? t('kodZaChvili', { s: zbyva }) : t('kodZnovu');
    return zbyva;
  }
  function spustOdpocet() {
    clearInterval(casovacOdpoctu);
    popisOdpoctu();
    casovacOdpoctu = setInterval(() => { if (!popisOdpoctu()) clearInterval(casovacOdpoctu); }, 1000);
  }

  // ---------- Výběr jazyka ----------
  const telefon = () => (navigator.languages || [navigator.language]).map((z) => J.najdi(z)).filter(Boolean).map((j) => j.kod);
  function polozkaJazyka(j) {
    const vybrany = j.kod === kod;
    return `<li data-kod="${j.kod}"><button type="button" class="radek" data-jazyk="${j.kod}"${vybrany ? ' aria-current="true"' : ''}>
        <span class="radek-text"><span class="radek-nazev" lang="${j.kod}" dir="auto">${j.nazev}</span><span class="radek-pod">${esc(J.jmenoV(j.kod, kod))}</span></span>
        ${vybrany ? `<span class="vybrany">${ik(IK.fajfka)}<span class="vh">, ${t('j.vybrany')}</span></span>` : ''}</button></li>`;
  }
  function otevriJazyky() {
    const navrzene = [...new Set([kod, ...telefon(), 'en'])].map(J.najdi);
    jazykyDialog.innerHTML = `<div class="s-hlava"><button type="button" class="s-zpet" data-akce="zavrit-jazyky">${ik(IK.zpet)}${t('zpet')}</button></div>
      <div class="svitek"><div class="s-obal">
        <h2 class="s-nadpis" id="jazyky-nadpis">${t('jazyk')}</h2>
        <div class="hledani" role="search">${ik(IK.hledat)}
          <label class="vh" for="hledat-jazyk">${t('j.hledat')}</label>
          <input type="search" id="hledat-jazyk" class="hledani-pole" placeholder="${t('j.hledat')}" autocomplete="off" spellcheck="false" enterkeyhint="search">
        </div>
        <p class="vh" id="jazyky-pocet" role="status" aria-live="polite"></p>
        <section class="sekce" id="jazyky-navrzene" aria-labelledby="jazyky-navrzene-nadpis"><h3 class="sekce-nadpis" id="jazyky-navrzene-nadpis">${t('j.navrzene')}</h3>
          <ul class="radky">${navrzene.map(polozkaJazyka).join('')}</ul></section>
        <section class="sekce" id="jazyky-vse-sekce" aria-labelledby="jazyky-vse-nadpis"><h3 class="sekce-nadpis" id="jazyky-vse-nadpis"><span id="jazyky-vse-text">${t('j.vsechny')}</span> <span class="pocet" id="jazyky-vse-pocet">${J.JAZYKY.length}</span></h3>
          <ul class="radky" id="jazyky-vse">${J.serazene().map(polozkaJazyka).join('')}</ul></section>
        <p class="jazyky-nic" id="jazyky-nic" hidden></p>
      </div></div>`;
    history.pushState({ dialog: true }, ''); // tlačítko Zpět na telefonu výběr zavře
    jazykyDialog.showModal();
    jazykyDialog.querySelector('.svitek').scrollTop = 0;
  }
  function filtrujJazyky(dotaz) {
    const q = dotaz.trim();
    jazykyDialog.querySelector('#jazyky-navrzene').hidden = !!q;
    let n = 0;
    for (const li of jazykyDialog.querySelectorAll('#jazyky-vse > li')) {
      li.hidden = !J.sedi(J.najdi(li.dataset.kod), q);
      if (!li.hidden) n += 1;
    }
    jazykyDialog.querySelector('#jazyky-vse-text').textContent = t(q ? 'j.nalezene' : 'j.vsechny');
    jazykyDialog.querySelector('#jazyky-vse-pocet').textContent = n;
    jazykyDialog.querySelector('#jazyky-vse-sekce').hidden = n === 0;
    const nic = jazykyDialog.querySelector('#jazyky-nic');
    nic.hidden = n > 0;
    nic.textContent = n ? '' : t('j.nic');
    jazykyDialog.querySelector('#jazyky-pocet').textContent = q ? (n ? `${t('j.nalezene')}: ${n}` : nic.textContent) : '';
  }

  // ---------- Události ----------
  document.addEventListener('click', (e) => {
    const cil = e.target.closest('button');
    if (!cil) return;
    if (cil.dataset.jazyk) { zmen(cil.dataset.jazyk); return; }
    const akce = cil.dataset.akce;
    if (akce === 'zacit' || akce === 'prihlasit' || akce === 'na-registraci') {
      nactiRobota().catch(() => {}); // předem, ať se na ověření nečeká
      if (akce === 'na-registraci') jdi('registrace', 'email'); else jdi(akce === 'zacit' ? 'registrace' : 'prihlaseni');
    } else if (akce === 'jazyk') otevriJazyky();
    else if (akce === 'zavrit-jazyky') jazykyDialog.close();
    else if (akce === 'zpet') history.back();
    else if (akce === 'google') {
      if (stav.tok === 'registrace' && !overSouhlas()) fokusNaChybu(); else pracuj(() => U.google(stav.tok === 'registrace'));
    } else if (akce === 'jiny-email') { zapomenKod(); jdi(stav.tok === 'obnova' ? 'prihlaseni' : 'registrace', 'email'); najdi('#email').focus(); }
    else if (akce === 'znovu-kod') {
      pracuj(async () => {
        await (stav.tok === 'obnova' ? U.zapomenute : U.kodZnovu)(stav.email, await robot());
        zapamatujKod();
        spustOdpocet();
        ukazHlaseni(t('kodOdeslan', { e: stav.email }));
      });
    } else if (akce === 'zapomenute') pracuj(() => posliKod('obnova', U.zapomenute));
    else if (akce === 'zustat-ano' || akce === 'zustat-ne') {
      try { U.zustat(akce === 'zustat-ano'); } catch (x) { /* plné úložiště: přihlášení vydrží do zavření */ }
      dalsi();
    }
    else if (akce === 'dalsi' || akce === 'preskocit') dalsi();
    else if (akce === 'video') { const v = cil.querySelector('video'); if (v.paused) v.play().catch(() => {}); else v.pause(); }
    else if (akce === 'ukaz-heslo') {
      const pole = najdi('#heslo'), ukazat = pole.type === 'password';
      pole.type = ukazat ? 'text' : 'password';
      cil.setAttribute('aria-pressed', String(ukazat));
    }
  });

  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (pracuje) return;
    const [kontrola, prace] = ODESLANI[UDAJE.includes(stav.krok) ? 'udaje' : stav.tok][stav.krok];
    if (kontrola()) pracuj(prace); else fokusNaChybu();
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'hledat-jazyk') { filtrujJazyky(el.value); return; }
    if (el.id === 'heslo') aktualizujPravidla(el.value);
    if (el.id === 'kod') { const c = O.jenCislice(el.value); if (c !== el.value) el.value = c; }
    if (el.id === 'souhlas') stav.souhlas = el.checked;
    if (el.getAttribute('aria-invalid')) ukazChybu(el.id, '');
  });

  document.addEventListener('change', (e) => {
    if (e.target.name !== 'zavod') return;
    ukazChybu('zavod', '');
    const vlastni = najdi('#vlastni-trat');
    vlastni.hidden = e.target.value !== 'vlastni';
    if (!vlastni.hidden) vlastni.querySelector('input').focus();
  });
  // Telefon ukáže trojúhelník a čtečka řekne Přehrát, když video stojí
  for (const co of ['play', 'pause']) {
    document.addEventListener(co, (e) => {
      const tel = e.target.closest('.telefon');
      tel.classList.toggle('hraje', co === 'play');
      tel.setAttribute('aria-label', t(co === 'play' ? 'videoZastavit' : 'videoPrehrat'));
    }, true);
  }

  jazykyDialog.addEventListener('close', () => { if (history.state && history.state.dialog) history.back(); });
  window.addEventListener('popstate', () => {
    if (jazykyDialog.open) { jazykyDialog.close(); return; }
    const cil = (history.state && history.state.krok) || 0;
    if (cil !== cesta.length - 1) zpet(cil);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // návrat z okna Googlu tlačítkem Zpět

  // ---------- Start ----------
  async function start() {
    const zbyle = history.state && history.state.krok; // stránka načtená znovu uprostřed kroků začíná zase od první
    if (zbyle) await new Promise((hotovo) => { window.addEventListener('popstate', hotovo, { once: true }); history.go(-zbyle); });
    const dotaz = new URLSearchParams(location.search);
    const uvnitr = !U.zapnuto || U.prihlaseny();
    if (uvnitr && !dotaz.has('jak')) { dovnitr(); return; }
    ukazUvod();
    if (uvnitr) { jdi('jak', JAK[0], 0); return; } // Zpět z první stránky vede do Více
    if (dotaz.has('code') || dotaz.has('error')) { // návrat z Googlu
      history.replaceState(null, '', location.pathname);
      obrazovka.hidden = false;
      obrazovka.innerHTML = `<div class="o-obal"><h1 class="o-nadpis" role="status">${t('prihlasuji')}</h1></div>`;
      try {
        stav.souhlas = await U.zGooglu(dotaz.get('code'));
        stav.tok = 'google';
        await poPrihlaseni(stav.souhlas);
      } catch (e) {
        jdi('prihlaseni');
        const proc = dotaz.get('error_description') || ''; // věty hlídače účtů (databaze/ucty.sql)
        ukazHlaseni(/^This email/.test(proc) ? t('chyba.emailNelze') : /^Too many/.test(proc) ? t('chyba.moc') : textChyby(e.kod === 'spojeni' ? e : { kod: 'google' }));
      }
      return;
    }
    const r = U.cti(), k = poslanyKod();
    if (r) { stav.email = r.email; if (r.zbyva === 'souhlas') jdi('google', 'souhlas'); else jdi('obnova', 'noveHeslo'); }
    else if (k) {
      stav.email = k.email;
      stav.souhlas = k.souhlas === true;
      if (k.tok === 'registrace') jdi('registrace', 'email'); else jdi('prihlaseni', 'heslo'); // kam vede Zpět
      jdi(k.tok, k.tok === 'registrace' ? 'heslo' : 'kod'); // heslo se neukládá, zadá se před kódem, ať se nastaví hned po něm
    }
    else vykresli();
  }
  start();
}
