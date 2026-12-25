// Kouřové testy aplikace v prohlížeči. Spuštění: npm test
// Nic se neinstaluje: Playwright s prohlížečem je v cloudovém prostředí Claude Code předinstalovaný.
// Aplikaci si test sám spustí z této složky na místní adrese, na internet se nepřipojuje.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const data = require("./data.js");

const ROOT = path.join(__dirname, "..");
const WIDTHS = [412, 1000];
const LIMIT_MS = 110000; // celý běh se musí vejít do 2 minut
// Prohlížeč: výchozí Chromium. ENGINE=webkit spustí stejné testy v enginu Safari (iPhone, iPad), viz README, Automatické testy.
const ENGINE = process.env.ENGINE || "chromium";
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm"
};

// ---------- výpis ----------
let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; console.log("✓ " + label); }
  else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); }
}
function summary() {
  console.log("");
  console.log("Úspěšných: " + passed + ", neúspěšných: " + failed);
}

// ---------- místní server se soubory aplikace ----------
function startServer() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html"; // /nova/ jako na wattcounts.app
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end("nenalezeno"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    // Účty zkouší tests/ucet.js, tady jsou vypnuté, ať je v ucet.js klíč Supabase, nebo ne
    if (p === "/nova/ucet/ucet.js") res.end(fs.readFileSync(f, "utf8").replace(/const KLIC = '[^']*'/, "const KLIC = ''"));
    else fs.createReadStream(f).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------- nezávislý výpočet pro kalkulačku wattů ----------
// Vzorce jsou tu napsané znovu, bez použití kódu aplikace:
// tlak z barometrické rovnice, hustota ze stavové rovnice plynu,
// výkon = (odpor vzduchu + valivý odpor) / účinnost převodů.
function expected(i) {
  const tlak = 101325 * Math.pow(1 - 2.25577e-5 * i.alt, 5.25588);
  const rho = tlak / (287.058 * (i.temp + 273.15));
  const v = i.spd / 3.6, m = i.mr + i.mb, eff = i.eff / 100;
  const aero = 0.5 * rho * i.cda * v * v * v, roll = i.crr * m * 9.80665 * v;
  const total = (aero + roll) / eff;
  // rychlost při zadaném výkonu: Newtonova metoda pro 0,5·ρ·CdA·v³ + Crr·m·g·v = výkon·účinnost
  let x = 10;
  for (let k = 0; k < 60; k++) {
    const f = 0.5 * rho * i.cda * x * x * x + i.crr * m * 9.80665 * x - i.pwr * eff;
    x -= f / (1.5 * rho * i.cda * x * x + i.crr * m * 9.80665);
  }
  return { rho, aero, roll, total, loss: total - aero - roll, kmh: x * 3.6, sec: i.dist * 1000 / x };
}
const cz = (x, d) => x.toFixed(d).replace(".", ",");
function clock(s) {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
}
const CALC_CASES = [
  // 15 °C u hladiny moře: hustota vzduchu má vyjít 1,225 kg/m³ (tabulková hodnota standardní atmosféry)
  { name: "hladina moře, 45 km/h", cda: 0.215, spd: 45, mr: 70, mb: 8.5, crr: 0.0035, eff: 97, temp: 15, alt: 0, pwr: 300, dist: 20, rhoText: "1,225 kg/m³" },
  { name: "hory, 36 km/h", cda: 0.3, spd: 36, mr: 82.5, mb: 10, crr: 0.005, eff: 98, temp: 5, alt: 1200, pwr: 220, dist: 100 }
];
const FIELD = { cda: "c_cda", spd: "c_spd", mr: "c_mr", mb: "c_mb", crr: "c_crr", eff: "c_eff", temp: "c_temp", alt: "c_alt", pwr: "c_pwr", dist: "c_dist" };

// ---------- záhlaví a spodní lišta nové aplikace (/nova/, podle tests/zahlavi.mjs v repozitáři wattIF) ----------
const zahlaviNove = page => page.evaluate(() => {
  const r = el => el.getBoundingClientRect(), h = document.querySelector("body > header.hlavicka"), pr = h.querySelector(".profil-tlacitko"), logo = h.querySelector(".logo");
  const kruh = getComputedStyle(pr.querySelector(".avatar")).borderRadius;
  return { ok: document.body.firstElementChild === h && pr.getAttribute("aria-label") === "Profil" && r(pr).width >= 44 && r(pr).height >= 44 && kruh === "50%" && r(logo).left > r(pr).right && logo.complete && logo.naturalWidth > 0,
    lista: [...document.querySelectorAll("nav.lista button")].map(b => b.textContent.trim()).join("|"), aktualni: document.querySelector('nav.lista [aria-current="page"]').textContent.trim() };
});

// ---------- testy pro jednu šířku ----------
async function runWidth(browser, base, width) {
  const T = "[" + width + " px] ";
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 915 : 700 }, locale: "cs-CZ" });
  context.setDefaultTimeout(4000); // krátké čekání: i úplně rozbitá aplikace se musí otestovat do 2 minut
  const problems = [], foreign = [];
  // porušení CSP hlásí prohlížeč událostí, zachytíme ji dřív, než se spustí kód aplikace
  await context.exposeBinding("__cspReport", (src, text) => { problems.push("CSP: " + text); });
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", e => window.__cspReport(e.violatedDirective + " blokuje " + (e.blockedURI || "kód ve stránce")));
  });
  await context.addInitScript(() => { try { if (!localStorage.getItem("wattif.jazyk") && !sessionStorage.getItem("bezVolby")) localStorage.setItem("wattif.jazyk", "cs"); } catch (e) {} }); // texty se zkouší česky, ostatní jazyky hlídá tests/jazyky.js
  // žádné spojení mimo místní server (test nesmí záviset na internetu)
  await context.route(u => !u.href.startsWith(base), r => { foreign.push(r.request().url()); return r.abort(); });
  const page = await context.newPage();
  // WebKit nezná interactive-widget (klávesnice zmenší stránku v Androidu) a jen to oznámí
  page.on("console", m => { if (m.type() === "error" && !m.text().includes("interactive-widget")) problems.push("konzole: " + m.text()); });
  page.on("pageerror", e => problems.push("chyba skriptu: " + e.message));
  page.on("response", r => { if (r.status() >= 400) problems.push("soubor nejde načíst (" + r.status() + "): " + r.url()); });
  page.on("dialog", d => d.dismiss().catch(() => {}));

  const visible = sel => page.locator(sel).isVisible();
  const step = async (label, fn) => {
    try { await fn(); } catch (e) { ok(T + label, false, String(e && e.message || e).split("\n")[0]); }
  };

  // ----- 1. načtení a okno s podmínkami -----
  await step("aplikace se načte", async () => {
    await page.goto(base + "/index.html", { waitUntil: "load" });
    await page.locator("#tgDoc h2, #tgDoc h3, #tgDoc p:not(.muted)").first().waitFor(); // znění podmínek je načtené
    ok(T + "aplikace se načte a okno s podmínkami ukáže jejich znění", await visible("#termsGate") && (await page.locator("#tgDoc").innerText()).length > 500);
  });

  await step("podmínky blokují aplikaci", async () => {
    const nav = page.locator('#topnav button[data-top="aero"]');
    const st = await nav.evaluate(b => {
      const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { hidden: getComputedStyle(b).visibility === "hidden", inert: !!b.closest("[inert]"), covered: !!(top && top.closest("#termsGate")), x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    ok(T + "před přijetím podmínek je aplikace skrytá a překrytá oknem", st.hidden && st.covered, JSON.stringify(st));
    ok(T + "před přijetím podmínek nejde aplikace ovládat klávesnicí ani čtečkou", st.inert);
    await page.mouse.click(st.x, st.y);            // klepnutí do místa, kde je menu
    await nav.evaluate(b => b.focus());             // pokus dostat se na tlačítko jinak
    await page.keyboard.press("Enter");
    ok(T + "klepnutí na menu pod oknem s podmínkami nic nepřepne", !(await visible("#s-aero")) && await page.locator("#s-aero").evaluate(e => e.classList.contains("hidden")));
    ok(T + "tlačítko Pokračovat je bez zaškrtnutí souhlasu vypnuté", await page.locator("#tgGo").isDisabled());
    ok(T + "bez přijetí se souhlas neuloží", await page.evaluate(() => localStorage.getItem("aero.terms")) === null);
  });

  await step("přijetí podmínek", async () => {
    await page.locator("#tgOk").check();
    await page.locator("#tgGo").click();
    await page.locator("#termsGate").waitFor({ state: "hidden" });
    ok(T + "po přijetí podmínek okno zmizí a aplikace je vidět", !(await visible("#termsGate")) && await visible("#topnav") && await visible("#s-mode"));
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("aero.terms") || "null"));
    ok(T + "přijetí podmínek se uloží v zařízení (verze a čas)", !!(saved && saved.v && saved.at), JSON.stringify(saved));
    await page.reload({ waitUntil: "load" });
    await page.locator("#topnav").waitFor();
    ok(T + "po novém otevření se okno s podmínkami už neukáže", !(await visible("#termsGate")) && await visible("#s-mode"));
  });

  // ----- logo a ikony (wattCOUNTS od 15. 12. 2026) -----
  await step("logo a ikony", async () => {
    const logo = await page.evaluate(() => {
      const h = document.querySelector(".hero"), img = h && h.querySelector("h1.brand img"), r = img && img.getBoundingClientRect();
      return img ? { alt: img.alt, w: img.naturalWidth, shown: r.width > 100 && r.height > 15, text: h.innerText.trim() } : null;
    });
    ok(T + "v hlavičce je jen logo wattCOUNTS (načtené, viditelné, bez dalšího textu)", !!logo && logo.alt === "wattCOUNTS" && logo.w > 0 && logo.shown && logo.text === "", JSON.stringify(logo));
    const icons = await page.evaluate(async () => {
      const m = await (await fetch(document.querySelector('link[rel="manifest"]').href)).json();
      const extra = [...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(l => ({ src: l.getAttribute("href"), sizes: l.getAttribute("sizes") || "180x180" }));
      return Promise.all(m.icons.concat(extra).map(i => new Promise(res => { const im = new Image(); im.onload = () => res(i.src + " " + im.naturalWidth + "x" + im.naturalHeight + " ~ " + i.sizes); im.onerror = () => res(i.src + " NENAČTENO"); im.src = new URL(i.src, location.href); })));
    });
    const name = await page.evaluate(async () => {
      const m = await (await fetch(document.querySelector('link[rel="manifest"]').href)).json();
      const wm = document.querySelector("#appVer .wm i");
      return { main: !!document.querySelector("main #s-mode"), title: document.title, short: m.short_name, full: m.name, foot: document.getElementById("appVer").innerText,
        purple: wm ? getComputedStyle(wm).color : "", old: /Aero pozice|wattIF/.test(document.body.innerText + document.title + JSON.stringify(m)),
        // soubory ke stažení (záloha, moje data) už nesou nový název
        oldFile: /"wattif-/.test((await (await fetch("history.js")).text()) + (await (await fetch("mydata.js")).text())) };
    });
    ok(T + "aplikace se všude jmenuje wattCOUNTS (titulek, plocha, patička s fialovým COUNTS čitelným i v drobném textu), starý název nikde, obsah v <main>",
      /^wattCOUNTS/.test(name.title) && name.short === "wattCOUNTS" && name.full === "wattCOUNTS" && /^wattCOUNTS · verze/.test(name.foot) && name.purple === "rgb(166, 111, 245)" && name.main && !name.old && !name.oldFile, JSON.stringify(name));
    const legal = await page.evaluate(async () => {
      const get = async u => new DOMParser().parseFromString(await (await fetch(u, { cache: "no-store" })).text(), "text/html");
      const out = {};
      // Podmínky 2.0, Zásady 3.1 i Licence nesou nový název wattCOUNTS (15. 12. 2026)
      for (const [u, ver, nazev] of [["podminky.html", "verze 2.1", "wattCOUNTS"], ["soukromi.html", "verze 3.1", "wattCOUNTS"], ["licence.html", "stav k", "wattCOUNTS"]]) {
        const d = await get(u), head = d.querySelector("#doc .muted"), t = d.body.textContent;
        out[u] = !!head && head.textContent.includes("Aplikace " + nazev + " · " + ver) && !!head.querySelector(".wm i") && d.title.endsWith("– " + nazev) && !/Aplikace Aero pozice|aplikace Aero pozice /.test(t);
      }
      // Zásady 3.1 popisují účet (i kdy je potřeba, co ukládá a jak ho jezdec smaže sám), přihlášení Googlem, e-maily Resend, Turnstile a čekací listinu v Kitu
      const z = await get("soukromi.html"), ucet = z.getElementById("ucet"), kit = z.getElementById("cekaci-listina");
      out.ucet = !!ucet && ["openid, email a profile", "Limited Use", "Resend", "Turnstile", "Irsku", "24 hodin", "čas souhlasu s Podmínkami", "bez účtu nefunguje", "tlačítkem Smazat účet"].every(k => ucet.textContent.includes(k));
      out.cekaci = !!kit && ["Kit, Inc.", "dvojité potvrzení", "čl. 6 odst. 1 písm. a)", "2 roky"].every(k => kit.textContent.includes(k));
      out.mojeData = !!z.getElementById("moje-data");
      const pod = await get("podminky.html");
      out.ucetPodminky = /3\.4\s*Účet si můžeš vytvořit/.test(pod.body.textContent);
      // Podmínky 2.1 nejsou vázané na adresu aplikace a nepopírají budoucí placené služby
      const en = await get("terms.html"), oba = pod.body.innerHTML + en.body.innerHTML;
      out.bezAdresy = !/github\.io/.test(oba) && !/mimo rámec podnikatelské|outside any business activity/.test(pod.body.textContent + en.body.textContent);
      out.placene = /samostatnou smlouvou/.test(pod.getElementById("doc").textContent) && /separate contract/.test(en.getElementById("doc").textContent);
      return out;
    });
    ok(T + "právní stránky nesou nový název a verzi (Podmínky 2.1, Zásady 3.1 s účtem a čekací listinou)", Object.values(legal).every(Boolean), JSON.stringify(legal));
    // kdo přijal podmínky 2.0 (verze tehdy datem), musí přijmout verzi 2.1
    await page.evaluate(() => localStorage.setItem("aero.terms", JSON.stringify({ v: "2026-12-15", at: "2026-12-15T10:00:00.000Z" })));
    await page.reload({ waitUntil: "load" });
    const again = await visible("#termsGate");
    await page.locator("#tgOk").check(); await page.locator("#tgGo").click(); await page.locator("#termsGate").waitFor({ state: "hidden" });
    ok(T + "po přijetí starých podmínek (2.0) se okno ukáže znovu a jde přijmout", again && await page.evaluate(() => JSON.parse(localStorage.getItem("aero.terms")).v === "2.1"));
    ok(T + "všechny ikony (manifest, záložka, iPhone) se načtou ve správné velikosti", icons.every(s => { const m = s.match(/ (\d+x\d+) ~ (\d+x\d+)$/); return m && m[1] === m[2]; }), icons.join("; "));
  });

  // ----- přestěhování na wattcounts.app (17. 12. 2026): upozornění jen na staré adrese github.io -----
  await step("upozornění na novou adresu", async () => {
    const tady = await page.locator("#presun").evaluate(e => e.classList.contains("hidden"));
    const GH = "https://zkovacevicfilip-del.github.io/test/", ctx = await browser.newContext({ viewport: { width, height: 800 } });
    await ctx.route(() => true, r => {
      const u = new URL(r.request().url());
      if (!u.href.startsWith(GH)) return r.abort();
      const f = path.join(ROOT, decodeURIComponent(u.pathname.slice("/test/".length)) || "index.html");
      return f.startsWith(ROOT + path.sep) && fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: "" });
    });
    const gh = await ctx.newPage();
    await gh.goto(GH, { waitUntil: "load" });
    const stara = await gh.locator("#presun").evaluate(e => ({ ukazane: !e.classList.contains("hidden"), odkaz: e.querySelector("a").href }));
    await ctx.close();
    // upozornění se ukáže, až je v pwa.js zapnuté PRESUN (aplikace už běží na wattcounts.app)
    const presun = /const PRESUN = true;/.test(fs.readFileSync(path.join(ROOT, "pwa.js"), "utf8"));
    ok(T + "na staré adrese github.io aplikace ukáže přestěhování na wattcounts.app, jen když je zapnuté (teď " + (presun ? "zapnuté" : "vypnuté") + "), jinde nikdy",
      tady && stara.ukazane === presun && stara.odkaz === "https://wattcounts.app/", JSON.stringify({ tady, stara, presun }));
  });

  // ----- anglické Podmínky a Zásady, jazyk podle volby na začátku (15. 12. 2026) -----
  await step("jazyk právních stránek", async () => {
    const en = await page.evaluate(async () => {
      const get = async u => new DOMParser().parseFromString(await (await fetch(u, { cache: "no-store" })).text(), "text/html");
      const ids = d => [...d.querySelectorAll("#doc [id]")].map(e => e.id).join(",");
      const out = {};
      for (const [u, cz, ver] of [["privacy.html", "soukromi.html", "version 3.1"], ["terms.html", "podminky.html", "version 2.1"]]) {
        const d = await get(u), c = await get(cz), head = d.querySelector("#doc .muted");
        out[u] = d.documentElement.lang === "en" && d.title.endsWith("– wattCOUNTS") && !!head && head.textContent.includes("App wattCOUNTS · " + ver) &&
          ids(d) === ids(c) && !!d.querySelector('.jazyk a[href="' + cz + '?lang=cs"]') && !!c.querySelector('.jazyk a[href="' + u + '?lang=en"]');
      }
      const p = await get("privacy.html"), ucet = p.getElementById("ucet");
      // Google Play odkazuje přímo na smazání účtu (znalosti/google-play.md ve wattIF)
      out.smazani = [p, await get("soukromi.html")].every(d => /^6\.9(Deleting your account|Zrušení účtu)/.test(d.getElementById("smazani-uctu")?.textContent || ""));
      out.ucet = !!ucet && ["openid, email and profile", "Limited Use", "Resend", "Turnstile", "Ireland", "24 hours"].every(k => ucet.textContent.includes(k));
      return out;
    });
    ok(T + "anglické Zásady 3.1 a Podmínky 2.1 mají stejné oddíly jako české a odkaz na druhý jazyk", Object.values(en).every(Boolean), JSON.stringify(en));
    const kam = async (volba, u) => {
      await page.evaluate(v => { sessionStorage.setItem("bezVolby", "1"); if (v === null) localStorage.removeItem("wattif.jazyk"); else localStorage.setItem("wattif.jazyk", v); }, volba);
      await page.goto(base + "/" + u, { waitUntil: "load" });
      // legal.js přepne jazyk přesměrováním; WebKit hlásí „load“ dřív, než doběhne, proto počkat na stránku v čekaném jazyce
      const m = /[?&]lang=([a-z-]+)/i.exec(u), v = m ? m[1] : volba;
      if (v) await page.waitForFunction(l => document.documentElement.lang === l && document.readyState === "complete", /^cs\b/i.test(v) ? "cs" : "en").catch(() => {}); // špatnou stránku ohlásí kontrola níž
      return page.url().slice(base.length + 1);
    };
    const cesty = {
      enZasady: await kam("en", "soukromi.html#ucet"), enPodminky: await kam("en", "podminky.html"), deZasady: await kam("de", "soukromi.html"),
      csZasady: await kam("cs", "privacy.html"), csPodminky: await kam("cs-CZ", "terms.html"),
      vynucenaEn: await kam("cs", "privacy.html?lang=en"), bezVolby: await kam(null, "soukromi.html"), bezVolbyEn: await kam(null, "privacy.html")
    };
    ok(T + "Zásady a Podmínky se otevřou v jazyce zvoleném na začátku (cs česky, jiný anglicky, ?lang má přednost)",
      cesty.enZasady === "privacy.html#ucet" && cesty.enPodminky === "terms.html" && cesty.deZasady === "privacy.html" && cesty.csZasady === "soukromi.html" &&
      cesty.csPodminky === "podminky.html" && cesty.vynucenaEn === "privacy.html?lang=en" && cesty.bezVolby === "soukromi.html" && cesty.bezVolbyEn === "privacy.html", JSON.stringify(cesty));
    const md = await page.evaluate(() => ({ id: document.getElementById("devid").textContent, stav: document.getElementById("md-state").textContent }));
    ok(T + "správa vlastních dat na anglické stránce mluví anglicky", md.id === "not created yet" && /^You have not consented/.test(md.stav), JSON.stringify(md));
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "anglické Zásady nepřetékají do strany", box.page <= box.win, box.page + " > " + box.win);
    await page.evaluate(() => sessionStorage.removeItem("bezVolby"));
    await page.goto(base + "/index.html", { waitUntil: "load" });
    await page.locator("#topnav").waitFor();
  });

  // ----- 2. hlavní menu -----
  await step("hlavní menu", async () => {
    const parts = { pos: "#s-mode", aero: "#s-aero", hist: "#s-hist" }, names = { pos: "Pozice a mobilita", aero: "Aero a výkon", hist: "Moje pozice" };
    for (const key of ["aero", "hist", "pos"]) {
      await page.locator('#topnav button[data-top="' + key + '"]').click();
      const shown = [];
      for (const k of Object.keys(parts)) if (await visible(parts[k])) shown.push(k);
      const on = await page.locator("#topnav button.on").getAttribute("data-top");
      ok(T + "menu přepne na část " + names[key] + " a ostatní skryje", shown.length === 1 && shown[0] === key && on === key, "vidět: " + shown.join(", ") + "; zvolené: " + on);
    }
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "stránka nepřetéká do strany", box.page <= box.win, box.page + " > " + box.win);
  });

  // ----- 3. kalkulačka wattů -----
  await step("kalkulačka wattů", async () => {
    await page.locator('#topnav button[data-top="aero"]').click();
    await page.locator("#c_out .big").waitFor();
    for (const c of CALC_CASES) {
      for (const k of Object.keys(FIELD)) await page.locator("#" + FIELD[k]).fill(String(c[k]));
      const e = expected(c);
      const big = (await page.locator("#c_out .big").innerText()).trim();
      const rows = await page.locator("#c_out table").first().locator("tr").evaluateAll(trs => trs.map(tr => tr.lastElementChild.textContent.trim()));
      const want = [cz(e.aero, 0) + " W", cz(e.roll, 0) + " W", cz(e.loss, 0) + " W", c.rhoText || cz(e.rho, 3) + " kg/m³", null, cz(e.kmh, 1) + " km/h", clock(e.sec)];
      const L = T + "kalkulačka (" + c.name + "): ";
      ok(L + "potřebný výkon " + cz(e.total, 0) + " W", big === cz(e.total, 0) + " W", "aplikace ukazuje " + big);
      ok(L + "odpor vzduchu, valivý odpor a ztráty v převodech", rows[0] === want[0] && rows[1] === want[1] && rows[2] === want[2], "aplikace: " + rows.slice(0, 3).join(" / ") + "; správně: " + want.slice(0, 3).join(" / "));
      ok(L + "hustota vzduchu " + want[3], rows[3] === want[3], "aplikace ukazuje " + rows[3]);
      ok(L + "rychlost a čas při " + c.pwr + " W: " + want[5] + ", " + want[6], rows[5] === want[5] && rows[6] === want[6], "aplikace: " + rows[5] + ", " + rows[6]);
    }
    await page.locator("#c_cda").fill("0");
    ok(T + "kalkulačka: při nulovém CdA místo výsledku požádá o kladné hodnoty", (await page.locator("#c_out").innerText()).includes("Doplň kladné hodnoty") && !(await page.locator("#c_out .big").count()));
  });

  // ----- 4. načtení zálohy -----
  await step("načtení zálohy", async () => {
    await page.locator('#topnav button[data-top="hist"]').click();
    const input = page.locator('#histRoot input[data-h="import"]'), msg = page.locator('#histRoot [data-h="bmsg"]');
    const cards = () => page.locator("#histRoot .card[data-id]").count();
    const stored = () => page.evaluate(() => { try { const a = JSON.parse(localStorage.getItem("aero.pos.v1")); return Array.isArray(a) ? a.length : 0; } catch (e) { return -1; } });
    const load = async (file, re) => {
      await msg.evaluate(m => { m.textContent = ""; }).catch(() => {});
      await input.setInputFiles(file);
      await page.waitForFunction(() => { const m = document.querySelector('#histRoot [data-h="bmsg"]'); return m && m.textContent.trim().length > 0; });
      const t = (await msg.innerText()).trim();
      return { t, ok: re.test(t) };
    };
    const L = T + "záloha: ";
    ok(L + "na začátku není uložená žádná pozice", await cards() === 0 && await stored() === 0);

    let r = await load(data.files.notJson(), /není záloha ve formátu JSON/);
    ok(L + "odmítne soubor, který není JSON", r.ok && await cards() === 0 && await stored() === 0, r.t);
    r = await load(data.files.notList(), /neobsahuje seznam pozic/);
    ok(L + "odmítne JSON, který není seznam pozic", r.ok && await cards() === 0 && await stored() === 0, r.t);
    r = await load(data.files.badRecords(), /Načteno 0 nových pozic\. Vynecháno 4 záznamů/);
    ok(L + "vynechá záznamy se špatným tvarem a nic neuloží", r.ok && await cards() === 0 && await stored() === 0, r.t);
    r = await load(data.files.tooBig(), /větší než 5 MB/);
    ok(L + "odmítne soubor větší než 5 MB", r.ok && await cards() === 0 && await stored() === 0, r.t);

    r = await load(data.files.valid(3), /^Načteno 3 nových pozic\.$/);
    ok(L + "přijme platný soubor se 3 pozicemi a zobrazí je", r.ok && await cards() === 3, r.t + " (karet: " + await cards() + ")");
    const names = await page.locator('#histRoot .card[data-id] input[data-h="name"]').evaluateAll(a => a.map(i => i.value)).catch(() => []);
    const text = await page.locator("#histRoot").innerText();
    ok(L + "načtené pozice mají správné názvy", data.validBackup(3).every(p => names.includes(p.name) || text.includes(p.name)), names.join(", "));
    ok(L + "načtené pozice se uloží do zařízení", await stored() === 3, "uloženo: " + await stored());
    const zMerit = await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("aero.pos.v1")).map(p => p.merit)));
    ok(L + "údaje z Měřit (komfort, úhly, rada na příště) záloha vrátí beze ztráty", zMerit === JSON.stringify(data.validBackup(3).map(p => p.merit)), zMerit);
    r = await load(data.files.valid(3), /^Načteno 0 nových pozic\.$/);
    ok(L + "stejný soubor podruhé pozice nezdvojí", r.ok && await cards() === 3 && await stored() === 3, r.t);

    r = await load(data.files.hostile(), /^Načteno 1 nových pozic\.$/);
    const hostile = await page.evaluate(() => {
      const rec = (JSON.parse(localStorage.getItem("aero.pos.v1")) || []).find(x => x.id === "zly-1") || {};
      return { el: !!document.getElementById("vetrelec"), ran: !!window.__napadeno, extra: "cizi" in rec || !rec.merit || rec.merit.priste !== null, torso: rec.side ? rec.side.torso : "chybí" };
    });
    ok(L + "cizí kód v názvu pozice se nespustí ani nevloží do stránky", r.ok && !hostile.el && !hostile.ran, r.t + " " + JSON.stringify(hostile));
    ok(L + "neznámá pole a texty místo čísel se ze souboru nepřevezmou", !hostile.extra && hostile.torso === null, JSON.stringify(hostile));
    await page.reload({ waitUntil: "load" });
    await page.locator('#topnav button[data-top="hist"]').click();
    ok(L + "načtené pozice zůstanou i po novém otevření aplikace", await cards() === 4, "karet: " + await cards());
  });

  // ----- 5. landing page pro předběžný přístup (early-access.html) -----
  await step("landing page: načtení a formulář", async () => {
    const L = T + "landing page: ";
    await page.goto(base + "/early-access.html", { waitUntil: "load" });
    const info = await page.evaluate(() => {
      const f = document.getElementById("eaForm"), i = document.getElementById("eaEmail"), logo = document.querySelector(".ea-logo");
      return {
        lang: document.documentElement.lang, h1: document.querySelector("h1").textContent, text: document.body.innerText,
        zasady: !!document.querySelector('#privacy a[href="privacy.html#cekaci-listina"]'),
        action: f.getAttribute("action"), method: f.method, type: i.type, name: i.name, required: i.required,
        logo: logo.getAttribute("src"), logoOk: logo.complete && logo.naturalWidth > 0,
        inline: document.querySelectorAll("script:not([src]), [onclick], [onsubmit], [style]").length,
        overflow: document.documentElement.scrollWidth - window.innerWidth
      };
    });
    ok(L + "je anglicky a má hlavní slib v nadpisu", info.lang === "en" && /5 watts/.test(info.h1), info.lang + " / " + info.h1);
    ok(L + "logo je ikona wattCOUNTS a načte se, starý název na stránce není", /icons\/icon\.svg/.test(info.logo) && info.logoOk && !/aero pos|aero poz/i.test(info.text), info.logo);
    ok(L + "říká, že se nic neplatí a placené nastavení ještě není", /No payment now/.test(info.text) && /still being built/.test(info.text));
    ok(L + "uvádí nabídku (50 % na první 3 nastavení, 5 W nebo vrácení peněz)", /50% off your first 3 position setups/.test(info.text) && /5 watts saved, or a full refund/.test(info.text));
    // Záruka 5 W (/pravo A, 20. 12. 2026): slib odkazuje na podmínky s měřicím postupem a příklad sedí se vzorcem
    const zaruka = await page.evaluate(() => ({ odkaz: !!document.querySelector('.ea-list a[href="#guarantee"]'), text: (document.getElementById("guarantee") || {}).innerText || "" }));
    const rho = 101325 * Math.pow(1 - 2.25577e-5 * 300, 5.25588) / (287.058 * (20 + 273.15)), naSetinu = 0.5 * rho * 0.7 * 0.01 * Math.pow(40 / 3.6, 3) / 0.975;
    ok(L + "slib 5 W odkazuje na podmínky: výpočet z plochy při 40 km/h, odečet ztráty výkonu, vrácení peněz", zaruka.odkaz &&
      /40 km\/h/.test(zaruka.text) && /Cd = 0\.7/.test(zaruka.text) && /ρ = 1\.16 kg\/m³/.test(zaruka.text) && /97\.5%/.test(zaruka.text) &&
      zaruka.text.includes("counts as " + naSetinu.toFixed(1) + " W") && /more than 3%/.test(zaruka.text) && /minus watts lost/.test(zaruka.text) &&
      /within 30 days/.test(zaruka.text) && /within 14 days/.test(zaruka.text) && /same watts \(within 2%\) and the same cadence in both positions, in equal intervals in the order old, new, new, old/.test(zaruka.text) && /both photos and the original file/.test(zaruka.text) && /at a lower heart rate can just be easier riding, so that test doesn't count/.test(zaruka.text) && /not a measurement/.test(zaruka.text), naSetinu.toFixed(2) + " W / " + zaruka.text.slice(0, 80));
    ok(L + "uvádí, kdo e-mail sbírá a kde je uložený", /Filip Kovačević/.test(info.text) && /Kit \(Kit, Inc\., USA\)/.test(info.text) && info.zasady);
    ok(L + "formulář posílá jen e-mail do Kitu", /^https:\/\/app\.kit\.com\/forms\/(\d+|KIT_FORM_ID)\/subscriptions$/.test(info.action) && info.method === "post" && info.type === "email" && info.name === "email_address" && info.required, JSON.stringify(info));
    ok(L + "žádný kód ani styl přímo v HTML", info.inline === 0, "nalezeno: " + info.inline);
    ok(L + "nic nepřetéká do šířky", info.overflow <= 0, "o " + info.overflow + " px");

    // Odkaz v biu vede sem: hlavní tlačítko otevře aplikaci a formulář bez čísla z Kitu není vidět
    const app = page.locator("a.ea-btn"), b = await app.boundingBox();
    ok(L + "tlačítko do aplikace je vidět bez posouvání a nefunkční formulář ne", await app.getAttribute("href") === "https://wattcounts.app/nova/" && b.y + b.height <= page.viewportSize().height && b.height >= 44 && await page.locator("#eaForm").isVisible() === !/KIT_FORM_ID/.test(info.action), JSON.stringify(b));
  });

  // ----- 6. stránka pro převod textu na řeč (video-kit/tts) -----
  // Test běží bez internetu: model z Hugging Face se nestáhne, stránka to ale musí oznámit, ne spadnout.
  // Jen v Chromiu: nástroj na hlas pro videa používá autor v Chromu a na wattcounts.app není (.assetsignore).
  if (ENGINE === "chromium") {
  const foreignBefore = foreign.length;
  await step("převod textu na řeč: načtení a chyba bez sítě", async () => {
    const L = T + "hlas pro videa: ";
    await page.goto(base + "/video-kit/tts/index.html", { waitUntil: "load" });
    const info = await page.evaluate(() => ({
      inline: document.querySelectorAll("script:not([src]), [onclick], [style]").length,
      csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || "",
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      speed: document.getElementById("ttsSpeedOut").textContent,
      natural: !!(document.getElementById("ttsNatural") || {}).checked
    }));
    ok(L + "živý přednes (podle Liama) je zapnutý", info.natural);
    ok(L + "žádný kód ani styl přímo v HTML", info.inline === 0, "nalezeno: " + info.inline);
    ok(L + "připojit se smí jen k vlastnímu webu a k Hugging Face", /connect-src 'self' https:\/\/huggingface\.co https:\/\/\*\.hf\.co;/.test(info.csp) && /script-src 'self' 'wasm-unsafe-eval';/.test(info.csp), info.csp);
    ok(L + "nic nepřetéká do šířky a rychlost ukazuje 1.15×", info.overflow <= 0 && info.speed === "1.15×", info.overflow + " / " + info.speed);
    await page.click("#ttsGo");
    await page.waitForFunction(() => document.getElementById("ttsStatus").classList.contains("err") && !document.getElementById("ttsGo").disabled, null, { timeout: 20000 });
    ok(L + "bez sítě ukáže chybu a tlačítko jde použít znovu", /Nepovedlo se/.test(await page.locator("#ttsStatus").innerText()));
    // převzaté soubory musí patřit k sobě: výpočetní jádro ve stejné verzi, jakou čeká kokoro.web.js
    const ver = fs.readFileSync(path.join(ROOT, "video-kit/tts/vendor/ort-wasm-simd-threaded.jsep.mjs"), "utf8").length > 1000 &&
      fs.readFileSync(path.join(ROOT, "video-kit/tts/vendor/kokoro.web.js"), "utf8").includes("1.22.0-dev.20250409-89f8206ba4");
    ok(L + "převzaté soubory jsou na místě a ve správné verzi", ver && fs.statSync(path.join(ROOT, "video-kit/tts/vendor/ort-wasm-simd-threaded.jsep.wasm")).size > 1e7);
    // namíchaný hlas: 510 × 256 čísel float32, žádné prázdné ani neplatné hodnoty
    const mixBuf = fs.readFileSync(path.join(ROOT, "video-kit/tts/voice-mix.bin")), mix = new Float32Array(mixBuf.buffer, mixBuf.byteOffset, mixBuf.byteLength / 4);
    ok(L + "namíchaný hlas má správnou velikost a platná čísla", mix.length === 510 * 256 && mix.every(Number.isFinite) && mix.some(v => v !== 0), mix.length + " čísel");
  });
  // stránka smí sahat jen pro model Kokoro na Hugging Face (test ho zablokoval); tyhle pokusy se do „aplikace se nepřipojuje“ nepočítají
  const ttsForeign = foreign.splice(foreignBefore);
  ok(T + "hlas pro videa: mimo vlastní web chce jen model Kokoro z Hugging Face", ttsForeign.length > 0 && ttsForeign.every(u => u.startsWith("https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/")), ttsForeign.slice(0, 3).join(" | "));
  // chyby z téhle stránky jsou při běhu bez internetu očekávané (zablokované stažení modelu), nepočítají se
  for (let i = problems.length - 1; i >= 0; i--) if (/huggingface|Failed to fetch|net::ERR_FAILED|ERR_BLOCKED_BY_CLIENT/i.test(problems[i])) problems.splice(i, 1);
  }

  // ----- nová aplikace na /nova/ (krok B1 plánu vydání, 21. 12. 2026) -----
  await step("nová aplikace: kostra a Domů", async () => {
    await page.evaluate(() => { localStorage.removeItem("aero.pos.v1"); localStorage.removeItem("aero.v1"); });
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.locator(".postup-draha").waitFor();
    const z = await zahlaviNove(page);
    ok(T + "nová aplikace: záhlaví s Profilem v kroužku vlevo (aspoň 44 px) a logem vpravo", z.ok, JSON.stringify(z));
    ok(T + "nová aplikace: spodní lišta Domů · Výsledky · Měřit · Kalkulačka · Více, zvolené Domů", z.lista === "Domů|Výsledky|Měřit|Kalkulačka|Více" && z.aktualni === "Domů", z.lista);
    const prazdna = await page.evaluate(() => ({ n: document.querySelector(".postup-draha").getAttribute("aria-valuenow"), ted: document.querySelector('[aria-current="step"] .zastavka-nazev').textContent }));
    ok(T + "nová aplikace: bez měření je trasa na 20 % a další je pozice z videa", prazdna.n === "20" && /^Pozice z videa/.test(prazdna.ted), JSON.stringify(prazdna));
    const pokyn = await page.evaluate(() => { const b = [...document.querySelectorAll("#obsah .k-fab")].map(x => x.getBoundingClientRect()).filter(r => r.height); return { n: b.length, dole: b[0] && b[0].bottom, lista: document.querySelector(".lista").getBoundingClientRect().top }; });
    ok(T + "nová aplikace: nový jezdec bez posouvání vidí, kam klepnout (Klepni na Měřit)", pokyn.n === 1 && pokyn.dole < pokyn.lista, JSON.stringify(pokyn));
    // Pokyn autora 22. 12. 2026: v aplikaci jen nezbytný text (před zkrácením měla Domů pro nového jezdce 110 slov, na šířku 115)
    const slov = () => page.evaluate(() => [...document.querySelectorAll("main:not([hidden])")].map(m => m.innerText).join(" ").split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length);
    const slovDomu = await slov();
    ok(T + "nová aplikace: Domů má jen nezbytný text (nejvýš 60 slov)", slovDomu <= 60, "slov: " + slovDomu);
    // pozice ze 4 pohledů 5. 12. a jedna varianta čelní plochy
    await page.evaluate(() => {
      localStorage.setItem("aero.pos.v1", JSON.stringify([{ id: "a", date: "2026-12-05T09:00:00.000Z", views: [{ view: "side" }] }]));
      localStorage.setItem("aero.v1", JSON.stringify({ areas: [{ name: "Aero", area: 0.33 }] }));
    });
    await page.reload({ waitUntil: "load" });
    const po = await page.evaluate(() => ({ n: document.querySelector(".postup-draha").getAttribute("aria-valuenow"), ted: document.querySelector('[aria-current="step"] .zastavka-nazev').textContent,
      pod: [...document.querySelectorAll(".zastavka.je-hotovo:not(.je-start) .zastavka-pod")].map(e => e.textContent) }));
    ok(T + "nová aplikace: po pozici a čelní ploše je trasa na 60 %, u pozice datum měření a další je test výkonu",
      po.n === "60" && /^Výkon ve 2 pozicích/.test(po.ted) && po.pod[0].replace(/\u00a0/g, " ") === "Hotovo 5. 12." && po.pod.length === 2, JSON.stringify(po));
    ok(T + "nová aplikace: test výkonu zatím otevře současná aplikace jedním tlačítkem Začít", await page.locator('#obsah a.tlacitko-hlavni:visible').count() === 1 && await page.locator('#obsah a.tlacitko-hlavni:visible').getAttribute("href") === "/#aero-pow");
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "nová aplikace: stránka nepřetéká do strany", box.page <= box.win, box.page + " > " + box.win);
    // Měření a úpravu pozic zatím otevírá současná aplikace rovnou ve správné části (odkaz.js)
    await page.goto(base + "/#hist", { waitUntil: "load" });
    await page.locator("#s-hist").waitFor();
    ok(T + "odkaz #hist otevře v současné aplikaci Moje pozice", await visible("#s-hist") && !(await visible("#s-mode")));
    // Výkon v pozici porovnává 2 pozice (pokyn autora 22. 12. 2026): starší interval s pozicí 3 zůstane uložený, ale do srovnání nejde
    await page.evaluate(() => localStorage.setItem("aero.v1", JSON.stringify({ areas: [], pwr: { src: "man", comfort: {}, man: [["1", 250], ["2", 252], ["2", 251], ["1", 249], ["3", 245]].map(([pos, p]) => ({ pos, min: 8, p, hr: 150, cad: 90 })) } })));
    await page.goto(base + "/#aero-pow", { waitUntil: "load" });
    await page.reload({ waitUntil: "load" });
    await page.locator("#pw_sum table").waitFor();
    const pw = await page.evaluate(() => ({ karet: document.querySelectorAll("#pw_pos .card").length, volby: [...document.querySelector("#pw_man select").options].map(o => o.value).join(),
      radku: document.querySelectorAll("#pw_sum tr").length - 1, text: document.getElementById("pw_out").value, ulozeno: JSON.parse(localStorage.getItem("aero.v1")).pwr.man.length }));
    ok(T + "výkon v pozici: 2 pozice, pořadí 1, 2, 2, 1, starší data s pozicí 3 se nesmažou a do srovnání nejdou",
      pw.karet === 2 && pw.volby === ",1,2" && pw.radku === 2 && pw.text.includes("1, 2, 2, 1") && !pw.text.toLowerCase().includes("pozice 3") && pw.ulozeno === 5, JSON.stringify(Object.assign(pw, { text: pw.text.slice(0, 60) })));
    // Test platí jen se stejnými watty (autor 23. 12. 2026): schválně slabší šlapání (nižší watty i tep) neprojde ani jako hotové měření
    const porovnej = async (p2, hr2) => {
      await page.evaluate(([p2, hr2]) => localStorage.setItem("aero.v1", JSON.stringify({ areas: [], pwr: { src: "man", comfort: {}, man: [["1", 250, 160], ["2", p2, hr2], ["2", p2, hr2 && hr2 + 1], ["1", 250, 161]].map(([pos, p, hr]) => ({ pos, min: 8, p, hr, cad: 90 })) } })), [p2, hr2]);
      await page.reload({ waitUntil: "load" });
      await page.locator("#pw_sum table").waitFor();
      return page.evaluate(() => ({ rozdil: document.querySelector("#pw_sum tr:last-child td:nth-child(6)").textContent, veta: document.querySelector("#pw_sum h3 + p").textContent, hotovo: !!JSON.parse(localStorage.getItem("aero.v1")).pwr.hotovo }));
    };
    const slabsi = await porovnej(225, 150), ztrata = await porovnej(225, 160), drzi = await porovnej(245, 168), bezTepu = await porovnej(250, null);
    ok(T + "výkon v pozici: o 10 % méně wattů i nižší tep je neplatný test a měření není hotové", slabsi.rozdil === "neplatí" && /test neplatí, o 10,0 % méně wattů a nižší tep/.test(slabsi.veta) && !slabsi.hotovo, JSON.stringify(slabsi));
    ok(T + "výkon v pozici: méně wattů při stejném tepu je skutečná ztráta", ztrata.rozdil === "−10,0 %" && /brzdí výkon/.test(ztrata.veta) && ztrata.hotovo, JSON.stringify(ztrata));
    ok(T + "výkon v pozici: stejné watty (do 2 %) s vyšším tepem se počítají", drzi.rozdil === "−6,7 %" && drzi.hotovo, JSON.stringify(drzi));
    ok(T + "výkon v pozici: bez tepu test nic netvrdí", bezTepu.rozdil === "–" && /bez tepu test nepozná/.test(bezTepu.veta) && !bezTepu.hotovo, JSON.stringify(bezTepu));
    await page.evaluate(() => localStorage.removeItem("aero.v1"));
    await page.goto(base + "/#aero-area", { waitUntil: "load" });
    await page.locator("#a-area").waitFor();
    ok(T + "odkaz #aero-area otevře v současné aplikaci čelní plochu", await visible("#a-area") && !(await visible("#a-calc")));
  });

  // Útoky 23. 12. 2026: podvod v testu výkonu, vadné soubory a poškozená uložená data
  await step("test výkonu: podvody", async () => {
    await page.evaluate(() => localStorage.removeItem("aero.v1"));
    await page.goto(base + "/#aero-pow", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
    const nahraj = async (soubor, poradi) => {
      await page.setInputFiles("#pw_file", soubor);
      await page.waitForFunction(n => /Načteno/.test(document.querySelector("#pw_status").textContent) && document.querySelectorAll("#pw_laps select").length === n, poradi.length);
      for (let i = 0; i < poradi.length; i++) await page.locator("#pw_laps select").nth(i).selectOption(poradi[i]);
      return page.evaluate(() => ({ rozdil: (document.querySelector("#pw_sum tr:last-child td:nth-child(6)") || {}).textContent, veta: (document.querySelector("#pw_sum h3 + p") || {}).textContent || "" }));
    };
    const P = T + "test výkonu: ", nastupy = { w: i => i % 80 < 40 ? 400 : 80 };
    const poctive = await nahraj(data.trenazer([{}, {}, {}, {}]), "1221");
    ok(P + "poctivý test v pořadí 1, 2, 2, 1 platí a ztrátu neukáže", poctive.rozdil === "−0,2 %", JSON.stringify(poctive));
    for (const [nazev, duvod, kola, poradi] of [
      ["pořadí 1, 1, 2, 2", /pořadí nebylo/, [{}, {}, {}, {}], "1122"],
      ["krátké intervaly v pozici 1", /netrvaly stejně dlouho/, [{ s: 180 }, { s: 720 }, { s: 720 }, { s: 180 }], "1221"],
      ["nástupy jen v pozici 2", /víc kolísaly/, [{}, nastupy, nastupy, {}], "1221"],
      ["sundaný hrudní pás", /chybí část tepu/, [{ bez: i => i > 90 }, {}, {}, { bez: i => i > 90 }], "1221"],
      ["odpočinek uprostřed kola", /chybí část tepu/, [{ dira: [120, 420] }, {}, {}, { dira: [120, 420] }], "1221"],
      ["jiná kadence", /kadence se liší o 40/, [{ cad: 75 }, { cad: 115 }, { cad: 115 }, { cad: 75 }], "1221"],
    ]) { const r = await nahraj(data.trenazer(kola), poradi); ok(P + "podvod neprojde: " + nazev, r.rozdil === "neplatí" && duvod.test(r.veta), JSON.stringify(r)); }
    const bezWattu = await nahraj(data.fit([{ s: 300, w: () => null, hr: () => 140 }]), "1");
    ok(P + "soubor bez wattů aplikaci neshodí a nic netvrdí", bezWattu.rozdil === "reference" && !/%/.test(bezWattu.veta), JSON.stringify(bezWattu));
    await page.setInputFiles("#pw_file", data.fit(Array.from({ length: 1001 }, () => ({ s: 1, w: () => 200, hr: () => 140 }))));
    await page.waitForFunction(() => /Tolik kol/.test(document.querySelector("#pw_status").textContent));
    ok(P + "soubor s víc než tisícem kol se odmítne", true);
  });
  await step("poškozená uložená data", async () => {
    const vady = [5, true, "x", [null], { calc: 1, areas: 1, pwr: 1, pos: 1 }, { areas: [null, 7, { name: "bez plochy" }], refIdx: 9 }, { pwr: { src: "man", man: [null, 1, { pos: "1", min: true, p: true, hr: true }], comfort: { 1: '"><img src=x id=vetrelec>' } } }];
    const spatne = [];
    for (const v of vady) {
      await page.evaluate(x => { localStorage.setItem("aero.v1", JSON.stringify(x)); localStorage.setItem("aero.pos.v1", JSON.stringify([null, 3, { id: "a", rid: "a", name: "Zůstanu", date: "2026-12-01T10:00:00Z", views: [null] }])); }, v);
      await page.goto(base + "/#hist", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
      const r = await page.evaluate(() => ({ kalkulacka: !!document.querySelector("#c_out, #c_res") || document.querySelectorAll("#a-calc .card").length > 0, pozic: document.querySelectorAll("#histRoot .card[data-id]").length, vetrelec: !!document.getElementById("vetrelec") }));
      if (!r.kalkulacka || r.pozic !== 1 || r.vetrelec) spatne.push(JSON.stringify(v) + " → " + JSON.stringify(r));
    }
    ok(T + "poškozená uložená data aplikaci neshodí a zdravá pozice zůstane", !spatne.length, spatne.join("; "));
    // Měřit v nové aplikaci uloží pozici, zatímco je současná aplikace otevřená v jiné záložce
    const druha = await context.newPage(); await druha.goto(base + "/nova/", { waitUntil: "load" });
    await druha.evaluate(() => { const P = JSON.parse(localStorage.getItem("aero.pos.v1")).filter(x => x && x.id); P.push({ id: "b", rid: "b", name: "Z měření", date: "2026-12-02T10:00:00Z", views: [] }); localStorage.setItem("aero.pos.v1", JSON.stringify(P)); });
    await druha.close();
    await page.waitForFunction(() => document.querySelectorAll("#histRoot .card[data-id]").length === 2);
    await page.evaluate(() => { const i = document.querySelector('#histRoot [data-h="note"]'); i.value = "x"; i.dispatchEvent(new Event("change", { bubbles: true })); });
    ok(T + "pozice uložená v jiné záložce se nepřepíše", await page.evaluate(() => JSON.parse(localStorage.getItem("aero.pos.v1")).map(r => r.id).sort().join() === "a,b"));
    await page.evaluate(() => { localStorage.removeItem("aero.v1"); localStorage.removeItem("aero.pos.v1"); });
    await page.reload({ waitUntil: "load" });
  });

  await step("nová aplikace: kalkulačka", async () => {
    // hodnoty z kalkulačky současné aplikace se převezmou (stejné úložiště aero.v1)
    const i = { cda: 0.215, spd: 40, mr: 70, mb: 8.5, crr: 0.0035, eff: 97, temp: 15, alt: 0, pwr: 300, dist: 40 };
    await page.evaluate(i => localStorage.setItem("aero.v1", JSON.stringify({ areas: [], calc: { c_cda: "0,215", c_mr: "70", c_mb: "8.5", c_crr: "0.0035", c_eff: "97", c_temp: "15", c_alt: "0", c_pwr: "300", c_dist: "40" } })), i);
    await page.goto(base + "/nova/", { waitUntil: "load" });
    // přepnutí v liště nesmí načítat stránku znovu (značka v okně přežije jen bez načtení)
    await page.evaluate(() => { window.__bezNacteni = true; });
    await page.locator('nav.lista [data-cil="kalkulacka"]').click();
    await page.waitForURL(/\/nova\/#kalkulacka$/);
    await page.locator("#vysledek .vysledek-cislo").waitFor();
    ok(T + "kalkulačka: lišta přepne obrazovku hned, bez načítání stránky", await page.evaluate(() => window.__bezNacteni === true && document.getElementById("obsah").hidden && document.title === "Kalkulačka wattCOUNTS"));
    const z = await zahlaviNove(page);
    ok(T + "kalkulačka: stejné záhlaví a lišta, zvolená Kalkulačka", z.ok && z.lista === "Domů|Výsledky|Měřit|Kalkulačka|Více" && z.aktualni === "Kalkulačka", JSON.stringify(z));
    const e = expected(i);
    const k = await page.evaluate(() => ({ cas: document.querySelector("#vysledek .vysledek-cislo").textContent.trim(), pod: document.querySelector("#vysledek .vysledek-pod").textContent,
      zavod: (document.querySelector('input[name="zavod"]:checked') || {}).value }));
    ok(T + "kalkulačka: převezme uložené hodnoty a čas na kole souhlasí s nezávislým výpočtem (40 km, 300 W, CdA 0,215)",
      k.zavod === "olymp" && k.cas === clock(e.sec) && k.pod.includes(cz(e.kmh, 1) + "\u00a0km/h"), JSON.stringify(k) + " čekáno " + clock(e.sec));
    // nová hodnota se uloží pro obě kalkulačky
    await page.locator("#k-pwr").fill("320");
    await page.waitForTimeout(100);
    const e2 = expected(Object.assign({}, i, { pwr: 320 }));
    const ulozeno = await page.evaluate(() => JSON.parse(localStorage.getItem("aero.v1")));
    ok(T + "kalkulačka: změna výkonu přepočítá čas a uloží se, ostatní data aplikace zůstanou",
      await page.locator("#vysledek .vysledek-cislo").innerText() === clock(e2.sec) && ulozeno.calc.c_pwr === "320" && ulozeno.calc.c_cda === "0,215" && Array.isArray(ulozeno.areas), JSON.stringify(ulozeno.calc));
    await page.locator("#k-pwr").fill("5");
    ok(T + "kalkulačka: chybná hodnota ukáže větu, co opravit, a místo času „–“, a neuloží se",
      await page.locator("#k-pwr-ch").isVisible() && (await page.locator("#vysledek .vysledek-cislo").innerText()) === "–" && await page.evaluate(() => JSON.parse(localStorage.getItem("aero.v1")).calc.c_pwr) === "320");
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "kalkulačka: stránka nepřetéká do strany", box.page <= box.win, box.page + " > " + box.win);
    await page.locator("#fab").click();
    await page.waitForURL(/\/nova\/#merit$/);
    ok(T + "kalkulačka: Měřit se otevře bez načítání", await page.locator("#obsah-merit h1").innerText() === "Měřit" && await page.evaluate(() => window.__bezNacteni === true));
    await page.goBack();
    await page.waitForURL(/\/nova\/#kalkulacka$/);
    ok(T + "kalkulačka: Zpět vrátí Kalkulačku", await page.evaluate(() => !document.getElementById("obsah-kalkulacka").hidden && document.getElementById("obsah-merit").hidden && window.__bezNacteni === true));
  });

  await step("den měření podle hodin v telefonu, ne světového času", async () => {
    for (const [timezoneId, cas, den] of [["Europe/Prague", "2026-12-23T23:30:00.000Z", "24. 12."], ["America/Los_Angeles", "2026-12-24T02:30:00.000Z", "23. 12."]]) {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, timezoneId });
      await ctx.addInitScript(date => { localStorage.setItem("wattif.jazyk", "cs"); localStorage.setItem("aero.terms", JSON.stringify({ v: "2.1", at: date })); localStorage.setItem("aero.pos.v1", JSON.stringify([{ id: "a", rid: "a", name: "Večerní", date, views: [{ view: "left" }], side: { left: { trunk: { mean: 14 }, hip: { mean: 60 } } } }])); }, cas);
      const p = await ctx.newPage(), text = async (adresa, kde) => { await p.goto("about:blank"); await p.goto(base + adresa, { waitUntil: "load" }); await p.locator(kde).filter({ hasText: /\d+\.\s12\./ }).waitFor(); return (await p.locator(kde).textContent()).replace(/\s+/g, " "); };
      const nova = await text("/nova/#vysledky", "#obsah-vysledky"), stara = await text("/index.html#hist", "#s-hist");
      ok(T + "den měření: " + timezoneId, nova.includes(den) && stara.includes(den), nova.match(/\d+\. \d+\./g) + " | " + stara.match(/\d+\. \d+\./g));
      await ctx.close();
    }
  });

  await step("nová aplikace: výsledky", async () => {
    // tři uložené pozice jako v návrhu A Deník: úhly z fotek, mobilita, čelní plocha, CdA z jízdy (souhrn kol, jak ho ukládá aero.js)
    const strana = o => ({ n: 1, trunk: { mean: o[0] }, elbow: { mean: o[1] }, arm: { mean: o[2] }, hip: { mean: o[3], min: o[3], max: o[3] }, knee: { mean: o[4] } });
    const poz = (id, name, date, L, R, elbW, x) => Object.assign({ id, rid: id, name, date: date + "T09:00:00.000Z", views: [{ view: "left" }, { view: "right" }], side: { left: strana(L), right: strana(R) }, front: { elbW: { mean: elbW } } }, x);
    const P = [
      poz("a", "Výchozí pozice", "2026-11-28", [14.0, 98.1, 87.6, 89.1, 147.1], [14.4, 98.9, 88.4, 90.1, 149.3], 0.78, { mobility: { m1: 64, m2: 172 }, area: { m2: 0.368 }, cda: { value: 0.252, sd: 0.0024, laps: 6, source: "jízda", date: "2026-12-01" } }),
      poz("b", "Lokty <i>užší</i>", "2026-11-30", [13.7, 95.6, 85.1, 88.8, 147.2], [14.1, 96.4, 85.9, 89.6, 148.8], 0.70, { area: { m2: 0.352 }, cda: { value: 0.2412, sd: 0.0021, laps: 5, source: "jízda", date: "2026-12-01" } }),
      poz("c", "Nižší hlava", "2026-12-04", [11.5, 95.1, 83.6, 86.9, 146.7], [12.1, 95.9, 84.4, 87.9, 148.5], 0.70, { area: { m2: 0.345 } }),
    ];
    await page.evaluate(P => { localStorage.setItem("aero.pos.v1", JSON.stringify(P)); localStorage.removeItem("aero.v1"); }, P);
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.evaluate(() => { window.__bezNacteni = true; });
    await page.locator('nav.lista [data-cil="vysledky"]').click();
    await page.waitForURL(/\/nova\/#vysledky$/);
    await page.locator("#obsah-vysledky .hero").waitFor();
    const z = await zahlaviNove(page);
    ok(T + "výsledky: lišta přepne bez načítání, stejné záhlaví a lišta, zvolené Výsledky", await page.evaluate(() => window.__bezNacteni === true) && z.ok && z.aktualni === "Výsledky", JSON.stringify(z));
    // nezávislý výpočet: výchozí hodnoty Kalkulačky (70.3, 250 W …), CdA 0,252 proti 0,2412
    const kalk = { spd: 40, mr: 75, mb: 9, crr: 0.004, eff: 97.5, temp: 20, alt: 300, pwr: 250, dist: 90 };
    const usetri = expected(Object.assign({}, kalk, { cda: 0.252 })).sec - expected(Object.assign({}, kalk, { cda: 0.2412 })).sec;
    const v = await page.evaluate(() => { const h = document.querySelector("#obsah-vysledky .hero"); return { cislo: h.querySelector(".hero-cislo").textContent.replace(/\s+/g, " ").trim(), text: h.textContent, dny: [...document.querySelectorAll("#obsah-vysledky .osa-datum time")].map(t => t.getAttribute("datetime")), italika: document.querySelectorAll("#obsah-vysledky i").length, dalsi: (document.querySelector("#obsah-vysledky .dalsi-krok a.tlacitko") || {}).href }; });
    ok(T + "výsledky: souhrn o kolik rychleji na 70.3 souhlasí s nezávislým výpočtem a rozdíl je průkazný",
      v.cislo === clock(usetri) + " min" && v.text.includes("Průkazné") && v.text.includes("70.3 (90"), v.cislo + " čekáno " + clock(usetri));
    ok(T + "výsledky: deník po dnech od nejnovějšího, další měření vede na test výkonu", v.dny.join() === "2026-12-04,2026-12-01,2026-11-30,2026-11-28" && /\/#aero-pow$/.test(v.dalsi), v.dny.join() + " " + v.dalsi);
    ok(T + "výsledky: název pozice se ukáže jako text, ne jako HTML", v.italika === 0 && v.text.includes("<i>užší</i>"));
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "výsledky: stránka nepřetéká do strany", box.page <= box.win, box.page + " > " + box.win);
    // Profil ze stejných měření: 4 dny, 80 % trasy, nejlepší CdA a stejný ušetřený čas jako Výsledky
    await page.evaluate(() => localStorage.setItem("aero.v1", JSON.stringify({ areas: [], calc: { c_pwr: "250", c_mr: "75", c_mb: "9", c_dist: "90" } })));
    await page.reload({ waitUntil: "load" });
    await page.locator('.profil-tlacitko').click();
    const pf = await page.evaluate(() => ({ cisla: [...document.querySelectorAll("#obsah-profil .dlazdice .cislo")].map(b => b.textContent.replace(/\s+/g, " ")).join("|"), text: document.querySelector("#obsah-profil").textContent, italika: document.querySelectorAll("#obsah-profil i").length }));
    ok(T + "profil: statistiky ze skutečných měření, ušetřený čas souhlasí s nezávislým výpočtem", pf.cisla === "4|80 %|0,241|" + clock(usetri) + " min" && pf.text.includes("Kyčel 64°, Rameno 172°") && pf.text.includes("Měří od"), pf.cisla);
    ok(T + "profil: název pozice se ukáže jako text, ne jako HTML", pf.italika === 0 && pf.text.includes("<i>užší</i>"));
    await page.goBack();
    await page.evaluate(() => localStorage.removeItem("aero.v1"));
    // po 1. měření: jen úhly a mobilita → rezerva kyčle jako v pos.js (limit 85 % rozsahu): 89,1 − (180 − 0,85 · 116) = 7,7 → 8°
    await page.evaluate(P => localStorage.setItem("aero.pos.v1", JSON.stringify([Object.assign({}, P[0], { area: null, cda: null })])), P);
    await page.reload({ waitUntil: "load" });
    await page.locator("#obsah-vysledky .hero").waitFor();
    ok(T + "výsledky: po 1. měření souhrn ukáže, o kolik jde snížit trup (8°) a že je to odhad z fotek", await page.evaluate(() => { const t = document.querySelector("#obsah-vysledky .hero").textContent; return t.includes("snížit až o") && t.includes("8°") && t.includes("Odhad z fotek"); }));
    // kyčel přes limit: mobilita 80° → limit 180 − 0,85 · 100 = 95°, v pozici 89,1° → zvednout trup aspoň o 6°
    await page.evaluate(P => localStorage.setItem("aero.pos.v1", JSON.stringify([Object.assign({}, P[0], { area: null, cda: null, mobility: { m1: 80, m2: 172 } })])), P);
    await page.reload({ waitUntil: "load" });
    await page.locator("#obsah-vysledky .hero").waitFor();
    ok(T + "výsledky: když pozice přesahuje mobilitu kyčle, souhrn řekne zvednout trup (aspoň o 6°)", await page.evaluate(() => { const t = document.querySelector("#obsah-vysledky .hero").textContent; return t.includes("zvedni aspoň o") && t.includes("6°") && !t.includes("snížit"); }));
    // nový jezdec: prázdný stav vede na první měření
    await page.evaluate(() => localStorage.removeItem("aero.pos.v1"));
    await page.locator('nav.lista [data-cil="domu"]').click();
    await page.locator('nav.lista [data-cil="vysledky"]').click();
    ok(T + "výsledky: nový jezdec vidí jen, že nic nezměřil, a tlačítko do Měřit",
      await page.locator("#obsah-vysledky .prazdne").isVisible() && await page.locator("#obsah-vysledky .prazdne a.tlacitko").getAttribute("href") === "#merit/bok");
  });

  await step("nová aplikace: profil", async () => {
    await page.evaluate(() => { for (const k of ["aero.pos.v1", "aero.v1", "wattif.jmeno", "wattif.rezim"]) localStorage.removeItem(k); });
    await page.goto(base + "/nova/", { waitUntil: "load" });
    await page.reload({ waitUntil: "load" });
    const krouzek = () => page.evaluate(() => document.querySelector(".profil-tlacitko").textContent.trim());
    ok(T + "profil: kroužek nového jezdce je postava", await krouzek() === "" && await visible(".profil-tlacitko .avatar svg"));
    await page.locator(".profil-tlacitko").click();
    await page.waitForURL(/\/nova\/#profil$/);
    const p0 = await page.evaluate(() => ({ h1: document.querySelector("#obsah-profil h1").textContent, prazdnych: document.querySelectorAll("#obsah-profil .je-prazdne").length, lista: getComputedStyle(document.querySelector(".lista")).display, fokus: document.activeElement.hasAttribute("data-zpet") }));
    ok(T + "profil: celá stránka bez lišty, bez měření žádná vymyšlená čísla, fokus na Zpět", p0.h1 === "Tvůj profil" && p0.prazdnych === 2 && p0.lista === "none" && p0.fokus, JSON.stringify(p0));
    const novy = await page.locator("#obsah-profil").innerText();
    ok(T + "profil: úprava je jen možnost, chybějící údaj je Nezadáno a nikde není výzva k doplnění", novy.split("Nezadáno").length === 4 && !/Doplň|Vyber/i.test(novy));
    const radek = id => page.locator(`#obsah-profil [data-upravit="${id}"]`);
    const uloz = () => page.locator("#uprava button[type=submit]").click();
    const calc = () => page.evaluate(() => (JSON.parse(localStorage.getItem("aero.v1")) || {}).calc || {});
    await radek("vykon").click();
    await page.locator("#u-pwr").fill("5");
    await uloz();
    ok(T + "profil: chybný výkon ukáže rozsah a neuloží se", await page.locator("#u-pwr-ch").innerText() === "Zadej číslo od 30 do 2000\u00a0W." && (await calc()).c_pwr === undefined);
    await page.locator("#u-pwr").fill("280");
    await uloz();
    await radek("zavod").click();
    await uloz();
    ok(T + "profil: bez vybraného závodu řekne, co chybí", await page.locator("#u-zavod-ch").innerText() === "Vyber závod.");
    await page.locator('#uprava label.cip', { hasText: "Jiná trať" }).click();
    await page.locator("#u-dist").fill("55,5");
    await uloz();
    await radek("hmotnost").click();
    await page.locator("#u-mr").fill("70,5");
    await page.locator("#u-mr").press("Enter");
    await page.keyboard.type("8");
    await page.keyboard.press("Enter");
    await page.locator("#uprava").waitFor({ state: "hidden" });
    const c = await calc();
    ok(T + "profil: závod, výkon a hmotnost se uloží do stejných polí jako Kalkulačka", c.c_pwr === "280" && c.c_dist === "55.5" && c.c_mr === "70.5" && c.c_mb === "8", JSON.stringify(c));
    // tlačítko Zpět na telefonu zavře jen otevřený panel, profil zůstane
    await radek("jmeno").click();
    await page.goBack();
    ok(T + "profil: Zpět na telefonu zavře panel úprav a profil zůstane", !(await visible("#uprava")) && await visible("#obsah-profil") && page.url().endsWith("#profil"));
    await radek("jmeno").click();
    await page.locator("#u-jmeno").fill("  íva <b>x</b> ");
    await uloz();
    const j = await page.evaluate(() => { const h = document.querySelector("#obsah-profil h1"); return { text: h.textContent, prvku: h.children.length, jinde: Object.keys(localStorage).filter(k => k !== "wattif.jmeno" && localStorage.getItem(k).includes("íva")) }; });
    ok(T + "profil: jméno se ukáže jako text a uloží se jen do vlastního klíče v telefonu", j.text === "íva <b>x</b>" && j.prvku === 0 && j.jinde.length === 0, JSON.stringify(j));
    ok(T + "profil: jméno nečte sdílení, měření ani záloha", ["share.js", "aero.js", "pos.js", "history.js", "mydata.js"].every(f => !fs.readFileSync(path.join(ROOT, f), "utf8").includes("wattif.jmeno")));
    const male = await page.evaluate(() => [...document.querySelectorAll("#obsah-profil button")].filter(b => b.getBoundingClientRect().height < 44).length);
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(T + "profil: tlačítka mají aspoň 44 px a stránka nepřetéká do strany", male === 0 && box.page <= box.win, male + " malých, " + box.page + " > " + box.win);
    await page.locator("#obsah-profil [data-zpet]").click();
    await page.locator("#obsah").waitFor();
    const k1 = await krouzek();
    ok(T + "profil: Zpět vrátí Domů, v kroužku je iniciála", k1 === "Í" && await page.evaluate(() => document.activeElement.classList.contains("profil-tlacitko")), k1);
    await page.locator('nav.lista [data-cil="kalkulacka"]').click();
    const kal = await page.evaluate(() => ({ pwr: document.getElementById("k-pwr").value, mr: document.getElementById("k-mr").value, mb: document.getElementById("k-mb").value, dist: document.getElementById("k-dist").value, zavod: document.querySelector('#obsah-kalkulacka input[name="zavod"]:checked').value, cas: document.querySelector("#vysledek .vysledek-cislo").textContent }));
    const e = expected({ spd: 40, cda: 0.24, crr: 0.004, eff: 97.5, temp: 20, alt: 300, mr: 70.5, mb: 8, pwr: 280, dist: 55.5 });
    ok(T + "profil: Kalkulačka hned počítá s údaji z profilu", kal.pwr === "280" && kal.mr === "70,5" && kal.mb === "8" && kal.dist === "55,5" && kal.zavod === "vlastni" && kal.cas === clock(e.sec), JSON.stringify(kal) + " čekáno " + clock(e.sec));
  });

  await step("nová aplikace: více a světlý režim", async () => {
    await page.evaluate(() => { localStorage.setItem("aero.terms", JSON.stringify({ v: "2.1", at: "2026-12-23T10:00:00.000Z" })); localStorage.setItem("aero.share.consent", JSON.stringify({ v: "2026-11-08", at: "2026-12-23T10:00:00.000Z" })); });
    await page.locator('nav.lista [data-cil="vice"]').click();
    await page.waitForURL(/\/nova\/#vice$/);
    const z = await zahlaviNove(page);
    ok(T + "více: stejné záhlaví a lišta, zvolené Více", z.ok && z.aktualni === "Více", JSON.stringify(z));
    ok(T + "více: ukazuje skutečný souhlas s podmínkami", (await page.locator("#obsah-vice").innerText()).replace(/\s+/g, " ").includes("Souhlas s podmínkami 23. 12. 2026"));
    await page.locator("[data-vypnout]").click();
    ok(T + "více: sdílení pro výzkum vypne jedno klepnutí", await page.evaluate(() => window.aeroShare.consent() === null) && (await page.locator("#sdileni").innerText()).includes("vypnuté"));
    // světlý režim: všechny obrazovky mají bílé pozadí, logo na světlém a volba přežije nové načtení
    await page.locator(".nahled-svetly").click();
    await page.waitForFunction(() => document.documentElement.dataset.rezim === "svetly" && !document.documentElement.classList.contains("meni-rezim")); // přechody se zase zapnou
    await page.reload({ waitUntil: "load" });
    const vady = [];
    for (const cil of ["domu", "vysledky", "merit", "kalkulacka", "vice"]) {
      await page.locator(`nav.lista [data-cil="${cil}"]`).click();
      const s = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.body).color, loga: [...document.querySelectorAll(".logo")].filter(l => l.getClientRects().length && l.naturalWidth > 0).map(l => l.getAttribute("src")).join() }));
      if (s.bg !== "rgb(255, 255, 255)" || s.text !== "rgb(23, 25, 27)" || !/^\/icons\/wattcounts-na-svetlem\.svg/.test(s.loga)) vady.push(cil + " " + JSON.stringify(s));
    }
    // rozbalení: po dojetí je obsah vidět celý, po zavření nezabírá místo
    await page.locator('nav.lista [data-cil="kalkulacka"]').click();
    const vyska = async () => { await page.locator(".podminky-hlava").click(); await page.waitForTimeout(400); return page.evaluate(() => { const t = document.querySelector(".podminky-telo").getBoundingClientRect(), d = document.querySelector(".podminky").getBoundingClientRect(); return [t.height > 100 && t.bottom <= d.bottom + 1, d.height]; }); };
    const otevrene = await vyska(), zavrene = await vyska();
    ok(T + "kalkulačka: Kolo a podmínky se rozbalí celé a zase zavřou", otevrene[0] && zavrene[1] < 90, JSON.stringify([otevrene, zavrene]));
    await page.locator('nav.lista [data-cil="vice"]').click();
    ok(T + "více: světlý režim platí na všech obrazovkách i po novém načtení", vady.length === 0, vady.join(" | "));
    // Safari styly při změně atributu media načítalo znovu: obrazovka musí mít styly hned po klepnutí, ne až za chvíli
    const bezStylu = await page.evaluate(() => ["domu", "vysledky", "merit", "kalkulacka", "vice"].filter(c => { document.querySelector(`nav.lista [data-cil="${c}"]`).click(); return getComputedStyle(document.body).backgroundColor === "rgba(0, 0, 0, 0)"; }));
    ok(T + "nová aplikace: po klepnutí v liště má obrazovka styly hned", bezStylu.length === 0, bezStylu.join());
    ok(T + "více: barva lišty prohlížeče se mění s režimem", (await page.locator('meta[name="theme-color"]').getAttribute("content")).toUpperCase() === "#FFFFFF");
    // každá barva z CSS obrazovek má světlou hodnotu; výjimky jsou v obou režimech stejné
    const tokeny = css => Object.fromEntries([...css.matchAll(/^\s*(--[\w-]+):\s*(#[0-9A-Fa-f]{3,8}|rgba?\([^)]*\));/gm)].map(m => [m[1], m[2]]));
    const css = f => fs.readFileSync(path.join(ROOT, "nova", f), "utf8");
    const svetle = Object.assign({}, ...["spolecne.css", "ucet/styles.css"].map(f => tokeny(css(f).split('[data-rezim="svetly"] {')[1])));
    const chybi = [...new Set(["styles.css", "kalkulacka/styles.css", "vysledky/styles.css", "merit/styles.css", "merit/kresby.css", "profil/styles.css", "vice/styles.css", "ucet/styles.css"].flatMap(f => Object.keys(tokeny(css(f)))))]
      .filter(k => !svetle[k] && !/^--(akcent|na-akcentu|data-2|video-pozadi|zavoj-videa|na-videu|displej|telefon-.*|n-.*)$/.test(k));
    ok(T + "více: každá barva obrazovek má hodnotu i pro světlý režim", chybi.length === 0, chybi.join());
    // jazyk: hledání bez diakritiky, volba přeloží celou aplikaci hned
    await page.locator("[data-jazyky]").click();
    await page.locator("#hledat-jazyk").fill("ang");
    const nalezene = await page.locator("#jazyky-vse li:visible .radek-nazev").allInnerTexts();
    await Promise.all([page.waitForEvent("load"), page.locator("#jazyky-vse li:visible button").first().click()]);
    await page.locator("#obsah-vice .nahled").first().waitFor();
    const en = await page.evaluate(() => ({ lang: document.documentElement.lang, volba: localStorage.getItem("wattif.jazyk"), lista: [...document.querySelectorAll(".lista [data-cil]")].map(a => a.textContent.trim()).join(), h: [...document.querySelectorAll("#obsah-vice h2")].map(h => h.textContent.trim()).join() }));
    ok(T + "více: výběr jazyka s hledáním hned přeloží celou aplikaci a zůstane ve Více", nalezene.join() === "English" && en.lang === "en" && en.volba === "en" && en.lista === "Home,Results,Measure,Calculator,More" && /Appearance.*Language/.test(en.h) && page.url().endsWith("#vice"), nalezene.join() + " " + JSON.stringify(en));
    await page.locator("[data-podekovani]").click();
    ok(T + "více: Poděkování se otevře", await visible("#podekovani"));
    await page.locator("#podekovani [data-zavrit]").click();
    const box = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth, male: [...document.querySelectorAll("#obsah-vice button, #obsah-vice a, .nahled")].filter(b => b.getBoundingClientRect().height < 44).length }));
    ok(T + "více: tlačítka a odkazy mají aspoň 44 px a stránka nepřetéká do strany", box.male === 0 && box.page <= box.win, JSON.stringify(box));
    // Podmínky v jiném jazyce než češtině se otevřou anglicky a vedou zpátky do Více
    await page.locator('#obsah-vice .pravni a[href^="/podminky"]').click();
    await page.waitForURL(/\/terms\.html\?zpet=vice$/);
    await page.locator("a.back").click();
    await page.waitForURL(/\/nova\/#vice$/);
    ok(T + "více: Podmínky se otevřou v jazyce volby a Zpět vrátí Více", await visible("#obsah-vice"));
    await page.evaluate(() => { for (const k of ["wattif.rezim", "wattif.jazyk", "wattif.jmeno"]) localStorage.removeItem(k); });
  });

  // ----- 7. chyby za celý průchod -----
  await page.waitForTimeout(300);
  const csp = problems.filter(p => p.startsWith("CSP:") || /Content Security Policy/i.test(p));
  const other = problems.filter(p => !csp.includes(p));
  ok(T + "za celý průchod žádné porušení CSP", csp.length === 0, csp.slice(0, 3).join(" | "));
  ok(T + "za celý průchod žádná chyba v konzoli ani nenačtený soubor", other.length === 0, other.slice(0, 3).join(" | "));
  ok(T + "aplikace se nepřipojuje nikam mimo vlastní adresu", foreign.length === 0, foreign.slice(0, 3).join(" | "));
  await context.close();
}

// ---------- spuštění ----------
(async () => {
  const t0 = Date.now();
  const guard = setTimeout(() => {
    ok("celý běh se vejde do 2 minut", false, "test běžel déle než " + LIMIT_MS / 1000 + " s a byl ukončen");
    summary(); process.exit(1);
  }, LIMIT_MS);
  let server, browser;
  try {
    let engine;
    try { engine = require("playwright")[ENGINE]; }
    catch (e) { throw new Error("Playwright není k dispozici. Testy běží v cloudovém prostředí Claude Code, kde je předinstalovaný."); }
    server = await startServer();
    const base = "http://127.0.0.1:" + server.address().port;
    console.log("Prohlížeč: " + ENGINE);
    browser = await engine.launch();
    for (const w of WIDTHS) await runWidth(browser, base, w);
  } catch (e) {
    ok("testy doběhly", false, String(e && e.message || e).split("\n")[0]);
  } finally {
    clearTimeout(guard);
    if (browser) await browser.close().catch(() => {});
    if (server) server.close();
  }
  summary();
  console.log("Doba běhu: " + ((Date.now() - t0) / 1000).toFixed(1).replace(".", ",") + " s");
  process.exit(failed ? 1 : 0);
})();
