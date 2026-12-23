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
  const V = window.wattifVyber, M = window.wattifMereni, K = window.wattifKamera, ZMENY = window.wattifZmeny, KRESBY = window.wattifKresby;
  const $ = (s) => obsah.querySelector(s);
  const NB = '\u00a0';
  const SLAPANI = 10; // s
  const NASEDNUTI = { od: 5, po: 60, krok: 5 };
  const POZICE = 'aero.pos.v1', NASTAVENI = 'aero.merit', PODMINKY = 'aero.terms';
  const NEULOZENO = 'Uložit se nepodařilo, v telefonu není místo nebo je ukládání zakázané.';
  const stupne = (x) => `${String(Math.round(x)).replace('-', '−')}°`;

  const MISTA = {
    bok: { nazev: 'Z boku', meri: 'Úhly těla', kam: `3${NB}m od kola, ve výšce boků`, plan: KRESBY.planBok },
    predek: { nazev: 'Zepředu', meri: 'Čelní plocha', kam: `5${NB}m před kolem, ve výšce hrudníku`, plan: KRESBY.planPredek },
  };
  const CASTI = { koleno: 'Koleno', rameno: 'Rameno', kycel: 'Kyčel' };
  const CHYBY = {
    zakazana: ['Povol kameru', 'V nastavení telefonu povol aplikaci wattCOUNTS kameru.', 'Zkusit znovu'],
    kamera: ['Kamera nejde zapnout', 'Zavři aplikace, které ji používají.', 'Zkusit znovu'],
    model: ['Měření se nenačetlo', 'Zkontroluj připojení k internetu.', 'Zkusit znovu'],
    nevidim: ['Není tě vidět', 'V záběru musí být celé kolo i ty. Šlapej až do druhého pípnutí.', 'Natočit znovu'],
    kolo: ['Kolo nebylo prázdné', 'Klepni na Natočit dřív, než nasedneš.', 'Natočit znovu'],
    pohnul: ['Telefon se pohnul', 'Vrať ho, jak stál, a natoč pozici znovu.', 'Natočit znovu'],
  };
  const ZAVERY = { // nadpis výsledku a která pozice je orámovaná
    nepohodlna: ['Pozice 1 je pohodlnější', 0], stejna: ['Komfort je stejný', -1], pohodlna: ['Pozice 2 je pohodlnější', 1],
    lepsi: ['Pozice 2 je lepší', 1], horsi: ['Pozice 1 je lepší', 0], nejiste: ['Rozdíl není jistý', -1],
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
  const potize = (i) => { const o = stav.odpoved[i]; return [...V.rozpoznej(o.text).mista, ...o.mista]; };
  const najdi = (i) => { const m = stav.pozice[i].mereni; return stav.misto === 'bok' ? V.zBoku(m.uhly, potize(i)) : V.zepredu(m, potize(i)); };
  /** Změna s textem videa. U výšky sedla je místo 15 mm z videa posun spočítaný z úhlu v koleni. */
  function zmenaS(n, m) {
    const z = ZMENY.find((x) => x.id === n.zmena);
    if (!/^sedlo-(nahoru|dolu)$/.test(z.id)) return z;
    const mm = (t) => t.replace(/15.mm/, `${M.sedloMm(m)}${NB}mm`);
    return { ...z, nadpis: mm(z.nadpis), kroky: z.kroky.map((k) => ({ ...k, text: mm(k.text) })) };
  }
  const Z = () => zmenaS(stav.nalez, stav.pozice[0].mereni);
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
    return `${faze(`Pozice ${i + 1}`)}<div class="hledacek${n ? ' natacim' : ''}"><span class="rohy" aria-hidden="true"></span>
      ${n ? `<div class="odpocet" role="status"><span class="odpocet-slovo">${n.slovo}</span><span class="odpocet-cislo cislo" aria-hidden="true">${n.zbyva}</span></div>
        <button type="button" class="tlacitko zrusit" data-akce="zrusit">Zrušit</button>` : ''}</div>
      ${n ? '' : `<p class="nehybat">${ik('zamek')}Telefon už nehýbej</p>
      <div class="nasednuti" role="group" aria-label="Čas na nasednutí"><span>Nasednutí</span>
        <button type="button" class="kulate" data-akce="min" aria-label="Míň času">${ik('min')}</button>
        <output class="cislo" id="nasednuti"></output>
        <button type="button" class="kulate" data-akce="vic" aria-label="Víc času">${ik('vic')}</button></div>
      ${popis('Šlapej od pípnutí do pípnutí.')}${hlavni('natocit', 'Načítám')}`}`;
  }
  function potiz() { // místo hledáčku, když natočení nejde nebo nevyšlo
    const [nadpis, text, tlacitko] = CHYBY[stav.chyba];
    return `${faze(nadpis)}${popis(text)}${stav.chyba === 'pohnul' && stav.pozice[1] && stav.faze === 'p2' ? '<button type="button" class="odkaz" data-akce="nehybal">Nehýbal se</button>' : ''}${hlavni('znovu', tlacitko)}`;
  }
  function komfort(i) {
    const o = stav.odpoved[i];
    if (stav.cipy) return `${faze('Kde to cítíš?')}<div class="cipy" role="group" aria-label="Kde to cítíš">${stav.cipy.map((id) => `<button type="button" class="cip" data-potiz="${id}" aria-pressed="${o.mista.has(id)}">${V.POTIZE.find((p) => p.id === id).nazev}</button>`).join('')}</div>${svetle('dal', 'Pokračovat')}`;
    return `${faze('Jak pohodlné to bylo?')}<div><div class="stupnice" role="group" aria-label="Komfort od 1 do 10">${Array.from({ length: 10 }, (_, k) => `<button type="button" class="stupen cislo" data-komfort="${k + 1}" aria-pressed="${o.komfort === k + 1}">${k + 1}</button>`).join('')}</div><p class="kraje"><span>Nepohodlné</span><span>Pohodlné</span></p></div>
      <label class="pole"><span>Co ti nesedí?</span><textarea id="potiz" rows="2" maxlength="200" enterkeyhint="done" placeholder="Třeba: bolí mě krk"></textarea></label>${svetle('dal', 'Pokračovat')}`;
  }
  function zmena() {
    const z = Z(), { co, potiz: p } = stav.nalez, u = stav.pozice[0].mereni.uhly;
    const proc = p ? V.POTIZE.find((x) => x.id === p).proc : co === 'lokty' ? 'Lokty vypadají širší než boky' : co === 'predlokti' ? 'Předloktí míří dolů' : `${CASTI[co]} ${stupne(u[co])}, má mít ${V.PASMA[co].join('–')}°`;
    return `<div>${faze(z.nadpis)}${popis(proc + (!p && potize(0).length ? '. Co ti nesedí, přijde na řadu potom.' : ''))}</div>
      <div class="video-okno"><video class="video" id="video" controls playsinline preload="none" poster="merit/video/${z.id}.jpg" aria-label="Video: ${z.nadpis}, krok za krokem">
        <source src="merit/video/${z.id}.mp4" type="video/mp4"><source src="merit/video/${z.id}.webm" type="video/webm"></video></div>
      <div class="krok-radek"><button type="button" class="kulate" data-akce="video-zpet" aria-label="Předchozí krok">${ik('zpet')}</button>
        <p class="krok-text" id="krok-text" aria-live="polite"></p>
        <button type="button" class="kulate" data-akce="video-dal" aria-label="Další krok">${ik('dal')}</button></div>
      ${svetle('zmeneno', z.hotovo)}`;
  }
  function vysledek() {
    const n = stav.nalez, k = stav.odpoved.map((o) => o.komfort), bok = stav.misto === 'bok';
    const lekar = V.rozpoznej(stav.odpoved[n ? 1 : 0].text).brneni ? popis('Brnění, které po jízdě nepřejde, ukaž lékaři.') : '';
    if (!n) return `${faze(bok ? 'Úhly sedí' : 'Lokty sedí')}<div class="hledacek" data-snimek="0"></div>${popis(`Komfort ${k[0]} z${NB}10`)}${lekar}${svetle('ulozit', 'Uložit')}`;
    const zaver = M.porovnej(n, stav.pozice.map((p) => p.mereni), k), [nadpis, lepsi] = ZAVERY[zaver];
    const cislo = (i) => (bok ? (n.co ? stupne(stav.pozice[i].mereni.uhly[n.co]) : '') : `${i ? Math.round(podil() * 100) : 100}${NB}%`);
    const d = bok ? 0 : Math.round(Math.abs(1 - podil()) * 100);
    const plocha = bok ? '' : d ? `Čelní plocha je o ${d}${NB}% ${podil() < 1 ? 'menší' : 'větší'}.` : 'Čelní plocha je stejná.';
    const dal = lepsi === 0 ? null : najdi(1); // stejnou změnu znovu jen tehdy, když pomohla
    const rada = zaver === 'horsi' || (zaver === 'nepohodlna' && n.potiz) ? 'Vrať kolo zpátky.'
      : dal && (lepsi === 1 || dal.zmena !== n.zmena) ? `Příště: ${zmenaS(dal, stav.pozice[1].mereni).nadpis.toLowerCase()}.`
        : bok && n.co ? (n.co === 'predlokti' ? 'Předloktí nemá mířit dolů.' : `${CASTI[n.co]} má mít ${V.PASMA[n.co].join('–')}°.`) : '';
    return `${faze(nadpis)}<div class="srovnani">${[0, 1].map((i) => `<figure class="snimek${i === lepsi ? ' je-lepsi' : ''}"><div class="snimek-obraz" data-snimek="${i}"></div>
      <figcaption><span>Pozice ${i + 1}</span>${cislo(i) ? `<b class="cislo">${cislo(i)}</b>` : ''}<span${cislo(i) ? '' : ' class="cislo"'}>Komfort ${k[i]}</span></figcaption></figure>`).join('')}</div>
      ${popis([plocha, rada].filter(Boolean).join(' '))}${lekar}${svetle('ulozit', 'Uložit')}`;
  }
  const souhlas = () => `<section class="krok">${faze('Než začneš')}
      <label class="souhlas"><input type="checkbox" id="souhlas"><span>Přečetl(a) jsem si <a href="/podminky.html?zpet=merit">Podmínky použití</a> a souhlasím s nimi. Je mi alespoň 15 let, nebo aplikaci používám se souhlasem zákonného zástupce.</span></label>
      ${popis('Video zůstane v telefonu a neukládá se. <a href="/soukromi.html?zpet=merit">Zásady ochrany údajů</a>')}${svetle('souhlasim', 'Pokračovat')}</section>`;

  function navrh() {
    const i = USEK[stav.faze];
    const pruh = `<div class="pruh">${stav.misto ? `<button type="button" class="kulate" data-akce="zpet" aria-label="Zpět">${ik('zpet')}</button>` : ''}
      <ol class="useky" aria-label="Krok ${i + 1} z 5">${Array.from({ length: 5 }, (_, j) => `<li${j <= i ? ' class="je-plny"' : ''}></li>`).join('')}</ol></div>`;
    const krok = {
      misto: () => (stav.misto
        ? `${faze('Postav telefon')}<div class="plan"><div class="vrstva">${MISTA[stav.misto].plan}</div></div>${popis(MISTA[stav.misto].kam)}${svetle('stoji', 'Telefon stojí')}`
        : `${faze('Kam dáš telefon?')}<div class="volby">${Object.entries(MISTA).map(([k, m]) => `<button type="button" class="volba" data-misto="${k}"><span class="volba-obraz"><span class="vrstva">${KRESBY[k]}</span></span><span class="volba-nazev">${m.nazev}<small>${m.meri}</small></span></button>`).join('')}</div>`),
      p1: () => natocit(0), k1: () => komfort(0), zmena, p2: () => natocit(1), k2: () => komfort(1), vysledek,
    }[stav.faze];
    return `<h1 class="nadpis">Měřit</h1>${souhlasi() ? `${pruh}<section class="krok">${stav.chyba ? potiz() : krok()}</section>` : souhlas()}`;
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
      const t = [stupne(mereni.uhly[u]), Math.max((x0 + x1) / 2 - strana / 2 + 70 * px, Math.min((x0 + x1) / 2 + strana / 2 - 70 * px, p.x + dx * px)), p.y + dy * px];
      g.strokeText(...t); g.fillText(...t);
    }
    return c;
  }

  // ---------- Vykreslení ----------
  const kamera = document.createElement('video'); // jeden prvek pro celé měření, do hledáčku se jen přesune
  kamera.setAttribute('aria-label', 'Obraz z kamery');
  let nacteno = null;
  function vykresli() {
    const lista = document.querySelector('.lista');
    lista.hidden = !!stav.misto; // v krocích vede jen jedno tlačítko a Zpět
    obsah.innerHTML = navrh();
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
  const krokVidea = () => { const t = $('#video').currentTime, k = Z().kroky; let i = k.length - 1; while (i > 0 && t < k[i].od - 0.1) i--; return i; };
  function ukazKrokVidea() {
    if (!$('#video')) return; // událost odcházejícího videa
    const i = krokVidea(), t = $('#krok-text'), k = Z().kroky;
    if (t.dataset.i === String(i)) return;
    t.dataset.i = i; t.textContent = k[i].text;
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
    const t = $('[data-akce="natocit"]');
    if (t) { t.disabled = false; t.textContent = 'Natočit'; }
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
    const i = stav.faze === 'p2' ? 1 : 0, bok = stav.misto === 'bok', n = { slovo: 'Nasedni', zbyva: stav.nasednuti };
    stav.nataceni = n;
    stav.pozice[i] = null; stav.odpoved[i] = prazdna(); // nové natočení = nová odpověď
    if (!i) { stav.pozice[1] = null; stav.odpoved[1] = prazdna(); stav.nalez = null; }
    K.pip(); // zvuk smí začít jen z klepnutí
    vykresli();
    /** Odpočítává a mezi snímky volá mer(t). Vrátí false, když jezdec natáčení zrušil. */
    const pocitej = async (slovo, sekund, mer) => {
      n.slovo = slovo; $('.odpocet-slovo').textContent = slovo;
      for (const od = performance.now(); ;) {
        await new Promise(requestAnimationFrame);
        if (stav.nataceni !== n) return false;
        const t = (performance.now() - od) / 1000;
        if (t >= sekund) return true;
        n.zbyva = Math.ceil(sekund - t);
        $('.odpocet-cislo').textContent = n.zbyva;
        mer(t);
      }
    };
    // Prázdné kolo vteřinu po klepnutí, kdy už se telefon nechvěje a jezdec stojí ještě u něj
    let prazdne = null, obraz = null, hnulSe = false, minuly = -1;
    const snimky = [];
    try {
      if (!await pocitej('Nasedni', stav.nasednuti, (t) => { if (!prazdne && t >= 1) { const s = K.snimek(kamera); prazdne = { sirka: s.sirka, sede: sede(s), data: bok ? null : data(s) }; } })) return;
      K.pip(1);
      if (!await pocitej('Šlapej', SLAPANI, (t) => {
        if (kamera.currentTime === minuly) return; // kamera nový obraz ještě nedala
        minuly = kamera.currentTime;
        const s = K.snimek(kamera), b = K.body(s);
        if (s.sirka !== prazdne.sirka) hnulSe = true; // telefon se otočil
        if (!b || hnulSe) return;
        const o = bok ? null : M.obrys(prazdne.data, data(s), s.sirka, s.vyska);
        snimky.push({ t, b, obrys: o });
        // Snímek do výsledku: z boku s pedálem nejníž, zepředu z poloviny jízdy
        const vyska = Math.max(b[27].y, b[28].y);
        if (bok ? vyska > (obraz?.vyska ?? 0) : !obraz && t > SLAPANI / 2) obraz = { obraz: kopie(s.platno), b, obrys: o, vyska };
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
    const o = odpoved(), { nejasne } = V.rozpoznej(o.text);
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
    const ulozene = cti(POZICE), P = Array.isArray(ulozene) ? ulozene : [], bok = stav.misto === 'bok';
    stav.pozice.forEach((p, i) => {
      if (!p) return;
      const m = p.mereni, o = stav.odpoved[i], pohled = bok ? m.strana : 'front';
      P.push({ // tvar pozice jako history.js, navíc merit
        id: crypto.randomUUID(), rid: crypto.randomUUID(), name: i ? `Pozice 2, ${Z().hotovo.toLowerCase()}` : 'Pozice 1', date: p.cas, note: '', mode: 'fixed',
        views: [{ view: pohled, video: true, frames: m.zaznam.n, edited: false }], rider: null, side: bok ? { [m.strana]: m.zaznam } : null,
        front: bok ? null : { elbW: m.zaznam.elbW }, back: null, mobility: null, area: null, cda: null, comfort: null, sentHash: null,
        merit: { komfort: o.komfort, potiz: o.text, zmena: i ? stav.nalez.zmena : null, plocha: bok ? null : i ? podil() : 1, uhly: bok ? m.uhly : null },
      });
    });
    if (!zapis(POZICE, P)) { po.hlaseni(NEULOZENO); return; }
    navigator.storage?.persist?.().catch(() => {}); // ať prohlížeč uložené pozice sám nesmaže (málo místa, Safari po 7 dnech)
    zacni(); po.ulozeno();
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
    const t = e.target.closest('button');
    // Dvojí klepnutí: druhé by zmáčklo tlačítko dalšího kroku na stejném místě (natáčení by začalo samo, video změny by se přeskočilo)
    if (!t || (minule && !minule.t.isConnected && performance.now() - minule.cas < 250 && Math.hypot(e.clientX - minule.x, e.clientY - minule.y) < 30)) return;
    if (t.dataset.misto) {
      stav.misto = t.dataset.misto;
      K.nacti().catch(() => {}); // rozpoznání těla se načte, než telefon stojí; chybu ukáže až hledáček
      vykresli();
    } else if (t.dataset.komfort) { // bez překreslení, aby zůstal rozepsaný text
      odpoved().komfort = Number(t.dataset.komfort);
      for (const x of obsah.querySelectorAll('[data-komfort]')) x.setAttribute('aria-pressed', x === t);
      $('[data-akce="dal"]').disabled = false;
    } else if (t.dataset.potiz) {
      const { mista } = odpoved(), id = t.dataset.potiz;
      if (!mista.delete(id)) mista.add(id);
      t.setAttribute('aria-pressed', mista.has(id));
    } else AKCE[t.dataset.akce]();
    minule = { t, cas: performance.now(), x: e.clientX, y: e.clientY };
    if (!t.isConnected && !obsah.hidden) ($('[data-akce="zrusit"]') || $('.faze'))?.focus({ preventScroll: true });
  }
  // Skrytá stránka se nevykresluje a kamera patří jiné aplikaci: natáčení zrušit, po návratu obraz zapnout znovu
  document.addEventListener('visibilitychange', () => {
    if (!obsah || obsah.hidden || !/^p\d$/.test(stav.faze) || stav.chyba) return;
    stav.nataceni = null;
    if (document.hidden) K.zhasni(); else vykresli();
  });

  window.wattifMerit = {
    /** Ukáže Měřit v el. ulozeno() po uložení, hlaseni(text) nad lištou. */
    zobraz(el, volani) {
      po = volani;
      if (!obsah) {
        obsah = el;
        obsah.addEventListener('click', klepnuti);
        obsah.addEventListener('input', (e) => { if (e.target.id === 'potiz') odpoved().text = e.target.value; });
        obsah.addEventListener('change', (e) => { if (e.target.id === 'souhlas') $('[data-akce="souhlasim"]').disabled = !e.target.checked; });
      }
      vykresli();
    },
    odejdi() { stav.nataceni = null; K.zhasni(); document.querySelector('.lista').hidden = false; },
  };
}
