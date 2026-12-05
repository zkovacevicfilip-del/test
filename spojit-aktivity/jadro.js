// Jádro Spojovače aktivit: čtení GPX a TCX, převod dat ze Stravy, sloučení do jedné aktivity,
// souhrn (vzdálenost, časy, tempo) a zápis souboru TCX. Na stránku nesahá, dá se testovat samostatně.
(function (koren) {
  "use strict";

  // druhy aktivit Stravy (sport_type), u kterých se ukazuje tempo místo rychlosti
  const TEMPO = ["Run", "TrailRun", "VirtualRun", "Walk", "Hike"];
  const KOLO = ["Ride", "GravelRide", "MountainBikeRide", "EBikeRide", "EMountainBikeRide", "VirtualRide", "Velomobile", "Handcycle"];
  const BEH = ["Run", "TrailRun", "VirtualRun"];

  // vzdálenost dvou bodů po povrchu Země v metrech (haversine)
  function vzdalenost(a, b) {
    const R = 6371008.8, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  const cislo = v => (v === null || v === undefined || v === "" || !isFinite(+v)) ? null : +v;
  const maGps = p => p.lat !== null && p.lon !== null && p.lat !== undefined && p.lon !== undefined;

  // ---------- doplnění a souhrn jedné aktivity ----------
  // aktivita: { id, nazev, typ, zdroj, body: [{ t (ms), lat, lon, ele, dist, hr, cad, pwr, temp }], pohyb, stoupani }
  function dokonci(a) {
    const body = a.body.filter(p => isFinite(p.t)).sort((x, y) => x.t - y.t);
    if (body.length < 2) throw new Error("„" + a.nazev + "“ nemá záznam trasy ani času (ruční aktivita?).");
    // vzdálenost od startu: ze souboru, jinak z GPS
    if (body.some(p => p.dist === null || p.dist === undefined)) {
      let d = 0, pred = null;
      for (const p of body) {
        if (maGps(p)) { if (pred) d += vzdalenost(pred, p); pred = p; }
        p.dist = d;
      }
    }
    for (let i = 1; i < body.length; i++) if (body[i].dist < body[i - 1].dist) body[i].dist = body[i - 1].dist;
    a.body = body;
    a.start = body[0].t;
    a.konec = body[body.length - 1].t;
    a.vzdalenost = body[body.length - 1].dist - body[0].dist;
    a.celkem = (a.konec - a.start) / 1000;
    if (a.pohyb === null || a.pohyb === undefined) a.pohyb = spocitejPohyb(a);
    if (a.stoupani === null || a.stoupani === undefined) a.stoupani = spocitejStoupani(body);
    return a;
  }

  // čas v pohybu: úseky kratší než 30 s, ve kterých se jede nebo běží aspoň 0,5 m/s
  function spocitejPohyb(a) {
    const b = a.body, maVzdalenost = a.vzdalenost > 0;
    let s = 0;
    for (let i = 1; i < b.length; i++) {
      const dt = (b[i].t - b[i - 1].t) / 1000;
      if (dt <= 0 || dt > 30) continue;
      if (!maVzdalenost || (b[i].dist - b[i - 1].dist) / dt >= 0.5) s += dt;
    }
    return Math.round(s);
  }

  // stoupání z vyhlazené nadmořské výšky (klouzavý průměr 5 bodů), jen přibližně
  function spocitejStoupani(body) {
    const e = body.map(p => p.ele).filter(v => v !== null && v !== undefined);
    if (e.length < 2) return 0;
    let s = 0, pred = null;
    for (let i = 0; i < e.length; i++) {
      const okno = e.slice(Math.max(0, i - 2), i + 3), v = okno.reduce((x, y) => x + y, 0) / okno.length;
      if (pred !== null && v > pred) s += v - pred;
      pred = v;
    }
    return Math.round(s);
  }

  // ---------- čtení souborů ----------
  function xml(text) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("Soubor není platné XML.");
    return doc;
  }
  const prvni = (el, jmeno) => el.getElementsByTagNameNS("*", jmeno)[0] || null;
  function hodnota(el, jmena) {
    for (const j of jmena) { const x = prvni(el, j); if (x) { const v = cislo(x.textContent.trim()); if (v !== null) return v; } }
    return null;
  }

  function typZTextu(t) {
    t = String(t || "").toLowerCase();
    if (/run|běh|^9$/.test(t)) return "Run";
    if (/hik|^4$/.test(t)) return "Hike";
    if (/walk|chůze|^10$/.test(t)) return "Walk";
    if (/swim|^16$/.test(t)) return "Swim";
    if (/cycl|bik|ride|^1$/.test(t)) return "Ride";
    return null;
  }

  function ctiGpx(doc, jmenoSouboru) {
    const body = [];
    for (const el of doc.getElementsByTagNameNS("*", "trkpt")) {
      const cas = prvni(el, "time");
      body.push({
        t: cas ? Date.parse(cas.textContent.trim()) : NaN,
        lat: cislo(el.getAttribute("lat")), lon: cislo(el.getAttribute("lon")),
        ele: hodnota(el, ["ele"]), dist: hodnota(el, ["distance"]),
        hr: hodnota(el, ["hr", "heartrate"]), cad: hodnota(el, ["cad", "cadence"]),
        pwr: hodnota(el, ["power", "watts"]), temp: hodnota(el, ["atemp", "temp"])
      });
    }
    if (!body.length) throw new Error("V souboru " + jmenoSouboru + " není žádná trasa.");
    if (body.some(p => !isFinite(p.t))) throw new Error("Soubor " + jmenoSouboru + " nemá u bodů čas, takže ho nejde spojit.");
    const trk = prvni(doc, "trk"), jm = trk && prvni(trk, "name"), typ = trk && prvni(trk, "type");
    return { nazev: jm ? jm.textContent.trim() : jmenoSouboru, typ: typZTextu(typ && typ.textContent), body };
  }

  function ctiTcx(doc, jmenoSouboru) {
    const body = [];
    for (const el of doc.getElementsByTagNameNS("*", "Trackpoint")) {
      const cas = prvni(el, "Time"), tep = prvni(el, "HeartRateBpm");
      body.push({
        t: cas ? Date.parse(cas.textContent.trim()) : NaN,
        lat: hodnota(el, ["LatitudeDegrees"]), lon: hodnota(el, ["LongitudeDegrees"]),
        ele: hodnota(el, ["AltitudeMeters"]), dist: hodnota(el, ["DistanceMeters"]),
        hr: tep ? hodnota(tep, ["Value"]) : null, cad: hodnota(el, ["Cadence", "RunCadence"]),
        pwr: hodnota(el, ["Watts"]), temp: null
      });
    }
    if (!body.length) throw new Error("V souboru " + jmenoSouboru + " není žádný záznam.");
    if (body.some(p => !isFinite(p.t))) throw new Error("Soubor " + jmenoSouboru + " nemá u bodů čas, takže ho nejde spojit.");
    // DistanceMeters je v TCX nepovinné: když u některých bodů chybí, dopočítá se celá vzdálenost z GPS
    if (body.some(p => p.dist === null)) body.forEach(p => { p.dist = null; });
    const akt = prvni(doc, "Activity"), sport = akt ? akt.getAttribute("Sport") : "";
    const pozn = akt && Array.from(akt.children).find(c => c.localName === "Notes");
    return { nazev: pozn ? pozn.textContent.trim() : jmenoSouboru, typ: sport === "Running" ? "Run" : sport === "Biking" ? "Ride" : typZTextu(sport), body };
  }

  // text souboru → aktivita (GPX nebo TCX, třeba ze Stravy přes Exportovat GPX)
  function nactiSoubor(text, jmenoSouboru) {
    if (/\.fit$/i.test(jmenoSouboru)) throw new Error("Soubor FIT zatím neumím. Ve Stravě na webu dej u aktivity ⋯ → Exportovat GPX.");
    const doc = xml(text), koren = doc.documentElement.localName;
    let a;
    if (koren === "gpx") a = ctiGpx(doc, jmenoSouboru);
    else if (koren === "TrainingCenterDatabase") a = ctiTcx(doc, jmenoSouboru);
    else throw new Error("Soubor " + jmenoSouboru + " není GPX ani TCX.");
    return dokonci({ id: null, nazev: a.nazev, typ: a.typ || "Run", zdroj: "soubor", body: a.body, pohyb: null, stoupani: null });
  }

  // aktivita ze Stravy: souhrn z /athlete/activities + proudy dat z /activities/{id}/streams
  function zeStravy(souhrn, proudy) {
    let p = proudy;
    if (Array.isArray(p)) { p = {}; proudy.forEach(s => { p[s.type] = s; }); }
    const data = k => (p[k] && Array.isArray(p[k].data)) ? p[k].data : null;
    const cas = data("time");
    if (!cas || cas.length < 2) throw new Error("„" + souhrn.name + "“ nemá záznam trasy ani času (ruční aktivita?).");
    const start = Date.parse(souhrn.start_date), ll = data("latlng"), d = data("distance"), alt = data("altitude"),
      hr = data("heartrate"), cad = data("cadence"), w = data("watts"), tmp = data("temp");
    const v = (pole, i) => pole ? cislo(pole[i]) : null;
    const body = cas.map((s, i) => ({
      t: start + s * 1000,
      lat: ll && ll[i] ? cislo(ll[i][0]) : null, lon: ll && ll[i] ? cislo(ll[i][1]) : null,
      ele: v(alt, i), dist: v(d, i), hr: v(hr, i), cad: v(cad, i), pwr: v(w, i), temp: v(tmp, i)
    }));
    if (d && body.some(b => b.dist === null)) body.forEach(b => { b.dist = null; });
    return dokonci({
      id: souhrn.id, nazev: souhrn.name, typ: souhrn.sport_type || souhrn.type || "Run", zdroj: "strava", body,
      pohyb: cislo(souhrn.moving_time), stoupani: cislo(souhrn.total_elevation_gain)
    });
  }

  // ---------- sloučení ----------
  // aktivity se seřadí podle startu. Časy zůstanou skutečné (mezera mezi aktivitami je jako pauza),
  // nebo se s volbou bezPrestavek další aktivita posune těsně za konec předchozí.
  function spoj(aktivity, volby) {
    volby = volby || {};
    if (aktivity.length < 2) throw new Error("Vyber aspoň 2 aktivity.");
    const serazene = aktivity.slice().sort((x, y) => x.start - y.start);
    const body = [], kola = [];
    let posunVzdalenosti = 0, predKonec = null, predNazev = "";
    serazene.forEach((a, k) => {
      let posun = 0;
      if (predKonec !== null) {
        if (volby.bezPrestavek) posun = predKonec + 1000 - a.start;
        else if (a.start <= predKonec) throw new Error("Aktivity „" + predNazev + "“ a „" + a.nazev + "“ se časově překrývají. Zapni Odstranit přestávky, nebo jednu z nich odeber.");
      }
      const d0 = a.body[0].dist;
      for (const p of a.body) body.push(Object.assign({}, p, { t: p.t + posun, dist: posunVzdalenosti + p.dist - d0, kolo: k }));
      kola.push({ nazev: a.nazev, start: a.start + posun, konec: a.konec + posun, cas: a.celkem, vzdalenost: a.vzdalenost, pohyb: a.pohyb, typ: a.typ });
      posunVzdalenosti += a.vzdalenost;
      predKonec = a.konec + posun;
      predNazev = a.nazev;
    });
    return { aktivity: serazene, body, kola, souhrn: souhrn(serazene, body) };
  }

  function souhrn(aktivity, body) {
    const vzd = aktivity.reduce((s, a) => s + a.vzdalenost, 0);
    const pohyb = aktivity.reduce((s, a) => s + a.pohyb, 0);
    let vahy = 0, soucet = 0, maxTep = null;
    for (let i = 0; i < body.length; i++) {
      const p = body[i];
      if (p.hr === null || p.hr === undefined) continue;
      maxTep = maxTep === null ? p.hr : Math.max(maxTep, p.hr);
      const dalsi = body[i + 1];
      if (dalsi && dalsi.kolo === p.kolo) { const w = Math.min(dalsi.t - p.t, 30000) / 1000; vahy += w; soucet += w * p.hr; }
    }
    return {
      vzdalenost: vzd,
      pohyb,
      celkem: (body[body.length - 1].t - body[0].t) / 1000,
      stoupani: aktivity.reduce((s, a) => s + (a.stoupani || 0), 0),
      tempo: vzd > 0 ? pohyb / (vzd / 1000) : null,
      rychlost: pohyb > 0 ? vzd / pohyb * 3.6 : null,
      tep: vahy > 0 ? Math.round(soucet / vahy) : null,
      maxTep
    };
  }

  // ---------- zápis TCX ----------
  const casIso = t => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const zaokr = (v, n) => String(+v.toFixed(n));

  function sportTcx(typ) { return BEH.includes(typ) ? "Running" : KOLO.includes(typ) ? "Biking" : "Other"; }

  function tcx(spojeno, volby) {
    volby = volby || {};
    const typ = volby.typ || spojeno.aktivity[0].typ, sport = sportTcx(typ), beh = sport === "Running";
    const b = spojeno.body, vyska = b.some(p => p.ele !== null && p.ele !== undefined);
    const o = [];
    o.push('<?xml version="1.0" encoding="UTF-8"?>');
    o.push('<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">');
    o.push('<Activities><Activity Sport="' + sport + '"><Id>' + casIso(b[0].t) + '</Id>');
    spojeno.kola.forEach((kolo, k) => {
      o.push('<Lap StartTime="' + casIso(kolo.start) + '"><TotalTimeSeconds>' + Math.round(kolo.cas) + '</TotalTimeSeconds><DistanceMeters>' + zaokr(kolo.vzdalenost, 1) +
        '</DistanceMeters><Calories>0</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>');
      for (const p of b) {
        if (p.kolo !== k) continue;
        let s = '<Trackpoint><Time>' + casIso(p.t) + '</Time>';
        if (maGps(p)) s += '<Position><LatitudeDegrees>' + zaokr(p.lat, 7) + '</LatitudeDegrees><LongitudeDegrees>' + zaokr(p.lon, 7) + '</LongitudeDegrees></Position>';
        if (p.ele !== null && p.ele !== undefined) s += '<AltitudeMeters>' + zaokr(p.ele, 1) + '</AltitudeMeters>';
        s += '<DistanceMeters>' + zaokr(p.dist, 1) + '</DistanceMeters>';
        if (p.hr !== null && p.hr !== undefined) s += '<HeartRateBpm><Value>' + Math.round(p.hr) + '</Value></HeartRateBpm>';
        if (!beh && p.cad !== null && p.cad !== undefined) s += '<Cadence>' + Math.min(254, Math.round(p.cad)) + '</Cadence>';
        const kad = beh && p.cad !== null && p.cad !== undefined, w = p.pwr !== null && p.pwr !== undefined;
        if (kad || w) s += '<Extensions><ns3:TPX>' + (kad ? '<ns3:RunCadence>' + Math.round(p.cad) + '</ns3:RunCadence>' : '') + (w ? '<ns3:Watts>' + Math.round(p.pwr) + '</ns3:Watts>' : '') + '</ns3:TPX></Extensions>';
        o.push(s + '</Trackpoint>');
      }
      o.push('</Track></Lap>');
    });
    if (volby.nazev) o.push('<Notes>' + esc(volby.nazev) + '</Notes>');
    // „with barometer“ v názvu zařízení: Strava převezme výšky ze souboru (už opravené Stravou) a nepočítá je znovu
    o.push('<Creator xsi:type="Device_t"><Name>Spojovac aktivit' + (vyska ? ' with barometer' : '') + '</Name><UnitId>0</UnitId><ProductID>0</ProductID><Version><VersionMajor>1</VersionMajor><VersionMinor>0</VersionMinor><BuildMajor>0</BuildMajor><BuildMinor>0</BuildMinor></Version></Creator>');
    o.push('</Activity></Activities></TrainingCenterDatabase>');
    return o.join("\n");
  }

  // ---------- formátování čísel česky ----------
  function cas(s) {
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, dv = n => String(n).padStart(2, "0");
    return h ? h + ":" + dv(m) + ":" + dv(x) : m + ":" + dv(x);
  }
  const km = m => (m / 1000).toFixed(2).replace(".", ",") + " km";
  const tempo = s => s === null ? "–" : cas(s) + " /km";
  const rychlost = v => v === null ? "–" : v.toFixed(1).replace(".", ",") + " km/h";
  const ukazujeTempo = typ => TEMPO.includes(typ);

  const Jadro = { vzdalenost, nactiSoubor, zeStravy, spoj, tcx, sportTcx, cas, km, tempo, rychlost, ukazujeTempo, casIso };
  koren.Jadro = Jadro;
  if (typeof module !== "undefined" && module.exports) module.exports = Jadro;
})(typeof window !== "undefined" ? window : globalThis);
