// Účty nové aplikace (/nova/ucet/, krok B5): registrace, přihlášení, nové heslo, Google, odhlášení a smazání účtu.
// Supabase nahrazuje tests/ucet-server.js, Turnstile (ochrana proti robotům) falešný skript. Nic nejde na internet.
// Spuštění: node tests/ucet.js, ve WebKitu ENGINE=webkit node tests/ucet.js
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), ENGINE = process.env.ENGINE || "chromium";
const SUPABASE = "https://shwcmsuxdhgcelainmnt.supabase.co";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2" };
let passed = 0, failed = 0, VYPNUTO = false;
function ok(label, cond, detail) { if (cond) { passed++; console.log("✓ " + label); } else { failed++; console.log("✗ " + label + (detail !== undefined ? " → " + detail : "")); } }

// Místní server: klíč Supabase v ucet.js nahradí testovací (účty zapnuté), s VYPNUTO prázdný (účty vypnuté)
function startServer() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    if (p === "/nova/ucet/ucet.js") res.end(fs.readFileSync(f, "utf8").replace(/const KLIC = '[^']*'/, `const KLIC = '${VYPNUTO ? "" : "sb_publishable_test"}'`));
    else fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r(server)));
}
const TURNSTILE = `window.turnstile = { n: 0, render(kde, o) { this.n++; const id = 'w' + this.n; if (window.__robotNe) setTimeout(() => o['error-callback']('300010'), 10); else setTimeout(() => o.callback('zeton-' + id), 10); return id; }, remove() {} };`;

