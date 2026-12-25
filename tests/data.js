// Testovací data vyrobená skriptem. Všechno jsou vymyšlená čísla,
// žádné skutečné fotky, videa, soubory .fit ani údaje skutečného jezdce.
"use strict";

// Vlastní generátor náhodných čísel se stálým začátkem: data vyjdou při každém běhu stejně.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// Platná záloha: seznam pozic ve tvaru, v jakém ho aplikace stahuje (Moje pozice → Stáhnout zálohu).
function validBackup(n) {
  const r = rng(20261112), between = (a, b, d) => +(a + (b - a) * r()).toFixed(d);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      id: "test-id-" + (i + 1),
      rid: "test-rid-" + (i + 1),
      name: "Testovací pozice " + (i + 1),
      date: "2026-0" + (i + 1) + "-15T10:00:00.000Z",
      note: "vyrobeno skriptem",
      mode: "fixed",
      views: [{ view: "left", video: false, frames: 1, edited: false }],
      rider: { height: between(170, 190, 0), weight: between(65, 80, 1) },
      side: { torso: between(5, 20, 1), hip: between(40, 55, 1), knee: between(140, 150, 1) },
      mobility: { hip: between(110, 130, 0) },
      area: { m2: between(0.32, 0.38, 3), bike: true, scale: "a4" },
      cda: { value: between(0.2, 0.25, 3), sd: 0.004, laps: 5, source: "jízda", wind: false },
      comfort: 7,
      merit: { nazev: "Testovací pozice " + (i + 1), komfort: 8, potiz: "", zmena: "sedlo-nahoru", plocha: null, uhly: { koleno: 146 }, priste: { zmena: "sedlo-dopredu", mm: null } },
      sentHash: null
    });
  }
  return out;
}

const json = x => Buffer.from(JSON.stringify(x, null, 1), "utf8");
const file = (name, buffer) => ({ name, mimeType: "application/json", buffer });

// Soubor .fit z trenažéru (bez GPS), s v: i => m/s a alt: i => m v prvním kole i s rychlostí a výškou z jízdy venku, s lat a lon (stupně) i s GPS, s temp i s teplotou. kola: [{ s: délka v s, w: i => watty nebo null, hr: i => tep nebo null, cad, pauza: s po kole, dira: [od, do] bez záznamu, po: zápis jednou za tolik s }]
const CRC = [0, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
const crc = b => { let c = 0; for (const x of b) for (const n of [x & 15, x >> 4]) c = (c >> 4) ^ CRC[c & 15] ^ CRC[n]; return c; };
const u16 = x => { const b = Buffer.alloc(2); b.writeUInt16LE(x); return b; }, u32 = x => { const b = Buffer.alloc(4); b.writeUInt32LE(x); return b; };
function fit(kola, t = 1e9) {
  const def = (typ, zprava, pole) => Buffer.concat([Buffer.from([0x40 | typ, 0, 0]), u16(zprava), Buffer.from([pole.length, ...pole.flat()])]);
  const { v, lat, temp } = kola[0], i32 = x => { const b = Buffer.alloc(4); b.writeInt32LE(Math.round(x * 2 ** 31 / 180)); return b; };
  const casti = [def(0, 20, [[253, 4, 0x86], [7, 2, 0x84], [3, 1, 2], [4, 1, 2], ...(v ? [[6, 2, 0x84], [2, 2, 0x84]] : []), ...(lat ? [[0, 4, 0x85], [1, 4, 0x85]] : []), ...(temp ? [[13, 1, 1]] : [])]), def(1, 19, [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86]])], lapy = [];
  for (const k of kola) {
    const od = t;
    for (let i = 0; i < k.s; i++, t++) {
      if ((k.dira && i >= k.dira[0] && i < k.dira[1]) || i % (k.po || 1)) continue;
      const w = k.w(i), h = k.hr(i);
      casti.push(Buffer.concat([Buffer.from([0]), u32(t), u16(w == null ? 0xffff : Math.round(w)), Buffer.from([h == null ? 0xff : Math.round(h), k.cad || 90]), ...(v ? [u16(Math.round(k.v(i) * 1000)), u16(k.alt(i) == null ? 0xffff : Math.round((k.alt(i) + 500) * 5))] : []), ...(lat ? [i32(k.lat(i)), i32(k.lon(i))] : []), ...(temp ? [Buffer.from([k.temp(i) & 0xff])] : [])]));
    }
    lapy.push(Buffer.concat([Buffer.from([1]), u32(t), u32(od), u32((t - od) * 1000)])); t += k.pauza || 0;
  }
  const data = Buffer.concat([...casti, ...lapy]), hl = Buffer.concat([Buffer.from([14, 16]), u16(2132), u32(data.length), Buffer.from(".FIT")]);
  const f = Buffer.concat([hl, u16(crc(hl)), data]);
  return { name: "test.fit", mimeType: "application/octet-stream", buffer: Buffer.concat([f, u16(crc(f))]) };
}
// Jezdec, kterému pozice nic nebere: tep dobíhá za watty i kadencí (45 s) a pomalu roste únavou. Přes tep se zkouší podvody v testu výkonu.
function trenazer(kola) {
  let hr = 100, t = 0;
  return fit(kola.map(k0 => {
    const k = { s: 480, w: () => 240, cad: 90, pauza: 180, bez: () => false, ...k0 }, H = [];
    for (let i = 0; i < k.s; i++, t++) { hr += (60 + 0.38 * k.w(i) + 0.25 * (k.cad - 90) + 0.1 * t / 60 - hr) / 45; H.push(hr); }
    t += k.pauza; hr = 105 + (hr - 105) * Math.exp(-k.pauza / 45);
    return { ...k, hr: i => k.bez(i) ? null : H[i] };
  }));
}
/** Spočítaná jízda venku na CdA: okruh 1500 m s kopcem 4 m, části podle bloky [[pozice, kol], …], mezi nimi 120 s stání, 84 kg, Crr 0,004, převody 97,5 %, 12 °C.
    cda: (pozice, pořadí kola) => m². Vrátí { soubor(uprav, začátek, zápis jednou za tolik s), casti: [[začátek, konec] v s od začátku záznamu] }, uprav mění záznam před zápisem. */
