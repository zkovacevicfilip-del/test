// Spočítaný jezdec a náhradní kamera pro testy obrazovky Měřit (tests/merit.js a tests/jazyky.js).
"use strict";
const RAD = Math.PI / 180;
/** Jezdec z boku (otočený doprava) se známou výškou sedla. Vrátí { snimky, koleno, rameno, kycel }, úhly spočítané jinak než v aplikaci:
    koleno z kosinové věty z rozpětí kyčel–kotník, kyčel a rameno ze směrů, které se tu zadají. */
function jezdec({ sedlo = 700, trup = 15, paze = 80, predlokti = 5, sum = 0, otacek = 14, n = 150, px = 0.55, y0 = 700 } = {}) {
  const stehno = 440, lytko = 430, klika = 172, pata = 60; // mm
  const kycel = { x: -sedlo * Math.cos(76 * RAD), y: sedlo * Math.sin(76 * RAD) };
  const rameno = { x: kycel.x + 480 * Math.cos(trup * RAD), y: kycel.y + 480 * Math.sin(trup * RAD) };
  const sm = (180 + trup + paze) * RAD, loket = { x: rameno.x + 300 * Math.cos(sm), y: rameno.y + 300 * Math.sin(sm) };
  const zap = { x: loket.x + 250 * Math.cos(predlokti * RAD), y: loket.y + 250 * Math.sin(predlokti * RAD) };
  let seme = 1; const nahoda = () => (seme = seme * 16807 % 2147483647) / 2147483647 - 0.5;
  const bod = (p, v = 0.99) => ({ x: 400 + p.x * px + sum * nahoda(), y: y0 - p.y * px + sum * nahoda(), v });
  let koleno = 0;
  const snimky = Array.from({ length: n }, (_, i) => {
    const f = i / n * otacek * 2 * Math.PI, pedal = { x: klika * Math.cos(f), y: klika * Math.sin(f) };
    // chodidlo vodorovně: špička nad pedálem o kousek vpředu, kotník nad patou
    const spicka = { x: pedal.x + 0.2 * 200, y: pedal.y }, paticka = { x: spicka.x - 200, y: pedal.y }, kotnik = { x: paticka.x + 30, y: pedal.y + pata };
    const d = Math.hypot(kotnik.x - kycel.x, kotnik.y - kycel.y), a = Math.acos((stehno ** 2 + d ** 2 - lytko ** 2) / (2 * stehno * d));
    const s = Math.atan2(kotnik.y - kycel.y, kotnik.x - kycel.x) + a, kol = { x: kycel.x + stehno * Math.cos(s), y: kycel.y + stehno * Math.sin(s) };
    koleno = Math.max(koleno, Math.acos((stehno ** 2 + lytko ** 2 - d ** 2) / (2 * stehno * lytko)) / RAD);
    const b = Array.from({ length: 33 }, () => bod({ x: rameno.x, y: rameno.y + 150 }, 0.3));
    for (const [j, p] of [[12, rameno], [14, loket], [16, zap], [24, kycel], [26, kol], [28, kotnik], [30, paticka], [32, spicka]]) b[j] = bod(p);
    return { t: i / n * 10, b };
  });
  return { snimky, koleno, rameno: paze, kycel: 180 - 76 - trup + 0, predlokti };
}

/** Náhradní kamera: obraz kreslí a body dodává test (window.__kamera). Čas běží 10× rychleji. */
function nahradni() {
  const ted = performance.now.bind(performance); performance.now = () => ted() * 10;
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = 480; c.height = 640;
  const s = window.__kamera = { zapnuto: 0, zhasnuto: 0, pipnuti: 0, chyba: null, model: true, vidim: true, posun: 0, lokty: 1.2, sirka: 160, snimky: [], jede: 0 };
  Object.assign(window.wattifKamera, {
    nacti: async () => { await s.cekat; if (!s.model) throw new Error("síť"); },
    zapni: async video => { if (s.chyba) throw new DOMException("", s.chyba); s.zapnuto++; Object.defineProperty(video, "currentTime", { configurable: true, get: () => performance.now() }); return true; },
    zhasni: () => { s.zhasnuto++; },
    pip: krat => { if (krat) s.pipnuti += krat; if (krat === 1) s.jede = performance.now(); if (krat === 2) s.jede = 0; },
    snimek: () => {
      g.fillStyle = "#808488"; g.fillRect(0, 0, 480, 640);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgb(${60 + i * 4},${90 + i * 2},90)`; g.fillRect((i * 97) % 480 + s.posun, (i * 61) % 640, 34, 22); }
      if (s.jede && s.front) { g.fillStyle = "#2030e0"; g.fillRect(240 - s.sirka / 2, 130, s.sirka, 400); }
      return { platno: c, sirka: 480, vyska: 640 };
    },
    body: () => {
      if (!s.vidim) return null;
      if (!s.front) { const t = (performance.now() - s.jede) / 1e4; return s.snimky[Math.min(s.snimky.length - 1, Math.floor(t * s.snimky.length))].b; }
      const b = Array.from({ length: 33 }, (_, i) => ({ x: 240, y: 150 + i * 11, v: 0.9 }));
      b[11].x = 290; b[12].x = 190; b[13].x = 240 + 50 * s.lokty; b[14].x = 240 - 50 * s.lokty;
      return b;
    },
  });
}

module.exports = { jezdec, nahradni };