(async () => {
  const pw = require("playwright"), server = await startServer(), base = "http://127.0.0.1:" + server.address().port;
  const browser = await pw[ENGINE].launch();
  const S = await require("./ucet-server.js")();
  const problemy = [], volani = [], cizi = [];
  let vypadek = null; // null | "sit" | "html" | 500: jak se chová Supabase
  let vypadekHesla = false, blokator = false; // nejde jen nastavení hesla; prohlížeč blokuje Turnstile

  async function kontext(sirka, stav, userAgent) {
    const c = await browser.newContext({ viewport: { width: sirka, height: sirka < 600 ? 915 : 700 }, locale: "cs-CZ", serviceWorkers: "block", ...(stav && { storageState: stav }), ...(userAgent && { userAgent }) });
    c.setDefaultTimeout(6000);
    await c.exposeBinding("__csp", (z, t) => problemy.push("CSP: " + t));
    await c.addInitScript(() => document.addEventListener("securitypolicyviolation", e => window.__csp(e.violatedDirective + " " + e.blockedURI)));
    await c.route(u => !u.href.startsWith(base) && u.protocol !== "blob:", async r => { // blob: je video z paměti stránky
      const q = r.request(), u = new URL(q.url());
      if (u.host === "challenges.cloudflare.com") return blokator ? r.abort() : r.fulfill({ contentType: "text/javascript", body: TURNSTILE });
      if (u.origin !== SUPABASE) { cizi.push(u.href); return r.abort(); }
      const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS" };
      if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      if (u.pathname === "/auth/v1/authorize") { volani.push(u.href); return r.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }); }
      volani.push(q.method() + " " + u.pathname + u.search);
      // Jazyk e-mailu s kódem poznají šablony v Supabase jen z téhle adresy (wattIF/databaze/emaily/)
      if (/\/(signup|resend|recover)$/.test(u.pathname)) { const j = await q.frame().evaluate(() => document.documentElement.lang); if (u.searchParams.get("redirect_to") !== "https://wattcounts.app/?jazyk=" + j) problemy.push("e-mail s kódem bez jazyka: " + u.href); }
      if (vypadek === "sit" || (vypadekHesla && /password/.test(q.postData()) && q.method() === "PUT")) return r.abort("internetdisconnected");
      if (vypadek === "html") return r.fulfill({ status: 200, headers: cors, body: "<h1>Přihlas se k Wi-Fi</h1>" });
      if (vypadek) return r.fulfill({ status: vypadek, headers: cors, body: "{}" });
      if (!(await q.allHeaders()).apikey) problemy.push("bez klíče apikey: " + u.pathname);
      const o = await S.odpovez({ metoda: q.method(), cesta: u.pathname + u.search, hlavicky: await q.allHeaders(), telo: q.postData() });
      return r.fulfill({ status: o.status, headers: { ...cors, "Content-Type": "application/json" }, body: o.json === null ? "" : JSON.stringify(o.json) });
    });
    const p = await c.newPage();
    p.on("pageerror", e => problemy.push("chyba skriptu: " + e.message));
    // WebKit v Playwrightu při odchytávání požadavků asi 1 ze 100 přesměrování na registraci nedokončí (stará i nová verze, bez odchytávání 0 ze 160)
    if (ENGINE === "webkit") { const nacti = p.goto.bind(p); p.goto = (u, o) => nacti(u, o).catch(e => /Timeout/.test(e.message) ? nacti(u, o) : Promise.reject(e)); }
    return { c, p };
  }
  const nadpis = p => p.locator("#obrazovka h1").innerText();
  const cekej = (p, text) => p.locator("#obrazovka h1", { hasText: text }).waitFor();
  const dal = p => p.locator("#obrazovka .tlacitko").first().click();
  const ulozeno = (p, k) => p.evaluate(x => ({ l: localStorage.getItem(x), s: sessionStorage.getItem(x) }), k);
  const vAplikaci = p => p.waitForURL(u => u.pathname === "/nova/").then(() => p.locator("body > header.hlavicka").waitFor());
  // Od úvodu k e-mailu: tři stránky, jak aplikace funguje
  async function naEmail(p) { await p.locator('[data-akce="zacit"]').click(); for (let i = 0; i < 3; i++) await p.locator('#obrazovka [data-akce="dalsi"]').click(); await p.locator("#email").waitFor(); }
  // Volba Zapamatovat nebo Odhlásit a do aplikace; závod, výkon a hmotnost přeskočí, když se na ně ptá
  async function dovnitr(p, volba) {
    await p.locator(`[data-akce="zustat-${volba}"]`).click();
    for (let i = 0; i < 3 && await p.locator('[data-akce="preskocit"]').count(); i++) await p.locator('[data-akce="preskocit"]').click();
    await vAplikaci(p);
  }
  // Registrace až po kód
  async function doKodu(p, email, heslo) {
    await p.goto(base + "/nova/"); await p.waitForURL(/\/nova\/ucet\/$/);
    await naEmail(p);
    await p.fill("#email", email); await p.check("#souhlas"); await dal(p);
    await p.fill("#heslo", heslo); await dal(p);
    await p.locator("#kod").waitFor();
  }
  async function kod(p, email) { await p.fill("#kod", S.kod(email)); await dal(p); }
  async function prihlas(p, email, heslo) {
    await p.goto(base + "/nova/"); await p.waitForURL(/\/nova\/ucet\/$/);
    await p.locator('[data-akce="prihlasit"]').click();
    await p.fill("#email", email); await dal(p); await p.fill("#heslo", heslo); await dal(p);
  }

  async function sada(sirka) {
    volani.length = 0;
    const T = `[${sirka} px] `, krok = async (nazev, fn) => { try { await fn(); } catch (e) { ok(T + nazev, false, String(e.message || e).split("\n")[0]); } vypadek = null; };
    const jezdec = `jezdec${sirka}@example.com`, H = "Heslo1234";

    await krok("bez klíče Supabase", async () => {
      VYPNUTO = true;
      const { c, p } = await kontext(sirka);
      await p.goto(base + "/nova/#vice"); await p.locator("#v-podpora").waitFor();
      ok(T + "bez klíče Supabase jede aplikace jako dosud a Účet v ní není", await p.locator("#v-ucet").count() === 0);
      await p.goto(base + "/nova/ucet/"); await p.waitForURL(u => u.pathname === "/nova/");
      ok(T + "bez klíče Supabase vede stránka přihlášení zpátky do aplikace", true);
      VYPNUTO = false; await c.close();
    });
    VYPNUTO = false;

    await krok("registrace", async () => {
      // Útočník si na cizí e-mail založí účet se svým heslem dřív než jezdec
      const utok = "Utocnik99";
      await S.odpovez({ metoda: "POST", cesta: "/auth/v1/signup", hlavicky: {}, telo: JSON.stringify({ email: jezdec, password: utok, gotrue_meta_security: { captcha_token: "x" } }) });
      S.minutaUplynula(jezdec);
      const { c, p } = await kontext(sirka);
      await p.goto(base + "/nova/#vice"); await p.waitForURL(/\/nova\/ucet\/#vice$/);
      ok(T + "bez přihlášení se místo aplikace otevře úvod, anglicky i v českém telefonu", (await p.locator("h1.titulek").innerText()).length > 5 && await p.evaluate(() => document.documentElement.lang) === "en");
      await naEmail(p); await dal(p);
      ok(T + "bez e-mailu a souhlasu registrace dál nejde a řekne proč", await p.locator("#email-chyba").innerText() !== "" && await p.locator("#souhlas-chyba").innerText() !== "");
      await p.fill("#email", jezdec); await p.check("#souhlas"); await dal(p);
      await p.fill("#heslo", "kratke"); await dal(p);
      ok(T + "slabé heslo neodešle", await p.locator("#heslo-chyba").innerText() !== "" && !volani.some(v => v.includes("signup")));
      await p.fill("#heslo", "Dlouhe1" + "ž".repeat(33)); await dal(p); // 40 znaků, ale 73 bajtů: Supabase počítá bajty
      ok(T + "heslo nad hranicí Supabase to řekne a neodešle", /72/.test(await p.locator("#heslo-chyba").innerText()) && !volani.some(v => v.includes("signup")));
      await p.fill("#heslo", H);
      await p.evaluate(() => { const f = document.querySelector("#obrazovka form"); f.requestSubmit(); f.requestSubmit(); });
      await p.locator("#kod").waitFor();
      ok(T + "dvojí odeslání založí jen jednu registraci", volani.filter(v => v.includes("/signup")).length === 1, volani.join(", "));
      ok(T + "nový kód jde poslat až za minutu", await p.locator("#znovu-kod").isDisabled());
      await p.goBack(); await p.locator("#heslo").waitFor(); await p.goBack(); await p.locator("#email").waitFor(); await p.fill("#email", ` ${jezdec.toUpperCase()} `); await dal(p);
      await p.fill("#heslo", H); await dal(p); await p.locator("#kod").waitFor();
      ok(T + "kroky zpět a stejný e-mail velkými písmeny nepošlou druhý kód", volani.filter(v => v.includes("/signup")).length === 1);
      await p.fill("#kod", "12ab34"); ok(T + "do kódu jdou psát jen číslice", await p.inputValue("#kod") === "1234");
      await p.fill("#kod", "00000000"); await dal(p); await p.locator("#kod-chyba:not(:empty)").waitFor();
      ok(T + "špatný kód to řekne a nechá zkusit znovu", await p.locator("#kod").isVisible());
      await kod(p, jezdec); await p.locator('[data-akce="zustat-ano"]').waitFor();
      const u = S.ucet(jezdec);
      ok(T + "účet je potvrzený a má verzi přijatých Podmínek", u.potvrzeny && u.podminky === "2.1", JSON.stringify(u));
      const zkus = async heslo => (await S.odpovez({ metoda: "POST", cesta: "/auth/v1/token?grant_type=password", hlavicky: {}, telo: JSON.stringify({ email: jezdec, password: heslo, gotrue_meta_security: { captcha_token: "x" } }) })).status;
      ok(T + "heslo, které na cizí e-mail předem nastavil útočník, po registraci neplatí", await zkus(utok) === 400 && await zkus(H) === 200);
      let r = await ulozeno(p, "wattif.ucet"); ok(T + "před volbou Zapamatovat je přihlášení jen do zavření", !r.l && !!r.s);
      await dovnitr(p, "ano");
      r = await ulozeno(p, "wattif.ucet"); ok(T + "Zapamatovat přihlášení: zůstane v telefonu, heslo v něm není", !!r.l && !r.s && !r.l.includes(H));
      ok(T + "po registraci se otevře obrazovka, na kterou jezdec šel", p.url().endsWith("/nova/#vice"), p.url());
      ok(T + "Měřit se na Podmínky už neptá", JSON.parse((await ulozeno(p, "aero.terms")).l).v === "2.1");
      ok(T + "ve Více je účet s e-mailem", await p.locator(".ucet-email").innerText() === jezdec);

      // Další spuštění: přihlášení platí dál, i bez sítě a při výpadku serveru
      await p.reload(); await p.locator(".ucet-email").waitFor();
      const vyprsi = () => p.evaluate(() => { const x = JSON.parse(localStorage.getItem("wattif.ucet")); x.konec = Date.now() - 1000; localStorage.setItem("wattif.ucet", JSON.stringify(x)); return x.refresh; });
      for (const v of ["sit", "html", 500, 429]) {
        vypadek = v; const pred = await vyprsi(); await p.reload(); await p.locator(".ucet-email").waitFor(); await p.waitForTimeout(200);
        ok(T + `výpadek (${v}) jezdce neodhlásí`, (JSON.parse((await ulozeno(p, "wattif.ucet")).l) || {}).refresh === pred && p.url().includes("/nova/#vice"));
      }
      vypadek = null; const stary = await vyprsi(); await p.reload();
      await p.waitForFunction(s => JSON.parse(localStorage.getItem("wattif.ucet")).refresh !== s, stary);
      ok(T + "prošlé přihlášení se samo obnoví", true);

      // Smazání účtu
      await p.evaluate(() => localStorage.setItem("aero.zkouska", "mereni"));
      await p.locator("[data-smazat]").click(); await p.locator("#smazat-ucet [data-zavrit]").click();
      ok(T + "smazání jde odmítnout", !(await p.locator("#smazat-ucet").isVisible()) && !!S.ucet(jezdec));
      await p.locator("[data-smazat]").click(); vypadek = "sit"; await p.locator("#smazat-ucet [data-ano]").click(); await p.locator("#smazat-ucet .chyba:not(:empty)").waitFor();
      ok(T + "bez sítě řekne, že se účet nesmazal", !!S.ucet(jezdec) && await p.locator("#smazat-ucet").isVisible());
      vypadek = null; await p.locator("#smazat-ucet [data-ano]").click(); await p.waitForURL(/\/nova\/ucet\//); await p.locator("h1.titulek").waitFor();
      ok(T + "smazaný účet je pryč ze serveru i z telefonu, měření zůstanou", !S.ucet(jezdec) && !(await ulozeno(p, "wattif.ucet")).l && (await ulozeno(p, "aero.zkouska")).l === "mereni");
      await c.close();
    });

    await krok("registrace po zavření aplikace", async () => {
      const email = `zavreni${sirka}@example.com`, { c, p } = await kontext(sirka);
      await doKodu(p, email, H);
      ok(T + "rozdělaná registrace nemá v telefonu heslo", !JSON.stringify(await p.evaluate(() => ({ ...localStorage, ...sessionStorage }))).includes(H));
      const stav = await c.storageState(); await c.close();
      let { c: c2, p: p2 } = await kontext(sirka, stav);
      const pred = S.emailu();
      await p2.goto(base + "/nova/"); await p2.locator("#heslo-pravidla").waitFor();
      ok(T + "po zavření aplikace pokračuje registrace stejného e-mailu, heslo se zadá před kódem", (await p2.locator("#obrazovka").innerText()).includes(email));
      await p2.fill("#heslo", H); await dal(p2); await p2.locator("#kod").waitFor();
      ok(T + "kód z e-mailu platí dál, nový se neposlal", S.emailu() === pred);
      // Spojení spadne přesně mezi potvrzením kódu a nastavením hesla a jezdec aplikaci zavře
      vypadekHesla = true; await kod(p2, email); await p2.locator("#heslo-pravidla").waitFor(); vypadekHesla = false;
      ok(T + "když se heslo po kódu nenastaví, zeptá se na něj", (await p2.locator("#kod").count()) === 0);
      const stav1 = await c2.storageState(); await c2.close(); ({ c: c2, p: p2 } = await kontext(sirka, stav1));
      await p2.goto(base + "/nova/"); await p2.waitForURL(/ucet/); await p2.locator("#heslo-pravidla").waitFor();
      ok(T + "bez nového hesla se do aplikace nedostane ani po zavření, jinak by platilo heslo útočníka", true);
      await p2.fill("#heslo", "Nove12345"); await dal(p2); await p2.locator("#souhlas").waitFor();
      ok(T + "souhlas, který se zavřením ztratil, si řekne znovu", true);
      await p2.check("#souhlas"); await dal(p2); await dovnitr(p2, "ne");
      const r = await ulozeno(p2, "wattif.ucet"); ok(T + "Odhlásit po zavření: přihlášení není uložené natrvalo", !r.l && !!r.s);
      const stav2 = await c2.storageState(); await c2.close();
      const { c: c3, p: p3 } = await kontext(sirka, stav2);
      await p3.goto(base + "/nova/"); await p3.locator("h1.titulek").waitFor(); ok(T + "po zavření je potřeba se znovu přihlásit", true);
      await c3.close();
    });

    await krok("přihlášení a nové heslo", async () => {
      const email = `zavreni${sirka}@example.com`; const { c, p } = await kontext(sirka);
      await prihlas(p, email, "spatne999"); await p.locator("#heslo-chyba:not(:empty)").waitFor();
      ok(T + "špatné heslo: chyba u pole", await p.locator("#heslo").getAttribute("aria-invalid") === "true");
      await p.evaluate(() => { window.__robotNe = true; }); await dal(p); await p.waitForFunction(() => /robot/.test(document.getElementById("heslo-chyba").textContent));
      ok(T + "neúspěšné ověření proti robotům to řekne a nic neodešle", true);
      await p.evaluate(() => { window.__robotNe = false; });
      vypadek = "sit"; await dal(p); await p.waitForFunction(() => /connect/.test(document.getElementById("heslo-chyba").textContent)); ok(T + "bez sítě řekne, že nejde o heslo", true); vypadek = null;
      S.minutaUplynula(email);
      await p.locator('[data-akce="zapomenute"]').click(); await p.locator("#kod").waitFor();
      ok(T + "zapomenuté heslo: přijde kód", !!S.kod(email));
      await kod(p, email); await p.fill("#heslo", "Uplne4nove"); await dal(p); await dovnitr(p, "ano");
      ok(T + "nové heslo nastavené a jezdec je v aplikaci bez další otázky na Podmínky", true);
      // Odhlášení
      await p.goto(base + "/nova/#vice"); await p.locator("[data-odhlasit]").click(); await p.locator("h1.titulek").waitFor();
      ok(T + "odhlášení zapomene přihlášení v telefonu", !(await ulozeno(p, "wattif.ucet")).l);
      await p.goBack().catch(() => { }); await p.waitForTimeout(500);
      ok(T + "tlačítko Zpět po odhlášení aplikaci neukáže", await p.locator("body > header.hlavicka:visible").count() === 0, p.url());
      await prihlas(p, email, "Uplne4nove"); await dovnitr(p, "ano");
      ok(T + "s novým heslem se přihlásí", true);
      // Dvě karty s vypršelým přihlášením ho obnovují naráz, odpověď první z nich se navíc může ztratit cestou
      const vyprsi = () => p.evaluate(() => { const x = JSON.parse(localStorage.getItem("wattif.ucet")); x.konec = 0; localStorage.setItem("wattif.ucet", JSON.stringify(x)); });
      const druha = await c.newPage(); await druha.goto(base + "/nova/"); await vAplikaci(druha); await vyprsi();
      const obe = await Promise.all([p, druha].map(x => x.evaluate(() => window.wattifUcet.token().then(() => "ok", e => e.kod))));
      ok(T + "dvě karty obnovují přihlášení naráz a obě zůstanou přihlášené", obe.join() === "ok,ok" && !!(await ulozeno(p, "wattif.ucet")).l, obe.join());
      const stary = await p.evaluate(() => localStorage.getItem("wattif.ucet")); await vyprsi(); await p.evaluate(() => window.wattifUcet.token());
      await p.evaluate(v => localStorage.setItem("wattif.ucet", v), stary); await vyprsi();
      ok(T + "když se odpověď s novým klíčem ztratí, jezdec zůstane přihlášený", await p.evaluate(() => window.wattifUcet.token().then(() => "ok", e => e.kod)) === "ok");
      await druha.evaluate(() => window.wattifUcet.odhlas()); await druha.close(); await p.reload(); await p.locator("h1.titulek").waitFor();
      ok(T + "odhlášení v jedné kartě platí i v druhé", true);
      await prihlas(p, email, "Uplne4nove"); await dovnitr(p, "ano");
      // Přihlášení ukončené jinde (změna hesla, smazaný účet)
      S.zrusPrihlaseni(email); await vyprsi();
      await p.reload(); await p.locator("h1.titulek").waitFor(); ok(T + "přihlášení zrušené na serveru skončí i v telefonu", true);
      // Poškozený záznam přihlášení
      for (const x of ["{", "null", "[]", '{"refresh":5}', '"x"']) { await p.evaluate(v => localStorage.setItem("wattif.ucet", v), x); await p.goto(base + "/nova/"); await p.locator("h1.titulek").waitFor(); }
      ok(T + "poškozený záznam přihlášení vede na úvod", true);
      await c.close();
      // Blokátor reklam nepustí Turnstile, plné úložiště nepustí zápis
      blokator = true; const { c: cb, p: pb } = await kontext(sirka); await prihlas(pb, email, "Uplne4nove"); await pb.locator("#heslo-chyba:not(:empty)").waitFor();
      ok(T + "zablokované ověření proti robotům se nevymlouvá na internet", /robot/.test(await pb.locator("#heslo-chyba").innerText())); blokator = false; await cb.close();
      const { c: cp, p: pp } = await kontext(sirka); await pp.goto(base + "/nova/ucet/");
      await pp.evaluate(() => { let n = 1 << 20; for (let i = 0; n > 0; i++) { try { localStorage.setItem("plno" + i, "x".repeat(n)); } catch (e) { n >>= 1; } } });
      await prihlas(pp, email, "Uplne4nove"); await dovnitr(pp, "ano");
      ok(T + "s plným úložištěm se jezdec přihlásí aspoň do zavření", !!(await ulozeno(pp, "wattif.ucet")).s); await cp.close();
    });

    await krok("existující a nepotvrzený účet", async () => {
      const email = `zavreni${sirka}@example.com`, pred = S.emailu(); const { c, p } = await kontext(sirka);
      await doKodu(p, email, H);
      ok(T + "registrace na už založený e-mail to neprozradí, nic nepošle a nabídne přihlášení", S.emailu() === pred && await p.locator('#obrazovka [data-akce="prihlasit"]').isVisible());
      const cizi = `jezdec${sirka}+2@example.com`;
      await p.locator('[data-akce="jiny-email"]').click(); await p.fill("#email", cizi); await dal(p); await p.fill("#heslo", H);
      if (!S.SKUTECNY) { await dal(p); await p.locator("#heslo-chyba:not(:empty)").waitFor(); ok(T + "stejná schránka pod jiným zápisem: řekne, ať se přihlásí", /Sign in/.test(await p.locator("#heslo-chyba").innerText())); }
      const nepotvrzeny = `nepotvrzeny${sirka}@example.com`;
      await S.odpovez({ metoda: "POST", cesta: "/auth/v1/signup", hlavicky: {}, telo: JSON.stringify({ email: nepotvrzeny, password: H, gotrue_meta_security: { captcha_token: "x" } }) }); S.minutaUplynula(nepotvrzeny);
      await prihlas(p, nepotvrzeny, H); await p.locator("#kod").waitFor(); ok(T + "přihlášení do nepotvrzeného účtu dokončí registraci kódem", true);
      await kod(p, nepotvrzeny); await p.locator("#souhlas").waitFor(); await p.check("#souhlas"); await dal(p); await p.locator('[data-akce="zustat-ano"]').waitFor();
      ok(T + "a zeptá se na souhlas, který účet nemá", S.ucet(nepotvrzeny).podminky === "2.1");
      await c.close();
    });

    if (!S.SKUTECNY) await krok("Google", async () => {
      const { c, p } = await kontext(sirka), email = `google${sirka}@example.com`;
      await p.goto(base + "/nova/ucet/"); await naEmail(p);
      await p.locator('[data-akce="google"]').click(); ok(T + "Google při registraci chce nejdřív souhlas", await p.locator("#souhlas-chyba").innerText() !== "");
      await p.check("#souhlas"); await p.locator('[data-akce="google"]').click(); await p.waitForURL(/authorize/);
      let a = new URL(p.url()).searchParams;
      ok(T + "Google: přihlášení s PKCE a návrat jen na vlastní adresu", a.get("provider") === "google" && a.get("code_challenge_method") === "s256" && a.get("code_challenge").length === 43 && a.get("redirect_to") === base + "/nova/ucet/", p.url());
      const kodG = S.googluSeLibi(email, a.get("code_challenge"));
      await p.goto(base + "/nova/ucet/?code=" + kodG); await p.locator('[data-akce="zustat-ano"]').waitFor();
      ok(T + "návrat z Googlu: přihlášeno, souhlas uložený, kód zmizel z adresy", S.ucet(email).podminky === "2.1" && !p.url().includes("code="));
      await dovnitr(p, "ne");
      await c.close();
      // Podstrčený odkaz s cizím kódem: útočník chce jezdce přihlásit do svého účtu
      const { c: c2, p: p2 } = await kontext(sirka);
      await p2.goto(base + "/nova/ucet/?code=" + S.googluSeLibi("utocnik@example.com", "x")); await p2.locator("#email").waitFor();
      ok(T + "podstrčený odkaz s cizím přihlášením nikoho nepřihlásí", !(await ulozeno(p2, "wattif.ucet")).s && (await p2.locator("#hlaseni").innerText()).includes("Google"));
      await p2.goto(base + "/nova/ucet/?error=access_denied&error_description=" + encodeURIComponent("This email address can't be used for a new account.")); await p2.locator("#email").waitFor(); ok(T + "Google s jinak zapsanou schránkou: řekne, ať se přihlásí dřívější adresou", /used before/.test(await p2.locator("#hlaseni").innerText()));
      await p2.goto(base + "/nova/ucet/?error=access_denied"); await p2.locator("#email").waitFor(); ok(T + "zrušení u Googlu vrátí na přihlášení", !p2.url().includes("error"));
      await p2.locator('[data-akce="google"]').click(); await p2.waitForURL(/authorize/); a = new URL(p2.url()).searchParams;
      await p2.goto(base + "/nova/ucet/?code=" + S.googluSeLibi(`novy${email}`, a.get("code_challenge"))); await p2.locator("#souhlas").waitFor();
      await p2.goto(base + "/nova/"); await p2.waitForURL(/ucet/); await p2.locator("#souhlas").waitFor();
      ok(T + "nový účet přes Google v přihlášení se bez souhlasu do aplikace nedostane", true);
      await c2.close();
      const { c: c3, p: p3 } = await kontext(sirka, null, "Mozilla/5.0 (Linux; Android 15; 2312DRA50G; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36");
      await p3.goto(base + "/nova/ucet/"); await naEmail(p3);
      ok(T + "v aplikaci pro Android (WebView) tlačítko Google není, Google ho tam zakazuje", await p3.locator('[data-akce="google"]').count() === 0 && await p3.locator("#email").isVisible());
      await c3.close();
    });

    await krok("nápověda z Více", async () => {
      VYPNUTO = true; // bez účtů se do aplikace dostane bez přihlášení, nápověda je stejná
      const { c, p } = await kontext(sirka);
      const nadpis = () => p.locator("#o-nadpis").innerText(), naVice = u => u.pathname === "/nova/" && u.hash === "#vice";
      await p.goto(base + "/nova/#vice"); await p.locator('[href="ucet/?jak"]').click();
      const stranky = [];
      for (let i = 0; i < 3; i++) { await p.locator(`#obrazovka progress[value="${i + 1}"]`).waitFor(); stranky.push(await nadpis()); if (i < 2) await p.locator('[data-akce="dalsi"]').click(); }
      const posledni = await p.locator('[data-akce="dalsi"]').innerText();
      await p.locator('[data-akce="zpet"]').click(); await p.locator('#obrazovka progress[value="2"]').waitFor();
      ok(T + "Jak měřit ve Více ukáže znovu tři stránky z úvodu a šipka vrací po jedné", new Set(stranky).size === 3 && await nadpis() === stranky[1] && posledni === "Done", stranky.join(" | ") + " " + posledni);
      await p.locator('[data-akce="dalsi"]').click(); await p.locator('#obrazovka progress[value="3"]').waitFor(); await p.locator('[data-akce="dalsi"]').click();
      await p.waitForURL(naVice); await p.locator("#v-podpora").waitFor();
      await p.locator('[href="ucet/?jak"]').click(); await p.locator('#obrazovka progress[value="1"]').waitFor(); await p.goBack();
      await p.waitForURL(naVice); await p.locator("#v-podpora").waitFor();
      ok(T + "z nápovědy se Hotovo i Zpět na telefonu vrátí do Více", true);
      VYPNUTO = false; await c.close();
    });
    VYPNUTO = false;

    await krok("jak aplikace funguje a údaje jezdce", async () => {
      const email = `udaje${sirka}@example.com`; const { c, p } = await kontext(sirka);
      const vejde = () => p.evaluate(() => { const r = [...document.querySelectorAll("#obrazovka .tlacitko")].pop().getBoundingClientRect(); return r.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#obrazovka button, #obrazovka .vstup, #obrazovka .zavod")].filter(e => e.offsetParent).every(e => e.getBoundingClientRect().height >= 44); });
      const hraje = () => p.waitForFunction(() => { const v = [...document.querySelectorAll("video")].find(x => x.offsetParent); return !!v && !v.paused && v.currentTime > 0; });
      await p.goto(base + "/nova/"); await p.waitForURL(/ucet/); await hraje();
      ok(T + "na úvodu hraje v telefonu video, jak měření vypadá", true);
      await p.locator("#uvod .telefon").click(); await p.waitForFunction(() => document.querySelector("#uvod video").paused && !document.querySelector("#uvod .telefon.hraje"));
      ok(T + "klepnutí na telefon video zastaví a ukáže trojúhelník", await p.locator("#uvod .prehrat").isVisible());
      await p.locator('[data-akce="zacit"]').click();
      // Přechod mezi stránkami nesmí bliknout (autor 25. 12. 2026): v každém snímku je telefon i tlačítko plně vidět, bez trojúhelníku,
      // a starý obraz se prolne do nového
      await p.evaluate(() => {
        const vidět = (e) => { let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; }, v = window.__prechod = { min: 1, trojuhelnik: 0, prolnuti: 0 };
        const snimek = () => {
          const tel = [...document.querySelectorAll(".telefon")].find(x => x.offsetParent), tl = [...document.querySelectorAll(".tlacitko")].find(x => x.offsetParent);
          if (tel) { v.min = Math.min(v.min, vidět(tel), vidět(tel.querySelector("video"))); if (getComputedStyle(tel.querySelector(".prehrat")).display !== "none") v.trojuhelnik++; if (tel.querySelector("canvas")) v.prolnuti++; }
          if (tl) v.min = Math.min(v.min, vidět(tl));
          requestAnimationFrame(snimek);
        }; snimek();
      });
      const videa = [], vady = [];
      for (let i = 0; i < 3; i++) { await hraje(); videa.push(await p.locator("#obrazovka video").getAttribute("poster")); if (!await vejde()) vady.push(videa[i]); await dal(p); }
      ok(T + "tři stránky, jak aplikace funguje, každá se svým videem a tlačítkem bez posouvání", videa.join() === "video/misto.jpg,video/pozice.jpg,video/srovnani.jpg" && !vady.length && await p.locator("#email").isVisible(), videa.join() + " " + vady.join());
      await p.goBack(); await hraje(); await p.goBack(); await hraje(); await p.waitForFunction(() => !document.querySelector("#obrazovka canvas"));
      const prechod = await p.evaluate(() => window.__prechod); await dal(p); await dal(p); await p.locator("#email").waitFor();
      ok(T + "přechod mezi stránkami neblikne: telefon a tlačítko vidět v každém snímku, starý obraz se prolne a zmizí", prechod.min === 1 && prechod.trojuhelnik === 0 && prechod.prolnuti > 0, JSON.stringify(prechod));
      await p.fill("#email", email); await p.check("#souhlas"); await dal(p); await p.fill("#heslo", H); await dal(p); await p.locator("#kod").waitFor(); await kod(p, email);
      await p.locator('[data-akce="zustat-ano"]').click(); await p.locator("#zavod").waitFor();
      ok(T + "po účtu se zeptá na závod, šipka zpět už tam není", await p.locator('#obrazovka [data-akce="zpet"]').count() === 0 && await vejde());
      await p.goBack(); await p.waitForTimeout(100); ok(T + "tlačítko Zpět u závodu nikam neodejde", await p.locator("#zavod").isVisible());
      await dal(p); ok(T + "bez závodu to řekne", await p.locator("#zavod-chyba").innerText() !== "" && await p.evaluate(() => document.activeElement.name) === "zavod");
      await p.check('input[value="vlastni"]'); await p.fill("#dist", "0"); await dal(p); ok(T + "délku trati mimo meze neuloží", await p.locator("#dist-chyba").innerText() !== "" && !(await ulozeno(p, "aero.v1")).l);
      await p.fill("#dist", "56,5"); ok(T + "závod s vlastní tratí: všechno bez posouvání, cíle aspoň 44 px", await vejde()); await dal(p);
      await p.locator("#pwr").waitFor(); await p.fill("#pwr", "<b>1"); await dal(p); ok(T + "výkon, který není číslo, neuloží", await p.locator("#pwr-chyba").innerText() !== "");
      await p.fill("#pwr", "245"); await dal(p); await p.locator("#mr").waitFor(); await p.goBack(); await p.locator("#pwr").waitFor();
      ok(T + "zpět u údajů vrátí o krok a hodnota zůstane", await p.inputValue("#pwr") === "245"); await dal(p);
      await p.fill("#mr", "71.5"); await dal(p); await vAplikaci(p);
      const calc = JSON.parse((await ulozeno(p, "aero.v1")).l).calc;
      ok(T + "závod, výkon a hmotnost jsou uložené, prázdné kolo a výbava ne", JSON.stringify(calc) === JSON.stringify({ c_dist: "56.5", c_pwr: "245", c_mr: "71.5" }), JSON.stringify(calc));
      const kudy = []; p.on("framenavigated", f => kudy.push(f.url())); await p.goBack(); await p.waitForTimeout(300);
      ok(T + "z aplikace Zpět nevede zpátky do registrace", !kudy.some(u => u.includes("/ucet/")), kudy.join());
      await p.goto(base + "/nova/#kalkulacka"); await p.locator("#k-pwr").waitFor();
      ok(T + "Kalkulačka s nimi počítá, v angličtině s desetinnou tečkou", await p.inputValue("#k-pwr") === "245" && await p.inputValue("#k-mr") === "71.5" && await p.inputValue("#k-dist") === "56.5");
      // Přihlášení s vyplněnými údaji se už neptá
      await p.goto(base + "/nova/#vice"); await p.locator("[data-odhlasit]").click(); await p.locator("h1.titulek").waitFor();
      await prihlas(p, email, H); await p.locator('[data-akce="zustat-ano"]').click(); await vAplikaci(p); ok(T + "při dalším přihlášení se na údaje neptá", true);
      await c.close();
    });

    await krok("vzhled a ovládání", async () => {
      const { c, p } = await kontext(sirka);
      await p.goto(base + "/nova/ucet/");
      const vejde = () => p.evaluate(() => {
        const t = [...document.querySelectorAll(".tlacitko")].find(b => b.offsetParent), r = t.getBoundingClientRect();
        const male = [...document.querySelectorAll("button, input:not([type=hidden]), .souhlas-popisek")].filter(e => e.offsetParent && !e.closest(".souhlas-popisek input") && e.id !== "souhlas").filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.className + e.id);
        return { bezPosunu: r.bottom <= innerHeight + 1, sirka: document.documentElement.scrollWidth <= innerWidth, male };
      });
      let v = await vejde(); ok(T + "úvod: hlavní tlačítko bez posouvání, nic nepřetéká, cíle aspoň 44 px", v.bezPosunu && v.sirka && !v.male.length, JSON.stringify(v));
      await p.locator("#cip").click(); await p.fill("#hledat-jazyk", "cest"); await Promise.all([p.waitForEvent("load"), p.locator('#jazyky-vse [data-jazyk="cs"]').click()]); await p.locator("h1.titulek").waitFor();
      ok(T + "jazyk jde přepnout na češtinu", await p.evaluate(() => document.documentElement.lang) === "cs" && /Přihlásit/.test(await p.locator(".ucet").innerText()));
      await naEmail(p); v = await vejde(); ok(T + "registrace: hlavní tlačítko bez posouvání, nic nepřetéká, cíle aspoň 44 px", v.bezPosunu && v.sirka && !v.male.length, JSON.stringify(v));
      ok(T + "právní odkazy vedou na české znění", await p.locator('#obrazovka a[href="/podminky.html"]').count() === 1);
      // Pohyb (znalosti/animace.md ve wattIF): chybné pole zatřese, krok zpět přijede zleva; s omezeným pohybem se nehne nic
      const pohyb = () => p.evaluate(() => [...new Set(document.getAnimations().map((x) => x.animationName).filter(Boolean))].join());
      await p.fill("#email", "x"); await dal(p); const chyba = await pohyb();
      await p.evaluate(() => { const pridej = history.pushState; window.__pridano = 0; history.pushState = function (...a) { window.__pridano++; return pridej.apply(this, a); }; });
      await p.goBack(); await p.locator('#obrazovka video[poster="video/srovnani.jpg"]').waitFor(); const zpet = await pohyb(), presah = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await p.emulateMedia({ reducedMotion: "reduce" }); await p.goBack(); await p.locator('#obrazovka video[poster="video/pozice.jpg"]').waitFor(); const klid = await pohyb(); await p.emulateMedia({ reducedMotion: null });
      ok(T + "chyba zatřese, krok zpět přijede zleva a s omezeným pohybem se nic nehýbe", /zatres/.test(chyba) && zpet === "krok-zpet" && presah <= 0 && klid === "", JSON.stringify([chyba, zpet, presah, klid]));
      await p.goBack(); await p.locator('#obrazovka video[poster="video/misto.jpg"]').waitFor();
      await p.goBack(); await p.locator("#uvod").waitFor();
      // Záznam, který do historie přidá samo Zpět, Chrome v telefonu při dalším Zpět přeskočí a tlačítko přestane fungovat (autor
      // 25. 12. 2026). Playwright nepřeskakuje, proto se hlídá, že žádný nepřibyl.
      ok(T + "tlačítko Zpět v telefonu vrací po krocích až na úvod a do historie nic nepřidá", await p.evaluate(() => window.__pridano) === 0);
      await p.locator('[data-akce="zacit"]').click(); await dal(p); await p.locator('#obrazovka progress[value="2"]').waitFor(); await p.reload(); await p.locator("#uvod").waitFor();
      await p.locator('[data-akce="zacit"]').click(); await dal(p); await p.goBack(); await p.locator('#obrazovka progress[value="1"]').waitFor(); await p.goBack(); await p.locator("#uvod").waitFor();
      ok(T + "po načtení znovu uprostřed kroků začne od úvodu a Zpět funguje", true);
      // E-mail s HTML se nesmí spustit
      const zly = '"<img/src=x>"@example.com';
      await p.locator('[data-akce="prihlasit"]').click(); await p.fill("#email", zly); await dal(p); await p.waitForTimeout(100);
      ok(T + "e-mail s HTML se vypíše jako text", await p.locator('#obrazovka img[src="x"]').count() === 0);
      await c.close();
    });
  }
  for (const s of process.env.SIRKA ? [+process.env.SIRKA] : [412, 1000]) await sada(s);
  ok("žádná chyba skriptu ani porušení CSP", !problemy.length, [...new Set(problemy)].join("; "));
  ok("nic nešlo jinam než do Supabase a Cloudflare", !cizi.length, cizi.join(", "));
  S.stop(); await browser.close(); server.close();
  console.log(`\nÚspěšných: ${passed}, neúspěšných: ${failed}`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.log("✗ testy doběhly → " + (e && e.stack || e)); process.exit(1); });
