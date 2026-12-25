// Jazyky nové aplikace (/nova/): slovník každého jazyka je úplný a celá aplikace se podle volby opravdu přeloží.
// 1) Slovníky nova/texty/: stejné klíče a zástupci {x} jako v češtině, žádná věta zůstala česky nebo anglicky, kód nezná jiné klíče.
// 2) Průchod v každém jazyce z nova/vice/jazyky.js na 412 px: registrace, všechny obrazovky, celé měření. Nic nepřetéká,
//    hlavní tlačítko je vidět bez posouvání, nikde nezůstal klíč ani čeština.
// 3) Výchozí angličtina a změna jazyka: v registraci platí i v aplikaci, ve Více i v registraci.
// Že je překlad přirozený, test neví. Spuštění: node tests/jazyky.js [kódy oddělené čárkou], ENGINE=webkit pro Safari.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), ENGINE = process.env.ENGINE || "chromium", SUPABASE = "https://shwcmsuxdhgcelainmnt.supabase.co";
const { jezdec, nahradni } = require("./jezdec.js");
let passed = 0, failed = 0;
function ok(label, cond, detail) { if (cond) { passed++; console.log("✓ " + label); } else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); } }

// ---------- 1) slovníky ----------
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: "cs" } };
require(path.join(ROOT, "nova/vice/jazyky.js"));
const VSECHNY = globalThis.wattifJazyky.JAZYKY, JEN = process.argv[2] && process.argv[2].split(",");
const JAZYKY = VSECHNY.filter(j => !JEN || JEN.includes(j.kod));
const slovnik = kod => { const f = path.join(ROOT, "nova/texty", kod + ".js"); if (!fs.existsSync(f)) return null; delete globalThis.wattifTexty; delete require.cache[f]; require(f); return globalThis.wattifTexty; };
const CS = slovnik("cs"), EN = slovnik("en"), KLICE = Object.keys(CS);
const zastupci = s => (s.match(/\{\w+\}/g) || []).sort().join();
{
  const bezSeznamu = fs.readdirSync(path.join(ROOT, "nova/texty")).filter(f => !VSECHNY.some(j => j.kod + ".js" === f));
  ok("každý slovník je v nabídce jazyků, výchozí angličtina taky", !bezSeznamu.length && VSECHNY.some(j => j.kod === "en"), bezSeznamu.join());
  for (const { kod } of JAZYKY) {
    const T = slovnik(kod), vady = [], stejne = [];
    if (!T) { ok(kod + ": slovník", false, "chybí nova/texty/" + kod + ".js"); continue; }
    if (Object.keys(T).join() !== KLICE.join()) vady.push("jiné klíče: " + [...KLICE.filter(k => !(k in T)), ...Object.keys(T).filter(k => !(k in CS))].slice(0, 5));
    for (const k of KLICE) {
      const s = T[k] || "";
      if (!s.trim() || s !== s.trim()) vady.push(k + " prázdné nebo s mezerou");
      if (zastupci(s) !== zastupci(CS[k])) vady.push(k + " zástupci " + s);
      if (/[<>&"]/.test(s)) vady.push(k + " znak HTML");
      // Věta (3 a víc slov) stejná jako anglicky nebo česky je nejspíš zapomenutý překlad, příbuzné jazyky jich pár mají
      for (const [jiny, J] of [["cs", CS], ["en", EN]]) if (kod !== jiny && s === J[k] && s.split(/\s+/).length > 2 && /\p{L}{4}/u.test(s)) stejne.push(k + " není přeložené: " + s);
    }
    if (stejne.length > (["sk", "pl", "sl", "hr", "sr-Latn", "bs"].includes(kod) ? 20 : 0)) vady.push(...stejne);
    try { new RegExp(T["e.brneni"], "iu"); } catch (e) { vady.push("e.brneni není výraz"); }
    ok(kod + ": slovník je úplný a přeložený", !vady.length, vady.slice(0, 6).join(" | "));
  }
  // Klíče v kódu: celé i složené (`e.${chyba}` = začátek „e.“)
  const soubory = ["app.js", "index.html", "jazyk.js", "kalkulacka/app.js", "kalkulacka/pole.js", "kalkulacka/vypocet.js", "vysledky/app.js", "vysledky/vypocty.js", "profil/app.js", "vice/app.js", "merit/app.js", "merit/zmeny.js", "ucet/app.js", "ucet/index.html"];
  const kod = soubory.map(f => fs.readFileSync(path.join(ROOT, "nova", f), "utf8")).join("\n");
  const cele = new Set([...kod.matchAll(/['"`]([a-z][\w-]*(?:\.[\w-]+)*)['"`]/gi)].map(m => m[1])), casti = [...kod.matchAll(/`((?:[a-z]+\.)?)\$\{[^`]*?\}((?:\.\w+)?)`/gi)].map(m => [m[1], m[2]]).filter(([a, b]) => a || b);
  const prime = [...new Set([...kod.matchAll(/\bt\('([^']+)'/g), ...kod.matchAll(/data-t(?:-popis)?="([^"]+)"/g), ...kod.matchAll(/"text": "([^"]+)"/g)].map(m => m[1]))];
  ok("kód používá jen klíče, které slovník má (" + prime.length + ")", prime.length > 250 && prime.every(k => k in CS), prime.filter(k => !(k in CS)).join());
  const zbytecne = KLICE.filter(k => !cele.has(k) && !casti.some(([a, b]) => k.startsWith(a) && k.endsWith(b)));
  ok("slovník nemá texty, které aplikace nepoužívá", !zbytecne.length, zbytecne.join());
}

// ---------- 2) a 3) prohlížeč ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2" };
const startServer = () => new Promise(r => { // účty zapnuté s testovacím klíčem jako v tests/ucet.js
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    if (p === "/nova/ucet/ucet.js") res.end(fs.readFileSync(f, "utf8").replace(/const KLIC = '[^']*'/, "const KLIC = 'sb_publishable_test'")); else fs.createReadStream(f).pipe(res);
  });
  server.listen(0, "127.0.0.1", () => r(server));
});
const TURNSTILE = "window.turnstile = { render(kde, o) { setTimeout(() => o.callback('zeton'), 5); return 'w'; }, remove() {} };";
const strana = o => ({ n: 1, trunk: { mean: o[0] }, elbow: { mean: o[1] }, arm: { mean: o[2] }, hip: { mean: o[3], min: o[3], max: o[3] }, knee: { mean: o[4] } });
const poz = (id, date, L, x) => ({ id, rid: id, name: id, date: date + "T09:00:00.000Z", views: [{ view: "left" }, { view: "right" }], side: { left: strana(L), right: strana(L) }, front: { elbW: { mean: 0.7 } }, ...x });
const POZICE = [
  poz("A", "2026-11-28", [14, 98.1, 87.6, 89.1, 147.1], { mobility: { m1: 64, m2: 172 }, area: { m2: 0.368 }, cda: { value: 0.252, sd: 0.0024, laps: 6, source: "jízda", date: "2026-12-01" } }),
  poz("B", "2026-11-30", [13.7, 95.6, 85.1, 88.8, 147.2], { area: { m2: 0.352 }, cda: { value: 0.2412, sd: 0.0021, laps: 5, source: "jízda", date: "2026-12-01" } }),
];
const NIZKO = jezdec({ sedlo: 700, sum: 2, y0: 560, px: 0.42 }).snimky, VYS = jezdec({ sedlo: 722, sum: 2, y0: 560, px: 0.42 }).snimky;

(async () => {
  const server = await startServer(), base = "http://127.0.0.1:" + server.address().port;
  const browser = await require("playwright")[ENGINE].launch(), S = await require("./ucet-server.js")();
  async function kontext(volba, o = {}) {
    const chyby = [], c = await browser.newContext({ viewport: { width: +process.env.SIRKA || 412, height: 800 }, locale: "cs-CZ", reducedMotion: "reduce", serviceWorkers: "block", ...o });
    c.setDefaultTimeout(9000);
    await c.route(u => !u.href.startsWith(base) && u.protocol !== "blob:", async r => {
      const q = r.request(), u = new URL(q.url()), cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS" };
      if (u.host === "challenges.cloudflare.com") return r.fulfill({ contentType: "text/javascript", body: TURNSTILE });
      if (u.origin !== SUPABASE) { chyby.push("ven " + u.href); return r.abort(); }
      if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      const v = await S.odpovez({ metoda: q.method(), cesta: u.pathname + u.search, hlavicky: await q.allHeaders(), telo: q.postData() });
      return r.fulfill({ status: v.status, headers: { ...cors, "Content-Type": "application/json" }, body: v.json === null ? "" : JSON.stringify(v.json) });
    });
    if (volba) await c.addInitScript(v => localStorage.setItem("wattif.jazyk", v), volba);
    const p = await c.newPage();
    p.on("pageerror", e => chyby.push("skript: " + e.message));
    p.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) chyby.push(r.status() + " " + r.url()); });
    return { c, p, chyby };
  }
  const zacatek = async p => { await p.locator('[data-akce="zacit"]').click(); };

  async function pruchod({ kod, smer }) {
    const { c, p, chyby } = await kontext(kod), vady = [], email = `jezdec-${kod.toLowerCase()}@example.com`;
    let kde = "úvod";
    // Kontrola obrazovky: přetečení, uříznutý text, zapomenutý klíč, čeština, hlavní tlačítko bez posouvání
    const zkontroluj = async (nazev, tlacitko) => {
      kde = nazev;
      for (const v of await p.evaluate(([kod, tlacitko]) => {
        const v = [], videt = e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.closest(".vh, [hidden]");
        if (document.documentElement.scrollWidth > innerWidth) v.push("stránka přetéká " + document.documentElement.scrollWidth);
        if (document.documentElement.lang !== kod) v.push("lang " + document.documentElement.lang);
        const text = document.body.innerText;
        for (const m of text.match(/\{\w+\}|(?<![\w@./-])[a-z]{1,8}\.[a-z][\w-]*(?:\.\w+)*(?![\w@/])/g) || []) if (!/^(wattcounts\.app|example\.com)/.test(m) && !(m in window.__neklice)) v.push("klíč " + m);
        if (kod !== "cs") for (const m of text.match(/[^\n]*[ěřů][^\n]*/gi) || []) v.push("česky " + m);
        for (const e of document.querySelectorAll("body *")) {
          if (!videt(e) || e.closest("svg, video, dialog:not([open])") || ["inline", "contents"].includes(getComputedStyle(e).display) || /^(INPUT|TEXTAREA)$/.test(e.tagName)) continue;
          if (e.scrollWidth > e.clientWidth + (getComputedStyle(e).overflowX === "auto" ? 12 : 1) && e.clientWidth && ![...e.children].some(d => d.scrollWidth > d.clientWidth + 1 && d.clientWidth) && e.textContent.trim()) v.push("nevejde se „" + e.textContent.trim().replace(/\s+/g, " ").slice(0, 50) + "“ " + e.className + " " + e.scrollWidth + ">" + e.clientWidth);
        }
        if (tlacitko) {
          const b = [...document.querySelectorAll(tlacitko)].find(videt), r = b && b.getBoundingClientRect(), lista = document.querySelector(".lista"), dno = lista && videt(lista) ? lista.getBoundingClientRect().top : innerHeight;
          if (!b || r.top < 0 || r.bottom > dno + 1) v.push("hlavní tlačítko není vidět " + (r && Math.round(r.bottom)) + ">" + dno);
        }
        return [...new Set(v)];
      }, [kod, tlacitko])) vady.push(nazev + ": " + v);
    };
    await c.addInitScript(() => { window.__neklice = {}; });
    try {
      // Registrace od úvodu až do aplikace
      const T = "#obrazovka .tlacitko", krok = async (n, sel) => { await p.locator(sel).waitFor(); await zkontroluj(n, T); };
      await p.goto(base + "/nova/ucet/"); await p.locator("h1.titulek").waitFor(); await zkontroluj("úvod", '[data-akce="zacit"]');
      if ((await p.evaluate(() => document.documentElement.dir)) !== (smer || "ltr")) vady.push("směr písma");
      await p.locator('[data-akce="prihlasit"]').click(); await krok("přihlášení", "#email"); await p.goBack(); await p.locator("#uvod").waitFor();
      await zacatek(p);
      for (const n of ["misto", "pozice", "srovnani"]) { await krok("jak " + n, `#obrazovka video[poster="video/${n}.jpg"]`); await p.locator('#obrazovka [data-akce="dalsi"]').click(); }
      await krok("e-mail", "#email"); await p.locator(T).first().click(); await zkontroluj("e-mail s chybami");
      await p.fill("#email", email); await p.check("#souhlas"); await p.locator(T).first().click();
      await krok("heslo", "#heslo"); await p.fill("#heslo", "Heslo1234"); await p.locator(T).first().click();
      await krok("kód", "#kod"); await p.fill("#kod", S.kod(email)); await p.locator(T).first().click();
      await krok("zapamatovat", '[data-akce="zustat-ano"]'); await p.click('[data-akce="zustat-ano"]');
      await krok("závod", "#zavod"); await p.locator(T).first().click(); await zkontroluj("závod s chybou", T); await p.locator("#zavod label").first().click(); await p.locator(T).first().click();
      await krok("výkon", "#pwr"); await p.fill("#pwr", "5"); await p.locator(T).first().click(); await zkontroluj("výkon s chybou", T); await p.fill("#pwr", "250"); await p.locator(T).first().click();
      await krok("hmotnost", "#mr"); await p.fill("#mr", "71"); await p.locator(T).first().click();
      await p.waitForURL(u => u.pathname === "/nova/"); await p.locator("#obsah h1").waitFor();

      // Obrazovky nového jezdce, pak s měřením
      const obrazovky = async jak => {
        for (const cil of ["domu", "vysledky", "merit", "kalkulacka", "vice"]) { await p.click(`nav.lista [data-cil="${cil}"]`); await zkontroluj(cil + jak, jak && cil === "vysledky" ? "#obsah-vysledky .tlacitko" : undefined); }
        await p.click('nav.lista [data-cil="domu"]'); await p.click(".profil-tlacitko"); await zkontroluj("profil" + jak);
      };
      await obrazovky(" nový");
      await p.evaluate(P => { localStorage.setItem("aero.pos.v1", JSON.stringify(P)); }, POZICE);
      await p.goto(base + "/nova/"); await p.reload(); await p.locator("#obsah h1").waitFor();
      await obrazovky("");
      for (const id of ["jmeno", "zavod", "vykon", "hmotnost"]) { await p.locator(`#obsah-profil [data-upravit="${id}"]`).first().click(); await zkontroluj("profil úprava " + id); await p.goBack(); await p.locator("#uprava").waitFor({ state: "hidden" }); }
      await p.evaluate(() => { location.hash = "#vice"; }); await p.locator("[data-jazyky]").click(); await zkontroluj("výběr jazyka"); await p.goBack();
      await p.locator("[data-podekovani]").click(); await zkontroluj("poděkování"); await p.goBack();
      await p.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
      for (const cil of ["vysledky", "kalkulacka"]) { await p.click(`nav.lista [data-cil="${cil}"]`); await zkontroluj(cil + " rozbalené"); }

      // Celé měření z boku a zepředu
      const hlavni = "#obsah-merit .krok > .tlacitko:last-child, #obsah-merit .krok > .tlacitko-hlavni:last-child";
      const kamera = o => p.evaluate(o => Object.assign(window.__kamera, o), o);
      const natoc = async n => { await p.waitForFunction(() => { const t = document.querySelector('[data-akce="natocit"]'); return t && !t.disabled; }); await zkontroluj(n, hlavni); await p.click('[data-akce="natocit"]'); };
      const komfort = async (n, x) => { await p.locator("[data-komfort]").first().waitFor({ timeout: 20000 }); await p.click(`[data-komfort="${x}"]`); await zkontroluj(n, hlavni); };
      const otevri = async (misto, o) => { await p.goto(base + "/nova/"); await p.evaluate(nahradni); await kamera(o); await p.click("#fab"); await zkontroluj("místo telefonu"); await p.click(`[data-misto="${misto}"]`); await zkontroluj("místo " + misto, hlavni); await p.click('[data-akce="stoji"]'); };
      await otevri("bok", { snimky: NIZKO });
      await natoc("pozice 1"); await komfort("komfort", 7); await p.fill("#potiz", "xxx"); await p.click('[data-akce="dal"]');
      await p.locator("[data-potiz]").first().waitFor(); await zkontroluj("kde to cítíš", hlavni); await p.click('[data-akce="dal"]');
      await p.locator("#video").waitFor(); await zkontroluj("změna", hlavni);
      for (let i = 0; i < 12 && await p.evaluate(() => { const b = document.querySelector('[data-akce="video-dal"]'); if (b.disabled) return false; b.click(); return true; }); i++) { await zkontroluj("změna krok " + (i + 2), hlavni); }
      await p.click('[data-akce="zmeneno"]'); await kamera({ snimky: VYS });
      await natoc("pozice 2"); await komfort("komfort 2", 8); await p.click('[data-akce="dal"]'); await p.locator('[data-akce="ulozit"]').waitFor(); await zkontroluj("výsledek z boku", hlavni);
      await p.click('[data-akce="ulozit"]'); await p.waitForURL(/#vysledky$/); await zkontroluj("výsledky po měření");
      await otevri("predek", { front: true });
      await natoc("zepředu 1"); await komfort("komfort", 5); await p.click('[data-akce="dal"]'); await p.locator("#video").waitFor(); await zkontroluj("změna zepředu", hlavni); await p.click('[data-akce="zmeneno"]');
      await kamera({ sirka: 144, lokty: 0.8 }); await natoc("zepředu 2"); await komfort("komfort", 6); await p.click('[data-akce="dal"]'); await p.locator('[data-akce="ulozit"]').waitFor(); await zkontroluj("výsledek zepředu", hlavni);
    } catch (e) { vady.push("průchod se zastavil po „" + kde + "“: " + String(e.message || e).split("\n").slice(0, 3).join(" ")); }
    ok(kod + ": registrace, obrazovky a měření v jazyce volby, nic nepřetéká", !vady.length && !chyby.length, [...vady, ...chyby].slice(0, 14).join("\n    "));
    await c.close();
  }

  async function volba() {
    const lista = p => p.locator('nav.lista [data-cil="domu"]').innerText();
    { // Bez volby: angličtina v registraci i v aplikaci, i na českém telefonu
      const { c, p } = await kontext(null), email = "volba@example.com";
      await p.goto(base + "/nova/ucet/"); await p.locator("h1.titulek").waitFor();
      ok("výchozí jazyk registrace je angličtina i na českém telefonu", await p.evaluate(() => document.documentElement.lang) === "en" && await p.innerText('[data-akce="zacit"]') === EN.zacit);
      // Volba v registraci platí hned, v dalším kroku i v aplikaci
      const vyber = JAZYKY.find(j => j.kod === "de") || JAZYKY.find(j => j.kod === "cs") || JAZYKY.find(j => j.kod !== "en"), T = slovnik(vyber.kod);
      await p.click("#cip"); await Promise.all([p.waitForEvent("load"), p.click(`#jazyky-vse [data-jazyk="${vyber.kod}"]`)]); await p.locator("h1.titulek").waitFor();
      const uvod = await p.innerText('[data-akce="zacit"]');
      await zacatek(p); for (let i = 0; i < 3; i++) await p.locator('#obrazovka [data-akce="dalsi"]').click();
      await p.fill("#email", email); await p.check("#souhlas"); await p.locator("#obrazovka .tlacitko").first().click(); await p.fill("#heslo", "Heslo1234"); await p.locator("#obrazovka .tlacitko").first().click();
      await p.locator("#kod").waitFor(); await p.fill("#kod", S.kod(email)); await p.locator("#obrazovka .tlacitko").first().click(); await p.click('[data-akce="zustat-ano"]');
      for (let i = 0; i < 3; i++) await p.click('[data-akce="preskocit"]');
      await p.waitForURL(u => u.pathname === "/nova/"); await p.locator("#obsah h1").waitFor();
      ok("jazyk zvolený při registraci má celá aplikace (" + vyber.kod + ")", uvod === T.zacit && await lista(p) === T.domu && await p.innerText("#obsah h1") === T["d.trasa"], uvod + ", " + await lista(p));
      // Změna ve Více platí hned, zůstane po novém spuštění a Zpět nevrátí výběr jazyka
      await p.click('nav.lista [data-cil="vice"]'); await p.click("[data-jazyky]"); await Promise.all([p.waitForEvent("load"), p.click('#jazyky-vse li[data-kod="cs"] button, #jazyky-vse button[data-kod="cs"]')]);
      await p.locator("#obsah-vice .nahled").first().waitFor();
      const hned = await lista(p); await p.reload(); await p.locator("#obsah-vice .nahled").first().waitFor();
      ok("změna jazyka ve Více přeloží aplikaci hned a zůstane i po novém spuštění", hned === CS.domu && await lista(p) === CS.domu && p.url().endsWith("#vice") && !(await p.locator("dialog[open]").count()), hned + " " + p.url());
      await p.goBack(); ok("Zpět po změně jazyka vede na předchozí obrazovku, ne do výběru", await p.locator("#obsah").isVisible() && !(await p.locator("dialog[open]").count()), p.url());
      await c.close();
    }
    { // Zakázané úložiště a nesmyslná volba: aplikace jede anglicky, nespadne
      const { c, p, chyby } = await kontext("xx-nesmysl");
      await p.goto(base + "/nova/ucet/"); await p.locator("h1.titulek").waitFor();
      ok("neznámý uložený jazyk ukáže angličtinu", await p.innerText('[data-akce="zacit"]') === EN.zacit && !chyby.length, chyby.join());
      await c.close();
    }
  }
  const t0 = Date.now(), fronta = [...JAZYKY.map(j => () => pruchod(j)), volba];
  await Promise.all(Array.from({ length: +process.env.NARAZ || 6 }, async () => { while (fronta.length) await fronta.shift()().catch(e => ok("průchod", false, String(e.message || e).split("\n")[0])); }));
  await browser.close(); server.close();
  console.log("\nÚspěšných: " + passed + ", neúspěšných: " + failed + ", jazyků " + JAZYKY.length + ", doba " + Math.round((Date.now() - t0) / 1000) + " s");
  process.exit(failed ? 1 : 0);
})();
