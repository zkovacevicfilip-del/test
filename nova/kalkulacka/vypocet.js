/* Výpočet kalkulačky wattCOUNTS. Stejná fyzika jako kalkulačka v aplikaci (aero.js: rhoOf, wheelPower, speedAt):
   hustota vzduchu z barometrické rovnice a stavové rovnice plynu,
   výkon na kole = odpor vzduchu 0,5·ρ·CdA·v³ + valivý odpor Crr·m·g·v, výkon jezdce = výkon na kole / účinnost převodů.
   Bez větru a na rovině. Čistý modul bez stránky: používá ho app.js a test (tests/kalkulacka.test.mjs). */
(function (koren) {
  'use strict';

  const G = 9.80665;

  /** Hustota vzduchu (kg/m³) z teploty (°C) a nadmořské výšky (m). */
  function hustota(teplota, vyska) {
    const tlak = 101325 * Math.pow(1 - 2.25577e-5 * vyska, 5.25588);
    return tlak / (287.058 * (teplota + 273.15));
  }

  /** Vstupy kalkulačky (jednotky jako v polích) na veličiny pro výpočet. */
  function parametry(h) {
    return {
      cda: h.cda, crr: h.crr, pwr: h.pwr, dist: h.dist, spd: h.spd,
      m: h.mr + h.mb, rho: hustota(h.temp, h.alt), v: h.spd / 3.6, eff: h.eff / 100,
    };
  }

  function vykonNaKole(v, p, cda) {
    return 0.5 * p.rho * cda * v * v * v + p.crr * p.m * G * v;
  }

  /** Rychlost (m/s), kterou daný výkon jezdce udrží: půlení intervalu jako v aplikaci. */
  function rychlostPriVykonu(watty, p, cda) {
    const cil = watty * p.eff;
    let lo = 0.05, hi = 40;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (vykonNaKole(mid, p, cda) > cil) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  }

  /** Kolik wattů potřebuje jezdec na zadanou rychlost a kam jdou. */
  function vykonNaRychlost(p, cda = p.cda) {
    const aero = 0.5 * p.rho * cda * p.v * p.v * p.v;
    const valivy = p.crr * p.m * G * p.v;
    const celkem = (aero + valivy) / p.eff;
    return { aero, valivy, ztraty: celkem - aero - valivy, celkem };
  }

  /** Rychlost a čas na trati při zadaném výkonu. */
  function jizda(p, cda = p.cda) {
    const v = rychlostPriVykonu(p.pwr, p, cda);
    return { v, kmh: v * 3.6, cas: (p.dist * 1000) / v };
  }

  /** Kolik wattů stojí každých 0,01 m² CdA při zadané rychlosti. */
  function zaSetinu(p, v = p.v) {
    return (0.5 * p.rho * 0.01 * v * v * v) / p.eff;
  }

  // ---------- Česká čísla ----------
  const MINUS = '−';
  function cislo(text) {
    const s = String(text).trim().replace(/\s+/g, '').replace(',', '.').replace(MINUS, '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }
  function fmt(x, mist) {
    if (!Number.isFinite(x)) return '–';
    const s = Math.abs(x).toFixed(mist).replace('.', ',');
    return (x < 0 && Number(s.replace(',', '.')) !== 0 ? MINUS : '') + s;
  }
  /** Čas h:mm:ss (pod hodinu m:ss) jako v aplikaci. */
  function cas(sekundy) {
    if (!Number.isFinite(sekundy) || sekundy < 0) return '–';
    const s = Math.round(sekundy);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(x).padStart(2, '0');
  }
  /** Rozdíl času se znaménkem, např. −1:36. */
  function rozdil(sekundy) {
    if (!Number.isFinite(sekundy)) return '–';
    const z = Math.round(sekundy);
    return (z > 0 ? '+' : z < 0 ? MINUS : '') + cas(Math.abs(z));
  }

  koren.wattifVypocet = { G, hustota, parametry, vykonNaKole, rychlostPriVykonu, vykonNaRychlost, jizda, zaSetinu, cislo, fmt, cas, rozdil, MINUS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
