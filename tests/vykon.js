// Testy výkonu ve 2 pozicích v nové aplikaci (nova/vykon/). Spuštění: node tests/vykon.js (součást npm test), ENGINE=webkit pro Safari.
// Výpočet zkouší tests/vykon.test.mjs v repozitáři wattIF. Tady jde o celý průchod na 412 a 1000 px: hodiny posouvá test, jízdu
// dodá spočítaný soubor .fit. Hlavní je, že se jede lehce (pokyn autora 25. 12. 2026), test přežije zavření aplikace, druhý den
// začne opačnou pozicí a výsledky se spojí a že poškozená data nic nerozbijí.
// Že test sedí na skutečném jezdci a že záznam má správný čas, tenhle test neví.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), ENGINE = process.env.ENGINE || "chromium", LIMIT_MS = 110000;
const { fit } = require("./data.js");
let passed = 0, failed = 0;
function ok(label, cond, detail) { if (cond) { passed++; console.log("✓ " + label); } else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); } }

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2" };
const startServer = () => new Promise(resolve => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    if (p === "/nova/ucet/ucet.js") res.end(fs.readFileSync(f, "utf8").replace(/const KLIC = '[^']*'/, "const KLIC = ''")); // účty zkouší tests/ucet.js
    else fs.createReadStream(f).pipe(res);
  });
  server.listen(0, "127.0.0.1", () => resolve(server));
});

const MIN = 60, ZACATEK = (1e9 + 631065600) * 1000; // fit() z data.js začíná záznam v čase 1e9 (hodiny .fit)
const POZICE = { id: "p2", rid: "p2", name: "Pozice 2: Sedlo je výš", date: "2021-09-01T09:00:00.000Z", views: [{ view: "right" }], merit: { zmena: "sedlo-nahoru", mm: 15 } };
/** Jízda: rozjezd 60 s, pozice, přestávka 300 s, pozice. */
const jizda = (prvni, druhy, t) => fit([{ s: 60, w: () => 90, hr: () => 95 }, { s: 1200, ...prvni }, { s: 300, w: () => null, hr: () => 100 }, { s: 1200, ...druhy }], t);
const stale = (w, tep, x) => ({ w: () => w, hr: i => (i < 240 ? 100 : tep), ...x }); // první minuty se tep ustaluje

