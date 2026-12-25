/* Měřit (krok B3b): vybraný návrh A Kroky a komfort A Čísla z navrhy/mereni v repozitáři wattIF. Na obrazovce je vždy jedna
   věc a jedno velké tlačítko: místo telefonu → pozice 1 → komfort → změna → pozice 2 → komfort → výsledek. Telefon stojí na
   jednom místě a natáčí sám. Změnu vybere měření a odpověď jezdce (vyber.js) a ukáže se její video.
   Obrazovka žije v nova/index.html (#obsah-merit, adresa /nova/#merit), ../app.js ji ukáže (wattifMerit.zobraz) a při odchodu
   vypne kameru (wattifMerit.odejdi). Rozdělané měření zůstává v paměti, takže Zpět v telefonu ho nesmaže.
   Obraz z kamery, text o potížích ani komfort telefon neopustí: obraz se neukládá, zbytek je v pozici v poli merit, které
   history.js do sdílení neposílá.
   Pokyn autora 22. 12. 2026: jen nezbytný text (nejvýš 40 slov na krok) a naprosto jasný další krok. */
'use strict';
{
  const { t, kod, procent } = window.wattifJazyk;
  const V = window.wattifVyber, M = window.wattifMereni, K = window.wattifKamera, ZMENY = window.wattifZmeny, KRESBY = window.wattifKresby;
  const $ = (s) => obsah.querySelector(s);
  const NB = '\u00a0';
  const SLAPANI = 10; // s
  const NASEDNUTI = { od: 5, po: 60, krok: 5 };
  const POZICE = 'aero.pos.v1', NASTAVENI = 'aero.merit', PODMINKY = 'aero.terms';
  const NEULOZENO = t('e.neulozeno');
  const stupne = (x) => `${String(Math.round(x)).replace('-', '−')}°`;

  const MISTA = {
    bok: { nazev: t('e.bok'), meri: t('e.bokMeri'), kam: t('e.bokKam'), plan: KRESBY.planBok },
    predek: { nazev: t('e.predek'), meri: t('m.plocha'), kam: t('e.predekKam'), plan: KRESBY.planPredek },
  };
  const CHYBY = { zakazana: 'e.znovu', kamera: 'e.znovu', model: 'e.znovu', nevidim: 'e.natocitZnovu', kolo: 'e.natocitZnovu', pohnul: 'e.natocitZnovu' }; // chyba → tlačítko
  const ZAVERY = { // nadpis výsledku a která pozice je orámovaná
    nepohodlna: [t('e.pohodlnejsi', { n: 1 }), 0], stejna: [t('e.stejny'), -1], pohodlna: [t('e.pohodlnejsi', { n: 2 }), 1],
    lepsi: [t('e.lepsi', { n: 2 }), 1], horsi: [t('e.lepsi', { n: 1 }), 0], nejiste: [t('e.nejiste'), -1],
  };

  const cti = (klic) => { try { return JSON.parse(localStorage.getItem(klic)); } catch { return null; } };
  const zapis = (klic, x) => { try { localStorage.setItem(klic, JSON.stringify(x)); return true; } catch { return false; } };
  // Stejný souhlas jako okno současné aplikace (terms.js), verze je z boot.js
  const souhlasi = () => cti(PODMINKY)?.v === window.AERO_TERMS_VER;

  const FAZE = ['misto', 'p1', 'k1', 'zmena', 'p2', 'k2', 'vysledek'];
  const USEK = { misto: 0, p1: 1, k1: 1, zmena: 2, p2: 3, k2: 3, vysledek: 4 }; // komfort patří k pozici, kroků je 5
  const nasednutiZ = cti(NASTAVENI)?.nasednuti;
  let stav, obsah = null, po = {}; // po = co udělá ../app.js po uložení a jak ukáže hlášení
  const prazdna = () => ({ komfort: null, text: '', mista: new Set() });
  const zacni = () => {
    stav = { misto: null, faze: 'misto', nataceni: null, chyba: null, pripraveno: false, nalez: null, cipy: null,
      nasednuti: nasednutiZ >= NASEDNUTI.od && nasednutiZ <= NASEDNUTI.po ? nasednutiZ : 10, ...(stav && { nasednuti: stav.nasednuti }),
      pozice: [null, null], odpoved: [prazdna(), prazdna()] };
  };
  zacni();

  // ---------- Co měření našlo ----------
  // Slova o potížích se čtou jen česky, v ostatních jazycích se aplikace po napsání zeptá na místo; brnění pozná v každém
  const rozpoznej = (text) => (kod === 'cs' ? V.rozpoznej(text)
    : { mista: [], nejasne: /\p{L}/u.test(text) ? V.POTIZE.map((p) => p.id) : [], brneni: new RegExp(t('e.brneni'), 'iu').test(text) });
  const potize = (i) => { const o = stav.odpoved[i]; return [...rozpoznej(o.text).mista, ...o.mista]; };
  const najdi = (i) => { const m = stav.pozice[i].mereni; return stav.misto === 'bok' ? V.zBoku(m.uhly, potize(i)) : V.zepredu(m, potize(i)); };
  /** Změna s textem videa. U výšky sedla je {mm} posun spočítaný z úhlu v koleni. */
  function zmenaS(n, m) {
    const z = ZMENY.find((x) => x.id === n.zmena), posun = /^sedlo-(nahoru|dolu)$/.test(z.id) ? M.sedloMm(m) : null, mm = { mm: `${posun ?? ''}${NB}mm` };
    return { ...z, posun, nadpis: t(`n.${z.id}`, mm), hotovo: t(`h.${z.id}`), kroky: z.kroky.map((k) => ({ ...k, text: t(k.text, mm) })) };
  }
  const Z = () => zmenaS(stav.nalez, stav.pozice[0].mereni);
  const zaver = () => M.porovnej(stav.nalez, stav.pozice.map((p) => p.mereni), stav.odpoved.map((o) => o.komfort));
  /** Co zkusit příště, když pozice 2 není horší. Stejnou změnu znovu jen tehdy, když pomohla. */
  function priste() {
    const lepsi = stav.nalez ? ZAVERY[zaver()][1] : 0, dal = lepsi === 0 ? null : najdi(1);
    return dal && (lepsi === 1 || dal.zmena !== stav.nalez.zmena) ? zmenaS(dal, stav.pozice[1].mereni) : null;
  }
  const podil = () => stav.pozice[1].mereni.plocha / stav.pozice[0].mereni.plocha;

  // ---------- Stavební kameny ----------
  const IK = {
    zamek: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    min: '<path d="M6 12h12"/>', vic: '<path d="M6 12h12M12 6v12"/>', zpet: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', dal: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  };
  const ik = (k) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IK[k]}</svg>`;
  const hlavni = (akce, text) => `<button type="button" class="tlacitko-hlavni" data-akce="${akce}">${text}</button>`;
  const svetle = (akce, text) => `<button type="button" class="tlacitko" data-akce="${akce}">${text}</button>`;
  const faze = (text) => `<h2 class="faze" tabindex="-1">${text}</h2>`;
  const popis = (text) => (text ? `<p class="popis">${text}</p>` : '');

  function natocit(i) {
    const n = stav.nataceni;
    return `${faze(t('e.pozice', { n: i + 1 }))}<div class="hledacek${n ? ' natacim' : ''}"><span class="rohy" aria-hidden="true"></span>
      ${n ? `<div class="odpocet" role="status"><span class="odpocet-slovo">${n.slovo}</span><span class="odpocet-cislo cislo" aria-hidden="true">${n.zbyva}</span></div>
        <button type="button" class="tlacitko zrusit" data-akce="zrusit">${t('zrusit')}</button>` : ''}</div>
      ${n ? '' : `<p class="nehybat">${ik('zamek')}${t('e.nehybej')}</p>
      <div class="nasednuti" role="group" aria-label="${t('e.nasednuti')}"><span>${t('e.nasednuti')}</span>
        <button type="button" class="kulate" data-akce="min" aria-label="${t('e.min')}">${ik('min')}</button>
        <output class="cislo" id="nasednuti"></output>
        <button type="button" class="kulate" data-akce="vic" aria-label="${t('e.vic')}">${ik('vic')}</button></div>
      ${popis(t('e.pipnuti'))}${hlavni('natocit', t('e.nacitam'))}`}`;
  }
  function potiz() { // místo hledáčku, když natočení nejde nebo nevyšlo
    return `${faze(t(`e.${stav.chyba}`))}${popis(t(`e.${stav.chyba}.pod`))}${stav.chyba === 'pohnul' && stav.pozice[1] && stav.faze === 'p2' ? `<button type="button" class="odkaz" data-akce="nehybal">${t('e.nehybal')}</button>` : ''}${hlavni('znovu', t(CHYBY[stav.chyba]))}`;
  }
  function komfort(i) {
    const o = stav.odpoved[i];
    if (stav.cipy) return `${faze(t('e.kdeCitis'))}<div class="cipy" role="group" aria-label="${t('e.kdeCitis')}">${stav.cipy.map((id) => `<button type="button" class="cip" data-potiz="${id}" aria-pressed="${o.mista.has(id)}">${t(`i.${id}`)}</button>`).join('')}</div>${svetle('dal', t('pokracovat'))}`;
    return `${faze(t('e.jakPohodlne'))}<div><div class="stupnice" role="group" aria-label="${t('e.komfortOd')}">${Array.from({ length: 10 }, (_, k) => `<button type="button" class="stupen cislo" data-komfort="${k + 1}" aria-pressed="${o.komfort === k + 1}">${k + 1}</button>`).join('')}</div><p class="kraje"><span>${t('e.nepohodlne')}</span><span>${t('e.pohodlne')}</span></p></div>
      <label class="pole"><span>${t('e.coNesedi')}</span><textarea id="potiz" rows="2" maxlength="200" enterkeyhint="done" placeholder="${t('e.treba')}"></textarea></label>${svetle('dal', t('pokracovat'))}`;
  }
  function zmena() {
    const z = Z(), { co, potiz: p } = stav.nalez, u = stav.pozice[0].mereni.uhly;
    const proc = p ? t('e.duvod', { co: t(`i.${p}`) }) : /^(lokty|predlokti)$/.test(co) ? t(`e.${co}`) : t('e.maMit', { co: t(`u.${co}`), u: stupne(u[co]), r: `${V.PASMA[co].join('–')}°` });
    return `<div>${faze(z.nadpis)}${popis(proc + (!p && potize(0).length ? `. ${t('e.potom')}` : ''))}</div>
      <div class="video-okno"><video class="video" id="video" controls playsinline preload="none" poster="merit/video/${z.id}.jpg" aria-label="${t('e.video', { co: z.nadpis })}">
        <source src="merit/video/${z.id}.mp4" type="video/mp4"><source src="merit/video/${z.id}.webm" type="video/webm"></video></div>
      <div class="krok-radek"><button type="button" class="kulate" data-akce="video-zpet" aria-label="${t('e.predchoziKrok')}">${ik('zpet')}</button>
        <p class="krok-text" id="krok-text" aria-live="polite"></p>
        <button type="button" class="kulate" data-akce="video-dal" aria-label="${t('e.dalsiKrok')}">${ik('dal')}</button></div>
      ${svetle('zmeneno', z.hotovo)}`;
  }
  function vysledek() {
    const n = stav.nalez, k = stav.odpoved.map((o) => o.komfort), bok = stav.misto === 'bok';
    const lekar = rozpoznej(stav.odpoved[n ? 1 : 0].text).brneni ? popis(t('e.lekar')) : '';
    if (!n) return `${faze(t(bok ? 'e.uhlySedi' : 'e.loktySedi'))}<div class="hledacek" data-snimek="0"></div>${popis(`${t('v.komfort')} ${k[0]}/10`)}${lekar}${svetle('ulozit', t('ulozit'))}`;
    const z = zaver(), [nadpis, lepsi] = ZAVERY[z], dal = priste();
    const cislo = (i) => (bok ? (n.co ? stupne(stav.pozice[i].mereni.uhly[n.co]) : '') : procent(i ? Math.round(podil() * 100) : 100));
    const d = bok ? 0 : Math.round(Math.abs(1 - podil()) * 100);
    const plocha = bok ? '' : d ? t(podil() < 1 ? 'e.mensi' : 'e.vetsi', { n: procent(d) }) : t('e.stejnaPlocha');
    const rada = z === 'horsi' || (z === 'nepohodlna' && n.potiz) ? t('e.vrat')
      : dal ? t('e.priste', { co: dal.nadpis })
        : bok && n.co ? (n.co === 'predlokti' ? t('e.nemaDolu') : t('e.maByt', { co: t(`u.${n.co}`), r: `${V.PASMA[n.co].join('–')}°` })) : '';
    return `${faze(nadpis)}<div class="srovnani">${[0, 1].map((i) => `<figure class="snimek${i === lepsi ? ' je-lepsi' : ''}"><div class="snimek-obraz" data-snimek="${i}"></div>
      <figcaption><span>${t('e.pozice', { n: i + 1 })}</span>${cislo(i) ? `<b class="cislo">${cislo(i)}</b>` : ''}<span${cislo(i) ? '' : ' class="cislo"'}>${t('v.komfort')} ${k[i]}</span></figcaption></figure>`).join('')}</div>
      ${popis([plocha, rada].filter(Boolean).join(' '))}${lekar}${svetle('ulozit', t('ulozit'))}`;
  }
  const souhlas = () => `<section class="krok">${faze(t('e.nezZacnes'))}
      <label class="souhlas"><input type="checkbox" id="souhlas"><span>${t('souhlas', { podminky: `<a href="/podminky.html?zpet=merit">${t('podminky')}</a>` })}</span></label>
      ${popis(`${t('e.videoZustane')} <a href="/soukromi.html?zpet=merit">${t('zasady')}</a>`)}${svetle('souhlasim', t('pokracovat'))}</section>`;

  function navrh() {
    const i = USEK[stav.faze];
    const pruh = `<div class="pruh">${stav.misto ? `<button type="button" class="kulate" data-akce="zpet" aria-label="${t('zpet')}">${ik('zpet')}</button>` : ''}
      <ol class="useky" aria-label="${t('krok', { n: i + 1, m: 5 })}">${Array.from({ length: 5 }, (_, j) => `<li${j <= i ? ' class="je-plny"' : ''}></li>`).join('')}</ol></div>`;
    const krok = {
      misto: () => (stav.misto
        ? `${faze(t('e.postav'))}<div class="plan"><div class="vrstva">${MISTA[stav.misto].plan}</div></div>${popis(MISTA[stav.misto].kam)}${svetle('stoji', t('e.stoji'))}`
        : `${faze(t('e.kamDas'))}<div class="volby">${Object.entries(MISTA).map(([k, m]) => `<button type="button" class="volba" data-misto="${k}"><span class="volba-obraz"><span class="vrstva">${KRESBY[k]}</span></span><span class="volba-nazev">${m.nazev}<small>${m.meri}</small></span></button>`).join('')}</div>`),
      p1: () => natocit(0), k1: () => komfort(0), zmena, p2: () => natocit(1), k2: () => komfort(1), vysledek,
    }[stav.faze];
    return `<h1 class="nadpis">${t('merit')}</h1>${souhlasi() ? `${pruh}<section class="krok">${stav.chyba ? potiz() : krok()}</section>` : souhlas()}`;
  }

  // ---------- Snímek pozice s tím, co se změřilo ----------
  const barva = (b) => getComputedStyle(document.documentElement).getPropertyValue(b).trim();
  function snimekPozice(i) {
    const { obraz, b, obrys, mereni } = stav.pozice[i], c = document.createElement('canvas'), g = c.getContext('2d');
    // Výřez kolem jezdce, v obou pozicích stejný, aby byl vidět rozdíl
    const telo = stav.pozice[0].b, x = telo.map((p) => p.x), y = telo.map((p) => p.y);
    const [x0, x1, dole, oci] = [Math.min(...x), Math.max(...x), Math.max(...y), Math.min(...y)], y0 = oci - 0.15 * (dole - oci); // nad očima je ještě přilba
    const strana = 1.2 * Math.max(x1 - x0, dole - y0), k = 720 / strana;
    c.width = c.height = 720; c.setAttribute('aria-hidden', 'true');
    g.setTransform(k, 0, 0, k, -((x0 + x1) / 2 - strana / 2) * k, -((y0 + dole) / 2 - strana / 2) * k);
    g.drawImage(obraz, 0, 0);
    if (obrys) { // zepředu: obrys jezdce
      const { maska, sirka } = obrys, vyska = maska.length / sirka, m = document.createElement('canvas'), h = m.getContext('2d');
      m.width = sirka; m.height = vyska;
      const d = h.createImageData(sirka, vyska);
      maska.forEach((v, j) => { if (v) d.data[j * 4 + 3] = maska[j - 1] && maska[j + 1] && maska[j - sirka] && maska[j + sirka] ? 60 : 255; });
      h.putImageData(d, 0, 0);
      h.globalCompositeOperation = 'source-in'; h.fillStyle = barva('--akcent'); h.fillRect(0, 0, sirka, vyska);
      g.drawImage(m, 0, 0, sirka * 2, vyska * 2);
      return c;
    }
    const [r, l, z, ky, ko, kt] = (mereni.strana === 'left' ? [11, 13, 15, 23, 25, 27] : [12, 14, 16, 24, 26, 28]).map((j) => b[j]);
    const co = stav.nalez ? [stav.nalez.co].filter(Boolean) : ['koleno', 'kycel', 'rameno'], px = 1 / k;
    g.strokeStyle = barva('--akcent'); g.lineWidth = 6 * px; g.lineJoin = g.lineCap = 'round';
    g.beginPath(); for (const p of [kt, ko, ky, r, l, z]) g.lineTo(p.x, p.y);
    if (co.includes('kycel')) { g.moveTo(ky.x, ky.y); g.lineTo(mereni.stred.x, mereni.stred.y); }
    g.stroke();
    g.fillStyle = barva('--akcent');
    for (const p of [kt, ko, ky, r, l, z]) { g.beginPath(); g.arc(p.x, p.y, 10 * px, 0, 7); g.fill(); }
    g.font = `700 ${46 * px}px Unbounded, sans-serif`; g.fillStyle = barva('--text'); g.strokeStyle = barva('--bg'); g.lineWidth = 10 * px; g.textAlign = 'center'; g.textBaseline = 'middle';
    const vpred = Math.sign(r.x - ky.x) || 1; // číslo vedle kloubu, mimo tělo
    for (const u of co) {
      const [p, dx, dy] = { koleno: [ko, 95 * vpred, 0], kycel: [ky, -80 * vpred, -50], rameno: [r, -20 * vpred, -80], predlokti: [z, 0, 70] }[u];
      const popisek = [stupne(mereni.uhly[u]), Math.max((x0 + x1) / 2 - strana / 2 + 70 * px, Math.min((x0 + x1) / 2 + strana / 2 - 70 * px, p.x + dx * px)), p.y + dy * px];
      g.strokeText(...popisek); g.fillText(...popisek);
    }
    return c;
  }

  // ---------- Vykreslení ----------
  const kamera = document.createElement('video'); // jeden prvek pro celé měření, do hledáčku se jen přesune
  kamera.setAttribute('aria-label', t('e.obraz'));
  let nacteno = null, naposledy = 0; // naposledy = předchozí krok, podle něj přijede další zprava, nebo zleva
  function vykresli() {
    const lista = document.querySelector('.lista');
    lista.hidden = !!stav.misto; // v krocích vede jen jedno tlačítko a Zpět
    obsah.innerHTML = navrh();
    const kde = stav.misto ? FAZE.indexOf(stav.faze) + 1 : 0;
    if (kde !== naposledy) $('.krok').classList.add(kde > naposledy ? 'smer-dal' : 'smer-zpet');
    naposledy = kde;
    const tlacitko = $('[data-akce="souhlasim"], [data-akce="dal"], [data-akce="natocit"]');
    if (tlacitko) tlacitko.disabled = tlacitko.dataset.akce !== 'dal' || odpoved().komfort === null;
    if (!souhlasi()) return;
    if (/^p\d$/.test(stav.faze) && !stav.chyba) { $('.hledacek').prepend(kamera); priprav(); } else K.zhasni();
    if ($('#nasednuti')) ukazNasednuti();
    if ($('#potiz')) $('#potiz').value = odpoved().text; // text jezdce jde jen do pole, nikdy do HTML
    for (const el of obsah.querySelectorAll('[data-snimek]')) el.append(snimekPozice(Number(el.dataset.snimek)));
    const video = $('#video');
    if (video) { for (const u of ['timeupdate', 'seeked']) video.addEventListener(u, ukazKrokVidea); ukazKrokVidea(); nacteno = window.wattifVideo(video); }
  }
  const prekresli = () => { vykresli(); window.scrollTo(0, 0); };
  function ukazNasednuti(o = 0) { // bez překreslení, aby šlo klepat dál
    stav.nasednuti += o;
    if (o) zapis(NASTAVENI, { nasednuti: stav.nasednuti });
    $('#nasednuti').textContent = `${stav.nasednuti}${NB}s`;
    $('[data-akce="min"]').disabled = stav.nasednuti <= NASEDNUTI.od; $('[data-akce="vic"]').disabled = stav.nasednuti >= NASEDNUTI.po;
  }

  // Malá rezerva: skok na začátek kapitoly může přistát o snímek dřív
  const krokVidea = () => { const cas = $('#video').currentTime, k = Z().kroky; let i = k.length - 1; while (i > 0 && cas < k[i].od - 0.1) i--; return i; };
  function ukazKrokVidea() {
    if (!$('#video')) return; // událost odcházejícího videa
    const i = krokVidea(), el = $('#krok-text'), k = Z().kroky;
    if (el.dataset.i === String(i)) return;
    el.dataset.i = i; el.textContent = k[i].text;
    $('[data-akce="video-zpet"]').disabled = i === 0; $('[data-akce="video-dal"]').disabled = i === k.length - 1;
  }
  async function skocVideo(o) {
    await nacteno;
    const v = $('#video'), k = Z().kroky;
    if (!v) return;
    v.currentTime = k[Math.min(k.length - 1, Math.max(0, krokVidea() + o))].od; v.play().catch(() => {});
  }

  // ---------- Kamera a natáčení ----------
  function selhalo(chyba) { // chyba může přijít až po odchodu: tehdy se ukáže při návratu, z jiného kroku nikdy
    if (!/^p\d$/.test(stav.faze)) return;
    stav.nataceni = null; stav.chyba = chyba;
    if (!obsah.hidden) prekresli();
  }
  async function priprav() {
    try { if (!await K.zapni(kamera)) return; } catch (e) { if (e.name !== 'AbortError') selhalo(e.name === 'NotAllowedError' ? 'zakazana' : 'kamera'); return; } // AbortError: video se mezitím přesunulo
    try { await K.nacti(); } catch { selhalo('model'); return; }
    const b = $('[data-akce="natocit"]');
    if (b) { b.disabled = false; b.textContent = t('e.natocit'); }
  }
  const data = ({ platno, sirka, vyska }) => platno.getContext('2d').getImageData(0, 0, sirka, vyska).data;
  function sede({ platno, sirka, vyska }) { // malý šedý obraz pro kontrolu, jestli se telefon nehnul
    const c = document.createElement('canvas'), w = 160, h = Math.round(160 * vyska / sirka), g = c.getContext('2d');
    c.width = w; c.height = h; g.drawImage(platno, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    return { w, h, jas: Float32Array.from({ length: w * h }, (_, i) => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) };
  }
  const kopie = (p) => { const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); return c; };

  async function natoc() {
    const i = stav.faze === 'p2' ? 1 : 0, bok = stav.misto === 'bok', n = { slovo: t('e.nasedni'), zbyva: stav.nasednuti };
    stav.nataceni = n;
    stav.pozice[i] = null; stav.odpoved[i] = prazdna(); // nové natočení = nová odpověď
    if (!i) { stav.pozice[1] = null; stav.odpoved[1] = prazdna(); stav.nalez = null; }
    K.pip(); // zvuk smí začít jen z klepnutí
    vykresli();
    /** Odpočítává a mezi snímky volá mer(sekund od začátku). Vrátí false, když jezdec natáčení zrušil. */
    const pocitej = async (slovo, sekund, mer) => {
      n.slovo = slovo; $('.odpocet-slovo').textContent = slovo;
      for (const od = performance.now(); ;) {
        await new Promise(requestAnimationFrame);
        if (stav.nataceni !== n) return false;
        const s = (performance.now() - od) / 1000;
        if (s >= sekund) return true;
        n.zbyva = Math.ceil(sekund - s);
        $('.odpocet-cislo').textContent = n.zbyva;
        mer(s);
      }
    };
    // Prázdné kolo vteřinu po klepnutí, kdy už se telefon nechvěje a jezdec stojí ještě u něj
    let prazdne = null, obraz = null, hnulSe = false, minuly = -1;
    const snimky = [];
    try {
      if (!await pocitej(t('e.nasedni'), stav.nasednuti, (cas) => { if (!prazdne && cas >= 1) { const s = K.snimek(kamera); prazdne = { sirka: s.sirka, sede: sede(s), data: bok ? null : data(s) }; } })) return;
      K.pip(1);
      if (!await pocitej(t('e.slapej'), SLAPANI, (cas) => {
        if (kamera.currentTime === minuly) return; // kamera nový obraz ještě nedala
        minuly = kamera.currentTime;
        const s = K.snimek(kamera), b = K.body(s);
        if (s.sirka !== prazdne.sirka) hnulSe = true; // telefon se otočil
        if (!b || hnulSe) return;
        const o = bok ? null : M.obrys(prazdne.data, data(s), s.sirka, s.vyska);
        snimky.push({ t: cas, b, obrys: o });
        // Snímek do výsledku: z boku s pedálem nejníž, zepředu z poloviny jízdy
        const vyska = Math.max(b[27].y, b[28].y);
        if (bok ? vyska > (obraz?.vyska ?? 0) : !obraz && cas > SLAPANI / 2) obraz = { obraz: kopie(s.platno), b, obrys: o, vyska };
      })) return;
    } catch { selhalo('kamera'); return; } // rozpoznání nebo obraz selhaly uprostřed, natočené se nepoužije
    K.pip(2);
    stav.nataceni = null;
    const mereni = bok ? M.zBoku(snimky) : M.zepredu(snimky);
    const chyba = hnulSe ? 'pohnul' : !mereni || (!mereni.chyba && !obraz) ? 'nevidim' : mereni.chyba;
    if (chyba) { selhalo(chyba); return; }
    stav.pozice[i] = { mereni, ...obraz, sede: prazdne.sede, cas: new Date().toISOString() };
    const [a, b] = stav.pozice.map((p) => p?.sede);
    if (i && (a.w !== b.w || a.h !== b.h || M.pohnul(a.jas, b.jas, a.w, a.h))) { selhalo('pohnul'); return; }
    posun(1); prekresli();
  }

  // ---------- Řízení ----------
  const odpoved = () => stav.odpoved[stav.faze === 'k2' ? 1 : 0];
  // Když není co měnit, změna a pozice 2 se vynechají
  const posun = (o) => { const f = stav.nalez || stav.faze === 'p1' ? FAZE : ['misto', 'p1', 'k1', 'vysledek']; stav.faze = f[f.indexOf(stav.faze) + o]; stav.cipy = null; };
  function dal() {
    const o = odpoved(), { nejasne } = rozpoznej(o.text);
    // Text nejde poznat: jednou se zeptat, kde to je. Když nevybere nic, pokračuje se bez toho.
    if (nejasne.length && !stav.cipy && !nejasne.some((id) => o.mista.has(id))) stav.cipy = nejasne;
    else {
      if (stav.faze === 'k1') {
        const n = najdi(0);
        if (n?.zmena !== stav.nalez?.zmena) { stav.pozice[1] = null; stav.odpoved[1] = prazdna(); } // natočená po jiné změně
        stav.nalez = n;
      }
      posun(1);
    }
    prekresli();
  }
  function uloz() {
    const ulozene = cti(POZICE), P = Array.isArray(ulozene) ? ulozene : [], bok = stav.misto === 'bok', dal = priste();
    stav.pozice.forEach((p, i) => {
      if (!p) return;
      const m = p.mereni, o = stav.odpoved[i], pohled = bok ? m.strana : 'front', zmena = i ? stav.nalez.zmena : null, nazev = window.wattifNazevPozice(zmena);
      P.push({ // tvar pozice jako history.js, navíc merit
        id: crypto.randomUUID(), rid: crypto.randomUUID(), name: nazev, date: p.cas, note: '', mode: 'fixed',
        views: [{ view: pohled, video: true, frames: m.zaznam.n, edited: false }], rider: null, side: bok ? { [m.strana]: m.zaznam } : null,
        front: bok ? null : { elbW: m.zaznam.elbW }, back: null, mobility: null, area: null, cda: null, comfort: null, sentHash: null,
        merit: { nazev, komfort: o.komfort, potiz: o.text, zmena, plocha: bok ? null : i ? podil() : 1, uhly: bok ? m.uhly : null, priste: i && dal ? { zmena: dal.id, mm: dal.posun } : null },
      });
    });
    if (!zapis(POZICE, P)) { po.hlaseni(NEULOZENO); return; }
    navigator.storage?.persist?.().catch(() => {}); // ať prohlížeč uložené pozice sám nesmaže (málo místa, Safari po 7 dnech)
    zacni(); po.ulozeno();
  }

  function vyberMisto(misto) {
    stav.misto = misto;
    K.nacti().catch(() => {}); // rozpoznání těla se načte, než telefon stojí; chybu ukáže až hledáček
  }

  const AKCE = {
    souhlasim: () => { if (zapis(PODMINKY, { v: window.AERO_TERMS_VER, at: new Date().toISOString() })) vykresli(); else po.hlaseni(NEULOZENO); },
    stoji: () => { stav.faze = 'p1'; prekresli(); },
    natocit: natoc,
    zrusit: () => { stav.nataceni = null; vykresli(); },
    znovu: () => { stav.chyba = null; vykresli(); },
    nehybal: () => { stav.chyba = null; posun(1); prekresli(); },
    min: () => ukazNasednuti(-NASEDNUTI.krok), vic: () => ukazNasednuti(NASEDNUTI.krok),
    dal,
    zmeneno: () => { stav.faze = 'p2'; prekresli(); },
    zpet: () => {
      stav.nataceni = null;
      stav.chyba = null;
      if (stav.cipy) stav.cipy = null; else if (stav.faze === 'misto') stav.misto = null; else posun(-1);
      vykresli();
    },
    'video-zpet': () => skocVideo(-1), 'video-dal': () => skocVideo(1),
    ulozit: uloz,
  };
  let minule = null;
  function klepnuti(e) {
    const b = e.target.closest('button');
    // Dvojí klepnutí: druhé by zmáčklo tlačítko dalšího kroku na stejném místě (natáčení by začalo samo, video změny by se přeskočilo)
    if (!b || (minule && !minule.b.isConnected && performance.now() - minule.cas < 250 && Math.hypot(e.clientX - minule.x, e.clientY - minule.y) < 30)) return;
    if (b.dataset.misto) {
      vyberMisto(b.dataset.misto);
      vykresli();
    } else if (b.dataset.komfort) { // bez překreslení, aby zůstal rozepsaný text
      odpoved().komfort = Number(b.dataset.komfort);
      for (const x of obsah.querySelectorAll('[data-komfort]')) x.setAttribute('aria-pressed', x === b);
      $('[data-akce="dal"]').disabled = false;
    } else if (b.dataset.potiz) {
      const { mista } = odpoved(), id = b.dataset.potiz;
      if (!mista.delete(id)) mista.add(id);
      b.setAttribute('aria-pressed', mista.has(id));
    } else AKCE[b.dataset.akce]();
    minule = { b, cas: performance.now(), x: e.clientX, y: e.clientY };
    if (!b.isConnected && !obsah.hidden) ($('[data-akce="zrusit"]') || $('.faze'))?.focus({ preventScroll: true });
  }
  // Skrytá stránka se nevykresluje a kamera patří jiné aplikaci: natáčení zrušit, po návratu obraz zapnout znovu
  document.addEventListener('visibilitychange', () => {
    if (!obsah || obsah.hidden || !/^p\d$/.test(stav.faze) || stav.chyba) return;
    stav.nataceni = null;
    if (document.hidden) K.zhasni(); else vykresli();
  });

  window.wattifMerit = {
    /** Ukáže Měřit v el. ulozeno() po uložení, hlaseni(text) nad lištou. misto (bok, predek) vybere rovnou, dokud není nic natočené. */
    zobraz(el, volani, misto) {
      po = volani;
      if (Object.hasOwn(MISTA, misto || '') && !stav.pozice[0] && stav.misto !== misto) { zacni(); vyberMisto(misto); }
      if (!obsah) {
        obsah = el;
        obsah.addEventListener('click', klepnuti);
        obsah.addEventListener('input', (e) => { if (e.target.id === 'potiz') odpoved().text = e.target.value; });
        // Hotovo na klávesnici telefonu ji zavře, nový řádek v popisu potíží nemá smysl
        obsah.addEventListener('keydown', (e) => { if (e.target.id === 'potiz' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });
        obsah.addEventListener('change', (e) => { if (e.target.id === 'souhlas') $('[data-akce="souhlasim"]').disabled = !e.target.checked; });
      }
      vykresli();
    },
    odejdi() { stav.nataceni = null; K.zhasni(); document.querySelector('.lista').hidden = false; },
  };
}
