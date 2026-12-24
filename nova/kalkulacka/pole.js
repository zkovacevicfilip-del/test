/* Pole kalkulačky, závody a jejich uložení. Používá je Kalkulačka, Profil a registrace (../ucet/, závod, výkon a hmotnost).
   Hodnoty sdílí s kalkulačkou současné aplikace (localStorage aero.v1, calc.c_pwr …). */
(function (koren) {
  'use strict';
  const { t } = koren.wattifJazyk;
  // Výchozí hodnoty jako v aplikaci, jen trať 90 km
  const POLE = {
    pwr: { popis: t('pole.pwr'), jednotka: 'W', vychozi: 250, min: 30, max: 2000, mod: 'numeric' },
    mr: { popis: t('pole.mr'), jednotka: 'kg', vychozi: 75, min: 20, max: 200 },
    cda: { popis: 'CdA', jednotka: 'm²', vychozi: 0.24, min: 0.1, max: 0.8 },
    dist: { popis: t('pole.dist'), jednotka: 'km', vychozi: 90, min: 1, max: 1000 },
    mb: { popis: t('pole.mb'), jednotka: 'kg', vychozi: 9, min: 0, max: 40 },
    crr: { popis: t('pole.crr'), jednotka: '', vychozi: 0.004, min: 0, max: 0.03 },
    eff: { popis: t('pole.eff'), jednotka: '%', vychozi: 97.5, min: 50, max: 100 },
    temp: { popis: t('pole.temp'), jednotka: '°C', vychozi: 20, min: -30, max: 50 },
    alt: { popis: t('pole.alt'), jednotka: 'm', vychozi: 300, min: -400, max: 5000, mod: 'numeric' },
  };
  const ZAVODY = [
    { id: 'sprint', nazev: t('z.sprint'), km: 20 },
    { id: 'olymp', nazev: t('z.olymp'), km: 40 },
    { id: '703', nazev: '70.3', km: 90 },
    { id: 'ironman', nazev: 'Ironman', km: 180 },
    { id: 'vlastni', nazev: t('z.vlastni'), km: null },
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