async function pruchod(browser, base, sirka, vyska) {
  const T = `[${sirka} px] `, problems = [], obrazovky = [];
  const context = await browser.newContext({ viewport: { width: sirka, height: vyska }, locale: "cs-CZ", reducedMotion: "reduce" });
  context.setDefaultTimeout(8000);
  await context.route(u => u.protocol.startsWith("http") && !u.href.startsWith(base), r => { problems.push("cizí adresa " + r.request().url()); return r.abort(); });
  await context.addInitScript(() => { try {
    if (!localStorage.getItem("wattif.jazyk")) localStorage.setItem("wattif.jazyk", "cs");
    window.__pipnuti = 0; const puvodni = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__pipnuti++; return puvodni.call(this); };
  } catch (e) {} });
  const page = await context.newPage();
  page.on("console", m => { if (m.type() === "error" && !m.text().includes("interactive-widget")) problems.push("konzole: " + m.text()); });
  page.on("pageerror", e => problems.push("chyba skriptu: " + e.message));
  page.on("response", r => { if (r.status() >= 400) problems.push(r.status() + " " + r.url()); });
  await page.clock.install({ time: ZACATEK - 60000 });
  const S = "#obsah-vykon", text = async sel => (await page.locator(sel).first().innerText()).replace(/\u00a0/g, " ");
  const h1 = () => text(S + " h1"), vse = () => text(S), ma = async s => (await vse()).includes(s);
  const dal = s => page.clock.fastForward(s * 1000), nacti = async (kam = "/nova/") => { await page.goto(base + "/pwa.js"); await page.goto(base + kam); };
  const krok = async (label, fn) => { try { await fn(); } catch (e) { ok(T + label, false, String(e && e.message || e).split("\n").slice(0, 3).join(" ") + " na: " + (await page.innerText("main:not([hidden])").catch(() => "")).slice(0, 90).replace(/\s+/g, " ")); } };
  // Nejvýš 40 slov, jedno hlavní tlačítko a to je vidět bez posouvání, dotykové cíle aspoň 44 px
  const obrazovka = async (nazev, hlavnich = 1) => {
    const o = await page.evaluate(() => {
      const m = document.getElementById("obsah-vykon"), t = [...m.querySelectorAll(".krok > .tlacitko-hlavni, .krok > .tlacitko")], konec = m.querySelector(".tiche"), lista = document.querySelector(".lista");
      const dno = lista.hidden ? innerHeight : lista.getBoundingClientRect().top, vidim = e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= dno + 1; };
      const slova = x => x.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length; // varování chtěl autor navíc, do limitu se nepočítá
      return { slov: slova(m.innerText) - slova(m.querySelector(".varovani")?.innerText || ""), hlavnich: t.length, vidim: [...t, ...(konec ? [konec] : [])].every(vidim), siroka: document.documentElement.scrollWidth > innerWidth,
        male: [...m.querySelectorAll("button, summary, input:not([hidden])")].filter(b => b.getClientRects().length).filter(b => { const k = (b.closest("label") || b).getBoundingClientRect(); return k.width < 44 || k.height < 44; }).map(b => b.textContent || b.id) };
    });
    if (o.slov > 45 || o.hlavnich !== hlavnich || !o.vidim || o.siroka || o.male.length) obrazovky.push(nazev + " " + JSON.stringify(o));
  };
  const lehce = () => page.evaluate(() => { const r = s => document.querySelector("#obsah-vykon " + s).getBoundingClientRect(); return /[Ll]eh[ck]/.test(document.getElementById("obsah-vykon").innerText) && r(".usek").height < 0.8 * (r(".profil-testu").bottom - r(".zavod").bottom); });
  // Pokyn autora 25. 12. 2026: varování před přepálením je důrazné, vlastní plocha v barvě textu a velké písmo
  const prepal = async () => await text(S + " .varovani") === "Když to přepálíš, celé měření ztrácí smysl." && await page.evaluate(() => { const c = getComputedStyle(document.querySelector("#obsah-vykon .varovani")); return parseFloat(c.fontSize) >= 17 && c.backgroundColor === getComputedStyle(document.body).color; });
  const soubor = f => page.setInputFiles(S + " #fit", f);

  await krok("první den", async () => {
    await page.goto(base + "/pwa.js");
    await page.evaluate(p => { localStorage.setItem("aero.pos.v1", JSON.stringify([p])); localStorage.setItem("aero.v1", JSON.stringify({ areas: [], calc: { c_pwr: "220" } })); }, POZICE);
    await page.goto(base + "/nova/#vykon");
    ok(T + "před prvním měřením chce souhlas s Podmínkami a z nich vede zpátky na test", await h1() === "Výkon ve 2 pozicích" && await page.isDisabled('[data-akce="souhlasim"]') && await page.locator(S + ' a[href="/podminky.html?zpet=vykon"]').count() === 1);
    await page.check(S + " #souhlas"); await page.click(S + ' [data-akce="souhlasim"]');
    ok(T + "příprava: lehké tempo, pravidlo mluvení, 70 % závodních wattů pod čárou závodu", await lehce() && await ma("Celou dobu musíš v klidu mluvit celými větami") && await text("#watty") === "155" && await ma("závod 220 W"));
    ok(T + "příprava: po Měřit je na kole pozice 2, test začíná jí", await page.getAttribute(S + ' [data-prvni="2"]', "aria-pressed") === "true" && (await text(S + " .usek")).startsWith("2"));
    ok(T + "důrazné varování před přepálením je před startem", await prepal());
    await obrazovka("příprava");
    await page.clock.pauseAt(ZACATEK + 60000); // přesně po rozjezdu v souboru
    await page.click(S + ' [data-akce="start"]');
    ok(T + "jízda: velký čas, lehce, bez lišty a záhlaví", await h1() === "Pozice 2" && await text("#cas") === "20:00" && await lehce() && await page.locator(".lista").isHidden() && await page.locator(".hlavicka").isHidden());
    await obrazovka("jízda", 0);
    await page.click(S + ' [data-watty="-5"]');
    ok(T + "jízda: prvních 5 minut jde ubrat a změna zůstane uložená", await text("#watty") === "150" && await ma("Nemůžeš v klidu mluvit? Uber.") && await page.evaluate(() => JSON.parse(localStorage.getItem("aero.vykon")).w) === 150);
    await dal(301);
    ok(T + "důrazné varování před přepálením zůstává i za jízdy", await prepal());
    ok(T + "jízda: po 5 minutách už se watty jen drží", await ma("Lehce, 150 W") && await page.locator("#watty").count() === 0 && await text("#cas") === "14:59");
    await obrazovka("jízda 2", 0);
    await page.click(S + ' [data-akce="konec"]'); const otazka = await text(S + " .tiche"); await dal(6);
    ok(T + "Ukončit test se ptá podruhé a otázka po chvíli zmizí", otazka === "Opravdu ukončit?" && await text(S + " .tiche") === "Ukončit test" && await h1() === "Pozice 2");
    await nacti(); await page.locator(S + " #cas").waitFor();
    ok(T + "aplikace zavřená při jízdě se otevře rovnou na testu a čas běží dál", page.url().endsWith("#vykon") && await h1() === "Pozice 2" && /^14:5\d$/.test(await text("#cas")), await text("#cas"));
    await page.goBack(); await page.locator("#obsah h1").waitFor();
    ok(T + "Zpět vede na Domů i s lištou, test běží dál", await page.locator(".lista").isVisible() && await page.locator(".hlavicka").isVisible() && !await page.evaluate(() => "faze" in document.body.dataset));
    await page.evaluate(() => { window.__pipnuti = 0; }); await dal(893);
    ok(T + "konec intervalu pípne, i když je otevřená jiná obrazovka", await page.evaluate(() => window.__pipnuti) === 3, String(await page.evaluate(() => window.__pipnuti)));
    await page.evaluate(() => { location.hash = "#vykon"; }); await page.locator(S + " #video").waitFor();
    ok(T + "mezi pozicemi ukáže opačnou změnu než Měřit, s videem a kroky", await h1() === "Sniž sedlo o 15 mm" && /sedlo-dolu/.test(await page.getAttribute(S + " #video", "poster")) && (await text(S + " #krok-text")).length > 5);
    await page.evaluate(() => fetch("/nova/merit/video/sedlo-dolu.mp4")); await page.click(S + ' [data-akce="video-dal"]');
    await page.waitForFunction(() => !document.querySelector('#obsah-vykon [data-akce="video-zpet"]').disabled).then(() => ok(T + "video změny jde krokovat", true));
    await obrazovka("změna");
    await page.clock.pauseAt(ZACATEK + (60 + 1200 + 300) * 1000);
    await page.click(S + ' [data-akce="druha"]');
    ok(T + "druhá pozice jede stejné watty", await h1() === "Pozice 1" && await ma("Lehce, 150 W") && await page.locator("#watty").count() === 0);
    await dal(1201);
    ok(T + "po druhé pozici chce soubor z jízdy", await h1() === "Nahraj jízdu" && await page.locator(".lista").isVisible()); await obrazovka("čísla");
  });

  await krok("soubor z jízdy", async () => {
    await soubor({ name: "x.fit", mimeType: "application/octet-stream", buffer: Buffer.from("tohle neni fit soubor") }); await page.waitForFunction(() => document.getElementById("chyba").textContent);
    const vadny = await text("#chyba");
    await soubor(jizda(stale(150, 131), stale(150, 131), 1e9 - 86400)); await page.waitForFunction(v => document.getElementById("chyba").textContent !== v, vadny); const jiny = await text("#chyba");
    await soubor(jizda(stale(150, 131), { w: () => 150, hr: () => null })); await page.waitForFunction(v => document.getElementById("chyba").textContent !== v, jiny);
    ok(T + "vadný soubor, jiná jízda a záznam bez tepu řeknou, co je špatně", /nejde přečíst/.test(vadny) && /není jízda z tohoto testu/.test(jiny) && /chybí watty nebo tep/.test(await text("#chyba")), [vadny, jiny, await text("#chyba")].join(" | "));
    // Pozice nic nebere, jen tep ve druhém intervalu vyrostl o 4 %: jeden test sám se splete a řekne si o druhý
    await soubor(jizda(stale(150, 125), stale(150, 130))); await page.locator(S + ' [data-akce="ulozit"]').waitFor();
    ok(T + "výsledek jednoho testu si řekne o druhý", await h1() === "Pozice 2 přidává 6 W" && await ma("Rozdíl je 4,0 %, do 3 % je to šum měření.") && await ma("Jiný den ho zopakuj"), await vse()); await obrazovka("výsledek");
    await page.click(S + ' [data-akce="ulozit"]'); await page.waitForURL(/#vysledky$/);
    const u = await page.evaluate(() => { const a = JSON.parse(localStorage.getItem("aero.v1")); return { t: a.pwr.testy, pwr: a.calc.c_pwr, beh: localStorage.getItem("aero.vykon") }; });
    ok(T + "test se uloží vedle Kalkulačky a rozjetý test zmizí", u.t.length === 1 && u.t[0].mereni === "p2" && u.t[0].intervaly.map(i => [i.poz, i.w, i.tep].join()).join(" ") === "2,150,125 1,150,130" && u.pwr === "220" && u.beh === null, JSON.stringify(u));
    ok(T + "Výsledky ukážou verdikt testu", /Test výkonu\s*Pozice 2 přidává 6 W/.test(await text("#obsah-vysledky")), (await text("#obsah-vysledky")).slice(0, 300));
    await page.click('nav.lista [data-cil="domu"]');
    ok(T + "Domů: stačí jeden test, po výkonu doma už ven nemusí", await page.locator('.zastavka.je-hotovo a[href="#cda"]').count() === 1);
  });

  await krok("druhý den", async () => {
    const DEN = ZACATEK + 864e5;
    await page.clock.pauseAt(DEN);
    await page.evaluate(() => { location.hash = "#vykon"; }); await page.locator(S + ' [data-akce="start"]').waitFor();
    ok(T + "druhý test začíná opačnou pozicí a stejnými watty", await page.getAttribute(S + ' [data-prvni="1"]', "aria-pressed") === "true" && await text("#watty") === "150");
    await page.clock.pauseAt(DEN + 60e3); await page.click(S + ' [data-akce="start"]'); await dal(1201);
    ok(T + "do pozice 2 vede změna z Měřit", await h1() === "Zvedni sedlo o 15 mm");
    await page.clock.pauseAt(DEN + 1560e3); await page.click(S + ' [data-akce="druha"]'); await dal(1201);
    await soubor(jizda(stale(150, 125), stale(150, 130), 1e9 + 86400)); await page.locator(S + ' [data-akce="ulozit"]').waitFor();
    ok(T + "opačné pořadí vyruší růst tepu: pozice výkon nebere", await h1() === "Pozice 2 výkon nebere" && await ma("Spojeno ze dvou testů"), await vse());
    await page.evaluate(() => { window.__plno = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("", "QuotaExceededError"); }; });
    await page.click(S + ' [data-akce="ulozit"]');
    ok(T + "plné úložiště: výsledek zůstane na obrazovce a aplikace to řekne", /Uložit se nepodařilo/.test(await text("#hlaseni")) && await h1() === "Pozice 2 výkon nebere");
    await page.evaluate(() => { Storage.prototype.setItem = window.__plno; }); await page.click(S + ' [data-akce="ulozit"]'); await page.waitForURL(/#vysledky$/);
    const D = await text("#obsah-vysledky");
    ok(T + "deník má oba testy, novější spojený se starším", /Test výkonu\s*Pozice 2 výkon nebere[\s\S]*Test výkonu\s*Pozice 2 přidává 6 W/.test(D), D.slice(0, 400));
  });

  await krok("čísla ručně a neplatný test", async () => {
    const beh = x => page.evaluate(([x, z]) => localStorage.setItem("aero.vykon", typeof x === "string" ? x : JSON.stringify(Object.assign({ prvni: 2, w: 150, mereni: null, od: [z, z + 15e5] }, x))), [x, ZACATEK - 9e6]);
    await beh({}); await nacti("/nova/#vykon"); await page.locator(S + " summary").click();
    const presah = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (presah > 0 || await page.locator(S + " [data-cislo]").evaluateAll(e => e.some(i => i.getBoundingClientRect().width < 80))) obrazovky.push("opsaná čísla přesahují o " + presah + " px nebo jsou pole úzká");
    await page.click(S + ' [data-akce="spocitat"]');
    ok(T + "prázdná čísla ukážou rozsah a zůstanou označená", /50 až 600/.test(await text("#chyba-cisel")) && await page.locator(S + ' [aria-invalid="true"]').count() === 4);
    for (const [poz, w, tep] of [[2, "146", "122"], [1, "155,5", "127"]]) { await page.fill(`[data-cislo="w"][data-poz="${poz}"]`, w); await page.fill(`[data-cislo="tep"][data-poz="${poz}"]`, tep); }
    await page.click(S + ' [data-akce="spocitat"]');
    ok(T + "slabší šlapání test zneplatní a uložit nejde", await h1() === "Test neplatí" && await ma("V pozici 2 byly watty o 6 % nižší a tep taky.") && await page.locator('[data-akce="ulozit"]').count() === 0, await vse()); await obrazovka("neplatí");
    await page.click(S + ' [data-akce="znovu"]'); ok(T + "zopakovat začne od přípravy", await page.locator(S + ' [data-akce="start"]').isVisible() && await page.evaluate(() => localStorage.getItem("aero.vykon")) === null);
    // Rozjetý a opuštěný test, poškozené hodnoty
    const vady = [];
    for (const x of ["{", "5", "null", "[]", { od: [ZACATEK - 5 * 3600e3] }, { od: [] }, { od: ["x"] }, { od: [4e12] }, { prvni: 3 }, { w: "150" }, { w: 1e9 }]) {
      await beh(x); await nacti("/nova/#vykon"); if (!await page.locator(S + ' [data-akce="start"]').isVisible().catch(() => false)) vady.push(JSON.stringify(x));
    }
    ok(T + "opuštěný test a poškozené hodnoty začnou od přípravy", !vady.length, vady.join());
    await page.evaluate(() => { localStorage.setItem("aero.pos.v1", JSON.stringify([null, 5, { id: 5, merit: { zmena: "sedlo-nahoru" } }, { id: "a", merit: { zmena: "constructor" } }, { id: "b", merit: { zmena: "sedlo-nahoru", mm: "<img src=x>" } }]));
      localStorage.setItem("aero.v1", JSON.stringify({ calc: { c_pwr: "x" }, pwr: { testy: [null, 5, { datum: "2026", intervaly: "x" }, { datum: "2026-12-01T00:00:00Z", w: "<b>", intervaly: [{ poz: 1, w: 150, tep: 130, kad: "x" }, { poz: 2, w: 150, tep: 130 }] }] } })); });
    await beh({ mereni: "b", od: [await page.evaluate(() => Date.now()) - 1300e3] }); await nacti("/nova/#vykon");
    ok(T + "neznámá výška sedla: jen přechod do pozice, žádné cizí HTML", await h1() === "Přejdi do pozice 1" && !await page.locator(S + " img, " + S + " video").count(), await h1());
    await nacti("/nova/#vysledky"); ok(T + "poškozené testy Výsledky nerozbijí", /Test výkonu/.test(await text("#obsah-vysledky")));
    await page.evaluate(() => localStorage.setItem("aero.v1", JSON.stringify({ pwr: { hotovo: "2026-12-01T09:00:00.000Z" } }))); await nacti("/nova/#vysledky");
    ok(T + "test ze současné aplikace otevřou Výsledky tam", await page.locator('#obsah-vysledky a[href="/#aero-pow"]').count() === 1);
  });

  ok(T + "na každé obrazovce nejvýš 45 slov, tlačítko vidět bez posouvání, cíle aspoň 44 px", !obrazovky.length, obrazovky.join("\n    "));
  ok(T + "bez chyb v konzoli a cizích požadavků", !problems.length, problems.slice(0, 6).join("\n    "));
  await context.close();
}

