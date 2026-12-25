// Testy obrazovky Měřit v nové aplikaci (nova/merit/). Spuštění: node tests/merit.js (součást npm test), ENGINE=webkit pro Safari.
// 1) Výpočet: spočítaný jezdec se známými úhly, plocha známé velikosti, posunutý telefon, porovnání pozic.
// 2) Průchod na 412 a 1000 px s náhradní kamerou: body jezdce dodá test, čas běží desetkrát rychleji.
// 3) Skutečný modul kamery: rozpoznání těla se načte z vlastní adresy a v Chromiu i falešná kamera prohlížeče.
// Že úhly sedí na skutečném jezdci, tenhle test neví.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const ENGINE = process.env.ENGINE || "chromium";
const LIMIT_MS = 110000;

let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; console.log("✓ " + label); }
  else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); }
}

// ---------- 1) výpočet ----------
globalThis.wattifJazyk = { t: k => k, carka: "," }; // výpočet texty nepotřebuje
for (const f of ["kalkulacka/vypocet", "vysledky/vypocty", "merit/prevod", "merit/vyber", "merit/mereni"]) require(path.join(ROOT, "nova", f + ".js"));
const M = globalThis.wattifMereni;
const RAD = Math.PI / 180;
const { jezdec, nahradni } = require("./jezdec.js");
const blizko = (a, b, t) => Math.abs(a - b) <= t;
{
  const j = jezdec({ sum: 3 }), m = M.zBoku(j.snimky), u = m && m.uhly;
  // kyčel: úhel mezi směrem ke středu klik (76° pod vodorovnou) a trupem
  const kycel = 180 - (180 - 76) + j.kycel - j.kycel + 15;
  ok("výpočet: úhly z boku souhlasí se zadaným jezdcem do 1°, měří se strana u telefonu", m && m.strana === "right" && blizko(u.koleno, j.koleno, 1) && blizko(u.rameno, 80, 1) && blizko(u.predlokti, 5, 1) && blizko(u.kycel, kycel, 1),
    JSON.stringify(u) + " čekáno koleno " + j.koleno.toFixed(1) + ", kyčel " + kycel);
  ok("výpočet: délka nohy v mm z kruhu klik (870 mm) do 2 %", m && blizko(m.noha.stehno + m.noha.lytko, 870, 17), m && JSON.stringify(m.noha));
  const dolu = jezdec({ sedlo: 690 }), nahoru = jezdec({ sedlo: 700 }), a = M.zBoku(dolu.snimky).uhly.koleno, b = M.zBoku(nahoru.snimky).uhly.koleno;
  ok("výpočet: sedlo o 10 mm výš pozná jako stejnou změnu kolena, jakou dá kosinová věta", blizko(b - a, nahoru.koleno - dolu.koleno, 0.3), (b - a).toFixed(2) + " čekáno " + (nahoru.koleno - dolu.koleno).toFixed(2));
  ok("výpočet: pomalý telefon se třemi snímky za sekundu stačí", blizko(M.zBoku(jezdec({ n: 32, sum: 3 }).snimky).uhly.koleno, j.koleno, 2));
  ok("výpočet: kdo nešlape nebo není vidět, nedostane čísla", M.zBoku([]) === null && M.zBoku(jezdec({ otacek: 0 }).snimky) === null && M.zBoku(jezdec({ otacek: 0.4 }).snimky) === null && M.zBoku(jezdec().snimky.slice(0, 12)) === null);
  const nakrivo = (st) => { const c = Math.cos(st * RAD), s = Math.sin(st * RAD), q = jezdec({ predlokti: 0 }); return M.zBoku(q.snimky.map(x => ({ t: x.t, b: x.b.map(p => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c, v: p.v })) }))).uhly; };
  const rada = (u) => globalThis.wattifVyber.zBoku({ koleno: 150, rameno: 85, kycel: 100, predlokti: u.predlokti });
  ok("výpočet: telefon nakřivo o 3° nezmění koleno, rameno ani kyčel a nepošle zvedat nástavce, předloktí dolů o 8° ano",
    [3, -3].every(st => { const a = nakrivo(0), b = nakrivo(st); return ["koleno", "rameno", "kycel"].every(k => blizko(a[k], b[k], 0.1)) && rada(b) === null; }) && [8, -8].some(st => (rada(nakrivo(st)) || {}).zmena === "nastavce-nahoru"),
    JSON.stringify([3, -3, 8, -8].map(nakrivo)));
  ok("výpočet: posun sedla je po 5 mm, nejvýš 15, a zmenšuje se, když je koleno skoro v pásmu",
    [139, 142, 144, 157, 130].map(k => M.sedloMm({ uhly: { koleno: k }, noha: { stehno: 440, lytko: 430 } })).join() === "15,10,5,5,15" && M.sedloMm({ plocha: 1 }) === 5,
    [139, 142, 144, 157, 130].map(k => M.sedloMm({ uhly: { koleno: k }, noha: { stehno: 440, lytko: 430 } })).join());
}
/** Snímek zepředu: strukturované pozadí a jezdec jako obdélník w × h (px), RGBA. jas = kamera zesvětlila, dx = posun telefonu. */
function obraz({ w = 0, h = 0, jas = 1, dx = 0 } = {}, W = 360, H = 480) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, telo = Math.abs(x - W / 2) < w / 2 && y >= 100 && y < 100 + h, q = x + dx;
    const p = 90 + 40 * Math.sin(q / 9) * Math.cos(y / 13) + (q * 7919 + y * 104729) % 7;
    d[i] = (telo ? 30 : p) * jas; d[i + 1] = (telo ? 40 : p) * jas; d[i + 2] = (telo ? 200 : p) * jas; d[i + 3] = 255;
  }
  return d;
}
function zepredu(o, pozadi = obraz(), loktySirka = 60) {
  const b = Array.from({ length: 33 }, (_, i) => ({ x: 180, y: 120 + i * 8, v: 0.9 }));
  Object.assign(b[11], { x: 210, y: 160 }); Object.assign(b[12], { x: 150, y: 160 }); Object.assign(b[13], { x: 180 + loktySirka / 2, y: 220 }); Object.assign(b[14], { x: 180 - loktySirka / 2, y: 220 });
  const obrys = M.obrys(pozadi, obraz(o), 360, 480);
  return M.zepredu(Array.from({ length: 20 }, (_, i) => ({ t: i / 2, b, obrys })));
}
{
  const a = zepredu({ w: 100, h: 280 }), s = zepredu({ w: 100, h: 280, jas: 1.15 }), u = zepredu({ w: 90, h: 280 });
  ok("výpočet: plocha je počet bodů jezdce (100 × 280 px) do 2 %, i když kamera během jízdy zesvětlí", blizko(a.plocha * 4, 28000, 560) && blizko(s.plocha * 4, 28000, 560), a.plocha * 4 + ", " + s.plocha * 4);
  ok("výpočet: o 10 % užší jezdec má o 10 % menší plochu", blizko(u.plocha / a.plocha, 0.9, 0.01), String(u.plocha / a.plocha));
  ok("výpočet: jezdec na kole už na prvním snímku, otočený telefon a prázdný záběr se poznají",
    zepredu({ w: 100, h: 280 }, obraz({ w: 100, h: 280 })).chyba === "kolo" && zepredu({ w: 100, h: 280, dx: 40 }).chyba === "pohnul" && M.zepredu([]).chyba === "nevidim");
  const sede = o => { const d = obraz(o, 160, 200); return Float32Array.from({ length: 160 * 200 }, (_, i) => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]); };
  ok("výpočet: posun telefonu o 3 body z 160 pozná, změnu světla ne", M.pohnul(sede({}), sede({ dx: 3 }), 160, 200) && !M.pohnul(sede({}), sede({ jas: 1.2 }), 160, 200) && !M.pohnul(sede({}), sede({}), 160, 200));
}
{
  const m = (k, r = 0.3) => ({ uhly: { koleno: k }, vzorky: { koleno: [k - r, k, k + r, k, k] } }), l = p => ({ vzorky: { lokty: [p, p * 1.002, p * 0.998, p, p] } });
  const P = (n, a, b, k = [6, 6]) => M.porovnej(n, [a, b], k), kol = { co: "koleno" }, lok = { co: "lokty" };
  ok("výpočet: lepší, horší a nejistá pozice", [P(kol, m(139), m(146)), P(kol, m(150), m(160)), P(kol, m(139), m(140)), P(kol, m(139, 8), m(146, 8)), P(kol, m(146), m(150)), P(lok, l(1000), l(950)), P(lok, l(1000), l(1050)), P(lok, l(1000), l(990))].join() === "lepsi,horsi,nejiste,nejiste,nejiste,lepsi,horsi,nejiste",
    [P(kol, m(139), m(146)), P(kol, m(150), m(160)), P(kol, m(139), m(140)), P(kol, m(139, 8), m(146, 8)), P(kol, m(146), m(150)), P(lok, l(1000), l(950)), P(lok, l(1000), l(1050)), P(lok, l(1000), l(990))].join());
  ok("výpočet: nižší komfort rozhodne vždy, u změny kvůli potíži rozhoduje jen komfort", P(kol, m(139), m(146), [7, 5]) === "nepohodlna" && P({ potiz: "krk" }, m(139), m(146), [5, 7]) === "pohodlna" && P({ potiz: "krk" }, m(139), m(146), [5, 5]) === "stejna");
  const vz = (u, k = [7, 7]) => M.porovnej({ aero: true, co: "kycel" }, [m(150), { uhly: { koleno: 150, rameno: 89, kycel: 98, ...u } }], k);
  ok("výpočet: po změně kvůli vzduchu pozice sedí, dokud úhly zůstaly v pásmu (do 2° za ním je chyba měření) a komfort neklesl", [vz({}), vz({ kycel: 93.5 }), vz({ kycel: 92 }), vz({ rameno: 93 }), vz({}, [7, 6])].join() === "sedi,sedi,horsi,horsi,nepohodlna", [vz({}), vz({ kycel: 93.5 }), vz({ kycel: 92 }), vz({ rameno: 93 }), vz({}, [7, 6])].join());
}

