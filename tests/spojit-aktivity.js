// Test Spojovače aktivit (spojit-aktivity/). Spuštění: součást npm test.
// Na internet se nepřipojuje: Strava i mapové dlaždice se nahrazují odpověďmi z testu (page.route).
// Trasy jsou vymyšlené (smyčky vypočtené v testu), žádná skutečná data.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const SHOTS = process.env.SNIMKY || ""; // složka pro snímky obrazovky (nepovinné)
const SKUTECNE_DLAZDICE = process.env.DLAZDICE === "1"; // jen pro snímky: skutečná mapa z OpenStreetMap
let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; console.log("✓ " + label); }
  else { failed++; console.log("✗ " + label + (detail !== undefined ? " → " + detail : "")); }
}
const blizko = (a, b, tol) => Math.abs(a - b) <= tol;

function startServer() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png" };
  const server = http.createServer((req, res) => {
    let f = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
    if (req.url.split("?")[0].endsWith("/")) f = path.join(f, "index.html"); // jako GitHub Pages
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------- vymyšlené trasy ----------
// smyčka kolem středu, n bodů po krocích dt sekund, poloměr r metrů
function smycka(stred, n, dt, r, startMs, tepZaklad) {
  const body = [];
  for (let i = 0; i < n; i++) {
    const u = 2 * Math.PI * i / (n - 1);
    body.push({
      t: startMs + i * dt * 1000,
      lat: stred[0] + (r * Math.sin(u)) / 111320,
      lon: stred[1] + (r * (1 - Math.cos(u))) / (111320 * Math.cos(stred[0] * Math.PI / 180)),
      ele: 250 + 10 * Math.sin(u * 2), hr: tepZaklad + (i % 7), cad: 84 + (i % 3), pwr: 240 + (i % 5)
    });
  }
  return body;
}
// nezávislý výpočet vzdálenosti (haversine) pro kontrolu
function delka(body) {
  let d = 0;
  for (let i = 1; i < body.length; i++) {
    const a = body[i - 1], b = body[i], r = Math.PI / 180;
    const s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
    d += 2 * 6371008.8 * Math.asin(Math.sqrt(s));
  }
  return d;
}
const iso = t => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
function gpx(nazev, body) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx creator="StravaGPX" version="1.1" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">' +
    "<metadata><time>" + iso(body[0].t) + "</time></metadata><trk><name>" + nazev + "</name><type>running</type><trkseg>" +
    body.map(p => '<trkpt lat="' + p.lat.toFixed(7) + '" lon="' + p.lon.toFixed(7) + '"><ele>' + p.ele.toFixed(1) + "</ele><time>" + iso(p.t) +
      "</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>" + p.hr + "</gpxtpx:hr><gpxtpx:cad>" + p.cad + "</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>").join("") +
    "</trkseg></trk></gpx>";
}
function tcxSoubor(body) {
  let d = 0;
  return '<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Activities><Activity Sport="Running"><Id>' + iso(body[0].t) + "</Id><Lap><Track>" +
    body.map((p, i) => { if (i) d += delka([body[i - 1], p]); return "<Trackpoint><Time>" + iso(p.t) + "</Time><Position><LatitudeDegrees>" + p.lat.toFixed(7) + "</LatitudeDegrees><LongitudeDegrees>" + p.lon.toFixed(7) +
      "</LongitudeDegrees></Position><AltitudeMeters>" + p.ele.toFixed(1) + "</AltitudeMeters><DistanceMeters>" + d.toFixed(2) + "</DistanceMeters><HeartRateBpm><Value>" + p.hr +
      "</Value></HeartRateBpm><Extensions><ns3:TPX><ns3:RunCadence>" + p.cad + "</ns3:RunCadence><ns3:Watts>" + p.pwr + "</ns3:Watts></ns3:TPX></Extensions></Trackpoint>"; }).join("") +
    "</Track></Lap><Notes>Odpolední běh</Notes></Activity></Activities></TrainingCenterDatabase>";
}

// rozbor výsledného TCX v Node (bez kódu aplikace)
function rozborTcx(text) {
  const laps = [...text.matchAll(/<Lap StartTime="([^"]+)"><TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds><DistanceMeters>([\d.]+)<\/DistanceMeters>/g)].map(m => ({ start: Date.parse(m[1]), cas: +m[2], vzd: +m[3] }));
  const tp = [...text.matchAll(/<Trackpoint>(.*?)<\/Trackpoint>/g)].map(m => {
    const v = re => { const x = re.exec(m[1]); return x ? x[1] : null; };
    return { t: Date.parse(v(/<Time>([^<]+)/)), dist: +v(/<DistanceMeters>([^<]+)/), hr: v(/<Value>(\d+)/), w: v(/<ns3:Watts>(\d+)/), kad: v(/<ns3:RunCadence>(\d+)/), lat: v(/<LatitudeDegrees>([^<]+)/) };
  });
  return { laps, tp, sport: (/Activity Sport="(\w+)"/.exec(text) || [])[1], creator: (/<Creator[^>]*><Name>([^<]+)/.exec(text) || [])[1], platne: /^<\?xml/.test(text) && /<\/TrainingCenterDatabase>$/.test(text) };
}

// ---------- vymyšlená Strava ----------
function strava(stavy) {
  const T0 = Date.parse("2026-12-01T07:00:00Z");
  const A = smycka([50.08, 14.42], 301, 2, 400, T0, 140), B = smycka([50.081, 14.43], 241, 2, 300, T0 + 45 * 60000, 150);
  const aktivity = [
    { id: 1003, name: "Ruční zápis", sport_type: "Run", type: "Run", start_date: "2026-12-01T12:00:00Z", distance: 5000, moving_time: 1500, elapsed_time: 1500, total_elevation_gain: 0, manual: true },
    { id: 1002, name: "Druhá část", sport_type: "Run", type: "Run", start_date: iso(B[0].t), distance: delka(B), moving_time: 470, elapsed_time: 480, total_elevation_gain: 12, manual: false },
    { id: 1001, name: "Ranní běh", sport_type: "Run", type: "Run", start_date: iso(A[0].t), distance: delka(A), moving_time: 590, elapsed_time: 600, total_elevation_gain: 18, manual: false }
  ];
  const proudy = body => {
    let d = 0;
    return {
      time: { data: body.map(p => (p.t - body[0].t) / 1000) }, latlng: { data: body.map(p => [p.lat, p.lon]) },
      distance: { data: body.map((p, i) => (d += i ? delka([body[i - 1], p]) : 0)) }, altitude: { data: body.map(p => p.ele) },
      heartrate: { data: body.map(p => p.hr) }, cadence: { data: body.map(p => p.cad) }
    };
  };
  return { A, B, aktivity, proudy: { 1001: proudy(A), 1002: proudy(B) } };
}

(async () => {
  const server = await startServer(), base = "http://127.0.0.1:" + server.address().port + "/", stranka = base + "spojit-aktivity/";
  const browser = await chromium.launch();
  const pruhledna = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+7dfwAJbAPx6V4ZrwAAAABJRU5ErkJggg==", "base64");
  async function novaStranka(sirka) {
    const ctx = await browser.newContext({ viewport: { width: sirka, height: 900 }, acceptDownloads: true, locale: "cs-CZ", timezoneId: "Europe/Prague", deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await ctx.newPage(), chyby = [];
    page.on("pageerror", e => chyby.push(e.message));
    page.on("console", m => { if (m.type() === "error") chyby.push(m.text()); });
    if (!SKUTECNE_DLAZDICE) await page.route("https://tile.openstreetmap.org/**", r => r.fulfill({ status: 200, contentType: "image/png", body: pruhledna }));
    await page.addInitScript(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", e => window.__csp.push(e.violatedDirective + " " + e.blockedURI)); });
    return { ctx, page, chyby };
  }
  try {
    // ===== 1) soubory GPX a TCX, bez Stravy =====
    {
      const { ctx, page, chyby } = await novaStranka(412);
      await page.goto(stranka);
      ok("stránka se načte, ukáže nastavení Stravy a tlačítko Spojit čeká na výběr", (await page.title()) === "Spojovač aktivit" && await page.isVisible("#clientId") && await page.isDisabled("#spojit") && await page.isHidden("#aktivityKarta"));
      ok("návod ukazuje doménu pro Authorization Callback Domain", (await page.textContent("#domena")) === "127.0.0.1" && (await page.textContent("#webAdresa")) === stranka);

      const T0 = Date.parse("2026-12-05T08:00:00Z");
      const A = smycka([50.1, 14.4], 361, 5, 500, T0, 135);           // 30 min
      const B = smycka([50.1, 14.41], 241, 5, 350, T0 + 50 * 60000, 155); // start o 20 min později po konci A, 20 min
      const dA = delka(A), dB = delka(B);
      await page.setInputFiles("#soubory", [
        { name: "beh-2.tcx", mimeType: "application/xml", buffer: Buffer.from(tcxSoubor(B)) },
        { name: "beh-1.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx("Ranní &amp; běh", A)) }
      ]);
      await page.waitForSelector("#seznamSouboru .akt >> nth=1");
      ok("oba soubory jsou v seznamu a zaškrtnuté", (await page.$$eval("#seznamSouboru .akt input", l => l.map(x => x.checked))).join() === "true,true");
      ok("tlačítko Spojit ukazuje počet", (await page.textContent("#spojit")) === "Spojit vybrané (2)" && !(await page.isDisabled("#spojit")));

      await page.click("#spojit");
      await page.waitForSelector("#vysledek:not(.hidden)");
      await page.waitForTimeout(300);
      const dl = await page.$$eval("#dlazdice div", l => Object.fromEntries(l.map(x => [x.querySelector("span").textContent, x.querySelector("b").textContent])));
      const km = m => (m / 1000).toFixed(2).replace(".", ",") + " km";
      ok("celková vzdálenost = součet obou tras (nezávislý výpočet)", dl["Vzdálenost"] === km(dA + dB), dl["Vzdálenost"] + " vs " + km(dA + dB));
      ok("celkový čas zahrne přestávku: 8:00 až 9:10", dl["Celkový čas"] === "1:10:00", dl["Celkový čas"]);
      ok("čas pohybu = jen čas obou aktivit (30 + 20 min)", dl["Čas pohybu"] === "50:00", dl["Čas pohybu"]);
      const tempo = 3000 / ((dA + dB) / 1000), tempoText = Math.floor(Math.round(tempo) / 60) + ":" + String(Math.round(tempo) % 60).padStart(2, "0") + " /km";
      ok("tempo = čas pohybu / vzdálenost", dl["Tempo"] === tempoText, dl["Tempo"] + " vs " + tempoText);
      ok("tep průměr a max", /^1\d\d \/ 161$/.test(dl["Tep průměr / max"] || ""), dl["Tep průměr / max"]);
      ok("tabulka: 2 aktivity seřazené podle času a řádek Celkem", (await page.$$eval("#tabulka tr", l => l.map(r => { const s = r.cells[0].querySelector("span"); return s ? s.childNodes[1].textContent : r.cells[0].textContent; }))).join("|") === "Aktivita|Ranní & běh|Odpolední běh|Celkem");
      ok("mapa: dvě trasy a značky startu a cíle", (await page.$$eval("#mapa .leaflet-overlay-pane path", l => l.length)) === 4);
      ok("název a druh převzaté z první aktivity", (await page.inputValue("#nazev")) === "Ranní & běh" && (await page.inputValue("#druh")) === "Run");
      ok("bez Stravy je místo nahrání návod na ruční nahrání", await page.isHidden("#nahrat") && await page.isVisible("#rucne"));

      // stažený soubor TCX
      const [stazeni] = await Promise.all([page.waitForEvent("download"), page.click("#stahnout")]);
      const text = fs.readFileSync(await stazeni.path(), "utf8"), t = rozborTcx(text);
      ok("soubor TCX se jmenuje podle data", stazeni.suggestedFilename() === "spojena-aktivita-2026-12-05.tcx", stazeni.suggestedFilename());
      ok("TCX: celý, Sport Running, 2 kola (laps)", t.platne && t.sport === "Running" && t.laps.length === 2);
      ok("TCX: všechny body obou aktivit", t.tp.length === A.length + B.length, t.tp.length);
      ok("TCX: časy jdou stále dopředu", t.tp.every((p, i) => !i || p.t > t.tp[i - 1].t));
      ok("TCX: vzdálenost navazuje (nepřičte skok mezi trasami)", t.tp.every((p, i) => !i || p.dist >= t.tp[i - 1].dist) && blizko(t.tp[t.tp.length - 1].dist, dA + dB, 1), t.tp[t.tp.length - 1].dist);
      ok("TCX: tep, kadence a watty zůstanou", t.tp.every(p => p.hr) && t.tp.every(p => p.kad) && t.tp.slice(A.length).every(p => p.w));
      ok("TCX: název s & je správně zapsaný a výšky platí jako barometrické", text.includes("<Notes>Ranní &amp; běh</Notes>") && t.creator === "Spojovac aktivit with barometer");
      ok("TCX: kolo 2 začíná skutečným časem druhé aktivity", t.laps[1].start === B[0].t);
      // soubor musí jít načíst zpátky
      const znovu = await page.evaluate(x => { const a = Jadro.nactiSoubor(x, "zpet.tcx"); return { n: a.body.length, d: a.vzdalenost }; }, text);
      ok("stažený TCX jde znovu načíst se stejnou vzdáleností", znovu.n === A.length + B.length && blizko(znovu.d, dA + dB, 1));

      // volba Odstranit přestávky
      await page.check("#bezPrestavek");
      await page.waitForFunction(() => [...document.querySelectorAll("#dlazdice div")].some(d => d.textContent.includes("Celkový čas50:01")));
      const [st2] = await Promise.all([page.waitForEvent("download"), page.click("#stahnout")]);
      const t2 = rozborTcx(fs.readFileSync(await st2.path(), "utf8"));
      ok("bez přestávek: celkový čas 50:01, druhá aktivita začíná 1 s po konci první", t2.laps[1].start === A[A.length - 1].t + 1000 && t2.tp.every((p, i) => !i || p.t > t2.tp[i - 1].t));

      // druh Kolo: rychlost místo tempa a Sport Biking
      await page.selectOption("#druh", "Ride");
      ok("u kola se ukáže rychlost v km/h", (await page.textContent("#dlazdice")).includes("km/h"));
      const [st3] = await Promise.all([page.waitForEvent("download"), page.click("#stahnout")]);
      const tx3 = fs.readFileSync(await st3.path(), "utf8");
      ok("TCX pro kolo: Sport Biking a kadence jako Cadence", rozborTcx(tx3).sport === "Biking" && /<Cadence>8\d<\/Cadence>/.test(tx3) && !tx3.includes("RunCadence"));

      // chybové stavy jádra
      const chybyJadra = await page.evaluate(() => {
        const zkus = f => { try { f(); return ""; } catch (e) { return e.message; } };
        const bod = (t, lat) => ({ t, lat, lon: 14, ele: null, dist: null, hr: null, cad: null, pwr: null, temp: null });
        const xa = Jadro.nactiSoubor('<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="50" lon="14"><time>2026-01-01T10:00:00Z</time></trkpt><trkpt lat="50.01" lon="14"><time>2026-01-01T10:10:00Z</time></trkpt></trkseg></trk></gpx>', "a.gpx");
        const xb = Jadro.nactiSoubor('<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="50" lon="14"><time>2026-01-01T10:05:00Z</time></trkpt><trkpt lat="50.01" lon="14"><time>2026-01-01T10:20:00Z</time></trkpt></trkseg></trk></gpx>', "b.gpx");
        return {
          prekryv: zkus(() => Jadro.spoj([xa, xb])),
          prekryvBez: zkus(() => Jadro.spoj([xa, xb], { bezPrestavek: true })),
          jedna: zkus(() => Jadro.spoj([xa])),
          fit: zkus(() => Jadro.nactiSoubor("", "x.fit")),
          bezCasu: zkus(() => Jadro.nactiSoubor('<gpx><trk><trkseg><trkpt lat="1" lon="1"/><trkpt lat="1" lon="2"/></trkseg></trk></gpx>', "c.gpx")),
          jinyXml: zkus(() => Jadro.nactiSoubor("<html></html>", "d.gpx")),
          rozbite: zkus(() => Jadro.nactiSoubor("<gpx", "e.gpx")),
          rucni: zkus(() => Jadro.zeStravy({ name: "Ruční", start_date: "2026-01-01T10:00:00Z" }, {}))
        };
      });
      ok("překrývající se aktivity: srozumitelná chyba, s volbou bez přestávek projdou", /překrývají/.test(chybyJadra.prekryv) && chybyJadra.prekryvBez === "", JSON.stringify(chybyJadra));
      ok("chyby: jen 1 aktivita, FIT, soubor bez časů, jiné XML, rozbitý soubor, ruční aktivita",
        /aspoň 2/.test(chybyJadra.jedna) && /FIT/.test(chybyJadra.fit) && /nemá u bodů čas/.test(chybyJadra.bezCasu) && /není GPX ani TCX/.test(chybyJadra.jinyXml) && /platné XML/.test(chybyJadra.rozbite) && /ruční/.test(chybyJadra.rucni), JSON.stringify(chybyJadra));

      // chybný soubor v seznamu: hláška, aplikace dál funguje
      await page.setInputFiles("#soubory", [{ name: "hodinky.fit", mimeType: "application/octet-stream", buffer: Buffer.from([14, 16, 0, 0]) }]);
      await page.waitForFunction(() => document.getElementById("stav").textContent.includes("FIT"));
      ok("soubor FIT: hláška s radou Exportovat GPX", (await page.textContent("#stav")).includes("Exportovat GPX") && (await page.$$eval("#seznamSouboru .akt", l => l.length)) === 2);
      if (SHOTS) {
        await page.selectOption("#druh", "Run"); await page.uncheck("#bezPrestavek"); await page.waitForTimeout(SKUTECNE_DLAZDICE ? 2500 : 300);
        await page.evaluate(() => { document.getElementById("stav").textContent = ""; });
        await page.screenshot({ path: path.join(SHOTS, "spojit-soubory-412.png"), fullPage: true });
      }
      ok("bez chyb v konzoli a bez porušení CSP (soubory)", chyby.length === 0 && (await page.evaluate(() => window.__csp.length)) === 0, chyby.concat(await page.evaluate(() => window.__csp)).join(" | "));
      await ctx.close();
    }

    // ===== 2) Strava: přihlášení, seznam, spojení, nahrání (vymyšlené odpovědi) =====
    {
      const { ctx, page, chyby } = await novaStranka(1000);
      const S = strava(), log = [];
      let uploadDotazu = 0, upload = null, duplicita = false;
      await page.route("https://www.strava.com/**", async route => {
        const r = route.request(), u = new URL(r.url()), auth = r.headers()["authorization"] || "";
        log.push(r.method() + " " + u.pathname + (u.search || "") + " " + auth);
        const json = (body, status) => route.fulfill({ status: status || 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
        if (u.pathname === "/oauth/authorize") return route.fulfill({ status: 200, contentType: "text/html", body: "<p>Strava</p>" });
        if (u.pathname === "/oauth/token") {
          const p = new URLSearchParams(r.postData());
          if (p.get("grant_type") === "authorization_code" && p.get("code") === "kod1" && p.get("client_secret") === "tajne-heslo" && p.get("client_id") === "4242")
            return json({ token_type: "Bearer", access_token: "A1", refresh_token: "R1", expires_at: Math.floor(Date.now() / 1000) + 21600, athlete: { firstname: "Testovací", lastname: "Běžec" } });
          if (p.get("grant_type") === "refresh_token" && p.get("refresh_token") === "R1")
            return json({ token_type: "Bearer", access_token: "A2", refresh_token: "R2", expires_at: Math.floor(Date.now() / 1000) + 21600 });
          return json({ message: "Bad Request" }, 400);
        }
        if (!/^Bearer A[12]$/.test(auth)) return json({ message: "Authorization Error" }, 401);
        if (u.pathname === "/api/v3/athlete/activities") return json(u.searchParams.get("page") === "1" ? S.aktivity : []);
        const m = /^\/api\/v3\/activities\/(\d+)\/streams$/.exec(u.pathname);
        if (m) return json(S.proudy[m[1]]);
        if (u.pathname === "/api/v3/uploads" && r.method() === "POST") {
          upload = r.postDataBuffer(); uploadDotazu = 0;
          if (duplicita) return json({ id: 778, id_str: "778", external_id: "x", error: "spojena.tcx.gz duplicate of <a href='/activities/555' target='_blank'>Ranní běh</a>", status: "There was an error processing your activity.", activity_id: null }, 400);
          return json({ id: 777, id_str: "777", external_id: "x", error: null, status: "Your activity is still being processed.", activity_id: null }, 201);
        }
        if (u.pathname === "/api/v3/uploads/777") {
          uploadDotazu++;
          return json(uploadDotazu < 2 ? { id: 777, id_str: "777", error: null, status: "Your activity is still being processed.", activity_id: null } : { id: 777, id_str: "777", error: null, status: "Your activity is ready.", activity_id: 999 });
        }
        return json({ message: "Not Found" }, 404);
      });

      await page.goto(stranka);
      ok("bez klíčů je návod rozbalený", await page.evaluate(() => document.getElementById("navod").open));
      await page.click("#pripojit");
      ok("bez klíčů se nepřipojuje a ukáže radu", (await page.textContent("#stav")).includes("Client ID") && page.url() === stranka);
      await page.fill("#clientId", "4242");
      await page.fill("#clientSecret", "tajne-heslo");
      await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#pripojit")]);
      const az = new URL(page.url());
      ok("přesměrování na Stravu se správnými parametry", az.origin === "https://www.strava.com" && az.searchParams.get("client_id") === "4242" && az.searchParams.get("redirect_uri") === stranka &&
        az.searchParams.get("response_type") === "code" && az.searchParams.get("scope") === "read,activity:read_all,activity:write" && /^[0-9a-f]{32}$/.test(az.searchParams.get("state")), page.url());
      ok("Client Secret se do adresy neposílá", !page.url().includes("tajne"));

      // podvržený návrat s cizím state se odmítne
      await page.goto(stranka + "?state=cizi&code=kod1&scope=read,activity:read_all,activity:write");
      await page.waitForFunction(() => document.getElementById("stav").textContent.includes("nesedí"));
      ok("návrat s cizím state se odmítne a nepřihlásí", await page.isVisible("#nastaveni") && !log.some(l => l.startsWith("POST /oauth/token")));

      // skutečný návrat
      await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#pripojit")]);
      const stavOk = new URL(page.url()).searchParams.get("state");
      await page.goto(stranka + "?state=" + stavOk + "&code=kod1&scope=read,activity:read_all,activity:write");
      await page.waitForSelector("#seznam .akt >> nth=2");
      ok("po návratu: připojeno se jménem a kód zmizel z adresy", (await page.textContent("#jmeno")) === "Testovací Běžec" && page.url() === stranka);
      ok("seznam aktivit ze Stravy, ruční aktivita nejde vybrat", (await page.$$eval("#seznam .akt", l => l.length)) === 3 && await page.isDisabled("#seznam .akt >> nth=0 >> input"));
      ok("méně než 30 aktivit: tlačítko Načíst starší se schová", await page.isHidden("#starsi"));

      // vypršelý token se obnoví
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("spojit.strava")); s.expiresAt = 1; localStorage.setItem("spojit.strava", JSON.stringify(s)); });
      await page.reload();
      await page.waitForSelector("#seznam .akt >> nth=2");
      ok("vypršelý token se sám obnoví (refresh_token) a použije nový", log.some(l => l.startsWith("POST /oauth/token")) && log.filter(l => l.includes("/athlete/activities")).pop().endsWith("Bearer A2") &&
        (await page.evaluate(() => JSON.parse(localStorage.getItem("spojit.strava")).refresh)) === "R2");

      await page.check("#seznam .akt >> nth=1 >> input");
      await page.check("#seznam .akt >> nth=2 >> input");
      await page.click("#spojit");
      await page.waitForSelector("#vysledek:not(.hidden)");
      await page.waitForTimeout(300);
      ok("data se stáhla pro obě vybrané aktivity", log.filter(l => /streams\?keys=time,latlng,distance,altitude,heartrate,cadence,watts,temp&key_by_type=true/.test(l)).length === 2);
      const dl = await page.$$eval("#dlazdice div", l => Object.fromEntries(l.map(x => [x.querySelector("span").textContent, x.querySelector("b").textContent])));
      const dA = delka(S.A), dB = delka(S.B);
      ok("Strava: vzdálenost = součet, čas pohybu = součet moving_time (590 + 470 s)", dl["Vzdálenost"] === ((dA + dB) / 1000).toFixed(2).replace(".", ",") + " km" && dl["Čas pohybu"] === "17:40", JSON.stringify(dl));
      ok("Strava: celkový čas od startu první do konce druhé (45 + 8 min)", dl["Celkový čas"] === "53:00", dl["Celkový čas"]);
      ok("Strava: stoupání = součet (18 + 12 m)", dl["Stoupání"] === "30 m");
      ok("po připojení jde spojenou aktivitu nahrát na Stravu", await page.isVisible("#nahrat") && await page.isHidden("#rucne"));
      ok("odkazy na původní aktivity pro smazání", (await page.$$eval("#puvodni a", l => l.map(a => a.getAttribute("href")))).join() === "https://www.strava.com/activities/1001,https://www.strava.com/activities/1002");
      if (SHOTS) { await page.waitForTimeout(SKUTECNE_DLAZDICE ? 2500 : 300); await page.screenshot({ path: path.join(SHOTS, "spojit-strava-1000.png"), fullPage: true }); }

      // nahrání
      await page.fill("#nazev", "Dlouhý běh <spojený>");
      await page.click("#nahrat");
      await page.waitForFunction(() => document.querySelector("#stav a") && document.querySelector("#stav a").href.endsWith("/activities/999"), null, { timeout: 15000 });
      ok("nahrání: hotovo s odkazem na novou aktivitu a připomínkou smazat původní", (await page.textContent("#stav")).includes("smaž původní"));
      const telo = upload.toString("latin1");
      const pole = jm => { const m = new RegExp('name="' + jm + '"\\r\\n\\r\\n([^\\r]*)').exec(upload.toString("utf8")); return m ? m[1] : null; };
      ok("nahrání: data_type tcx.gz, sport_type Run, název a popis", pole("data_type") === "tcx.gz" && pole("sport_type") === "Run" && pole("name") === "Dlouhý běh <spojený>" && /^Spojeno z 2 aktivit/.test(pole("description")), [pole("data_type"), pole("sport_type"), pole("name")].join("|"));
      const zacatek = telo.indexOf("\r\n\r\n", telo.indexOf('name="file"')) + 4, konec = telo.indexOf("\r\n--", zacatek);
      const nahrany = rozborTcx(zlib.gunzipSync(upload.subarray(zacatek, konec)).toString("utf8"));
      ok("nahraný soubor je gzip TCX se 2 koly a všemi body", nahrany.platne && nahrany.laps.length === 2 && nahrany.tp.length === S.A.length + S.B.length && nahrany.tp.every(p => p.lat));
      ok("Strava se dotazuje na stav nahrání, dokud není hotovo", uploadDotazu === 2);

      // duplikát: česká hláška, žádné HTML ze Stravy do stránky
      duplicita = true;
      await page.click("#nahrat");
      await page.waitForFunction(() => document.getElementById("stav").textContent.includes("duplikát"));
      ok("duplikát: srozumitelná rada smazat původní aktivity, odkaz na tu existující", (await page.textContent("#stav")).includes("smaž původní aktivity") && (await page.getAttribute("#stav a", "href")) === "https://www.strava.com/activities/555" && !(await page.textContent("#stav")).includes("<a"));

      // odpojení
      await page.click("#odpojit");
      ok("odpojení: zmizí seznam i přihlášení, klíče zůstanou", await page.isVisible("#nastaveni") && await page.isHidden("#aktivityKarta") &&
        (await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("spojit.strava")); return !s.access && s.clientId === "4242"; })));
      ok("bez chyb v konzoli a bez porušení CSP (Strava)", chyby.filter(c => !/status of 40[01]/.test(c)).length === 0 && (await page.evaluate(() => window.__csp.length)) === 0, chyby.join(" | "));
      if (SHOTS) {
        const p2 = await novaStranka(412);
        await p2.page.goto(stranka); await p2.page.screenshot({ path: path.join(SHOTS, "spojit-start-412.png"), fullPage: true });
        const p3 = await novaStranka(1000);
        await p3.page.goto(stranka); await p3.page.screenshot({ path: path.join(SHOTS, "spojit-start-1000.png"), fullPage: true });
      }
      await ctx.close();
    }
  } catch (e) {
    ok("test doběhl bez výjimky", false, e.stack);
  } finally {
    await browser.close();
    server.close();
  }
  console.log("\nSpojovač aktivit: úspěšných " + passed + ", neúspěšných " + failed);
  process.exit(failed ? 1 : 0);
})();