async function naSirku(browser, base) {
  const page = await browser.newPage({ viewport: { width: 860, height: 412 } }), vady = [];
  await page.goto(base + "/pwa.js");
  await page.evaluate(p => { localStorage.setItem("wattif.jazyk", "cs"); localStorage.setItem("aero.terms", JSON.stringify({ v: "2.1" })); localStorage.setItem("aero.pos.v1", JSON.stringify([p])); localStorage.setItem("aero.v1", JSON.stringify({ calc: { c_pwr: "220" } })); }, POZICE);
  for (const [n, od] of [["jízda", [-60e3]], ["jízda po 5 min", [-600e3]], ["změna", [-1300e3]], ["jízda 2", [-2000e3, -60e3]]]) {
    await page.evaluate(od => localStorage.setItem("aero.vykon", JSON.stringify({ prvni: 2, w: 155, mereni: "p2", od: od.map(x => Date.now() + x) })), od);
    await page.goto(base + "/pwa.js"); await page.goto(base + "/nova/"); await page.locator("#obsah-vykon h1").waitFor();
    const o = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight); if (o > 0) vady.push(n + " o " + o + " px delší");
  }
  ok("telefon na šířku (držák na řídítkách): při testu je všechno vidět najednou", !vady.length, vady.join());
  await page.close();
}

(async () => {
  const server = await startServer(), base = "http://127.0.0.1:" + server.address().port;
  const limit = setTimeout(() => { console.log("✗ test se nestihl do " + LIMIT_MS / 1000 + " s"); process.exit(1); }, LIMIT_MS);
  const browser = await require("playwright")[ENGINE].launch(), t0 = Date.now();
  await Promise.all([pruchod(browser, base, 412, 800), pruchod(browser, base, 1000, 800), naSirku(browser, base)]);
  await browser.close(); server.close(); clearTimeout(limit);
  console.log("\nÚspěšných: " + passed + ", neúspěšných: " + failed + ", doba " + Math.round((Date.now() - t0) / 1000) + " s");
  process.exit(failed ? 1 : 0);
})();
