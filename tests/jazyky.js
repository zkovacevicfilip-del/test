// Jazyky nové aplikace (/nova/): slovník každého jazyka je úplný a celá aplikace se podle volby opravdu přeloží.
// 1) Slovníky nova/texty/: stejné klíče a zástupci {x} jako v češtině, žádná věta zůstala česky nebo anglicky, kód nezná jiné klíče.
// 2) Průchod v každém jazyce z nova/vice/jazyky.js na 412 px: registrace, všechny obrazovky, celé měření. Nic nepřetéká,
//    hlavní tlačítko je vidět bez posouvání, nikde nezůstal klíč ani čeština.
// 3) Výchozí angličtina a změna jazyka: v registraci platí i v aplikaci, ve Více i v registraci.
// Že je překlad přirozený, test neví. Spuštění: node tests/jazyky.js [kódy oddělené čárkou], ENGINE=webkit pro Safari.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), ENGINE = process.env.ENGINE || "chromium", SUPABASE = "https://shwcmsuxdhgcelainmnt.supabase.co";
const { jezdec, nahradni } = require("./jezdec.js"), { fit, venku } = require("./data.js");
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
      for (const [jiny, J] of [["cs", CS], ["en", EN]]) if (kod !== jiny && s === J[k] && (s.match(/\p{L}{2,}/gu) || []).length > 2 && /\p{L}{4}/u.test(s)) stejne.push(k + " není přeložené: " + s);
    }
    if (stejne.length > (["sk", "pl", "sl", "hr", "sr-Latn", "bs"].includes(kod) ? 20 : 0)) vady.push(...stejne);
    try { new RegExp(T["e.brneni"], "iu"); } catch (e) { vady.push("e.brneni není výraz"); }
    ok(kod + ": slovník je úplný a přeložený", !vady.length, vady.slice(0, 6).join(" | "));
  }
  // Klíče v kódu: celé i složené (`e.${chyba}` = začátek „e.“)
  const soubory = ["app.js", "index.html", "jazyk.js", "kalkulacka/app.js", "kalkulacka/pole.js", "kalkulacka/vypocet.js", "vysledky/app.js", "vysledky/vypocty.js", "profil/app.js", "vice/app.js", "merit/app.js", "merit/zmeny.js", "merit/navod.js", "vykon/app.js", "cda/app.js", "ucet/app.js", "ucet/index.html"];
  const kod = soubory.map(f => fs.readFileSync(path.join(ROOT, "nova", f), "utf8")).join("\n");
  const cele = new Set([...kod.matchAll(/['"`]([a-z][\w-]*(?:\.[\w-]+)*)['"`]/gi)].map(m => m[1])), casti = [...kod.matchAll(/`((?:[a-z]+\.)*)\$\{[^`]*?\}((?:\.\w+)?)`/gi)].map(m => [m[1], m[2]]).filter(([a, b]) => a || b);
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
// Text s písmeny z češtiny, nebo se slovem z českých textů, které v anglických není („fotky“); názvy z ukázky se nepočítají
const staryText = kod => { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, `preklad-${kod}.js`), "utf8"))(w); return w.wattifPreklad; };
const SLOVNIKY = fs.readdirSync(ROOT).map(f => (/^preklad-(.+)\.js$/.exec(f) || [])[1]).filter(Boolean);
const slova = a => new Set(a.join(" ").toLowerCase().match(/\p{L}+/gu));
// Jízdy venku se známým CdA: pozice 2 lepší, horší, stejná a kola rozhozená větrem
const JIZDY = Object.fromEntries(Object.entries({ lepsi: p => (p === 2 ? 0.25 : 0.262), horsi: p => (p === 2 ? 0.262 : 0.25), stejne: (p, k) => 0.255 + (k % 2 ? 0.001 : -0.001), vitr: (p, k) => 0.255 + (k % 2 ? 0.02 : -0.02) }).map(([k, cda]) => [k, venku({ bloky: [[2, 2], [1, 4], [2, 2]], cda })]));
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
      for (const v of await p.evaluate(async ([kod, tlacitko]) => {
        document.body.offsetWidth; await document.fonts.ready; // náhradní písmo je užší a text, který se nevejde, by prošel
        const v = [], videt = e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.closest(".vh, [hidden]");
        if (document.documentElement.scrollWidth > innerWidth) v.push("stránka přetéká " + document.documentElement.scrollWidth);
        if (document.documentElement.lang !== kod) v.push("lang " + document.documentElement.lang);
        const text = document.body.innerText;
        for (const m of text.match(/\{\w+\}|(?<![\w@./-])[a-z]{1,8}\.[a-z][\w-]*(?:\.\w+)*(?![\w@/])/g) || []) if (!/^(wattcounts\.app|example\.com)/.test(m) && !(m in window.__neklice)) v.push("klíč " + m);
        if (kod !== "cs") for (const m of text.match(/[^\n]*[ěřů][^\n]*/gi) || []) v.push("česky " + m);
        for (const e of document.querySelectorAll("body *")) {
          if (!videt(e) || e.closest("svg, video, dialog:not([open])") || ["inline", "contents"].includes(getComputedStyle(e).display) || /^(INPUT|TEXTAREA)$/.test(e.tagName)) continue;
          if (e.scrollWidth > e.clientWidth + (getComputedStyle(e).overflowX === "auto" ? 12 : 1) && e.clientWidth && !e.matches(".zastavka") && ![...e.children].some(d => d.scrollWidth > d.clientWidth + 1 && d.clientWidth) && e.textContent.trim()) v.push("nevejde se „" + e.textContent.trim().replace(/\s+/g, " ").slice(0, 50) + "“ " + e.className + " " + e.scrollWidth + ">" + e.clientWidth);
        }
        for (const b of document.querySelectorAll(".usek b")) if (videt(b) && b.offsetHeight > b.parentElement.clientHeight) v.push("uříznutý popis bloku " + b.textContent);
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

      // Výkon ve 2 pozicích: rozjetý test se podvrhne začátky intervalů (s před teď), výsledek je z opsaných čísel
      const V = "#obsah-vykon .krok > .tlacitko-hlavni";
      const vykon = async (n, tlacitko, zmena, ...od) => {
        await p.goto(base + "/pwa.js");
        await p.evaluate(([zmena, od]) => {
          if (zmena) localStorage.setItem("aero.pos.v1", JSON.stringify([{ id: "z", merit: { zmena } }]));
          if (od.length) localStorage.setItem("aero.vykon", JSON.stringify({ prvni: 1, w: 155, mereni: zmena ? "z" : null, od: od.map(s => Date.now() - s * 1000) }));
        }, [zmena, od]);
        await p.goto(base + "/nova/#vykon"); await p.locator("#obsah-vykon h1").waitFor(); await zkontroluj(n, tlacitko);
      };
      const opis = async (...cisla) => { // watty a tep pozice 1, pak pozice 2
        await p.evaluate(() => { document.querySelector("#obsah-vykon details").open = true; });
        for (const [i, x] of cisla.entries()) await p.locator("[data-cislo]").nth(i).fill(String(x));
        await p.click('[data-akce="spocitat"]');
      };
      await vykon("výkon příprava", V); await vykon("výkon jízda", '#obsah-vykon [data-akce="konec"]', "", 60); await vykon("výkon jízda po 5 min", '#obsah-vykon [data-akce="konec"]', "", 600);
      await p.click('#obsah-vykon [data-akce="konec"]'); await zkontroluj("opravdu ukončit");
      await vykon("přejdi do pozice", V, "", 1300);
      for (const z of ["nastavce-dolu", "kufry-dopredu"]) { // videa, která Měřit nenabízí
        await vykon("výkon " + z, V, z, 1300); await p.locator("#video").waitFor();
        for (let i = 0; i < 12 && await p.evaluate(() => { const b = document.querySelector('[data-akce="video-dal"]'); if (b.disabled) return false; b.click(); return true; }); i++) await zkontroluj(z + " krok " + (i + 2), V);
      }
      await vykon("nahraj jízdu", V, "", 4000, 1300);
      await p.setInputFiles("#fit", { name: "x.fit", mimeType: "application/octet-stream", buffer: Buffer.from("tohle neni fit soubor") }); await p.waitForFunction(() => document.getElementById("chyba").textContent); await zkontroluj("vadný soubor", V);
      await opis("", ""); await zkontroluj("opsaná čísla s chybou");
      await opis(150, 130, 140, 124); await zkontroluj("test neplatí", V); await p.click('[data-akce="znovu"]');
      for (const [n, ...cisla] of [["pozice bere", 150, 124, 150, 134], ["pozice přidává", 150, 134, 150, 124], ["pozice nebere", 150, 130, 150, 130]]) { await vykon("nahraj jízdu", V, "", 4000, 1300); await opis(...cisla); await zkontroluj(n, V); }
      await p.click('[data-akce="ulozit"]'); await p.waitForURL(/#vysledky$/); await zkontroluj("výsledky s testem výkonu");

      // CdA z jízdy: volba doma, nebo venku, příprava, části, soubor a výsledky ze spočítaných jízd
      const C = "#obsah-cda .krok > .tlacitko-hlavni", fit = u => p.setInputFiles("#obsah-cda #fit", u);
      const cda = async (n, tlacitko, j, zmena, ...s) => { // s = časy klepnutí v s před teď, u jízdy j časy ze záznamu
        await p.goto(base + "/pwa.js");
        await p.evaluate(([zmena, casy, s]) => { if (zmena) localStorage.setItem("aero.pos.v1", JSON.stringify([{ id: "z", merit: { zmena } }])); const c = casy || s.map(x => Date.now() - x * 1000);
          if (c.length) localStorage.setItem("aero.cda", JSON.stringify({ prvni: 2, mereni: zmena ? "z" : null, casy: c })); else localStorage.removeItem("aero.cda"); }, [zmena, j && j.casti.flat().map(x => (1e9 + 631065600 + x) * 1000), s]);
        await p.goto(base + "/nova/#cda"); await p.locator("#obsah-cda h1").waitFor(); await zkontroluj(n, tlacitko);
      };
      await cda("doma, nebo venku", "#obsah-cda .volba"); await p.click('#obsah-cda [data-akce="venku"]'); await zkontroluj("cda příprava 1", C);
      for (const n of [2, 3]) { await p.click('#obsah-cda [data-akce="dal"]'); await zkontroluj("cda příprava " + n, C); }
      await cda("cda jízda 2 kola", C, null, "", 60); await cda("cda jízda 4 kola", C, null, "", 900, 600, 60); await p.click('#obsah-cda [data-akce="konec"]'); await zkontroluj("cda opravdu ukončit", C);
      await cda("cda přejdi", C, null, "", 600, 60); await cda("cda změna", C, null, "kufry-dozadu", 600, 60);
      await cda("cda soubor", C, JIZDY.lepsi);
      for (const [n, u] of [["bez snímačů", r => ({ ...r, w: null, alt: null })], ["mezery", (r, i) => r], ["málo kol", (r, i) => (i > 700 ? { ...r, v: 0, w: 0 } : r)]]) {
        const drive = await p.innerText("#obsah-cda #chyba"); await fit(n === "mezery" ? JIZDY.lepsi.soubor(u, undefined, 5) : JIZDY.lepsi.soubor(u)); await p.waitForFunction(d => { const x = document.querySelector("#obsah-cda #chyba").innerText; return x && x !== d; }, drive); await zkontroluj("cda " + n, C);
      }
      await fit(JIZDY.lepsi.soubor()); await p.locator('#obsah-cda [data-akce="ulozit"]').waitFor(); await zkontroluj("cda výsledek", C); await p.click("#obsah-cda summary"); await zkontroluj("cda upřesnit");
      for (const [n, j, u] of [["horší", "horsi"], ["stejné", "stejne"], ["vítr", "vitr"], ["nesmysl", "lepsi", r => ({ ...r, w: r.w * 3 })]]) { await cda("cda soubor", C, JIZDY[j]); await fit(JIZDY[j].soubor(u)); await p.locator("#obsah-cda #verdikt").waitFor(); await zkontroluj("cda " + n, C); }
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
      const vyber = JAZYKY.find(j => j.kod === "de") || JAZYKY.find(j => j.kod !== "en") || VSECHNY.find(j => j.kod === "de"), T = slovnik(vyber.kod);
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
  // Části současné aplikace, které nová otevírá: v jazyce volby (preklad.js, preklad-<jazyk>.js), bez slovníku anglicky
  async function soucasna(kod) {
    const S = staryText(kod), PRELOZENA = slova(Object.values(S)), ZNAMA = [...PRELOZENA], jmeno = `současná aplikace ${kod}: `;
    const { c, p, chyby } = await kontext(kod), vady = new Set();
    p.on("dialog", d => { if (d.message().toLowerCase().match(/\p{L}+/gu).some(x => x.length > 2 && !PRELOZENA.has(x))) vady.add("otázka: " + d.message()); d.accept(); });
    const cesky = async kde => { await p.waitForTimeout(60); for (const v of await p.evaluate(znama => {
      const s = new Set(znama), v = [], zkus = t => { t = t.replace(/\s+/g, " ").replace(/Var \d|Kovačević|wattcounts|^watt$|^COUNTS$|\d+\.? (de )?\p{L}+\.? (de )?\d{4}|\d{4}\. \p{L}+\.? \d+/gu, "").trim(); const x = (t.toLowerCase().match(/\p{L}+/gu) || []).filter(x => x.length > 2 && !s.has(x)); if (x.length) v.push(x.slice(0, 6).join(" ") + " ← " + t); };
      const jdi = n => { if (n.id === "tgDoc" && n.querySelector("h2")) return; if (n.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) zkus(n.data); } else if (n.nodeType === 1) { for (const a of ["placeholder", "title", "aria-label", "alt"]) if (n.hasAttribute(a)) zkus(n.getAttribute(a)); if (n.nodeName === "TEXTAREA") n.value.split("\n").forEach(zkus); n.childNodes.forEach(jdi); } };
      jdi(document.body); if (document.documentElement.scrollWidth > innerWidth) v.push("přetéká " + document.documentElement.scrollWidth);
      for (const e of document.querySelectorAll("#topnav .nl > span, #s-aero .btn, #s-hist .btn, .seg button")) if (e.getClientRects().length && getComputedStyle(e).opacity === "1" && e.clientWidth && e.scrollWidth > e.clientWidth + 1) v.push("uříznuté " + e.textContent.trim() + " " + e.scrollWidth + ">" + e.clientWidth);
      return v;
    }, ZNAMA)) vady.add(kde + ": " + v.slice(0, 200)); };
    const interval = (pos, w, hr) => ({ pos, min: 8, p: w, hr, cad: 90 });
    await p.goto(base + "/pwa.js");
    await p.evaluate(() => localStorage.clear());
    await p.goto(base + "/#aero-pow"); await p.locator("#tgDoc h2").first().waitFor();
    ok(jmeno + "Podmínky při prvním otevření jsou anglicky, okno v jazyce volby", /Terms of Use/.test(await p.innerText("#tgDoc")) && await p.innerText("#tgGo") === S["Pokračovat do aplikace"] && await p.evaluate(() => document.documentElement.lang) === kod); await cesky("podmínky");
    await p.check("#tgOk"); await p.click("#tgGo"); await cesky("prázdný test výkonu");
    const nabidka = await p.locator("#topnav").innerText();
    await p.evaluate(([P, A]) => { const e = [...P, { ...P[0], id: "C", rid: "C", name: "C", date: "2026-12-03T09:00:00.000Z", cda: { ...P[0].cda, value: 0.262 }, area: { m2: 0.381 } }, { ...P[1], id: "D", rid: "D", name: "D", cda: { value: 0.231, source: "ručně" }, area: { m2: 0.34 } }, { id: "E", rid: "E", name: "E", date: "2026-12-05T09:00:00.000Z", views: [], mobility: { m1: 60 }, area: { m2: 0.36 } }, { id: "F", rid: "F", name: "F", date: "2026-12-05T09:00:00.000Z", views: [] }];
      localStorage.setItem("aero.pos.v1", JSON.stringify(e)); localStorage.setItem("aero.v1", JSON.stringify(A)); },
      [POZICE, { areas: [{ name: "Var 1", area: 0.35, bike: true, scale: "a4", cda: 0.24 }, { name: "Var 2", area: 0.38, bike: true, scale: "a4", cda: 0.26 }, { name: "Var 3", area: 0.33, bike: false, scale: "wheel" }], refIdx: 0, pwr: { src: "man", comfort: { 1: 8, 2: 5 }, man: [interval("1", 250, 150), interval("2", 251, 157), interval("2", 249, 158), interval("1", 250, 151)] } }]);
    await p.reload(); await cesky("test výkonu");
    const verdikt = S["{0}: {1} ± {2} % ve wattech na tep. Rozdíl je průkazný, {3}"].split(/\{\d\}/)[3].replace(/^ %/, "").trim();
    ok(jmeno + "test výkonu má verdikt", (await p.innerText("#s-aero")).includes(verdikt), verdikt + " | " + (await p.innerText("#s-aero")).slice(0, 300));
    for (const z of ["calc", "area", "pow", "cda"]) { await p.click(`#aTabs [data-a="${z}"]`); await cesky("aero " + z); }
    for (const m of await p.locator('[data-a="pow"], #pw_src button').all()) if (await m.isVisible()) { await m.click(); await cesky("výkon"); }
    // CdA z jízdy: okruh 1,2 km s kopcem 2 m, dvě pozice (CdA 0,24 a 0,28) střídavě, šum výkonu ze sinusů
    await p.click('#aTabs [data-a="cda"]');
    const okruh = (v, cda) => { const s = i => v * i / 1200 * 2 * Math.PI; return { s: Math.round(1200 / v), v: () => v, alt: i => 200 + Math.sin(s(i)), hr: () => 150, w: i => (0.6 * cda * v ** 3 + 0.004 * 84 * 9.81 * v + 84 * 9.81 * v * Math.cos(s(i)) * 2 * Math.PI / 1200) / 0.975 + 6 * Math.sin(i * 1.7 + v) }; };
    await p.setInputFiles("#cd_file", fit([okruh(9, 0.24), okruh(10, 0.28), okruh(12, 0.24), okruh(11, 0.28), okruh(10, 0.24), okruh(9, 0.28), okruh(11, 0.24), okruh(12, 0.28)])); await p.locator("#cd_run").waitFor(); await cesky("nahraná jízda");
    await p.click("#cd_run"); await cesky("chybí teplota");
    await p.fill("#cd_temp", "20"); await p.fill("#cd_alt", "200"); for (const [i, l] of [...await p.locator("[data-cl]").all()].entries()) await l.fill(i % 2 ? "B" : "A");
    await p.click("#cd_run"); await p.locator("#cd_out").waitFor(); await cesky("CdA z jízdy");
    ok(jmeno + "výsledek CdA z jízdy sedí", /B\P{N}{1,25}A ?: \+0[.,]0[34]/u.test(await p.innerText("#cd_res")), await p.innerText("#cd_res"));
    for (const [sel, akce] of [["#cd_crrm", "fix"], ["#cd_wdir", "90"]]) await p.selectOption(sel, akce); await p.click("#cd_run"); await cesky("vítr"); await p.locator("[data-ci]").first().uncheck(); for (const b of await p.locator("#cd_res button").all()) if (await b.isVisible() && await b.isEnabled()) { await b.click(); await cesky("tlačítko CdA"); }
    await p.goto(base + "/#hist"); await p.reload(); await cesky("moje pozice");
    for (const d of await p.locator("#s-hist details, #s-hist summary").all()) await d.evaluate(e => { (e.closest("details") || e).open = true; });
    const srovnat = p.locator("#s-hist [data-cmp], #s-hist input[type=checkbox]"); for (let i = 0; i < 2 && i < await srovnat.count(); i++) await srovnat.nth(i).check(); await cesky("srovnání pozic");
    const smazat = p.locator("#s-hist button", { hasText: S.Smazat }).first(); if (await smazat.count()) await smazat.click(); await cesky("po smazání");
    await p.click('#topnav [data-top="pos"]'); await cesky("režim"); await p.locator("#s-mode button").first().click(); await cesky("pozice a mobilita");
    for (const b of await p.locator("#s-work .seg button, #s-work [data-v]").all()) if (await b.isVisible()) { await b.click(); await cesky("pohled"); }
    // Tlačítko souboru kreslí prohlížeč ve svém jazyce („Choose File“): schované, vybírá se popiskem, i z klávesnice je vidět, kde jsem
    const soubory = await p.locator("input[type=file]").evaluateAll(e => e.filter(i => getComputedStyle(i).opacity !== "0" || !i.labels[0]?.matches(".lbtn")).map(i => i.id || i.outerHTML));
    await p.click('#topnav [data-top="aero"]'); await p.click('#aTabs [data-a="area"]'); const vyber = p.waitForEvent("filechooser", { timeout: 3000 }).catch(() => null); await p.click("label[for=ar_file]"); const otevrel = !!await vyber;
    await p.keyboard.press("Tab"); await p.focus("#ar_file"); const obrys = await p.locator("label[for=ar_file]").evaluate(e => getComputedStyle(e).outlineStyle);
    ok(jmeno + "výběr souboru má text z aplikace a jde i z klávesnice", !soubory.length && otevrel && obrys === "solid", soubory.join() + " | výběr " + otevrel + " | obrys " + obrys);
    // Překlad se nesmí překládat znovu: pozorovatel stránky vidí i vlastní změny, jiný výsledek by ho zacyklil
    const dokola = await p.evaluate(async () => {
      const bez = Object.entries(window.wattifPreklad).filter(([k]) => !/\{\d/.test(k)), box = document.body.appendChild(document.createElement("div"));
      const vloz = t => { const e = box.appendChild(document.createElement("p")); e.textContent = t; return e; }, cz = bez.map(([k]) => vloz(k)), en = Object.values(window.wattifPreklad).map(v => vloz(v.replace(/\{\d+\}/g, "7")));
      const cekane = en.map(e => e.textContent); await new Promise(r => setTimeout(r, 300));
      const v = [...bez.filter(([, a], i) => cz[i].textContent !== a).map(([k], i) => "cs " + k), ...cekane.filter((t, i) => en[i].textContent !== t).map((t, i) => "en " + t)]; box.remove(); return v;
    });
    ok(jmeno + "každý text ze slovníku se přeloží právě jednou", !dokola.length, dokola.slice(0, 12).join("\n    "));
    ok(jmeno + "test výkonu, CdA z jízdy, čelní plocha, Moje pozice a mobilita bez češtiny", nabidka.includes(S.Aero) && !vady.size && !chyby.length, [...vady, ...chyby].slice(0, 25).join("\n    "));
    await c.close();
  }
  async function soucasnaCesky() {
    const { c: c2, p: p2 } = await kontext("cs"); await p2.goto(base + "/#hist"); await p2.locator("#tgDoc h2").first().waitFor();
    ok("současná aplikace: česky zůstává beze změny", await p2.innerText("#tgGo") === "Pokračovat do aplikace" && await p2.evaluate(() => document.documentElement.lang === "cs" && !window.wattifPreklad));
    await c2.close();
    // Slovník proti kódu: změněný český text by se bez úpravy slovníku ukázal česky
    const zdroj = ["index.html", "fit.js", "jizda.js", "aero.js", "pos.js", "history.js", "share.js", "terms.js", "pwa.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join(" ").replace(/\s+/g, " ");
    const stare = Object.keys(staryText("en")).filter(k => k.split(/\{\d+\}/).some(cast => !zdroj.includes(cast.trim())));
    ok("slovník současné aplikace odpovídá textům v kódu", !stare.length, stare.slice(0, 8).join("\n    "));
    const klice = Object.keys(staryText("en")).join("\n"), vKodu = /\[(.*?)\]\.includes\(jazyk\)/.exec(fs.readFileSync(path.join(ROOT, "preklad.js"), "utf8"))[1].replace(/"/g, "").split(", ");
    const jine = SLOVNIKY.filter(k => Object.keys(staryText(k)).join("\n") !== klice || (k !== "en" && !vKodu.includes(k)));
    ok("slovníky současné aplikace mají stejné texty a jsou zapnuté v preklad.js", !jine.length && vKodu.length === SLOVNIKY.length - 1, jine.join());
    // „{0} kol“ nebo „Pozice {0}“ chytí i kus delšího textu: hodnota na druhé straně by ho rozházela („krogov: iz vožnje, 1. dec. 2026, 6“)
    const strana = s => [s.startsWith("{"), s.endsWith("}")].join(), kratke = klice.split("\n").filter(k => /^(\p{L}{3,8} \{0\}|\{0\} \p{L}{3,10})$/u.test(k));
    const prehozene = SLOVNIKY.flatMap(kod => { const s = staryText(kod); return kratke.filter(k => strana(k) !== strana(s[k])).map(k => kod + " " + s[k]); });
    ok("krátké texty s hodnotou mají hodnotu na stejné straně jako čeština", kratke.length > 5 && !prehozene.length, prehozene.join("\n    "));
  }
  const t0 = Date.now(), fronta = [...JAZYKY.map(j => () => pruchod(j)), ...SLOVNIKY.filter(k => !JEN || JEN.includes(k)).map(k => () => soucasna(k)), soucasnaCesky, volba];
  await Promise.all(Array.from({ length: +process.env.NARAZ || 6 }, async () => { while (fronta.length) await fronta.shift()().catch(e => ok("průchod", false, String(e.message || e).split("\n")[0])); }));
  await browser.close(); server.close();
  console.log("\nÚspěšných: " + passed + ", neúspěšných: " + failed + ", jazyků " + JAZYKY.length + ", doba " + Math.round((Date.now() - t0) / 1000) + " s");
  process.exit(failed ? 1 : 0);
})();
