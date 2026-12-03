// Test samostatné analýzy zákazníků (docs/zakaznici-wattif.html, autor 3. 12. 2026: „stejně klikatelné, ale půjde stáhnout a vložit
// do nové konverzace“): jeden soubor bez skriptů (CLAUDE.md), s logem a celým obsahem; klepnutí na kartu v mapě zvýrazní, odkud a kam
// vede, i s vypnutým JavaScriptem; Zrušit výběr mapu vrátí; na 412 a 1000 px nic nejede do strany a text nepřesahuje karty.
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const F = path.join(__dirname, "..", "docs", "zakaznici-wattif.html"), src = fs.readFileSync(F, "utf8");
let fails = 0; const ok = (n, c, i) => { console.log((c ? "✓ " : "✗ ") + n + (c || i == null ? "" : " → " + i)); if (!c) fails++; };
ok("jeden soubor bez skriptů a bez on…= atributů, s logem wattIF a popisem", /^<!doctype html>/i.test(src) && !/<script/i.test(src) && !/\son[a-z]+=/i.test(src) && /aria-label="wattIF"/.test(src) && /<meta name="description"/.test(src));
ok("celý obsah: 9 žebříků proč, 5 kořenů, 5 skupin, tabulka přesvědčení, 6 otázek, zdroje a návod do nové konverzace",
  (src.match(/<article class="lad">/g) || []).length === 9 && (src.match(/<div class="rc">/g) || []).length === 5 && (src.match(/<div class="sg">/g) || []).length === 5 &&
  /<table class="stack">/.test(src) && (src.match(/<li>[^<]*<i>/g) || []).length === 6 && /<ol class="src">/.test(src) && /Jak tenhle soubor použít/.test(src));
(async () => {
  const b = await chromium.launch();
  try {
    for (const [w, js] of [[412, false], [1000, true]]) {
      const p = await b.newPage({ viewport: { width: w, height: 900 }, javaScriptEnabled: js }); await p.goto("file://" + F);
      const v = w < 760 ? ".mapsvg.tall" : ".mapsvg.wide", op = s => p.evaluate(q => getComputedStyle(document.querySelector(q)).opacity, v + " " + s);
      await p.locator(v + ' a[href="#sel-b4"]').click(); await p.waitForTimeout(450);   // přechod průhlednosti trvá 0,2 s
      const on = [await op('a[href="#sel-b4"]'), await op('a[href="#sel-sC"]'), await op('a[href="#sel-r2"]')], off = [await op('a[href="#sel-b1"]'), await op('a[href="#sel-r5"]')];
      await p.locator('a[href="#sel-none"]').click(); await p.waitForTimeout(450); const back = await op('a[href="#sel-b1"]');
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      const bad = await p.evaluate(q => [...document.querySelectorAll(q + " a.nd")].flatMap(a => { const r = a.querySelector("rect").getBBox(); return [...a.querySelectorAll("text")].filter(t => { const x = t.getBBox(); return x.x < r.x + 2 || x.x + x.width > r.x + r.width - 2; }).map(t => t.textContent); }), v);
      ok(`${w} px${js ? "" : " bez JavaScriptu"}: klepnutí zvýrazní cestu (Ukládá recepty ← Silničář, → Čas), ostatní ztlumí, Zrušit výběr vrátí`, on.every(x => x === "1") && off.every(x => +x < 0.5) && back === "1", on.concat(off, back).join(","));
      ok(`${w} px: nic nejede do strany a text nepřesahuje karty mapy`, sw <= w && bad.length === 0, sw + " " + bad.join(" | "));
      await p.close();
    }
  } finally { await b.close(); }
  console.log(""); console.log("Analýza zákazníků – " + (fails ? "neúspěšných: " + fails : "vše v pořádku")); process.exit(fails ? 1 : 0);
})();