function venku({ bloky, cda, watty = 220 }) {
  const L = 1500, m = 84, g = 9.80665, vyska = s => 250 + 2 * Math.sin(2 * Math.PI * s / L), rho = 101325 * (1 - 2.25577e-5 * 250) ** 5.25588 / (287.058 * 285.15), R = [], casti = [];
  let s = 0, v = 0, kolo = 0;
  const zapis = w => { const u = 2 * Math.PI * s / L, r = L / (2 * Math.PI); R.push({ w, v, alt: vyska(s), lat: 49 + r * Math.sin(u) / 110540, lon: 14 + r * Math.cos(u) / (111320 * Math.cos(49 * Math.PI / 180)), temp: 12 }); };
  const stuj = n => { v = 0; for (let i = 0; i < n; i++) zapis(0); };
  stuj(60);
  for (const [poz, n] of bloky) {
    const od = R.length; s = 0;
    while (s < n * L) {
      for (let i = 0; i < 20; i++) { v += (watty * 0.975 / Math.max(v, 1.5) - 0.5 * rho * cda(poz, kolo + Math.floor(s / L)) * v * v - 0.004 * m * g - m * g * (vyska(s + 0.5) - vyska(s - 0.5))) / m * 0.05; s += v * 0.05; }
      zapis(watty);
    }
    kolo += n;
    while (v > 1.5) { v -= 1.5; s += v; zapis(0); }
    casti.push([od, R.length]); stuj(120);
  }
  return { casti, soubor: (uprav = r => r, t, po) => { const Z = R.map((r, i) => uprav({ ...r }, i)), x = k => i => Z[i][k]; return fit([{ s: Z.length, po, w: x("w"), hr: () => 150, v: x("v"), alt: x("alt"), ...(Z[0].lat != null && { lat: x("lat"), lon: x("lon") }), ...(Z[0].temp != null && { temp: x("temp") }) }], t); } };
}

module.exports = {
  validBackup, fit, trenazer, venku,
  // soubory pro pole „Načíst zálohu“
  files: {
    valid: n => file("zaloha-platna.json", json(validBackup(n))),
    notJson: () => file("zaloha-neni-json.json", Buffer.from("tohle neni JSON {{{", "utf8")),
    notList: () => file("zaloha-neni-seznam.json", json({ pozice: validBackup(1) })),
    // záznamy bez povinných položek nebo se špatným typem
    badRecords: () => file("zaloha-vadne-zaznamy.json", json([{ name: "bez id" }, "text místo záznamu", { id: "mezera v id", rid: "x" }, 42])),
    // pokus propašovat do stránky cizí kód přes název a neznámé pole
    hostile: () => file("zaloha-skodliva.json", json([{
      id: "zly-1", rid: "zly-rid-1", name: '<img src=x id="vetrelec" onerror="window.__napadeno=1">',
      note: "<script>window.__napadeno=1</script>", cizi: "neznámé pole", side: { torso: "<b>text místo čísla</b>" }, merit: { priste: { zmena: "<img src=x onerror=window.__napadeno=1>", mm: "x" } }
    }])),
    tooBig: () => file("zaloha-moc-velka.json", Buffer.alloc(5e6 + 10, 0x20))
  }
};
