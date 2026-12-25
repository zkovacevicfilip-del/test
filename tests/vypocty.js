// Hlavní výpočty současné aplikace proti nezávislému výpočtu (sekce Jádro v repozitáři wattIF): čelní plocha z fotky,
// CdA z jízdy (.fit) a osobní model. Zkouška má známou odpověď (nakreslený jezdec, spočítaná jízda) a vzorce jsou tu
// napsané znovu. Kalkulačku a test výkonu zkouší tests/run.js, úhly a plochu nové aplikace tests/merit.js.
// Neví: jak přesně najde obrys model na skutečné fotce a jak přesný je skutečný wattmetr. Spuštění: node tests/vypocty.js
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), data = require("./data.js");
const ROOT = path.join(__dirname, ".."), G = 9.80665;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
let passed = 0, failed = 0;
const ok = (label, cond, detail) => { if (cond) { passed++; console.log("✓ " + label); } else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); } };
const cislo = s => parseFloat(String(s).replace(/\s/g, "").replace("−", "-").replace(",", "."));

// Místo modelu obrysu, který se stahuje od Googlu: červená je jezdec (15), modrá kolo (2)
const BARVA = `export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const ImageSegmenter = { createFromOptions: async () => ({ getLabels: () => [], segment(c) {
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 180 && d[i * 4 + 1] < 90 ? 15 : d[i * 4 + 2] > 180 && d[i * 4] < 90 ? 2 : 0;
  return { categoryMask: { getAsUint8Array: () => m, width: c.width, height: c.height } };
} }) };`;

/** Jízda na okruhu s kopcem: rychlost a výška jsou dané, výkon dopočítá fyzika. cda: hodnota každého kola. */
function jizda({ cda, crr, m, ucinnost, teplota, vyska, sum = 0 }) {
  const rho = 101325 * Math.pow(1 - 2.25577e-5 * vyska, 5.25588) / (287.058 * (teplota + 273.15));
  let nahoda = 7; const sumW = () => { nahoda = (nahoda * 16807) % 2147483647; return (nahoda / 2147483647 - 0.5) * 2 * sum; };
  return data.fit(cda.map((c, kolo) => {
    const s = 240, w = 2 * Math.PI / s, v0 = 9 + kolo % 3 * 1.5; // každé kolo jinak rychle, ať jde oddělit valivý odpor
    const v = i => v0 + 0.6 * Math.sin(2 * w * i), dv = i => 1.2 * w * Math.cos(2 * w * i);
    const alt = i => vyska + 2 * Math.sin(w * i), dalt = i => 2 * w * Math.cos(w * i);
    return { s, v, alt, hr: () => 150, w: i => (0.5 * rho * c * v(i) ** 3 + crr * m * G * v(i) + m * G * dalt(i) + m * v(i) * dv(i)) / ucinnost + sumW() };
  }));
}

