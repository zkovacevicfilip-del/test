// CdA z jízdy metodou virtuální výšky (virtual elevation), bez DOM. Používá ho aero.js (CdA z jízdy) a CdA v nové aplikaci
// (nova/cda/app.js). recs jsou záznamy z fit.js, kolo = { recs, label: pozice }.
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
// Rozdělí kolo na souvislé úseky a spočítá kumulované členy virtuální výšky.
// Směr jízdy (0° = sever, 90° = východ) z GPS, vyhlazený přes ±2 záznamy
function lapHeadings(recs) {
  const out = new Array(recs.length).fill(null); let last = null;
  for (let i = 0; i < recs.length; i++) {
    const a = recs[Math.max(0, i - 2)], b = recs[Math.min(recs.length - 1, i + 2)];
    if (a.lat != null && b.lat != null && a.lon != null && b.lon != null) {
      const dy = (b.lat - a.lat) * 110540, dx = (b.lon - a.lon) * 111320 * Math.cos(a.lat * Math.PI / 180);
      if (Math.hypot(dx, dy) > 2) last = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    }
    out[i] = last;
  }
  return out;
}
function buildSegs(laps, eff, m, rho, wind) {
  const segs = []; segs.noGps = 0;
  laps.forEach(l => {
    let cur = null;
    const hd = wind ? lapHeadings(l.recs) : null;
    // rychlost vůči vzduchu: rychlost jízdy + složka větru proti směru jízdy
    const va = (i, v) => { if (!wind) return v; if (hd[i] == null) { segs.noGps++; return v; } return v + wind.w * Math.cos((wind.from - hd[i]) * Math.PI / 180); };
    for (let i = 0; i < l.recs.length; i++) {
      const r = l.recs[i], ok = r.spd != null && r.pwr != null && r.alt != null;
      const prev = i ? l.recs[i - 1] : null, dt = prev ? r.t - prev.t : 0;
      if (!ok || !prev || dt <= 0 || dt > 3 || prev.spd == null || prev.pwr == null || prev.alt == null) {
        if (cur && cur.h.length > 5) segs.push(cur);
        cur = ok ? { lap: l, X0: [0], X1: [0], X2: [0], h: [r.alt], t: [r.t] } : null; continue;
      }
      const v0 = prev.spd, v1 = r.spd, vm = (v0 + v1) / 2, d = vm * dt;
      const k = cur.h.length - 1;
      cur.X0.push(cur.X0[k] + r.pwr * eff * dt / (m * 9.80665) - (v1 * v1 - v0 * v0) / (2 * 9.80665));
      cur.X1.push(cur.X1[k] + d);
      const a0 = va(i - 1, v0), a1 = va(i, v1);
      cur.X2.push(cur.X2[k] + rho * (a0 * Math.abs(a0) + a1 * Math.abs(a1)) / 2 * d / (2 * m * 9.80665));
      cur.h.push(r.alt); cur.t.push(r.t);
    }
    if (cur && cur.h.length > 5) segs.push(cur);
  });
  return segs;
}
// Nejmenší čtverce: h = c_seg + X0 − Crr·X1 − CdA_pozice·X2
function fitVE(segs, labels, crrFixed) {
  const nS = segs.length, nL = labels.length, fitCrr = crrFixed == null, p = nS + (fitCrr ? 1 : 0) + nL;
  const A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  const iCrr = nS, iL = nS + (fitCrr ? 1 : 0);
  segs.forEach((s, si) => {
    const li = labels.indexOf(s.lap.label);
    for (let k = 0; k < s.h.length; k++) {
      const row = new Map(); row.set(si, 1); if (fitCrr) row.set(iCrr, -s.X1[k]); row.set(iL + li, -s.X2[k]);
      const y = s.h[k] - s.X0[k] + (fitCrr ? 0 : crrFixed * s.X1[k]);
      for (const [i, vi] of row) { b[i] += vi * y; for (const [j, vj] of row) A[i][j] += vi * vj; }
    }
  });
  const x = solve(A, b); if (!x) return null;
  const crr = fitCrr ? x[iCrr] : crrFixed, cda = labels.map((_, i) => x[iL + i]);
  let rss = 0, n = 0;
  const series = segs.map((s, si) => {
    const li = labels.indexOf(s.lap.label);
    return s.h.map((h, k) => { const ve = x[si] + s.X0[k] - crr * s.X1[k] - cda[li] * s.X2[k]; rss += (ve - h) * (ve - h); n++; return { t: s.t[k], h, ve }; });
  });
  return { crr, cda, rmse: Math.sqrt(rss / Math.max(1, n)), series, n };
}
