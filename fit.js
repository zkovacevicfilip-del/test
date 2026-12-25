// Čtení záznamu jízdy .fit z cyklopočítače nebo trenažéru, bez DOM. Používá ho aero.js (výkon v pozici, CdA z jízdy) a test výkonu
// v nové aplikaci (nova/vykon/app.js). Soubor zůstává v telefonu.

function parseFIT(buf) {
  const dv = new DataView(buf);
  if (buf.byteLength < 14) throw new Error("Soubor je příliš krátký.");
  const hs = dv.getUint8(0), dataSize = dv.getUint32(4, true);
  const sig = String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11));
  if (sig !== ".FIT") throw new Error("Tohle není .fit soubor.");
  const end = Math.min(hs + dataSize, buf.byteLength);
  const defs = {}, records = [], laps = [];
  let p = hs, lastTs = 0;
  const rd = (base, size, off, le) => {
    const t = base & 0x1f;
    switch (t) {
      case 0: case 2: case 10: case 13: { const v = dv.getUint8(off); return (t === 10 ? v === 0 : v === 0xff) ? null : v; }
      case 1: { const v = dv.getInt8(off); return v === 0x7f ? null : v; }
      case 3: { if (size < 2) return null; const v = dv.getInt16(off, le); return v === 0x7fff ? null : v; }
      case 4: case 11: { if (size < 2) return null; const v = dv.getUint16(off, le); return (t === 11 ? v === 0 : v === 0xffff) ? null : v; }
      case 5: { if (size < 4) return null; const v = dv.getInt32(off, le); return v === 0x7fffffff ? null : v; }
      case 6: case 12: { if (size < 4) return null; const v = dv.getUint32(off, le); return (t === 12 ? v === 0 : v === 0xffffffff) ? null : v; }
      case 8: { if (size < 4) return null; const v = dv.getFloat32(off, le); return isFinite(v) ? v : null; }
      case 9: { if (size < 8) return null; const v = dv.getFloat64(off, le); return isFinite(v) ? v : null; }
      default: return null;
    }
  };
  const readData = (def, tsOverride) => {
    const vals = {};
    for (const f of def.fields) { if (p + f.size > buf.byteLength) throw new Error("Poškozený soubor."); vals[f.num] = rd(f.base, f.size, p, def.le); p += f.size; }
    for (const s of def.dev) p += s;
    if (vals[253] != null) lastTs = vals[253];
    else if (tsOverride != null) vals[253] = tsOverride;
    if (def.g === 20) {
      const sp = vals[73] != null ? vals[73] / 1000 : (vals[6] != null ? vals[6] / 1000 : null);
      const al = vals[78] != null ? vals[78] / 5 - 500 : (vals[2] != null ? vals[2] / 5 - 500 : null);
      const SC = 180 / 2147483648;
      records.push({ t: vals[253], lat: vals[0] != null ? vals[0] * SC : null, lon: vals[1] != null ? vals[1] * SC : null, alt: al, hr: vals[3], cad: vals[4], dist: vals[5] != null ? vals[5] / 100 : null, spd: sp, pwr: vals[7], temp: vals[13] });
    } else if (def.g === 19) {
      laps.push({ start: vals[2], end: vals[253], elapsed: vals[7] != null ? vals[7] / 1000 : null });
    }
  };
  try { while (p < end) {
    const h = dv.getUint8(p++);
    if (h & 0x80) {
      const lt = (h >> 5) & 3, off = h & 0x1f; const def = defs[lt]; if (!def) throw new Error("Poškozený soubor (chybí definice).");
      let ts = (lastTs & ~0x1f) + off; if (off < (lastTs & 0x1f)) ts += 0x20; lastTs = ts;
      readData(def, ts);
    } else if (h & 0x40) {
      const lt = h & 0x0f, hasDev = h & 0x20; p++;
      const le = dv.getUint8(p++) === 0; const g = dv.getUint16(p, le); p += 2;
      const n = dv.getUint8(p++); const fields = [];
      for (let i = 0; i < n; i++) { fields.push({ num: dv.getUint8(p), size: dv.getUint8(p + 1), base: dv.getUint8(p + 2) }); p += 3; }
      const dev = [];
      if (hasDev) { const nd = dv.getUint8(p++); for (let i = 0; i < nd; i++) { dev.push(dv.getUint8(p + 1)); p += 3; } }
      defs[lt] = { g, le, fields, dev };
    } else {
      const def = defs[h & 0x0f]; if (!def) throw new Error("Poškozený soubor (chybí definice).");
      readData(def, null);
    }
  } } catch (e) { throw e instanceof RangeError ? new Error("Poškozený soubor.") : e; }
  // Podvržený soubor by jinak zaplnil paměť nebo stránku zasekl: tisíc kol ani milion sekund žádná jízda nemá
  if (laps.length > 1000 || records.length > 1e6) throw new Error("Tolik kol nebo záznamů jízda nemá.");
  const rec = records.filter(r => r.t != null).sort((a, b) => a.t - b.t);
  let lp = laps.filter(l => l.end != null).map(l => ({ start: l.start != null ? l.start : (l.elapsed != null ? l.end - Math.round(l.elapsed) : null), end: l.end })).filter(l => l.start != null && l.end > l.start).sort((a, b) => a.start - b.start);
  return { records: rec, laps: lp };
}
const avgOf = (recs, k) => { let s = 0, n = 0; for (const r of recs) if (r[k] != null) { s += r[k]; n++; } return n ? s / n : null; };
async function readFitFile(f) {
  if (f.size > 50e6) throw new Error("Soubor je větší než 50 MB, takový záznam z jízdy to nebude.");
  const buf = await f.arrayBuffer(); return parseFIT(buf);
}
// np = normovaný výkon (z 30s průměrů, ukáže nástupy), cele = podíl kola se zaznamenaným tepem i watty, stred = čas středu kola
function pwZaznam(R, dur) {
  let s = 0, q = 0, n = 0, c = 0;
  R.forEach((r, i) => {
    s += r.pwr || 0; if (i > 29) s -= R[i - 30].pwr || 0; if (i > 28) { q += Math.pow(s / 30, 4); n++; }
    const dt = i ? r.t - R[i - 1].t : 1; if (r.pwr != null && r.hr != null && dt <= 5) c += dt;
  });
  return { np: n ? Math.pow(q / n, 0.25) : null, cele: c / dur, stred: (R[0].t + R[R.length - 1].t) / 2 };
}
