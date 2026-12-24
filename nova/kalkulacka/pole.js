/* Pole kalkulačky, závody a jejich uložení. Používá je Kalkulačka, Profil a registrace (../ucet/, závod, výkon a hmotnost).
   Hodnoty sdílí s kalkulačkou současné aplikace (localStorage aero.v1, calc.c_pwr …). */
(function (koren) {
  'use strict';
  // Výchozí hodnoty jako v aplikaci, jen trať 90 km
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

  function zkontroluj(id, text) {
    const x = koren.wattifVypocet.cislo(text);
    const p = POLE[id];
    return Number.isFinite(x) && x >= p.min && x <= p.max ? x : NaN;
  }
  const ULOZISTE = 'aero.v1';
  const cti = () => { try { return JSON.parse(localStorage.getItem(ULOZISTE)) || {}; } catch (e) { return {}; } };
  // Číslo, které jezdec opravdu zadal, nebo NaN (výchozí hodnota se za zadanou nepočítá)
  const zadane = (id) => { const x = (cti().calc || {})['c_' + id]; return x == null ? NaN : zkontroluj(id, x); };
  // Uloží celý záznam aplikace znovu, mění jen jednu hodnotu kalkulačky
  function uloz(id, x) {
    const s = cti();
    s.calc = Object.assign({}, s.calc, { ['c_' + id]: String(x) });
    try { localStorage.setItem(ULOZISTE, JSON.stringify(s)); } catch (e) { /* plné úložiště: hodnota platí do zavření */ }
  }
  const zavodPodleKm = (km) => ZAVODY.find((z) => z.km === km) || ZAVODY.find((z) => z.id === 'vlastni');

  koren.wattifPole = { POLE, ZAVODY, zavodPodleKm, zkontroluj, zadane, uloz };
})(typeof globalThis !== 'undefined' ? globalThis : this);