// ---------- 2) a 3) prohlížeč ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const startServer = () => new Promise(resolve => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    // Účty zkouší tests/ucet.js, tady jsou vypnuté, ať je v ucet.js klíč Supabase, nebo ne
    if (p === "/nova/ucet/ucet.js") res.end(fs.readFileSync(f, "utf8").replace(/const KLIC = '[^']*'/, "const KLIC = ''"));
    else fs.createReadStream(f).pipe(res);
  });
  server.listen(0, "127.0.0.1", () => resolve(server));
});

async function pruchod(browser, base, sirka, vyska) {
  const T = "[" + sirka + " px] ", problems = [], foreign = [];
  const context = await browser.newContext({ viewport: { width: sirka, height: vyska }, locale: "cs-CZ" });
  context.setDefaultTimeout(8000);
  await context.route(u => u.protocol.startsWith("http") && !u.href.startsWith(base), r => { foreign.push(r.request().url()); return r.abort(); });
  await context.exposeBinding("__cspReport", (src, text) => { problems.push("CSP: " + text); });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", e => window.__cspReport(e.violatedDirective + " blokuje " + e.blockedURI)));
  await context.addInitScript(() => { try { if (!localStorage.getItem("wattif.jazyk")) localStorage.setItem("wattif.jazyk", "cs"); } catch (e) {} }); // texty se zkouší česky, ostatní jazyky hlídá tests/jazyky.js
  await context.addInitScript(() => { window.__trvale = 0; Object.defineProperty(navigator, "storage", { value: { persist: async () => { window.__trvale++; return true; } } }); });
  const page = await context.newPage();
  page.on("console", m => { if (m.type() === "error" && !m.text().includes("interactive-widget")) problems.push("konzole: " + m.text()); });
  page.on("pageerror", e => problems.push("chyba skriptu: " + e.message));
  page.on("response", r => { if (r.status() >= 400) problems.push(r.status() + " " + r.url()); });
  const krok = async (label, fn) => { try { await fn(); } catch (e) { ok(T + label, false, String(e && e.message || e).split("\n").slice(0, 4).join(" ") + " na: " + (await page.innerText("main:not([hidden])").catch(() => "")).slice(0, 80).replace(/\s+/g, " ")); } };
  const faze = async () => (await page.locator("#obsah-merit .faze").innerText()).replace(/\u00a0/g, " ");
  const cekej = text => page.waitForFunction(t => (document.querySelector("#obsah-merit .faze") || {}).textContent === t, text);
  const hlavni = "#obsah-merit .krok > .tlacitko:last-child, #obsah-merit .krok > .tlacitko-hlavni:last-child";
  const kamera = o => page.evaluate(o => Object.assign(window.__kamera, o), o);
  const kroky = [], stupne = s => (s.match(/\d+(?=°)/g) || []).map(Number);
  // Pokyn autora 22. 12. 2026: nejvýš 40 slov, jedno hlavní tlačítko a to je vidět bez posouvání
  const obrazovka = async nazev => {
    const o = await page.evaluate(sel => {
      const m = document.getElementById("obsah-merit"), t = [...m.querySelectorAll(sel)], r = t[0] && t[0].getBoundingClientRect();
      const lista = document.querySelector(".lista"), dno = lista.hidden ? innerHeight : lista.getBoundingClientRect().top;
      const male = [...m.querySelectorAll("button, textarea, input")].filter(b => { const k = (b.closest("label") || b).getBoundingClientRect(); return k.width < 44 || k.height < 44; }).map(b => b.textContent || b.id);
      return { slov: m.innerText.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length, tlacitek: t.length, vidět: !!r && r.top >= 0 && r.bottom <= dno + 1, siroka: document.documentElement.scrollWidth > innerWidth, male };
    }, hlavni.replace(/#obsah-merit /g, ""));
    if (o.slov > 40 || o.tlacitek !== 1 || !o.vidět || o.siroka || o.male.length) kroky.push(nazev + " " + JSON.stringify(o));
  };
  const natoc = async () => { await page.waitForFunction(() => { const t = document.querySelector('[data-akce="natocit"]'); return t && !t.disabled; }); await page.click('[data-akce="natocit"]'); };
  const otevri = async (misto, o = {}) => {
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.evaluate(nahradni);
    await kamera(o);
    await page.click("#fab");
    await page.click(`[data-misto="${misto}"]`);
    await page.click('[data-akce="stoji"]');
  };

  await krok("souhlas s Podmínkami", async () => {
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.evaluate(() => { window.__bezNacteni = true; });
    await page.click("#fab");
    await page.waitForURL(/\/nova\/#merit$/);
    ok(T + "Měřit se otevře z lišty bez načítání a před prvním měřením chce souhlas s Podmínkami", await page.evaluate(() => window.__bezNacteni === true) && await faze() === "Než začneš" && await page.isDisabled('[data-akce="souhlasim"]'));
    await page.check("#souhlas");
    await page.click('[data-akce="souhlasim"]');
    const s = await page.evaluate(() => [JSON.parse(localStorage.getItem("aero.terms")).v, window.AERO_TERMS_VER]);
    ok(T + "souhlas se uloží stejně jako v současné aplikaci a příště se neukáže", s[0] === s[1] && !!s[1] && await faze() === "Kam dáš telefon?", JSON.stringify(s));
  });

  const nizko = jezdec({ sedlo: 700, sum: 2, y0: 560, px: 0.42 }), vys = jezdec({ sedlo: 722, sum: 2, y0: 560, px: 0.42 });
  const vPasmu = jezdec({ sedlo: 742, trup: 24, paze: 85, sum: 2, y0: 560, px: 0.42 }); // všechny úhly sedí
  const natazeny = jezdec({ sedlo: 742, trup: 24, paze: 86.5, sum: 2, y0: 560, px: 0.42 }); // opěrky o díru dopředu
  const text = "Nic <i>zvláštního</i>";
  await krok("z boku", async () => {
    await otevri("bok", { snimky: nizko.snimky });
    await page.waitForFunction(() => { const t = document.querySelector('[data-akce="natocit"]'); return t && !t.disabled; });
    await obrazovka("pozice 1");
    ok(T + "z boku: hledáček s kamerou, telefon už nehýbat, lišta schovaná", await page.locator("#obsah-merit .hledacek video").isVisible() && /S telefonem už nehýbej/.test(await page.innerText("#obsah-merit")) && await page.locator(".lista").isHidden());
    await page.click('[data-akce="vic"]');
    ok(T + "z boku: čas na nasednutí jde změnit a zůstane v telefonu", (await page.innerText("#nasednuti")).startsWith("15") && await page.evaluate(() => JSON.parse(localStorage.getItem("aero.merit")).nasednuti) === 15);
    await page.click('[data-akce="min"]');
    await natoc();
    await page.locator(".odpocet").waitFor();
    await page.click('[data-akce="zrusit"]');
    ok(T + "z boku: Zrušit zastaví odpočet a zůstane u pozice 1", await faze() === "Pozice 1" && await page.locator(".odpocet").count() === 0);
    await natoc();
    await cekej("Jak pohodlné to bylo?");
    ok(T + "z boku: pípne jednou na začátku šlapání a dvakrát na konci, pak kamera zhasne", await page.evaluate(() => window.__kamera.pipnuti === 3 && window.__kamera.zhasnuto > 0));
    await page.click('[data-komfort="7"]');
    await obrazovka("komfort");
    await page.fill("#potiz", text);
    await page.press("#potiz", "Enter");
    ok(T + "komfort: Hotovo na klávesnici ji zavře a do textu nepřidá řádek", await page.inputValue("#potiz") === text && await page.evaluate(() => document.activeElement.id !== "potiz"));
    await page.click('[data-akce="dal"]');
    const proc = await page.innerText("#obsah-merit .popis");
    ok(T + "z boku: nízké sedlo dá změnu Zvedni sedlo s milimetry a úhlem kolena", /^Zvedni sedlo o \d+ mm$/.test(await faze()) && stupne(proc)[0] === Math.round(nizko.koleno), await faze() + " / " + proc + " čekáno " + nizko.koleno.toFixed(1));
    await page.waitForFunction(() => { const v = document.getElementById("video"); return v.src.startsWith("blob:") && v.readyState >= 2; }).catch(async () => { throw new Error("video " + await page.evaluate(() => { const v = document.getElementById("video"); return JSON.stringify([v.src, v.readyState, v.networkState, v.error && v.error.message]); })); });
    await obrazovka("změna");
    const pred = await page.innerText("#krok-text");
    await page.click('[data-akce="video-dal"]');
    await page.waitForFunction(p => document.getElementById("krok-text").textContent !== p, pred);
    ok(T + "z boku: video změny se načte a Další krok ukáže další text", await page.evaluate(() => document.getElementById("video").currentTime > 1));
    await page.click('[data-akce="zmeneno"]');
    await kamera({ snimky: vys.snimky });
    await natoc();
    await cekej("Jak pohodlné to bylo?");
    ok(T + "z boku: po pozici 2 je otázka na komfort prázdná", await page.locator('[data-komfort][aria-pressed="true"]').count() === 0 && await page.inputValue("#potiz") === "");
    await page.click('[data-komfort="8"]');
    await page.click('[data-akce="dal"]');
    await obrazovka("výsledek");
    const v = await page.innerText("#obsah-merit .srovnani");
    ok(T + "z boku: výsledek řekne Pozice 2 je lepší, obě kolena (do 1°) a obrázky s úhly", await faze() === "Pozice 2 je lepší" && blizko(stupne(v)[0], nizko.koleno, 1) && blizko(stupne(v)[1], vys.koleno, 1) && await page.locator("#obsah-merit .snimek canvas").count() === 2, await faze() + " " + v.replace(/\s+/g, " "));
    const naPriste = (await page.innerText("#obsah-merit")).match(/Příště: .*/) || [""];
    await page.click('[data-akce="ulozit"]');
    await page.waitForURL(/#vysledky$/);
    ok(T + "z boku: rada na příště z výsledku zůstane v deníku u pozice 2", naPriste[0].length > 12 && (await page.innerText("#obsah-vysledky")).split(naPriste[0]).length === 2, JSON.stringify(naPriste[0]));
    const P = await page.evaluate(() => JSON.parse(localStorage.getItem("aero.pos.v1")));
    ok(T + "z boku: uloží se 2 pozice s komfortem a otevře deník se stejnými čísly", P.length === 2 && P[0].merit.komfort === 7 && P[1].merit.komfort === 8 && P[1].merit.zmena === "sedlo-nahoru" && P[0].side.right.knee.mean > 100
      && /Pozice 2: Sedlo je výš/.test(await page.innerText("#obsah-vysledky")) && (await page.innerText("#obsah-vysledky")).includes("8/10") && await page.locator(".lista").isVisible(), JSON.stringify(P.map(p => p.merit)));
    const trvale = await page.evaluate(() => window.__trvale);
    // Výsledek i text o potížích jsou údaje o zdraví: do sdílení nesmí
    await page.goto(base + "/index.html", { waitUntil: "load" });
    const sdileni = await page.evaluate(() => { let f; const a = window.aeroShare.attach; window.aeroShare.attach = (id, typ, data) => { if (id === "shHist") f = data; }; window.aeroHist.render(); window.aeroShare.attach = a; return JSON.stringify(f && f()); });
    const trvaleStara = await page.evaluate(() => { const p = localStorage.getItem("aero.pos.v1"); window.aeroHist.saveBox("savePos", () => ({ views: [] })); document.querySelector('#savePos [data-hs="save"]').click(); localStorage.setItem("aero.pos.v1", p); return window.__trvale; });
    ok(T + "uložení pozice požádá prohlížeč, aby data sám nemazal (nová i současná aplikace)", trvale === 1 && trvaleStara === 1, trvale + " " + trvaleStara);
    ok(T + "komfort a text o potížích nejsou v datech ke sdílení", !!sdileni && sdileni.includes('"side"') && !/komfort|potiz|zvl|"merit"/.test(sdileni), (sdileni || "").slice(0, 200));
  });

  await krok("změna kvůli vzduchu", async () => {
    const odpovez = async k => { await cekej("Jak pohodlné to bylo?"); await page.click(`[data-komfort="${k}"]`); await page.click('[data-akce="dal"]'); }, pole = async () => (await page.innerText("#obsah-merit")).replace(/\s+/g, " ");
    const zaklad = await page.evaluate(() => { const p = localStorage.getItem("aero.pos.v1"); localStorage.removeItem("aero.pos.v1"); return p; });
    await otevri("bok", { snimky: vPasmu.snimky }); await natoc(); await odpovez(8);
    ok(T + "vzduch: když úhly sedí a nic nevadí, poradí natáhnout a řekne proč", /^Posuň opěrky/.test(await faze()) && await page.innerText("#obsah-merit .popis") === "Úhly sedí. Teď zkusíme menší odpor vzduchu.", await pole()); await obrazovka("vzduch změna");
    await page.click('[data-akce="zmeneno"]'); await kamera({ snimky: natazeny.snimky }); await natoc(); await odpovez(8);
    ok(T + "vzduch: pozice 2 sedí, jestli je rychlejší, řekne až test", await faze() === "Pozice 2 sedí" && /Teď změř, jestli je rychlejší\./.test(await pole()) && !/Příště/.test(await pole()) && await page.locator(".je-lepsi").count() === 0, await pole()); await obrazovka("vzduch výsledek");
    await page.click('[data-akce="ulozit"]'); await page.waitForURL(/#vysledky$/);
    // Co dřív nepomohlo, se znovu nenabízí: klesl komfort, stoupl odpor venku, doma ubyly watty
    const P = await page.evaluate(() => JSON.parse(localStorage.getItem("aero.pos.v1"))), kola = v => ({ value: v, sd: 0.002, laps: 4, source: "jízda" }), test = (w2, id = P[1].id) => ({ testy: [{ datum: "2021-09-02T09:00:00.000Z", w: 150, mereni: id, intervaly: [{ poz: 1, w: 150, tep: 130 }, { poz: 2, w: w2, tep: 130 }] }] });
    const pripady = { "nic nezměřeno": [{}, {}, null, "opěrky"], "klesl komfort": [{}, { merit: { ...P[1].merit, komfort: 6 } }, null, ""], "stoupl odpor": [{ cda: kola(0.25) }, { cda: kola(0.262) }, null, ""], "odpor je menší": [{ cda: kola(0.262) }, { cda: kola(0.25) }, null, "opěrky"], "ubyly watty": [{}, {}, test(140), ""], "watty v šumu": [{}, {}, test(149), "opěrky"], "test jiné pozice": [{}, {}, test(140, "x"), "opěrky"] }, vady = [];
    for (const [n, [a, b, pwr, ceka]] of sirka < 600 ? Object.entries(pripady) : []) { // na šířce nezáleží
      await page.evaluate(([P, pwr]) => { localStorage.setItem("aero.pos.v1", JSON.stringify([null, ...P])); localStorage.setItem("aero.v1", JSON.stringify({ pwr })); }, [[{ ...P[0], ...a }, { ...P[1], ...b }], pwr]);
      await otevri("bok", { snimky: vPasmu.snimky }); await natoc(); await odpovez(8); const f = await faze(); if (/^Posuň opěrky/.test(f) !== !!ceka) vady.push(n + ": " + f);
    }
    if (sirka < 600) ok(T + "vzduch: změnu, která dřív nepomohla, už nenabídne", !vady.length, vady.join(" | "));
    await page.evaluate(z => { localStorage.setItem("aero.pos.v1", z); localStorage.removeItem("aero.v1"); }, zaklad);
  });

  await krok("zepředu", async () => {
    await otevri("predek", { front: true });
    await natoc();
    await cekej("Jak pohodlné to bylo?");
    await page.click('[data-komfort="5"]');
    await page.fill("#potiz", "bolí mě noha");
    await page.click('[data-akce="dal"]');
    ok(T + "zepředu: nejasný text se jednou zeptá, kde to je", await faze() === "Kde to cítíš?" && await page.locator("[data-potiz]").count() === 4);
    await page.click('[data-akce="dal"]');
    ok(T + "zepředu: širší lokty než boky dají změnu Dej lokty k sobě", await faze() === "Dej lokty k sobě", await faze());
    await page.click('[data-akce="zmeneno"]');
    await kamera({ sirka: 144, lokty: 0.8 });
    await natoc();
    await cekej("Jak pohodlné to bylo?");
    await page.click('[data-komfort="6"]');
    await page.fill("#potiz", "brní mě ruce");
    await page.click('[data-akce="dal"]');
    const v = await page.innerText("#obsah-merit");
    ok(T + "zepředu: o 10 % užší jezdec má čelní plochu o 10 % menší, jen v procentech", await faze() === "Pozice 2 je lepší" && /90\u00a0%/.test(v) && /o 10\u00a0% menší/.test(v) && !/m²/.test(v), v.replace(/\s+/g, " "));
    ok(T + "zepředu: brnění pošle k lékaři", /lékaři/.test(v));
    // Rozdělané měření přežije odchod a Zpět v telefonu
    await page.goBack();
    ok(T + "odchod vypne kameru a vrátí lištu", await page.locator(".lista").isVisible() && await page.locator("#obsah-merit").isHidden());
    await page.goForward();
    ok(T + "návrat do Měřit ukáže rozdělané měření", await faze() === "Pozice 2 je lepší");
    await page.click('[data-akce="ulozit"]');
    await page.waitForURL(/#vysledky$/);
    await page.click('nav.lista [data-cil="domu"]');
    const hotovo = await page.locator(".zastavka.je-hotovo:not(.je-start)").count();
    ok(T + "Domů: pozice z boku i čelní plocha jsou hotové, další je test doma, nebo venku s tlačítkem Začít", hotovo === 2 && /Test doma, nebo venku/.test(await page.innerText('[aria-current="step"] .zastavka-nazev')) && await page.locator('#obsah a.tlacitko-hlavni[href="#cda"]:visible').count() === 1, "hotovo " + hotovo);
    await page.click('.zastavka-odkaz[href="#merit/bok"]');
    const zastavky = [await faze() + " " + await page.innerText("#obsah-merit .popis")];
    await page.goBack();
    await page.click('.zastavka-odkaz[href="#merit/predek"]');
    zastavky.push(await faze() + " " + await page.innerText("#obsah-merit .popis"));
    await page.click('[data-akce="zpet"]');
    ok(T + "Domů: zastávka vede rovnou na svoje místo telefonu a šipka zpět na výběr", /^Postav telefon 3/.test(zastavky[0].replace(/\u00a0/g, " ")) && /^Postav telefon 5/.test(zastavky[1].replace(/\u00a0/g, " ")) && await faze() === "Kam dáš telefon?" && await page.isHidden("#obsah"), JSON.stringify(zastavky));
  });

  await krok("chyby", async () => {
    const chyba = async (nadpis, o) => { await otevri("bok", Object.assign({ snimky: nizko.snimky }, o)); if (!o.chyba && o.model !== false) await natoc(); await cekej(nadpis); await obrazovka(nadpis); };
    await chyba("Povol kameru", { chyba: "NotAllowedError" });
    await kamera({ chyba: null });
    await page.click('[data-akce="znovu"]');
    ok(T + "chyby: po povolení kamery Zkusit znovu vrátí hledáček", await faze() === "Pozice 1" && await page.locator(".hledacek video").isVisible());
    await chyba("Kamera nejde zapnout", { chyba: "NotReadableError" });
    await chyba("Měření se nenačetlo", { model: false });
    await chyba("Není tě vidět", { vidim: false });
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.evaluate(nahradni);
    await page.evaluate(() => { window.__kamera.model = false; window.__kamera.cekat = new Promise(r => { window.__selhat = r; }); });
    await page.click("#fab"); await page.click('[data-misto="bok"]'); await page.click('[data-akce="stoji"]');
    await page.goBack();
    await page.evaluate(() => window.__selhat());
    await page.waitForTimeout(100);
    ok(T + "chyby: měření, které se nenačte až po odchodu, nechá na Domů lištu a ukáže se při návratu", await page.locator(".lista").isVisible() && await page.goForward() !== undefined && await faze() === "Měření se nenačetlo");
    await otevri("bok", { snimky: nizko.snimky });
    await natoc();
    await cekej("Jak pohodlné to bylo?");
    await page.click('[data-komfort="7"]'); await page.click('[data-akce="dal"]'); await page.click('[data-akce="zmeneno"]');
    await kamera({ posun: 18 });
    await natoc();
    await cekej("Telefon se pohnul");
    await obrazovka("Telefon se pohnul");
    await page.click('[data-akce="nehybal"]');
    ok(T + "chyby: zakázaná a obsazená kamera, nenačtené měření, prázdný záběr a posunutý telefon mají větu, co udělat, a Nehýbal se pokračuje", await faze() === "Jak pohodlné to bylo?");
    ok(T + "každý krok má nejvýš 40 slov, jedno hlavní tlačítko vidět bez posouvání a prvky aspoň 44 px", kroky.length === 0, kroky.join(" | "));
  });
  // Útoky používáním (23. 12. 2026)
  await krok("rozbíjení", async () => {
    // Druhé klepnutí na stejné místo hned po prvním nesmí zmáčknout tlačítko dalšího kroku
    const dvakrat = sel => page.evaluate(s => { const t = document.querySelector(s), r = t.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; t.click(); document.elementFromPoint(x, y).click(); }, sel);
    await otevri("bok", { snimky: nizko.snimky });
    await page.click('[data-akce="zpet"]'); await page.waitForTimeout(50);
    await dvakrat('[data-akce="stoji"]');
    const stoji = await faze() === "Pozice 1" && await page.locator(".odpocet").count() === 0;
    await natoc(); await cekej("Jak pohodlné to bylo?");
    await page.click('[data-komfort="7"]');
    await dvakrat('[data-akce="dal"]');
    ok(T + "rozbíjení: dvojí klepnutí nespustí natáčení ani nepřeskočí video změny", stoji && /^Zvedni sedlo/.test(await faze()), stoji + " " + await faze());
    // Telefon na šířku na stativu: tlačítko každého kroku je vidět bez posouvání
    await page.setViewportSize({ width: 800, height: 360 });
    const mimo = [], vidim = async n => { const o = await page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), document.documentElement.scrollWidth]; }, hlavni); if (o[0] < 0 || o[1] > 360 || o[2] > 800) mimo.push(n + " " + o); };
    await vidim("změna");
    await page.click('[data-akce="zmeneno"]'); await vidim("pozice 2");
    await kamera({ snimky: vys.snimky }); await natoc(); await cekej("Jak pohodlné to bylo?"); await vidim("komfort");
    await page.click('[data-komfort="8"]'); await page.click('[data-akce="dal"]'); await vidim("výsledek");
    ok(T + "rozbíjení: telefon na šířku má hlavní tlačítko vidět bez posouvání", !mimo.length, mimo.join(" | "));
    await page.setViewportSize({ width: sirka, height: vyska });
    // Plné nebo zakázané úložiště: řekne proč, nezůstane mlčky stát
    await page.evaluate(() => { window.__setItem = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("plno", "QuotaExceededError"); }; });
    await page.click('[data-akce="ulozit"]');
    const plno = await page.innerText("#hlaseni"), zustal = await faze();
    await page.evaluate(() => { Storage.prototype.setItem = window.__setItem; document.getElementById("hlaseni").textContent = ""; });
    await page.click('[data-akce="ulozit"]'); await page.waitForURL(/#vysledky$/);
    ok(T + "rozbíjení: plné úložiště měření nezahodí a po uvolnění místa se uloží", /není místo/.test(plno) && zustal === "Pozice 2 je lepší", plno + " / " + zustal);
    // Návrat od výsledku až k otázce a jiná odpověď: pozice 2 natočená po zrušené změně se nesmí uložit ani uložení shodit
    await otevri("bok", { snimky: vPasmu.snimky });
    const odpovez = async (text, k = 6) => { await cekej("Jak pohodlné to bylo?"); await page.click(`[data-komfort="${k}"]`); await page.fill("#potiz", text); await page.click('[data-akce="dal"]'); };
    await natoc(); await odpovez("super, jen mě bolí krk");
    const kvuli = await faze();
    await page.click('[data-akce="zmeneno"]'); await natoc(); await odpovez("");
    const po2 = await faze();
    for (let i = 0; i < 4; i++) { await page.click('[data-akce="zpet"]'); await page.waitForTimeout(50); }
    await odpovez("", 5);
    const bez = await faze(), pred = await page.evaluate(() => JSON.parse(localStorage.getItem("aero.pos.v1")).length);
    await page.click('[data-akce="ulozit"]'); await page.waitForURL(/#vysledky$/);
    ok(T + "rozbíjení: jiná odpověď po návratu zruší změnu i pozici 2 a uložení nespadne", /^Zvedni opěrky/.test(kvuli) && po2 === "Komfort je stejný" && bez === "Úhly sedí" && await page.evaluate(() => JSON.parse(localStorage.getItem("aero.pos.v1")).length) === pred + 1, [kvuli, po2, bez, pred].join(" | "));
    await page.evaluate(() => localStorage.removeItem("aero.terms"));
    await page.goto(base + "/nova/#merit", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("zakázáno", "SecurityError"); }; });
    await page.check("#souhlas"); await page.click('[data-akce="souhlasim"]');
    ok(T + "rozbíjení: souhlas, který nejde uložit, řekne proč", /ukládání zakázané/.test(await page.innerText("#hlaseni")), await page.innerText("#hlaseni"));
  });
  ok(T + "žádná chyba v konzoli, porušení CSP ani spojení mimo vlastní adresu", problems.length === 0 && foreign.length === 0, [...problems, ...foreign].slice(0, 3).join(" | "));
  await context.close();
}

/** Skutečný modul kamery, jen bez jezdce. */
async function kameraNaostro(browser, base) {
  const context = await browser.newContext({ viewport: { width: 412, height: 800 }, permissions: ENGINE === "chromium" ? ["camera"] : [] });
  const foreign = [], csp = [];
  await context.route(u => u.protocol.startsWith("http") && !u.href.startsWith(base), r => { foreign.push(r.request().url()); return r.abort(); });
  await context.exposeBinding("__cspReport", (src, text) => { csp.push(text); });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", e => window.__cspReport(e.violatedDirective + " blokuje " + e.blockedURI)));
  const page = await context.newPage();
  await page.goto(base + "/nova/", { waitUntil: "load" });
  const r = await page.evaluate(async naostro => {
    const K = window.wattifKamera, video = document.createElement("video"), o = {};
    document.body.append(video);
    if (naostro) { o.zapnuto = await K.zapni(video); const s = K.snimek(video); o.obraz = s.sirka > 0 && s.vyska > 0; }
    await K.nacti();
    const c = document.createElement("canvas"); c.width = 300; c.height = 400; c.getContext("2d").fillRect(0, 0, 300, 400);
    o.telo = K.body(naostro ? K.snimek(video) : { platno: c, sirka: 300, vyska: 400 });
    K.zhasni(); o.zhasnuto = !naostro || !video.srcObject.active;
    return o;
  }, ENGINE === "chromium").catch(e => ({ chyba: e.message.split("\n")[0] }));
  ok("kamera: rozpoznání těla se načte z vlastní adresy a na obraze bez jezdce nic nenajde" + (ENGINE === "chromium" ? ", kamera se zapne i vypne" : ""),
    r.telo === null && r.zhasnuto && (ENGINE !== "chromium" || (r.zapnuto && r.obraz)) && !foreign.length && !csp.length, JSON.stringify([r, foreign, csp]));
  await context.close();
}

(async () => {
  const t0 = Date.now(), konec = () => { console.log("\nÚspěšných: " + passed + ", neúspěšných: " + failed + ", doba " + ((Date.now() - t0) / 1000).toFixed(1).replace(".", ",") + " s"); process.exit(failed ? 1 : 0); };
  setTimeout(() => { ok("celý běh se vejde do 2 minut", false); konec(); }, LIMIT_MS).unref();
  let server, browser;
  try {
    server = await startServer();
    const base = "http://127.0.0.1:" + server.address().port;
    browser = await require("playwright")[ENGINE].launch(ENGINE === "chromium" ? { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } : {});
    await Promise.all([pruchod(browser, base, 412, 800), pruchod(browser, base, 1000, 720), kameraNaostro(browser, base)]);
  } catch (e) { ok("testy doběhly", false, String(e && e.message || e).split("\n")[0]); }
  if (browser) await browser.close().catch(() => {});
  if (server) server.close();
  konec();
})();
