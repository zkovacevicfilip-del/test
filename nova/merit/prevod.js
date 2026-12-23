/* Převod úhlu v koleni na výšku sedla pro návod wattCOUNTS.
   Body z měření jsou stejné jako v aplikaci (pos.js): kyčel, koleno a kotník ve spodní poloze pedálu, osy kol z referenčních bodů.
   Model ve 2D z boku: stehno (kyčel–koleno) a lýtko (koleno–kotník) mají stálou délku a kotník zůstává na místě.
   Zvednutí sedla o d mm posune kyčel o d mm po ose sedlové trubky (úhel sedlové trubky z databáze kol).
   Je to odhad prvního řádu: jezdec po změně může jinak natáčet kotník nebo pánev, proto návod končí novým měřením.
   Čistý modul bez stránky: používá ho app.js a test (tests/nastaveni.test.mjs). */
(function (koren) {
  'use strict';

  const RAD = Math.PI / 180;
  const odecti = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const delka = (v) => Math.hypot(v.x, v.y);
  const skalar = (a, b) => a.x * b.x + a.y * b.y;

  /** Úhel ve vrcholu b (stupně), stejně jako angle() v aplikaci. */
  function uhel(a, b, c) {
    const u = odecti(a, b), v = odecti(c, b);
    const k = skalar(u, v) / (delka(u) * delka(v));
    return Math.acos(Math.max(-1, Math.min(1, k))) / RAD;
  }

  /** Milimetry na pixel podle vzdálenosti os kol a rozvoru z databáze kol. */
  function meritko(osaZadni, osaPredni, rozvorMm) {
    return rozvorMm / delka(odecti(osaPredni, osaZadni));
  }

  /** Jednotkový směr sedlové trubky v souřadnicích obrázku (y dolů), od středu k sedlu: nahoru a dozadu. */
  function smerSedlovky(osaZadni, osaPredni, uhelSedloveTrubky) {
    const d = odecti(osaPredni, osaZadni), n = delka(d);
    const vpred = { x: d.x / n, y: d.y / n };
    let nahoru = { x: vpred.y, y: -vpred.x };
    if (nahoru.y > 0) nahoru = { x: -nahoru.x, y: -nahoru.y };
    const a = uhelSedloveTrubky * RAD;
    return { x: -vpred.x * Math.cos(a) + nahoru.x * Math.sin(a), y: -vpred.y * Math.cos(a) + nahoru.y * Math.sin(a) };
  }

  /** Vzdálenost kyčel–kotník, kterou dá úhel v koleni při délkách stehna a lýtka. */
  function rozpeti(stehno, lytko, uhelKolena) {
    return Math.sqrt(stehno * stehno + lytko * lytko - 2 * stehno * lytko * Math.cos(uhelKolena * RAD));
  }

  /** Úhel v koleni po zvednutí sedla o posun (stejné jednotky jako body; záporný = snížení). */
  function kolenoPoZmene(body, smer, posun) {
    const stehno = delka(odecti(body.kycel, body.koleno));
    const lytko = delka(odecti(body.koleno, body.kotnik));
    const kycel = { x: body.kycel.x + smer.x * posun, y: body.kycel.y + smer.y * posun };
    const d = delka(odecti(kycel, body.kotnik));
    if (d > stehno + lytko) return null;
    const k = (stehno * stehno + lytko * lytko - d * d) / (2 * stehno * lytko);
    return Math.acos(Math.max(-1, Math.min(1, k))) / RAD;
  }

  /** O kolik posunout sedlo po ose sedlovky, aby úhel v koleni byl cilovyUhel. Null, když to nejde. */
  function posunProUhel(body, smer, cilovyUhel) {
    const stehno = delka(odecti(body.kycel, body.koleno));
    const lytko = delka(odecti(body.koleno, body.kotnik));
    const D = odecti(body.kycel, body.kotnik);
    const cil = rozpeti(stehno, lytko, cilovyUhel);
    const ds = skalar(D, smer);
    const diskriminant = ds * ds - skalar(D, D) + cil * cil;
    if (diskriminant < 0) return null;
    return -ds + Math.sqrt(diskriminant);
  }

  /** Cílový úhel: nejbližší hranice pásma, nebo null, když je úhel v pásmu. */
  function cilKolena(uhelKolena, pasmo) {
    if (uhelKolena < pasmo[0]) return pasmo[0];
    if (uhelKolena > pasmo[1]) return pasmo[1];
    return null;
  }

  /**
   * Doporučení výšky sedla z jednoho měření.
   * mereni: { kycel, koleno, kotnik, osaZadni, osaPredni } v pixelech obrázku,
   * kolo: { rozvorMm, uhelSedloveTrubky }, pasmo: [min, max] úhlu v koleni (aplikace: orientačně 145–155°).
   */
  function doporuceni(mereni, kolo, pasmo) {
    const pred = uhel(mereni.kycel, mereni.koleno, mereni.kotnik);
    const cil = cilKolena(pred, pasmo);
    if (cil === null) return { pred, cil: null, mm: 0, smer: null };
    const smer = smerSedlovky(mereni.osaZadni, mereni.osaPredni, kolo.uhelSedloveTrubky);
    const posunPx = posunProUhel(mereni, smer, cil);
    if (posunPx === null) return { pred, cil, mm: null, smer: null };
    const mmNaPx = meritko(mereni.osaZadni, mereni.osaPredni, kolo.rozvorMm);
    // Na celé milimetry směrem od nuly, aby úhel po změně pásmo opravdu dosáhl (zaokrouhlení dolů by ho těsně minulo).
    const presne = posunPx * mmNaPx;
    const mm = Math.sign(presne) * Math.ceil(Math.abs(presne) - 1e-9);
    const a = kolo.uhelSedloveTrubky * RAD;
    return {
      pred, cil, mm,
      smer: mm > 0 ? 'zvednout' : mm < 0 ? 'snizit' : null,
      svisle: Math.round(Math.abs(mm) * Math.sin(a) * 10) / 10,
      vodorovne: Math.round(Math.abs(mm) * Math.cos(a) * 10) / 10,
      po: kolenoPoZmene(mereni, smer, mm / mmNaPx),
    };
  }

  /** Milimetry česky i v centimetrech: 15 → "15 mm (1,5 cm)". */
  function mmText(mm) {
    const cm = (Math.abs(mm) / 10).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
    return `${Math.abs(mm)}\u00a0mm (${cm}\u00a0cm)`;
  }

  koren.wattifPrevod = { uhel, meritko, smerSedlovky, rozpeti, kolenoPoZmene, posunProUhel, cilKolena, doporuceni, mmText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