(async () => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    if (p.endsWith("/vision_bundle.js")) res.end(BARVA);
    else if (p === "/aero.js") res.end(fs.readFileSync(f, "utf8").replace(/SEG_SRI = "[^"]+"/, `SEG_SRI = "sha384-${require("crypto").createHash("sha384").update("model").digest("base64")}"`));
    else fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port, browser = await require("playwright").chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 900 }, locale: "cs-CZ", serviceWorkers: "block" })).newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(() => localStorage.setItem("wattif.jazyk", "cs"));
  await page.route(u => !u.href.startsWith(base) && u.protocol.startsWith("http"), r => r.request().url().includes("mediapipe-models") ? r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, body: "model" }) : r.abort());
  const chyby = []; page.on("pageerror", e => chyby.push(e.message));
  await page.goto(base + "/", { waitUntil: "load" });
  await page.evaluate(() => localStorage.setItem("aero.terms", JSON.stringify({ v: window.AERO_TERMS_VER, at: new Date().toISOString() })));

  // ---------- CdA z jízdy ----------
  const spocitej = async (o, poradi, pevne) => {
    await page.goto(base + "/#aero-cda", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
    await page.setInputFiles("#cd_file", jizda(o));
    await page.waitForFunction(() => /Načteno/.test(document.getElementById("cd_status").textContent));
    await page.fill("#cd_m", String(o.m)); await page.fill("#cd_temp", String(o.teplota)); await page.fill("#cd_alt", String(o.vyska));
    await page.selectOption("#cd_pm", String(o.ucinnost)); await page.selectOption("#cd_crrm", pevne ? "fix" : "fit");
    if (pevne) await page.fill("#cd_crr", String(o.crr));
    for (let i = 0; i < poradi.length; i++) await page.locator(`#cd_laps [data-cl="${i}"]`).fill(poradi[i]);
    await page.click("#cd_run"); await page.locator("#cd_res table").first().waitFor();
    return page.evaluate(() => ({ cda: [...document.querySelectorAll("#cd_res .scroll tr")].slice(1).map(r => r.cells[1].textContent), prukaz: [...document.querySelectorAll("#cd_res .scroll tr")].slice(1).map(r => r.cells[5].textContent),
      crr: [...document.querySelectorAll("#cd_res td")].find(t => /^Valivý odpor/.test(t.textContent)).nextElementSibling.textContent }));
  };
  const A = 0.245, B = 0.221, podminky = { crr: 0.0045, m: 84, ucinnost: 0.975, teplota: 18, vyska: 340 };
  const cista = await spocitej({ ...podminky, cda: [A, B, B, A, A, B] }, "ABBAAB");
  ok("CdA z jízdy: obě pozice i valivý odpor vyjdou stejně jako ve spočítané jízdě (do 0,002 m² a 0,0003)",
    Math.abs(cislo(cista.cda[0]) - A) <= 0.002 && Math.abs(cislo(cista.cda[1]) - B) <= 0.002 && Math.abs(cislo(cista.crr) - podminky.crr) <= 0.0003, JSON.stringify(cista));
  const sumena = await spocitej({ ...podminky, cda: [A, B, B, A, A, B], sum: 40 }, "ABBAAB", true);
  ok("CdA z jízdy: wattmetr se šumem ±40 W posune výsledek nejvýš o 0,004 m² a rozdíl 0,024 m² je průkazný",
    Math.abs(cislo(sumena.cda[0]) - A) <= 0.004 && Math.abs(cislo(sumena.cda[1]) - B) <= 0.004 && sumena.prukaz[1] === "průkazný", JSON.stringify(sumena));
  const stejna = await spocitej({ ...podminky, cda: [A, A, A, A, A, A], sum: 40 }, "ABBAAB", true);
  ok("CdA z jízdy: stejná pozice pod dvěma názvy se nevydává za rychlejší", stejna.prukaz[1] === "v šumu", JSON.stringify(stejna));
  const naboj = await spocitej({ ...podminky, ucinnost: 1, teplota: 31, vyska: 1200, cda: [A, B, B, A] }, "ABBA");
  ok("CdA z jízdy: platí i pro wattmetr v náboji, 31 °C a 1 200 m n. m.", Math.abs(cislo(naboj.cda[0]) - A) <= 0.002 && Math.abs(cislo(naboj.cda[1]) - B) <= 0.002, JSON.stringify(naboj));

  // ---------- Čelní plocha ----------
  // Nakreslená fotka 1200 × 1500 px, 1 m = 800 px: jezdec 0,52 × 0,64 m, kolo 0,06 × 0,70 m a list A4. Obrys místo modelu
  // hledá barva, měřítko a převod na m² počítá aplikace. Ve třetí fotce je všechno 1,5× dál (533 px/m).
  const plocha = async (px, kolo) => {
    await page.goto(base + "/#aero-area", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
    const png = await page.evaluate(px => {
      const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 1200; c.height = 1500;
      g.fillStyle = "#777"; g.fillRect(0, 0, 1200, 1500); g.fillStyle = "#fff"; g.fillRect(100, 100, 0.21 * px, 0.297 * px);
      g.fillStyle = "#e01010"; g.fillRect(500, 200, 0.52 * px, 0.64 * px); g.fillStyle = "#1010e0"; g.fillRect(680, 200 + 0.64 * px, 0.06 * px, 0.7 * px);
      return c.toDataURL("image/png").split(",")[1];
    }, px);
    if (await page.isChecked("#ar_bike") !== kolo) await page.locator("#ar_bike").setChecked(kolo);
    await page.setInputFiles("#ar_file", { name: "jezdec.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await page.waitForFunction(() => /Obrys nalezen/.test(document.getElementById("ar_status").textContent));
    for (const [x, y] of [[0, 0], [0.21, 0], [0.21, 0.297], [0, 0.297]]) {
      const r = await page.locator("#ar_cv").evaluate(c => { c.scrollIntoView({ block: "start", behavior: "instant" }); scrollBy({ top: -200, behavior: "instant" }); const q = c.getBoundingClientRect(); return { x: q.left, y: q.top, k: q.width / c.width }; });
      await page.mouse.click(r.x + (100 + x * px) * r.k, r.y + (100 + y * px) * r.k);
    }
    return cislo(await page.locator("#ar_res .big").innerText());
  };
  const jezdecM2 = 0.52 * 0.64, koloM2 = 0.06 * 0.7;
  const p1 = await plocha(800, true), p2 = await plocha(800, false), p3 = await plocha(800 / 1.5, true);
  ok("čelní plocha: jezdec s kolem i sám jezdec vyjdou v m² podle listu A4 do 2 %", Math.abs(p1 / (jezdecM2 + koloM2) - 1) <= 0.02 && Math.abs(p2 / jezdecM2 - 1) <= 0.02, `${p1} a ${p2}, čekáno ${jezdecM2 + koloM2} a ${jezdecM2}`);
  ok("čelní plocha: na fotce z větší dálky vyjde stejně (do 3 %)", Math.abs(p3 / p1 - 1) <= 0.03, `${p3} proti ${p1}`);

  // ---------- Osobní model ----------
  // 7 pozic s vymyšleným trupem a CdA; přímka a její 95% nejistota spočítané tady jinou cestou (maticí a t pro 5 stupňů volnosti)
  const X = [8, 11, 14, 17, 20, 23, 26], Y = X.map((x, i) => 0.19 + 0.0024 * x + [2, -1, -2, 1, 2, -1, -1][i] * 0.0008);
  const n = X.length, s = a => a.reduce((p, q) => p + q, 0), sx = s(X), sy = s(Y), sxx = s(X.map(x => x * x)), sxy = s(X.map((x, i) => x * Y[i])), det = n * sxx - sx * sx;
  const b = (n * sxy - sx * sy) / det, a = (sxx * sy - sx * sxy) / det, zbytek = s(X.map((x, i) => (Y[i] - a - b * x) ** 2)), ci = 2.571 * Math.sqrt(zbytek / (n - 2) * n / det), r2 = 1 - zbytek / (s(Y.map(y => y * y)) - sy * sy / n);
  await page.evaluate(([X, Y]) => localStorage.setItem("aero.pos.v1", JSON.stringify(X.map((x, i) => ({ id: "m" + i, rid: "m" + i, name: "Pozice " + i, date: `2026-11-0${i + 1}T10:00:00Z`, note: "", views: [], side: { left: { trunk: { mean: x } } }, cda: { value: Y[i], source: "ručně" } })))), [X, Y]);
  await page.goto(base + "/#hist", { waitUntil: "load" }); await page.reload({ waitUntil: "load" });
  const radek = await page.locator("#histRoot tr", { hasText: "R²" }).filter({ hasText: "Sklon trupu" }).innerText();
  const [, mR2] = radek.match(/R² ([\d,]+)/), [, mB] = radek.match(/([+−-]?[\d,]+) m² na/), [, mCi] = radek.match(/± ([\d,]+)/);
  ok("osobní model: sklon přímky, nejistota i R² souhlasí s nezávislým výpočtem a vliv trupu je průkazný",
    Math.abs(cislo(mB.replace("+", "")) - b) <= 0.00006 && Math.abs(cislo(mCi) - ci) <= 0.00006 && Math.abs(cislo(mR2) - r2) <= 0.006 && /průkazné/.test(radek) && !/neprůkazné/.test(radek),
    `${radek.replace(/\s+/g, " ")} | čekáno ${b.toFixed(5)} ± ${ci.toFixed(5)}, R² ${r2.toFixed(3)}`);
  ok("výpočty proběhly bez chyby skriptu", !chyby.length, chyby.join("; "));

  await browser.close(); server.close();
  console.log("\nÚspěšných: " + passed + ", neúspěšných: " + failed);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.log("✗ test výpočtů spadl → " + (e && e.stack || e)); process.exit(1); });
