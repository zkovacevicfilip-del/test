// Testy trasy „doma, nebo venku“ a CdA z jízdy v nové aplikaci (nova/cda/). Spuštění: node tests/cda.js (součást npm test), ENGINE=webkit pro Safari.
// Porovnání pozic a hledání kol zkouší tests/cda.test.mjs v repozitáři wattIF. Tady jde o celý průchod na 412 a 1000 px se spočítanou
// jízdou, která má známé CdA (data.js, venku). Hlavní je, že stačí jeden test, že bezvětří je zdůrazněné, že test přežije zavření
// aplikace a že výsledek patří k pozicím z Měřit. Že to vyjde i na skutečném okruhu s větrem a provozem, tenhle test neví.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), ENGINE = process.env.ENGINE || "chromium", LIMIT_MS = 110000;
const { venku } = require("./data.js");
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

const ZACATEK = (1e9 + 631065600) * 1000; // fit() z data.js začíná záznam v čase 1e9 (hodiny .fit)
const BLOKY = [[2, 2], [1, 4], [2, 2]], CDA = { 1: 0.262, 2: 0.25 };
const JIZDA = venku({ bloky: BLOKY, cda: p => CDA[p] }), VITR = venku({ bloky: BLOKY, cda: (p, k) => 0.255 + (k % 2 ? 0.02 : -0.02) });
const zMeritu = (id, merit) => ({ id, rid: id, name: "Pozice " + (merit.zmena ? "2: Sedlo je výš" : "1"), date: "2021-09-01T09:00:00.000Z", views: [{ view: "right" }], merit });
const POZICE = [zMeritu("p1", { nazev: "Pozice 1", zmena: null, mm: null }), zMeritu("p2", { nazev: "Pozice 2: Sedlo je výš", zmena: "sedlo-nahoru", mm: 15 })];
/** Čas na 90 km (s) při 220 W, 84 kg, 20 °C a 300 m n. m., nezávisle na aplikaci: Newtonova metoda. */
const cas = cda => { const r = 101325 * (1 - 2.25577e-5 * 300) ** 5.25588 / (287.058 * 293.15), f = 0.004 * 84 * 9.80665; let x = 10; for (let i = 0; i < 50; i++) x -= (0.5 * r * cda * x ** 3 + f * x - 220 * 0.975) / (1.5 * r * cda * x * x + f); return 90000 / x; };
const sekund = s => { const [m, x] = s.split(":"); return +m * 60 + +x; };

