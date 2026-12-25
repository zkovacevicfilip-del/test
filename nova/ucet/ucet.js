/* Účet nové aplikace wattCOUNTS (krok B5): přihlášení přes Supabase Auth, projekt shwcmsuxdhgcelainmnt.
   Načítá se v <head> bez defer: bez přihlášení se místo aplikace otevře ucet/ (rozhodnutí /aplikace A, 20. 12. 2026).
   Volá přímo REST rozhraní jako /share.js, aplikace nemá žádnou knihovnu z jiného serveru.
   Zámek je jen v telefonu. Co smí jen zaplacený účet, musí vždy rozhodnout databáze, ne tenhle soubor. */
'use strict';
window.wattifUcet = (() => {
  // Veřejný klíč aplikace (Supabase → Settings → API Keys → Publishable key, začíná sb_publishable_). Prázdný = účty vypnuté.
  const KLIC = 'sb_publishable_SxzQ7MdHFTsZa4nBzCuEIA_MgCnZqet';
  const ADRESA = 'https://shwcmsuxdhgcelainmnt.supabase.co';
  const RELACE = 'wattif.ucet', GOOGLE = 'wattif.ucet.google', PODMINKY = 'aero.terms';
  // Supabase přihlášení skončil: smazaný účet, odhlášení jinde, změněné heslo. Výpadek sítě ani serveru neodhlašuje.
  const KONEC = ['validation_failed', 'refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned'];

  // „Zapamatovat přihlášení“ = localStorage, „Odhlásit po zavření“ = sessionStorage
  const uloziste = () => ['localStorage', 'sessionStorage'].map((j) => { try { return window[j]; } catch (e) { return null; } }).filter(Boolean);
  function cti() {
    for (const kde of uloziste()) {
      try {
        const r = JSON.parse(kde.getItem(RELACE));
        if (r && typeof r.refresh === 'string') return { ...r, kde };
      } catch (e) { /* poškozený záznam: jako bez přihlášení */ }
    }
    return null;
  }
  const smaz = () => { for (const kde of uloziste()) kde.removeItem(RELACE); };
  function zapis({ kde, ...r }, kam = kde) {
    kam.setItem(RELACE, JSON.stringify(r)); // nejdřív zapsat: s plným úložištěm zůstane aspoň staré přihlášení
    for (const jine of uloziste()) if (jine !== kam) jine.removeItem(RELACE);
  }

  class Chyba extends Error { constructor(kod, status = 0) { super(kod); this.kod = kod; this.status = status; } }
  async function volej(cesta, telo, { metoda = 'POST', token: klic = '' } = {}) {
    let r;
    try {
      r = await fetch(ADRESA + cesta, {
        method: metoda, signal: AbortSignal.timeout(20000), ...(telo && { body: JSON.stringify(telo) }),
        headers: { apikey: KLIC, 'Content-Type': 'application/json', ...(klic && { Authorization: `Bearer ${klic}` }) },
      });
    } catch (e) { throw new Chyba('spojeni'); }
    const d = r.status === 204 ? {} : await r.json().catch(() => null);
    if (!r.ok) throw new Chyba(String((d && (d.error_code || d.code)) || ''), r.status);
    if (!d) throw new Chyba('spojeni'); // useknutá odpověď nebo cizí stránka: nesmí přepsat platné přihlášení
    return d;
  }

  // Odpověď Supabase s přihlášením. zbyva: co musí jezdec ještě udělat, než ho aplikace pustí dál ('heslo' | 'souhlas')
  const zOdpovedi = (d, zbyva) => ({ token: d.access_token, refresh: d.refresh_token, konec: Date.now() + d.expires_in * 1000, email: (d.user && d.user.email) || '', zbyva });
  // Do volby „Zapamatovat přihlášení“ jen do zavření. Bez hesla ale natrvalo: po zavření aplikace by u potvrzeného
  // e-mailu platilo heslo toho, kdo ho zaregistroval první (navrhy/onboarding/ZADANI.md, bod 1).
  const prihlas = (d, zbyva) => zapis(zOdpovedi(d, zbyva), zbyva === 'heslo' ? localStorage : sessionStorage);

  // Platný přístupový klíč, po vypršení si řekne o nový. Vždy čte úložiště: klíč mohla obnovit druhá karta.
  let obnova = null;
  function token() {
    const r = cti();
    if (!r) return Promise.reject(new Chyba('session_not_found'));
    const zbyva = r.konec - Date.now();
    if (zbyva > 60000 && zbyva <= 3600e3) return Promise.resolve(r.token); // víc než hodina = přenastavené hodiny v telefonu
    obnova = obnova || volej('/auth/v1/token?grant_type=refresh_token', { refresh_token: r.refresh }).then((d) => {
      if (!cti()) throw new Chyba('session_not_found'); // mezitím odhlášení v druhé kartě
      zapis({ ...zOdpovedi(d, r.zbyva), kde: r.kde });
      return d.access_token;
    }).catch((e) => {
      const ted = cti();
      if (ted && ted.refresh !== r.refresh) return ted.token; // druhá karta byla rychlejší
      if (KONEC.includes(e.kod)) smaz();
      throw e;
    }).finally(() => { obnova = null; });
    return obnova;
  }

  const prihlaseny = () => { const r = cti(); return !!r && !r.zbyva; };
  function vstup() {
    document.documentElement.classList.add('bez-uctu'); // než se vstup načte, obrazovka se neukáže (../spolecne.css)
    location.replace(`/nova/ucet/${location.hash}`);
  }
  // S plným úložištěm se jezdec přihlásí taky, jen se Měřit zeptá znovu
  const ulozPodminky = (v, at) => { try { localStorage.setItem(PODMINKY, JSON.stringify({ v, at })); } catch (e) { /* plné úložiště */ } };
  // Jazyk e-mailu s kódem: šablony v Supabase (repozitář wattIF, databaze/emaily/) ho poznají z návratové adresy, k účtu se neukládá
  const sJazykem = (cesta) => `${cesta}?redirect_to=${encodeURIComponent(`https://wattcounts.app/?jazyk=${document.documentElement.lang}`)}`;
  const robot = (captcha) => ({ gotrue_meta_security: { captcha_token: captcha } });

  return {
    zapnuto: KLIC !== '',
    prihlaseny, cti, vstup, token,
    // Bez přihlášení na úvod registrace; s přihlášením se na pozadí ověří, že účet ještě platí
    zamek() {
      if (!KLIC) return;
      // Tlačítko Zpět umí vrátit i stránku schovanou odhlášením
      window.addEventListener('pageshow', (e) => { if (e.persisted && document.documentElement.classList.contains('bez-uctu')) location.reload(); });
      if (prihlaseny()) token().catch(() => { if (!cti()) vstup(); }); else vstup();
    },
    registruj: (email, password, captcha) => volej(sJazykem('/auth/v1/signup'), { email, password, ...robot(captcha) }),
    kodZnovu: (email, captcha) => volej(sJazykem('/auth/v1/resend'), { type: 'signup', email, ...robot(captcha) }),
    zapomenute: (email, captcha) => volej(sJazykem('/auth/v1/recover'), { email, ...robot(captcha) }),
    // Po kódu vždy zbývá heslo: při registraci ho mohl na cizí e-mail předem nastavit někdo jiný (ZADANI.md, útok 1)
    over: async (email, kod, type) => prihlas(await volej('/auth/v1/verify', { type, email, token: kod }), 'heslo'),
    prihlasHeslem: async (email, password, captcha) => prihlas(await volej('/auth/v1/token?grant_type=password', { email, password, ...robot(captcha) }), 'souhlas'),
    async nastavHeslo(password) {
      try { await volej('/auth/v1/user', { password }, { metoda: 'PUT', token: await token() }); } catch (e) { if (e.kod !== 'same_password') throw e; }
      zapis({ ...cti(), zbyva: 'souhlas' }, sessionStorage);
    },
    async ulozSouhlas() {
      const at = new Date().toISOString();
      await volej('/auth/v1/user', { data: { podminky: window.AERO_TERMS_VER, podminky_kdy: at } }, { metoda: 'PUT', token: await token() });
      ulozPodminky(window.AERO_TERMS_VER, at);
    },
    // Měřit se na Podmínky ptá podle tohohle záznamu; kdo je přijal k účtu na jiném telefonu, znovu nemusí. false = účet souhlas nemá
    async prevezmiSouhlas() {
      const m = (await volej('/auth/v1/user', null, { metoda: 'GET', token: await token() })).user_metadata || {};
      if (m.podminky === window.AERO_TERMS_VER) ulozPodminky(m.podminky, m.podminky_kdy);
      return !!m.podminky;
    },
    zbyva(co) { zapis({ ...cti(), zbyva: co }); },
    zustat(natrvalo) { zapis(cti(), natrvalo ? localStorage : sessionStorage); },

    // Google s PKCE: v adrese se vrátí jen kód, který bez tajného ověření z tohohle telefonu nejde použít
    async google(souhlas) {
      const verifier = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
      const otisk = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const vyzva = btoa(String.fromCharCode(...otisk)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(GOOGLE, JSON.stringify({ verifier, souhlas }));
      location.assign(`${ADRESA}/auth/v1/authorize?${new URLSearchParams({ provider: 'google', redirect_to: location.origin + location.pathname, code_challenge: vyzva, code_challenge_method: 's256' })}`);
    },
    async zGooglu(auth_code) {
      let z = null;
      try { z = JSON.parse(localStorage.getItem(GOOGLE)); } catch (e) { /* poškozený záznam */ }
      localStorage.removeItem(GOOGLE);
      if (!z || !z.verifier) throw new Chyba('google');
      prihlas(await volej('/auth/v1/token?grant_type=pkce', { auth_code, code_verifier: z.verifier }), 'souhlas');
      return z.souhlas === true;
    },

    async odhlas() {
      // Bez sítě nebo když server neodpoví do 4 s, stačí klíč v telefonu zapomenout
      await Promise.race([
        token().then((t) => volej('/auth/v1/logout?scope=local', {}, { token: t })).catch(() => {}),
        new Promise((hotovo) => { setTimeout(hotovo, 4000); }),
      ]);
      smaz();
    },
    // Smazání účtu dělá databáze (databaze/smazani-uctu.sql v repozitáři wattIF), měření v telefonu zůstanou
    async smazUcet() {
      await volej('/rest/v1/rpc/smazat_ucet', {}, { token: await token() });
      smaz();
    },
  };
})();
if ('zamek' in document.currentScript.dataset) window.wattifUcet.zamek(); // jen aplikace (../index.html), ne stránka přihlášení