async function pruchod(browser, base, sirka, vyska) {
  const T = `[${sirka} px] `, problems = [], obrazovky = [];
  const context = await browser.newContext({ viewport: { width: sirka, height: vyska }, locale: "cs-CZ", reducedMotion: "reduce" });
  context.setDefaultTimeout(8000);
  await context.route(u => u.protocol.startsWith("http") && !u.href.startsWith(base), r => { problems.push("cizí adresa " + r.request().url()); return r.abort(); });
  await context.addInitScript(() => { try { if (!localStorage.getItem("wattif.jazyk")) localStorage.setItem("wattif.jazyk", "cs"); } catch (e) {} });
  const page = await context.newPage();
  page.on("console", m => { if (m.type() === "error" && !m.text().includes("interactive-widget")) problems.push("konzole: " + m.text()); });
  page.on("pageerror", e => problems.push("chyba skriptu: " + e.message));
  page.on("response", r => { if (r.status() >= 400) problems.push(r.status() + " " + r.url()); });
  await page.clock.install({ time: ZACATEK - 60000 });
  const S = "#obsah-cda", text = async sel => (await page.locator(sel).first().innerText()).replace(/\u00a0/g, " "), h1 = () => text(S + " h1"), ma = async s => (await text(S)).includes(s);
  const klik = async a => { await page.click(`${S} [data-akce="${a}"]`); await page.clock.runFor(1000); }, nacti = async (kam = "/nova/") => { await page.goto(base + "/pwa.js"); await page.goto(base + kam); };
  const uloz = (k, x) => page.evaluate(([k, x]) => localStorage.setItem(k, typeof x === "string" ? x : JSON.stringify(x)), [k, x]), cti = k => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
  const krok = async (label, fn) => { try { await fn(); } catch (e) { ok(T + label, false, String(e && e.message || e).split("\n").slice(0, 3).join(" ") + " na: " + (await page.innerText("main:not([hidden])").catch(() => "")).slice(0, 90).replace(/\s+/g, " ")); } };
  // Nejvýš 40 slov, jedno hlavní tlačítko (u volby dvě karty) a to je vidět bez posouvání, dotykové cíle aspoň 44 px
  const obrazovka = async (nazev, volba = false) => {
    const o = await page.evaluate(volba => {
      const m = document.getElementById("obsah-cda"), t = [...m.querySelectorAll(volba ? ".volba" : ".krok > .tlacitko-hlavni")], konec = m.querySelector(".tiche"), lista = document.querySelector(".lista");
      const dno = lista.hidden ? innerHeight : lista.getBoundingClientRect().top, vidim = e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= dno + 1; };
      return { slov: m.innerText.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length, hlavnich: t.length, vidim: [...t, ...(konec ? [konec] : [])].every(vidim), siroka: document.documentElement.scrollWidth > innerWidth,
        male: [...m.querySelectorAll("a, button, summary, select, input:not([hidden])")].filter(b => b.getClientRects().length).filter(b => { const k = b.getBoundingClientRect(); return k.width < 44 || k.height < 44; }).map(b => b.textContent || b.id) };
    }, volba);
    if (o.slov > 40 || o.hlavnich !== (volba ? 2 : 1) || !o.vidim || o.siroka || o.male.length) obrazovky.push(nazev + " " + JSON.stringify(o));
  };
  const chyba = async f => { const drive = await text("#chyba"); await page.setInputFiles(S + " #fit", f); await page.waitForFunction(d => { const x = document.getElementById("chyba").textContent; return x && x !== d; }, drive); return text("#chyba"); };
  /** Rozjetý test se podvrhne časy klepnutí podle jízdy: rovnou se nahrává soubor. */
  const nahraj = async (j, mereni = null, x) => { await uloz("aero.cda", { prvni: 2, mereni, casy: j.casti.flat().map(s => ZACATEK + s * 1000) }); await nacti("/nova/#cda"); if (x) await page.setInputFiles(S + " #fit", x); };

  await krok("trasa: stačí jeden test", async () => {
    await page.goto(base + "/pwa.js");
    await uloz("aero.pos.v1", [{ ...POZICE[0], area: { m2: 0.35 } }, POZICE[1]]); await uloz("aero.v1", { areas: [], calc: { c_pwr: "220", c_mr: "75", c_mb: "9" } });
    await page.goto(base + "/nova/");
    ok(T + "Domů: po pozici a čelní ploše zbývá jeden test, doma, nebo venku", await page.locator("#obsah .zastavka-odkaz").count() === 3 && /Test doma, nebo venku/.test(await text('#obsah [aria-current="step"]')) && /stačí jeden/.test(await text('#obsah [aria-current="step"]')) && await page.getAttribute(".postup-draha", "aria-valuenow") === "75");
    await page.locator('#obsah a.tlacitko-hlavni:visible').click(); await page.locator(S + " h1").waitFor();
    ok(T + "před prvním měřením chce souhlas s Podmínkami a z nich vede zpátky", await page.isDisabled('[data-akce="souhlasim"]') && await page.locator(S + ' a[href="/podminky.html?zpet=cda"]').count() === 1);
    await page.check(S + " #souhlas"); await klik("souhlasim");
    ok(T + "volba: buď doma, nebo venku, doma je první", await h1() === "Kde budeš měřit?" && (await page.locator(S + " .volba").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim()).join("|") === "Doma watty, 2 × 20 min|Venku vzduch, 8 kol" && await page.locator('.lista [data-cil="merit"][aria-current="page"]').count() === 1);
    await obrazovka("volba", true);
    await page.click(S + " a.volba"); await page.locator("#obsah-vykon h1").waitFor();
    ok(T + "doma vede na výkon 2 × 20 minut a Zpět na volbu", await text("#obsah-vykon h1") === "Výkon ve 2 pozicích" && await page.goBack().then(() => page.locator(S + " .volba").first().waitFor()).then(() => true));
  });

  await krok("příprava a jízda venku", async () => {
    await klik("venku");
    ok(T + "příprava 1: co je potřeba na kole", await ma("wattmetr") && await ma("snímač rychlosti") && await ma("cyklopočítač s výškoměrem") && await ma("nářadí")); await obrazovka("příprava 1");
    await klik("dal"); const vitr = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#obsah-cda .dulezite strong")).fontSize));
    ok(T + "příprava 2: Bez větru je zdůrazněné", await text(S + " .dulezite strong") === "Bez větru" && vitr >= 24 && await ma("1 až 2 km") && await ma("bez brzdění")); await obrazovka("příprava 2");
    await klik("dal"); ok(T + "příprava 3: pořadí 2, 4 a 2, po Měřit je na kole pozice 2", (await text(S + " .poradi")).replace(/\s+/g, " ") === "2 kola Pozice 2 4 kola Pozice 1 2 kola Pozice 2" && await page.getAttribute(S + ' [data-prvni="2"]', "aria-pressed") === "true"); await obrazovka("příprava 3");
    await page.click(S + ' [data-prvni="1"]'); const jinak = (await text(S + " .poradi")).replace(/\s+/g, " "); await page.click(S + ' [data-prvni="2"]');
    ok(T + "pozice na kole jde přepnout, tlačítko Zpět vede o krok zpátky", jinak === "2 kola Pozice 1 4 kola Pozice 2 2 kola Pozice 1" && await klik("zpet").then(h1) === "Kde jet"); await klik("dal");
    const [a, b, c] = JIZDA.casti.map(x => x.map(s => ZACATEK + s * 1000));
    await page.clock.pauseAt(a[0]); await klik("start");
    ok(T + "venku: jen pozice a počet kol, bez lišty a záhlaví, telefon do kapsy", await h1() === "Pozice 2" && /2\s*kola/.test(await text(S + " .kolik-kol")) && await ma("Telefon do kapsy") && await page.locator(".lista").isHidden() && await page.locator(".hlavicka").isHidden()); await obrazovka("jízda 1");
    await page.click(S + ' [data-akce="konec"]'); const otazka = await text(S + " .tiche"); await page.clock.fastForward(6000);
    ok(T + "Ukončit test se ptá podruhé a otázka po chvíli zmizí", otazka === "Opravdu ukončit?" && await text(S + " .tiche") === "Ukončit test" && await h1() === "Pozice 2");
    await nacti(); await page.locator(S + " .kolik-kol").waitFor();
    ok(T + "aplikace zavřená při jízdě se otevře rovnou na testu", page.url().endsWith("#cda") && await h1() === "Pozice 2");
    await page.clock.pauseAt(a[1]); await page.dblclick(S + ' [data-akce="klepnuto"]');
    ok(T + "po 1. části vede změna zpátky do pozice 1 s videem, dvojí klepnutí ji nepřeskočí", await h1() === "Sniž sedlo o 15 mm" && /sedlo-dolu/.test(await page.getAttribute(S + " #video", "poster")) && (await text(S + " #krok-text")).length > 5, await h1()); ok(T + "návod venku nemluví o trenažéru", !/trenaž/i.test(await text(S)), await text(S + " #krok-text")); await obrazovka("změna 1");
    await page.clock.pauseAt(b[0]); await klik("klepnuto");
    ok(T + "2. část: 4 kola v pozici 1", await h1() === "Pozice 1" && /4\s*kola/.test(await text(S + " .kolik-kol"))); await obrazovka("jízda 2");
    await page.clock.pauseAt(b[1]); await klik("klepnuto"); ok(T + "do pozice 2 vede změna z Měřit", await h1() === "Zvedni sedlo o 15 mm");
    await page.clock.pauseAt(c[0]); await klik("klepnuto"); await page.clock.pauseAt(c[1]); await klik("klepnuto");
    ok(T + "po 3. části chce soubor a řekne, že zůstane v telefonu", await h1() === "Nahraj jízdu" && await ma("Zůstane v telefonu") && await page.locator(".lista").isVisible()); await obrazovka("soubor");
  });

  await krok("vadný soubor", async () => {
    const vady = [await chyba({ name: "x.fit", mimeType: "application/octet-stream", buffer: Buffer.from("tohle neni fit soubor") }), await chyba(JIZDA.soubor(undefined, 1e9 - 86400)), await chyba(JIZDA.soubor(r => ({ ...r, w: null, alt: null }))),
      await chyba(JIZDA.soubor(({ lat, lon, ...r }) => r)), await chyba(JIZDA.soubor((r, i) => (i >= JIZDA.casti[1][0] ? { ...r, v: 0, w: 0 } : r)))];
    ok(T + "vadný soubor, jiná jízda, chybějící snímače, GPS i kola řeknou, co je špatně", ["nejde přečíst", "není jízda z tohoto testu", "V záznamu chybí: watty, výška.", "V záznamu chybí: GPS.", "V pozici 1 chybí 2 celá kola"].every((x, i) => vady[i].includes(x)), vady.join(" | "));
    await obrazovka("soubor s chybou");
  });

  await krok("výsledek a uložení", async () => {
    await page.setInputFiles(S + " #fit", JIZDA.soubor()); await page.locator(S + ' [data-akce="ulozit"]').waitFor();
    const nadpis = await h1(), cisla = (await page.locator(S + " .dvojice dd").allInnerTexts()).map(x => parseFloat(x.replace(",", "."))), ceka = cas(CDA[1]) - cas(CDA[2]), min = /^Pozice 2 je o (\d+:\d\d) min rychlejší$/.exec(nadpis);
    ok(T + "výsledek v minutách sedí s nezávislým výpočtem", min && Math.abs(sekund(min[1]) - ceka) < 4 && cisla.every((x, i) => Math.abs(x - CDA[i + 1]) <= 0.001), nadpis + " čekáno " + ceka.toFixed(1) + " s, " + cisla);
    const [, od, po] = /nejmíň o (\d+:\d\d), nejvýš o (\d+:\d\d) min/.exec(await text(S + " .popis"));
    ok(T + "rozsah je kolem výsledku a pozice 2 už na kole je", sekund(od) <= sekund(min[1]) && sekund(po) >= sekund(min[1]) && !await ma("Přejdi"));
    ok(T + "teplota je ze souboru, hmotnost z Kalkulačky, obojí schované v Upřesnit", !await page.locator(S + " details").evaluate(d => d.open) && await page.inputValue('[data-upresnit="temp"]') === "12" && await page.inputValue('[data-upresnit="m"]') === "84"); await obrazovka("výsledek");
    await page.click(S + " summary"); await page.fill('[data-upresnit="m"]', "abc"); await page.press('[data-upresnit="m"]', "Tab"); const vada = await page.locator('[data-upresnit="m"][aria-invalid="true"]').count(), drzi = await h1();
    await page.fill('[data-upresnit="m"]', "84"); await page.selectOption('[data-upresnit="naboj"]', "1"); await page.waitForFunction(() => parseFloat(document.querySelector("#obsah-cda .dvojice dd").innerText.replace(",", ".")) > 0.265);
    ok(T + "Upřesnit: vadné číslo se označí, wattmetr v náboji CdA přepočítá", vada === 1 && drzi === nadpis); await page.selectOption('[data-upresnit="naboj"]', "");
    await page.evaluate(() => { window.__plno = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("", "QuotaExceededError"); }; }); await klik("ulozit");
    ok(T + "plné úložiště: výsledek zůstane na obrazovce a aplikace to řekne", /Uložit se nepodařilo/.test(await text("#hlaseni")) && await h1() === nadpis, await text("#hlaseni") + " / " + await h1());
    await page.evaluate(() => { Storage.prototype.setItem = window.__plno; }); await klik("ulozit"); await page.waitForURL(/#vysledky$/);
    const P = await cti("aero.pos.v1"), k = await cti("aero.v1");
    ok(T + "CdA se uloží k oběma pozicím z Měřit, lepší do Kalkulačky a rozjetý test zmizí", P.length === 2 && P.every((r, i) => r.cda.source === "jízda" && r.cda.laps === 4 && Math.abs(r.cda.value - CDA[i + 1]) < 0.001 && r.cda.sd >= 0 && r.merit) && k.calc.c_cda === "0.25" && await cti("aero.cda") === null, JSON.stringify([P.map(r => r.cda), k.calc]));
    ok(T + "Výsledky ukážou stejné minuty a trasa je hotová", (await text("#obsah-vysledky .hero-cislo")).replace(/\s+/g, " ").trim() === min[1] + " min" && await page.locator("#obsah-vysledky .dalsi-krok").count() === 0, await text("#obsah-vysledky .hero"));
    await page.click('nav.lista [data-cil="domu"]'); ok(T + "Domů: test je hotový i bez toho domácího", await page.getAttribute(".postup-draha", "aria-valuenow") === "100" && await text("#obsah h1") === "Trasa je hotová");
  });

  await krok("vítr, bez Měřit a poškozená data", async () => {
    await page.evaluate(() => localStorage.removeItem("aero.pos.v1")); await nahraj(VITR, null, VITR.soubor()); await page.locator(S + ' [data-akce="znovu"]').waitFor();
    ok(T + "kola, která se hodně liší: test neplatí kvůli větru a uložit nejde", await h1() === "Test neplatí" && await ma("nejspíš kvůli větru") && await page.locator('[data-akce="ulozit"]').count() === 0); await obrazovka("vítr");
    await klik("znovu"); ok(T + "zopakovat začne od přípravy", await h1() === "CdA z jízdy" && await cti("aero.cda") === null);
    const stejne = venku({ bloky: BLOKY, cda: (p, k) => 0.255 + (k % 2 ? 0.001 : -0.001) }); await nahraj(stejne, null, stejne.soubor(({ temp, ...r }) => r)); await page.locator(S + ' [data-akce="ulozit"]').waitFor();
    await obrazovka("doplnit teplotu"); ok(T + "neprůkazný rozdíl: obě stejně rychlé, chybějící teplotu nabídne doplnit", await h1() === "Obě jsou stejně rychlé" && await ma("Rozdíl v odporu je nejvýš") && await page.locator(S + " details").evaluate(d => d.open));
    await klik("ulozit"); await page.waitForURL(/#vysledky$/); const P = await cti("aero.pos.v1");
    ok(T + "bez Měřit vzniknou Pozice 1 a Pozice 2", P.map(r => r.name).join() === "Pozice 1,Pozice 2" && P.every(r => r.cda.source === "jízda" && r.id && r.rid) && /Pozice 1, Pozice 2/.test(await text("#obsah-vysledky")), JSON.stringify(P).slice(0, 200));
    await nahraj(JIZDA, null, JIZDA.soubor(r => ({ ...r, w: r.w * 3 }))); await page.locator(S + ' [data-akce="znovu"]').waitFor(); ok(T + "nesmyslné CdA se nevydává za výsledek", await h1() === "Test neplatí" && await ma("to na kole nebývá"), await text(S)); await obrazovka("nesmysl");
    const ted = await page.evaluate(() => Date.now()), vady = [];
    for (const x of ["{", "5", "null", "[]", { prvni: 2, casy: [] }, { prvni: 2, casy: ["x"] }, { prvni: 2, casy: [4e12] }, { prvni: 3, casy: [ted - 1e3] }, { prvni: 2, casy: [ted - 1e3, ted - 5e3] }, { prvni: 2, casy: [ted - 4 * 3600e3] }, { prvni: 2, casy: [1, 2, 3, 4, 5, 6, 7] }]) {
      await uloz("aero.cda", x); await nacti("/nova/#cda"); if (await h1().catch(() => "") !== "Kde budeš měřit?") vady.push(JSON.stringify(x));
    }
    ok(T + "opuštěný test a poškozené hodnoty začnou od volby", !vady.length, vady.join());
    await uloz("aero.pos.v1", [null, 5, { id: "b", merit: { zmena: "sedlo-nahoru", mm: "<img src=x>" } }]); await uloz("aero.cda", { prvni: 2, mereni: "b", casy: [ted - 9e5, ted - 6e5] }); await nacti("/nova/#cda");
    ok(T + "neznámá výška sedla: jen přechod do pozice, žádné cizí HTML", await h1() === "Přejdi do pozice 1" && !await page.locator(S + " img, " + S + " video").count(), await h1()); await obrazovka("přejdi");
    await page.evaluate(() => localStorage.removeItem("aero.cda")); await nacti("/nova/#kalkulacka"); await page.click("[data-zjistit]"); await page.locator(S + " h1").waitFor();
    ok(T + "Změřit své CdA v Kalkulačce vede rovnou na test venku", await h1() === "CdA z jízdy" && await ma("Na kole potřebuješ"));
  });

  ok(T + "na každé obrazovce nejvýš 40 slov, tlačítko vidět bez posouvání, cíle aspoň 44 px", !obrazovky.length, obrazovky.join("\n    "));
  ok(T + "bez chyb v konzoli a cizích požadavků", !problems.length, problems.slice(0, 6).join("\n    "));
  await context.close();
}

async function naSirku(browser, base) {
  const page = await browser.newPage({ viewport: { width: 860, height: 412 } }), vady = [];
  await page.goto(base + "/pwa.js");
  await page.evaluate(p => { localStorage.setItem("wattif.jazyk", "cs"); localStorage.setItem("aero.terms", JSON.stringify({ v: "2.1" })); localStorage.setItem("aero.pos.v1", JSON.stringify(p)); }, POZICE);
  for (const [n, ...casy] of [["jízda 1", -60e3], ["změna", -300e3, -60e3], ["jízda 2", -300e3, -200e3, -60e3]]) {
    await page.evaluate(casy => localStorage.setItem("aero.cda", JSON.stringify({ prvni: 2, mereni: "p2", casy: casy.map(x => Date.now() + x) })), casy);
    await page.goto(base + "/pwa.js"); await page.goto(base + "/nova/"); await page.locator("#obsah-cda h1").waitFor();
    const o = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight); if (o > 0) vady.push(n + " o " + o + " px delší");
  }
  ok("telefon na šířku: při testu je všechno vidět najednou", !vady.length, vady.join());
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
