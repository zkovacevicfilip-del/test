// Kontrola sady na videa (video-kit): scénář a scény k sobě musí sedět. Spouští se v rámci npm test.
// Nic nevykresluje ani negeneruje hlas, jen čte soubory, takže běží do vteřiny.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const KIT = path.join(__dirname, "..", "video-kit");
let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; console.log("✓ " + label); }
  else { failed++; console.log("✗ " + label + (detail ? " → " + detail : "")); }
}

function check(dir, name) {
  const sc = JSON.parse(fs.readFileSync(path.join(dir, "script.json"), "utf8"));
  const keys = sc.acts.flatMap(a => a.lines);
  ok(`[${name}] každá věta z aktů existuje a je použitá právě jednou`,
    keys.every(k => sc.lines[k]) && new Set(keys).size === keys.length && keys.length === Object.keys(sc.lines).length);
  ok(`[${name}] název souboru jen z malých písmen, číslic a pomlček`, /^[a-z0-9-]+$/.test(sc.title), sc.title);

  const bad = [];
  let words = 0;
  for (const k of keys) {
    const l = sc.lines[k];
    // závěrečná výzva „pošli kamarádovi a sleduj“ (věta cta, autor 22. 11. 2026) se do délky obsahu nepočítá, sama má nejvýš 20 slov
    if (k === "cta") { if (l.say.trim().split(/\s+/).length > 20) bad.push("cta: výzva na konci má víc než 20 slov"); }
    else words += l.say.trim().split(/\s+/).length;
    if (/\d/.test(l.say)) bad.push(`${k}: v "say" je číslice (hlas potřebuje čísla slovy)`);
    for (const c of l.chunks) {
      const text = Array.isArray(c) ? c[0] : c, anchor = Array.isArray(c) ? c[1] : text.split(/\s+/)[0].replace(/[^A-Za-z']/g, "");
      if (!anchor) bad.push(`${k}: titulek „${text}“ nezačíná slovem a nemá kotvu`);
      if (text.split(/\s+/).length > 6) bad.push(`${k}: titulek „${text}“ je delší než 6 slov`);
    }
  }
  ok(`[${name}] titulky mají kotvu a rozumnou délku, čísla v hlase jsou slovy`, bad.length === 0, bad.join("; "));
  // krátká verze ("format": "short", asi 30 s) má jiný rozsah a hook musí být krátký a velký přímo ve scéně
  if (sc.format === "short") {
    ok(`[${name}] krátký scénář má 55 až 220 slov (asi 25 až 80 s; delší video autor povolil 26. a 29. 11. 2026)`, words >= 55 && words <= 220, words + " slov");
    const hook = sc.lines[keys[0]];
    // formát „ride“ (layout 'top'): hook ukazují titulky nahoře, ve scéně jsou jezdci
    ok(`[${name}] hook je první věta, má nejvýš 16 slov a text přímo ve scéně (nebo v titulcích nahoře)`,
      (hook.captions === false || sc.layout === "top") && hook.say.trim().split(/\s+/).length <= 16, hook.say);
    const T = sc.timing || {};
    ok(`[${name}] krátké video: začátek do 0,2 s, pauzy ve větě nejvýš 0,5 s, dozvuk nejvýš 1 s`,
      T.lead <= 0.2 && T.max_pause > 0 && T.max_pause <= 0.5 && T.tail <= 1.0, JSON.stringify(T));
  } else {
    ok(`[${name}] formát je buď vynechaný, nebo "short"`, sc.format === undefined, String(sc.format));
    ok(`[${name}] scénář má 120 až 180 slov (asi 55 až 70 s)`, words >= 120 && words <= 180, words + " slov");
  }
  // od 20. 11. 2026 i náš hlas (stránka video-kit/tts, Kokoro), když Liamovi dojdou kredity ElevenLabs
  ok(`[${name}] hlas je Liam z ElevenLabs, nebo náš hlas Kokoro`, (sc.voice.provider === "elevenlabs" && sc.voice.voice_id === "TX3LPaxmHKxFdv7VOQHJ") || sc.voice.provider === "ours", sc.voice.provider);

  // scenes.js jen definuje funkce a tři tabulky, takže jde načíst bez prohlížeče
  const code = fs.readFileSync(path.join(dir, "scenes.js"), "utf8");
  const t = vm.runInNewContext(code + "\n;({ SCENES, AMBIENT, FLOWS })", {});
  const ids = sc.acts.map(a => a.id);
  ok(`[${name}] každý akt má scénu i sílu pozadí`,
    ids.every(id => typeof t.SCENES[id] === "function" && t.AMBIENT[id] >= 0 && t.AMBIENT[id] <= 0.5), ids.join(", "));
  ok(`[${name}] používá jen připravená proudění`, Object.keys(t.FLOWS).every(n => ["rider", "cyl", "drop"].includes(n)), Object.keys(t.FLOWS).join(", "));
  ok(`[${name}] scény nepoužívají náhodu ani skutečný čas`, !/Math\.random|Date\.now|new Date/.test(code));
  // výjimka od 17. 11. 2026: úvodní nápis wattIF, když ho popis videa zapne (style.hook); jinde název aplikace ani logo ne
  // výjimka od 22. 11. 2026: karta profilu v závěrečné výzvě (oddíl KONEC VIDEA v series/ride.js) smí ukázat název a malé logo
  const codeNoHook = code.replace(/\/\/ ---------- KONEC VIDEA[\s\S]*?\/\/ ---------- \/KONEC VIDEA ----------/, "");   // nápis se zapíná hodnotou hook: 'watt', takže celý název se v kódu nevyskytuje
  ok(`[${name}] video nezmiňuje aplikaci (kromě zapnutého úvodního nápisu wattIF a karty profilu na konci)`, !/aero pozice|wattif|logoImg/i.test(codeNoHook + JSON.stringify(sc.lines)));
}

check(KIT, "aktuální video");
for (const ex of fs.readdirSync(path.join(KIT, "examples"))) check(path.join(KIT, "examples", ex), "vzor " + ex);

// série z bloků (video-kit/series/): každý popis se převede na script.json a scenes.js a projde stejnou kontrolou,
// navíc musí čísla ve videu sedět s výpočtem (series/physics.js) a časy scén musí odkazovat na existující titulky
{
  const os = require("os");
  const S = path.join(KIT, "series"), make = require(path.join(S, "make.js")), P = require(path.join(S, "physics.js"));
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  ok("fyzika série dává stejná čísla jako tools/physics.py (250 W: 37,8 a 40,0 km/h, rozdíl 3,5 min na 40 km)",
    near(P.kmh(250, { cda: 0.30 }), 37.80, 0.01) && near(P.kmh(250), 40.04, 0.01) && near((P.time(250, 40, { cda: 0.30 }) - P.time(250, 40)) / 60, 3.55, 0.02));
  ok("fyzika série: protivítr a stoupání zpomalují, řidší vzduch zrychluje, bez vzduchu zbývá jen valivý odpor",
    P.kmh(250, { wind: 5 }) < P.kmh(250) && P.kmh(250, { grade: 0.02 }) < P.kmh(250) && P.kmh(250, { alt: 2000 }) > P.kmh(250) &&
    near(P.watts(40, { rho: 0 }), 0.004 * 84 * 9.80665 * (40 / 3.6) / 0.975, 0.01));
  const titles = new Set();
  for (const series of fs.readdirSync(S).filter(d => fs.statSync(path.join(S, d)).isDirectory())) {
    for (const f of fs.readdirSync(path.join(S, series)).filter(f => f.endsWith(".js")).sort()) {
      const spec = require(path.join(S, series, f)), name = "série " + series + "/" + f.replace(/\.js$/, ""), out = make.build(spec);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kit-"));
      fs.writeFileSync(path.join(dir, "script.json"), JSON.stringify(out.script)); fs.writeFileSync(path.join(dir, "scenes.js"), out.scenes);
      check(dir, name);
      fs.rmSync(dir, { recursive: true, force: true });
      const bad = out.facts.filter(x => !x.ok);
      ok(`[${name}] čísla ve videu sedí s výpočtem`, bad.length === 0, bad.map(x => x.label + ": spočteno " + x.calc.toFixed(3) + ", ve videu " + x.shown).join("; "));
      // každý odkaz na čas ('věta:2', 'věta', 'věta$+0.3') musí mířit na existující větu a titulek
      const refs = [], walk = v => { if (typeof v === "string") refs.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") for (const k in v) { if (["at", "out", "subAt", "bigAt", "numAt", "leftAt", "rightAt", "labAt", "showAt", "start", "end", "finishAt", "speedAt", "fillAt"].includes(k) && typeof v[k] === "string") refs.push("@" + v[k]); else if (k === "pose") Object.values(v[k]).forEach(x => { if (typeof x === "string") refs.push("@" + x); else if (Array.isArray(x)) refs.push("@" + x[0]); }); else if (typeof v[k] === "object") walk(v[k]); } };
      walk(spec.scenes);
      const wrong = refs.filter(r => r[0] === "@").map(r => r.slice(1)).filter(r => { const m = /^([A-Za-z0-9_]+)(?::(\d+))?(\$)?([+-]\d*\.?\d+)?$/.exec(r); return !m || !spec.lines[m[1]] || (m[2] != null && !spec.lines[m[1]].chunks[+m[2]]); });
      const hookItems = Object.values(spec.scenes).filter(x => x.type === "hook" || x.type === "text").flatMap(x => x.items.filter(i => i.i != null).map(i => [x.line, i.i])).filter(([l, i]) => !spec.lines[l] || !spec.lines[l].chunks[i]);
      ok(`[${name}] časy scén odkazují na existující věty a titulky`, wrong.length === 0 && hookItems.length === 0, wrong.concat(hookItems.map(String)).join(", "));
      if (spec.style) ok(`[${name}] styl zapne kameru nebo pozadí jen přes háčky motoru (CAMERA, BACKGROUND)`, /const CAMERA = STYLE\.camera \? makeCamera/.test(out.scenes) && /const BACKGROUND = STYLE\.bg \? makeBackground/.test(out.scenes) && ["whip", "punch", "drift", "flip", "orbit", "swipe", "swipe-blur", undefined].includes(spec.style.camera) && [1, 2, 3, undefined].includes(spec.style.lean) && (spec.style.grade === undefined || (spec.style.grade.sat > 0 && spec.style.grade.con > 0)) && ["words", "marker", "slot", "reveal", "flap", "glitch", "typing", undefined].includes(spec.style.text) && ["dots", "halftone", "paths", undefined].includes(spec.style.bg) && ["wipe", undefined].includes(spec.style.overlay) && ["top", undefined].includes(spec.style.captions) && ["day", "golden", "overcast", undefined].includes(spec.style.look) && ["classic", undefined].includes(spec.style.ui), JSON.stringify(spec.style));
      if (spec.style && spec.style.captions === "top") ok(`[${name}] titulky nahoře jdou přes háček CAPTIONS a scénář má layout 'top'`, /const CAPTIONS = STYLE\.captions === 'top' \? topCaptions/.test(out.scenes) && out.script.layout === "top" && /function topCaptions/.test(out.scenes) && /function scene3d/.test(out.scenes));
      // autor 22. 11. 2026: realistická krajina, ale texty jako v původní šabloně (whatIF, nadpisy nahoře, titulky dole, fialová)
      if (spec.style && spec.style.ui === "classic") ok(`[${name}] style.ui 'classic': krajina realistická, texty z původní šablony`, !!spec.style.look && spec.style.captions !== "top" && spec.style.hook !== "watt" && out.script.layout !== "top" && /function classicUI/.test(out.scenes) && /classicUI\(t, a, \{/.test(out.scenes) && /const TXTOUT = \(\) => !!OUTDOOR\(\) && !CLASSIC\(\)/.test(out.scenes) && /typeof TXTOUT === 'function' && TXTOUT\(\)/.test(out.scenes) && out.script.lines[out.script.acts[0].lines[0]].captions === false, JSON.stringify(spec.style));
      // oprava 22. 11. 2026: nadpis přes dva akty se při švihu kamery usekl o okraj; nadpisy jsou po aktech a mizí s aktem (actIO),
      // ve venkovní krajině se stíracím pruhem švihá scéna vždy zleva (odkrytý okraj je pod pruhem)
      if (spec.style && spec.style.ui === "classic") ok(`[${name}] nadpisy po aktech mizí s aktem a švih kamery nechá odkrytý okraj pod pruhem`, /hs0 = o\.heads && a && o\.heads\[a\.id\]/.test(out.scenes) && /actIO\(t, a\); ctx\.save\(\); ctx\.globalAlpha \*= io\.a; heads\(t, hs, io\.dy\)/.test(out.scenes) && /out && st\.overlay === 'wipe' \? -1/.test(out.scenes) && !/heads: \[/.test(out.scenes.slice(out.scenes.indexOf("classicUI(t, a, {"))));
      // autor 22. 11. 2026: fialový stírací pruh pryč, místo něj jemný švih (posun 60 px je menší než skrytý okraj scény 90 px)
      // autor 22. 11. 2026: fialový pruh pryč, mezi akty plynulý průlet 3D kamery (ne cuknutí), méně textu (A1) a sytější barvy (B2)
      if (spec.style && spec.style.ui === "classic") ok(`[${name}] průlet 3D kamery, nahoře bez malých popisků, sytější barvy krajiny`, spec.style.overlay === undefined && spec.style.camera === "orbit" && spec.style.lean === 1 && spec.style.grade && spec.style.grade.sat === 1.5 && spec.style.grade.con === 1.12 && /if \(st\.camera === 'orbit' && i > 0\) tl\.fromTo\(cam, \{ o: orb\(i - 1\) \}, \{ o: orb\(i\), duration: st\.orbitDur \|\| 1\.4, ease: st\.orbitDur \? 'sine\.inOut' : 'power2\.inOut'/.test(out.scenes) && /st\.cam\.position\.set\(Lk\[0\] \+ dx \* co \+ dz \* so/.test(out.scenes) && /hs0 && lean \? hs0\.map\(h => Object\.assign\(\{\}, h, \{ label: undefined, sub: undefined \}\)\)/.test(out.scenes) && /ctx\.filter = `saturate\(\$\{gr\.sat \|\| 1\}\) contrast\(\$\{gr\.con \|\| 1\}\)`; one\(X\); ctx\.filter = 'none';/.test(out.scenes), JSON.stringify(spec.style));
      // autor 22. 11. 2026: na konci „pošli kamarádovi a sleduj“ (varianta 1, karty přes krajinu): poslední akt cta, věta s Send this a follow
      if (Object.values(spec.scenes).some(x => typeof x.draw === "function" && /ctaCards\(t, /.test(String(x.draw)))) ok(`[${name}] konec videa: pošli kamarádovi a sleduj (karty ctaCards)`, spec.acts[spec.acts.length - 1][0] === "cta" && /Send this .*follow/i.test(spec.lines.cta.say) && /function ctaCards/.test(out.scenes) && /ctaCards\(t, \{ share: T\('cta:\d'\)/.test(out.scenes) && /function ctaProfile/.test(out.scenes), spec.lines.cta && spec.lines.cta.say);
      // série „What if“ (a její zkouška stylů) začíná slovy What if; jiné série (ride) mají vlastní háček
      const whatIf = ["what-if", "styl-test"].includes(series);
      ok(`[${name}] název je jedinečný` + (whatIf ? ` a video začíná slovy „What if“` : ""), !titles.has(spec.title) && (!whatIf || /^What if /.test(out.script.lines[out.script.acts[0].lines[0]].say)), spec.title);
      if (spec.voice) ok(`[${name}] voice: 'ours' přepne na náš hlas`, spec.voice === "ours" && out.script.voice.provider === "ours" && out.script.voice.speed === 1.15);
      titles.add(spec.title);
    }
  }
}
// headwind: stopky OUT/BACK zmizí dřív, než švih kamery přejde do součtu (jinak je posune mimo obraz, render hlásil PŘETÉKÁ),
// a zpětné stopky do té doby doběhnou na 23:20
{ const hw = fs.readFileSync(path.join(KIT, "series/ride/03-headwind.js"), "utf8");
  ok("headwind: stopky doběhnou a zmizí před švihem kamery do dalšího aktu", /const tClk = T\('back\$'\) - 0\.1;/.test(hw) && (hw.match(/bigNum\(t, [^,]+, tClk, clockAt\(/g) || []).length === 2 && /clockAt\(tBack \+ 0\.1, tBack \+ 0\.8, 1400\)/.test(hw) && !/T\('total:0'\) - 0\.15/.test(hw)); }
// šablona pro nový chat (SABLONA.md, oddíl 15): styl a konec v receptu musí být stejné jako v hotových realistických videích
{ const sab = fs.readFileSync(path.join(KIT, "SABLONA.md"), "utf8"), r15 = sab.slice(sab.indexOf("## 15. Realistický styl What if"));
  const styl = "style: { look: 'golden', ui: 'classic', camera: 'orbit', lean: 1, grade: { sat: 1.5, con: 1.12 } }";
  const cta = "ctaCards(t, { share: T('cta:0'), pick: T('cta:1'), tap: T('cta:2') + 0.5, follow: T('cta:4'), ftap: T('cta:5') });";
  const vzory = ["series/what-if/10-hundred-kmh.js", "series/what-if/14-five-kilos.js", "series/what-if/13-aero-on-climbs.js"];
  const classic = ["what-if", "ride"].flatMap(d => fs.readdirSync(path.join(KIT, "series", d)).map(f => path.join(KIT, "series", d, f))).filter(f => /ui: 'classic'/.test(fs.readFileSync(f, "utf8")));
  ok("šablona, oddíl 15: recept má stejný styl a konec jako hotová videa a vzory existují", r15.length > 2000 && r15.includes(styl) && r15.includes(cta) && /oddíl 15/.test(sab.slice(0, sab.indexOf("## 1."))) &&
    vzory.every(f => fs.existsSync(path.join(KIT, f)) && fs.readFileSync(path.join(KIT, f), "utf8").includes(cta)) && classic.length === 9 && classic.every(f => fs.readFileSync(f, "utf8").includes(styl)), classic.length); }
// video „3 tipy“ (autor 24. 11. 2026): úvod slibuje 3 tipy a že trojka je nejdůležitější, tipy jdou od nejmenší úspory k největší
// a trojka je víc než první dva dohromady (kvůli dokoukanosti); nahoře ukazatel postupu
for (const f of fs.readdirSync(path.join(KIT, "series/tips")).filter(f => f.endsWith(".js"))) {
  const src = fs.readFileSync(path.join(KIT, "series/tips", f), "utf8"), spec = require(path.join(KIT, "series/tips", f)), fx = spec.facts(require(path.join(KIT, "series/physics.js"))).slice(0, 3).map(x => x[1]);
  ok(`[tips/${f}] úvod: 3 tipy a trojka nejdůležitější; tipy od nejmenšího k největšímu, trojka víc než 1 + 2; ukazatel postupu`,
    /^(Three (tips|ways|interval sessions)|These three mistakes)\b/.test(spec.lines.hook.say) && /Number three is the most (important|crucial)/.test(spec.lines.hook.say + ' ' + (spec.lines.promise ? spec.lines.promise.say : '')) && spec.acts.map(a => a[0]).join() === "hook,one,two,three,cta" &&
    (/workoutCard\(t, /.test(src) || (fx[0] < fx[1] && fx[1] < fx[2])) && (!/combined/i.test(spec.lines.three.say) || fx[2] > fx[0] + fx[1]) && /tips: \{ at: \[T\('one:0'\), T\('two:0'\), T\('three:0'\)\]/.test(src) && /function tipsBar/.test(fs.readFileSync(path.join(KIT, "series/ride.js"), "utf8")), fx.map(x => x.toFixed(1)).join(" < "));
  // výměna helmy: helmy se prohodí naráz, hlava nikdy nezůstane holá (v každém okamžiku je jedna helma aspoň v plné velikosti)
  const sc = vm.runInNewContext(require(path.join(KIT, "series/make.js")).build(spec).scenes + "\n;({ helmSwap })", { clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), tw: (t, s0, d, e) => (e || (x => x))(Math.min(1, Math.max(0, (t - s0) / d))), E: { back: x => x, io: x => x, expo: x => x } });
  const hs = Array.from({ length: 201 }, (_, i) => sc.helmSwap(i * 0.01, 1)), bare = hs.filter(h => Math.max(h[0], h[1]) < 0.999 || (h[0] > 0 && h[1] > 0));
  // prvky podle reference (autor 25. 11. 2026): titulky dole se zvýrazněným slovem, odznak plný kruh, karta s pruhy, čísla v kartě
  // sedí s výpočtem, zvukové efekty míří na existující titulky, podkres rytmus bez akordů; počítadlo nikdy neukáže „0:60“
  const facts3 = spec.facts(require(path.join(KIT, "series/physics.js"))).slice(0, 3).map(x => x[2]);
  const vals = /workoutCard\(t, |mistakeCard\(t, /.test(src) ? [...src.matchAll(/resultCard\(t, \{[^}]*?value: ([\d.]+)/g)].map(m => +m[1]) : [...src.matchAll(/head: '(?:Tip|Way) \d · [^']*'[^}]*?value: ([\d.]+)/g)].map(m => +m[1]);
  const refOk = r => { const m = /^([A-Za-z0-9_]+)(?::(\d+))?(\$)?([+-]\d*\.?\d+)?$/.exec(r); return !!m && !!spec.lines[m[1]] && (m[2] == null || !!spec.lines[m[1]].chunks[+m[2]]); };
  const ck = vm.runInNewContext(require(path.join(KIT, "series/make.js")).build(spec).scenes + "\n;({ clockNeg })", {}).clockNeg;
  const bad60 = Array.from({ length: 2000 }, (_, i) => ck(i * 0.07)).filter(x => /:6\d$/.test(x));
  ok(`[tips/${f}] prvky podle reference: titulky 2, odznak 1, karta 2 s čísly z výpočtu, zvuky na existující titulky, rytmus bez akordů`,
    spec.style.words && spec.style.words.v === 2 && /chapterBadge\(t, \{ v: 1,/.test(src) && (/dataCard\(t, \{ v: 2,/.test(src) || (src.match(/workoutCard\(t, \{ v: WV,/g) || []).length === 3 || (src.match(/mistakeCard\(t, \{/g) || []).length === 3) && JSON.stringify(vals) === JSON.stringify(facts3) &&
    Array.isArray(spec.sfx) && spec.sfx.length >= 10 && spec.sfx.every(e => refOk(e.at) && ["pop", "ding", "click", "impact", "shimmer", "riser"].includes(e.kind)) && spec.bed === 1 &&
    bad60.length === 0 && ck(138) === "−2:18" && ck(59.7) === "−1:00", JSON.stringify({ vals, facts3, bad60: bad60.slice(0, 3) }));
  // formát reference (autor 26. 11. 2026): u videa s kartou tréninku každá kapitola odznak → karta tréninku → karta výsledku,
  // rychlý přechod (karta se smrskne do kapky přesně před odznakem další kapitoly), kamera jen pomalu dotáčí
  if (/workoutCard\(t, |mistakeCard\(t, /.test(src)) ok(`[tips/${f}] formát reference: 3 karty tréninku a výsledku, přechod kapkou před odznakem, pomalá kamera`,
    (src.match(/resultCard\(t, /g) || []).length === 3 && /cardMorph\(t, T\('two:0'\) - 0\.35, y0\); cardMorph\(t, T\('three:0'\) - 0\.35, y0\);/.test(src) &&
    /out: T\('two:0'\) - 0\.35/.test(src) && /out: T\('three:0'\) - 0\.35/.test(src) && spec.style.orbitDur >= 2 && /function cardMorph/.test(fs.readFileSync(path.join(KIT, "series/ride.js"), "utf8")));
  ok(`[tips/${f}] výměna helmy naráz: hlava nikdy holá, silniční a časovkářská nikdy současně`, bare.length === 0 && hs[0][0] === 1 && hs[200][1] === 1, JSON.stringify(bare.slice(0, 3)));
}
// šablona, oddíl 16 (video „3 tipy“): vzor existuje a recept používá stejné pomůcky a nastavení jako vzor
{ const sab = fs.readFileSync(path.join(KIT, "SABLONA.md"), "utf8"), r16 = sab.slice(sab.indexOf("## 16. Video „3 tipy“")), vz = fs.readFileSync(path.join(KIT, "series/tips/01-time-trial.js"), "utf8");
  ok("šablona, oddíl 16: recept na „3 tipy“ sedí se vzorem", sab.includes("## 16. Video „3 tipy“") && /oddíl 16/.test(sab.slice(0, sab.indexOf("## 1."))) &&
    ["helmSwap(t, ", "orbit: [0, 0.35, -0.2, 1.2, 0]", "tips: { at: [T('one:0'), T('two:0'), T('three:0')], end: T('cta:0') }", "ghost: { pose: 1, shrug: 0 }", "pre: { suit: '#EDECE8', suit2: '#16171A', sleeve: 0.44, loose: 1 }"].every(k => r16.includes(k) && vz.includes(k))); }
// varianty háčku (trial reels, autor 28. 11. 2026): každá má 2 titulky, nejvýš 8 slov, čísla slovy, text háčku na obrazovce
// se bere z titulků; nástroje variant.sh a zoom.sh jsou na místě
for (const f of ["study/01-norwegian-4x4.js", "tips/03-aero-mistakes.js"]) {
  const spec = require(path.join(KIT, "series", f)), src = fs.readFileSync(path.join(KIT, "series", f), "utf8"), vs = Object.entries(spec.variants || {});
  ok(`[${f}] varianty háčku: aspoň 2, stejně titulků jako háček, nejvýš 8 slov, čísla slovy, text háčku z titulků`, vs.length >= 2 && vs.every(([, v]) => v.chunks.length === spec.lines.hook.chunks.length && v.say.split(/\s+/).length <= 8 && !/\d/.test(v.say)) &&
    /t: L\.hook\.chunks\[\d\]\.text/.test(src) && ["series/variant.sh", "series/zoom.sh", "tools/variant_timeline.py"].every(x => fs.existsSync(path.join(KIT, x))), vs.map(v => v[0]).join(", "));
}
// video „what if your speed DOUBLED every SECOND“ (autor 30. 11. 2026, podle MKP Bikes a druhé reference): bez hlasu (všechny věty
// silent), 11 zdvojení po 2,5 s, rychlost 30 × 2^n, watty z fyziky do 480 km/h, pak OVERLOAD, MACH a ve vesmíru 0 W; konec jako MKP
// (věta, logo, černá karta „click the link in bio“), bez obvyklého „pošli a sleduj“; tiknutí každou sekundu, třesk a vítr
{ const f = "what-if/21-doubled-speed.js", spec = require(path.join(KIT, "series", f)), src = fs.readFileSync(path.join(KIT, "series", f), "utf8"), PH = require(path.join(KIT, "series/physics.js"));
  const beats = spec.acts.map(a => a[0]).filter(id => /^s\d+$/.test(id)), L = spec.lines, vm_ = /v: \[([\d, ]+)\]/.exec(src), v = vm_ ? vm_[1].split(",").map(Number) : [];
  const wm = [...src.matchAll(/\{ w: (\d+) \}/g)].map(m => +m[1]);
  ok(`[${f}] bez hlasu, 11 zdvojení po 2,5 s, 30 × 2^n km/h, watty z fyziky, pak OVERLOAD, MACH a 0 W`, Object.values(L).every(l => l.silent > 0) && beats.length === 11 && beats.every(id => L[id].silent === 2.5) &&
    v.length === 12 && v.every((x, i) => x === 30 * 2 ** i) && wm.length === 5 && wm.every((w, i) => Math.abs(w - PH.watts(v[i])) < 1) && /\{ glitch: true \}/.test(src) && /mach: '1\.6'/.test(src) && /zero: true/.test(src),
    `v ${v.join(",")}; watty ${wm.join(",")}`);
  ok(`[${f}] začátek „what if your speed / DOUBLED / every SECOND“, konec jako MKP s logem a černou kartou, bez „pošli a sleduj“`,
    /\['what if your speed', 'ink'\]/.test(src) && /\['DOUBLED', 'pu'\]/.test(src) && /\['every ', 'ink'\], \['SECOND', 'pu'\]/.test(src) && spec.acts.slice(-2).map(a => a[0]).join() === "cta,end" &&
    /ctaMKP\(t, /.test(src) && /endCardBio\(t, /.test(src) && !/ctaCards/.test(src) && /small: "we can't double your speed every second", big: \['but we can make', 'you more aero'\]/.test(src));
  ok(`[${f}] zvuk: tiknutí při každém zdvojení, průjezdy, nadzvukový třesk, vítr sílí a ve vesmíru utichne`, beats.every(id => spec.sfx.some(e => e.at === id + ":0" && e.kind === "tick")) &&
    spec.sfx.some(e => e.kind === "boom") && spec.sfx.filter(e => e.kind === "pass").length >= 6 && spec.wind.some(w => w.at === "s10" && w.lvl < 0.1 && w.drone > 0) && spec.wind.some(w => w.lvl >= 1)); }
{ const rs = fs.readFileSync(path.join(KIT, "series/ride.js"), "utf8"), konec = (rs.match(/\/\/ ---------- KONEC VIDEA[\s\S]*?\/\/ ---------- \/KONEC VIDEA ----------/) || [""])[0];
  const boot = fs.readFileSync(path.join(KIT, "engine/three-boot.mjs"), "utf8"), r3 = fs.readFileSync(path.join(KIT, "engine/rider3d.mjs"), "utf8"), w3 = fs.readFileSync(path.join(KIT, "engine/worlds3d.mjs"), "utf8");
  ok("svět videa doubled speed: worlds3d.mjs v motoru, obloha jde měnit, rozmazání jen pozadí, logo jen v části KONEC VIDEA, žádná náhoda",
    /import \{ makeWorlds \} from '\.\/worlds3d\.mjs'/.test(boot) && /makeWorlds, LOOKS/.test(boot) && /scene\.background = layer === 2 \? self\.sky : null/.test(r3) && /R3\.worlds = K\.makeWorlds\(st/.test(rs) &&
    /st\.render\(2\); putBg\(\); if \(between\) between\(\); st\.render\(0\); put\(\);/.test(rs) && /function wattifLogo/.test(konec) && /function ctaMKP/.test(konec) && /function endCardBio/.test(konec) && !/Math\.random/.test(w3)); }
// zkrácená verze „THIS is why you can't hold 40 km/h“ (autor 30. 11. 2026: přestřih působil jako skok, moc „bump“ efektů, grafy
// uspěchané, ať se mění místo): stejné věty jako dlouhá verze (hlas se jen převezme), úvod „Thiis“, rada do 20 s, každá část jinde,
// plynulý průlet kamery s rozmazáním na hranici částí, bez rychlých přiblížení a záblesků, klidné animace (style.calm)
{ const f = "study/03-why-forty-short.js", spec = require(path.join(KIT, "series", f)), src = fs.readFileSync(path.join(KIT, "series", f), "utf8"), long = require(path.join(KIT, "series/study/02-why-forty.js"));
  const same = Object.keys(spec.lines).every(k => k === "hook" ? spec.lines.hook.say === long.variants.thiis.say : spec.lines[k].say === long.lines[k].say);
  const places = (/const PLACE = (\{[^\n]*\})/.exec(src) || [])[1] || "", envs = new Set((places.match(/\['[a-z', ]+\]/g) || []).map(x => x.replace(/[\[\]' ]/g, "").split(",")[0]));
  ok(`[${f}] stejné věty jako dlouhá verze (úvod Thiis), rada do 20 s, každá část jinde, plynulý průlet místo skoku`, same && spec.acts.map(a => a[0]).join() === "hook,air,fold,trick,outro,cta" &&
    envs.size >= 4 && /const TRANS = 'orbit'/.test(src) && spec.style.camera === "orbit" && spec.style.orbit.length === spec.acts.length && /bgBlur = \{ dx: blur \}/.test(src), [...envs].join(","));
  ok(`[${f}] klidný obraz: bez rychlých přiblížení, záblesků a šustnutí u nich, pomalejší animace bez odskoku`, !spec.style.punch && spec.style.push <= 1.03 && spec.style.calm >= 1.4 &&
    !/flashFX/.test(src) && !spec.sfx.some(e => e.kind === "flash") && spec.sfx.filter(e => e.kind === "swoosh").length <= 4); }
{ const eng = fs.readFileSync(path.join(KIT, "engine/engine.js"), "utf8"), rs = fs.readFileSync(path.join(KIT, "series/ride.js"), "utf8");
  ok("klidný režim motoru (style.calm): všechny animace pomaleji, vyskočení bez překmitu, odchody skončí s koncem aktu; bez calm beze změny",
    /const calmK = \(\) => \(typeof STYLE !== 'undefined' && STYLE\.calm\) \|\| 1;/.test(eng) && /e\(clamp\(\(t - s\) \/ \(d \* calmK\(\)\)\)\)/.test(eng) && /calm \? E\.quint : E\.back/.test(eng) &&
    /ex = tw\(t, a\.end - 0\.36 \* calmK\(\), 0\.36\)/.test(eng) && /ex = tw\(t, a\.end - 0\.36 \* calmK\(\), 0\.36\)/.test(rs) && /const sc = 1 \+ bb\.dx \/ Wv/.test(rs)); }
// varianty úvodu VO2 max (autor 29. 11. 2026 po rozboru /post-mortem): číslo hned v první větě, nejvýš tak dlouhé jako základ
// (akt úvodu zůstává 5,3 s, háček musí doznít v něm), čísla slovy, každá varianta i základ má v obraze vlastní nápis (HOOK)
{ const f = "tips/02-vo2max.js", spec = require(path.join(KIT, "series", f)), src = fs.readFileSync(path.join(KIT, "series", f), "utf8"), vs = Object.entries(spec.variants || {});
  const first = l => { const c = l.chunks[0]; return Array.isArray(c) ? c[0] : c; }, nw = s => s.split(/\s+/).length, bw = nw(spec.lines.hook.say);
  ok(`[${f}] varianty úvodu: aspoň 2, číslo v první větě, nejvýš tolik slov jako základ, čísla slovy, nápis v obraze pro každou`, vs.length >= 2 &&
    vs.every(([, v]) => !/\d/.test(v.say) && /^(Plus|Just|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)\b/.test(v.say) && nw(v.say) <= bw && src.includes(`'${first(v)}': [`)) &&
    src.includes(`'${first(spec.lines.hook)}': [`) && /items: HOOK\[L\.hook\.chunks\[0\]\.text\]/.test(src) &&
    // zvuky na úvod (hook:N) musí mít svou část titulků i ve variantě (29. 11.: „result“ se 3 částmi spadl na hook:3)
    spec.sfx.filter(e => /^hook:\d/.test(e.at)).every(e => vs.every(([, v]) => v.chunks.length > +/^hook:(\d+)/.exec(e.at)[1])), vs.map(([k, v]) => `${k} ${nw(v.say)} slov`).join(", ") + ` (základ ${bw})`); }
{ const sab = fs.readFileSync(path.join(KIT, "SABLONA.md"), "utf8"), i = sab.indexOf("## 18. Lekce z výsledků");
  ok("šablona, oddíl 18: lekce z výsledků (karta k uložení, číslo v první větě, otázka na konci), označené jako odhad", i > 0 &&
    ["Trénink jako kartička k uložení", "Číslo v první větě", "otázka pro komentáře", "zatím odhad"].every(k => sab.slice(i).includes(k))); }
// skilly pro Instagram (ig-audit z instagram-agent-skill, post-mortem z AttentionOS, MIT, prověřené SkillSpectorem a schválené
// autorem 29. 11. 2026): jen návody s licencí, post-mortem nečeká nástroje AttentionOS, odkazy do repozitáře existují
{ const SK = path.join(__dirname, "..", ".claude", "skills"), bad = [];
  for (const n of ["ig-audit", "post-mortem"]) {
    const d = path.join(SK, n), md = fs.existsSync(path.join(d, "SKILL.md")) ? fs.readFileSync(path.join(d, "SKILL.md"), "utf8") : "";
    if (!new RegExp("^---\\s*\\nname: " + n + "\\s*\\ndescription: ").test(md)) bad.push(n + ": frontmatter");
    if (!/MIT License/.test(fs.existsSync(path.join(d, "LICENSE")) ? fs.readFileSync(path.join(d, "LICENSE"), "utf8") : "")) bad.push(n + ": LICENSE");
    if (fs.readdirSync(d).some(f => f !== "SKILL.md" && f !== "LICENSE")) bad.push(n + ": navíc soubory");
    if (/learn_get_|learn_save_|brand\/lessons/.test(md)) bad.push(n + ": nástroje AttentionOS");
    if (!/video-kit\/series\//.test(md) || !/SABLONA\.md/.test(md)) bad.push(n + ": odkaz na popisy videí");
  }
  const no = fs.existsSync(path.join(SK, "INSTAGRAM-SKILLS-NOTICE.md")) ? fs.readFileSync(path.join(SK, "INSTAGRAM-SKILLS-NOTICE.md"), "utf8") : "";
  if (!/d03c56b/.test(no) || !/2ebb861/.test(no) || !/SkillSpector/.test(no)) bad.push("NOTICE: zdroj, commit nebo prověrka");
  if (["last30days", "9arm"].some(n => fs.existsSync(path.join(SK, n)))) bad.push("nainstalováno něco neschváleného");
  ok("skilly pro Instagram: ig-audit a post-mortem jen jako návody s licencí MIT, upravené na naše videa", bad.length === 0, bad.join("; ")); }
// skilly pro ComfyUI (MCKRUZ/ComfyUI-Expert, MIT, prověřené SkillSpectorem a schválené autorem 28. 11. 2026): 12 skillů
// comfyui-*, každý se SKILL.md (name, description), licencí a podklady, na které odkazuje; bez skriptů; profil hardwaru = RTX 3060
{ const SK = path.join(__dirname, "..", ".claude", "skills"), names = fs.readdirSync(SK).filter(n => n.startsWith("comfyui-")), gaps = ["references/keyframe-generation.md", "references/validation.md"];
  const bad = [];
  for (const n of names) {
    const d = path.join(SK, n), md = fs.readFileSync(path.join(d, "SKILL.md"), "utf8");
    if (!new RegExp("^---[\\s\\S]*?name: " + n + "[\\s\\S]*?description: [\\s\\S]*?---").test(md)) bad.push(n + ": frontmatter");
    if (!fs.existsSync(path.join(d, "LICENSE"))) bad.push(n + ": LICENSE");
    for (const r of new Set(md.match(/(references|foundation)\/[A-Za-z_-]+\.(md|yaml|json)/g) || [])) if (!fs.existsSync(path.join(d, r)) && !gaps.includes(r)) bad.push(n + ": chybí " + r);
    const walk = x => fs.readdirSync(x, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(x, e.name)) : [path.join(x, e.name)]);
    for (const f of walk(d)) if (/\.(sh|ps1|py|bat|exe|wav|mp3|mp4)$/i.test(f) || /[\\/]eval[\\/]/.test(f)) bad.push(n + ": nepatří sem " + path.relative(d, f));
  }
  const hw = fs.readFileSync(path.join(SK, "comfyui-troubleshooter/foundation/hardware-profile.md"), "utf8");
  ok("skilly ComfyUI: 12 skillů s licencí a podklady, bez skriptů, profil hardwaru RTX 3060 12 GB, poznámka o původu", names.length === 12 && bad.length === 0 && /\*\*GPU\*\*: NVIDIA GeForce RTX 3060, \*\*12 GB VRAM\*\*/.test(hw) && /\*\*RAM\*\*: 32 GB/.test(hw) && fs.existsSync(path.join(SK, "COMFYUI-EXPERT-NOTICE.md")), bad.join("; ") || names.length); }
// náhled aplikace z ComfyUI (autor 29. 11. 2026): 3 svislé workflowy Wan 2.2 5B (stejné modely jako ověřený test autora),
// délka 4n+1 snímků, dohromady se dvěma prolnutími asi 7 s; queue.py je pošle do ComfyUI a počká; assemble.sh složí 1080×1920 s logem
{ const A = path.join(KIT, "comfy/app-preview"), ws = ["shot1", "shot2", "shot3"].map(n => JSON.parse(fs.readFileSync(path.join(A, n + ".json"), "utf8")));
  const lens = ws.map(w => w["55"].inputs.length), tot = lens.reduce((q, l) => q + l / 24, 0) - 2 * 0.3;
  ok("náhled aplikace: 3 svislé workflowy 704×1280, délka 4n+1, různé seedy, modely Wan 2.2 5B, dohromady 6,5 až 8 s",
    ws.every(w => w["55"].inputs.width === 704 && w["55"].inputs.height === 1280 && (w["55"].inputs.length - 1) % 4 === 0 && w["37"].inputs.unet_name === "wan2.2_ti2v_5B_fp16.safetensors" && /^wattif\//.test(w["58"].inputs.filename_prefix)) &&
    new Set(ws.map(w => w["3"].inputs.seed)).size === 3 && tot >= 6.5 && tot <= 8, tot.toFixed(2) + " s");
  const { spawnSync } = require("child_process");
  const q = spawnSync("python3", [path.join(__dirname, "comfy-queue-mock.py"), path.join(A, "queue.py")], { encoding: "utf8", timeout: 90000 });
  ok("náhled aplikace: queue.py pošle 3 workflowy do ComfyUI a dočká se výsledků", q.status === 0, (q.stdout + q.stderr).trim().split("\n").pop());
  const T = fs.mkdtempSync(path.join(require("os").tmpdir(), "prev-")), clips = [1, 2, 3].map(i => path.join(T, i + ".mp4"));
  clips.forEach((c, i) => spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=size=704x1280:rate=24:duration=2.375`, "-vf", `hue=h=${i * 90}`, "-pix_fmt", "yuv420p", c]));
  const out = path.join(T, "out.mp4"), r = spawnSync("bash", [path.join(A, "assemble.sh"), ...clips, out], { encoding: "utf8", timeout: 180000 });
  const pr = r.status === 0 ? spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height", "-show_entries", "format=duration", "-of", "csv=p=0", out], { encoding: "utf8" }).stdout : "";
  ok("náhled aplikace: assemble.sh složí 3 klipy do 1080×1920 s logem a zvukem (asi 6,5 s)", /h264,1080,1920/.test(pr) && /aac/.test(pr) && Math.abs(parseFloat(pr.trim().split("\n").pop()) - 6.525) < 0.2, (r.stderr || pr).trim().slice(-200));
  fs.rmSync(T, { recursive: true, force: true }); }
// video „proč neudržíš 40“ (autor 29. 11. 2026): háček „This“ silný (punch, výraznější hlas), zoomy na klíčová slova a efekty míří
// na existující titulky, jen známé zvuky, klávesnice u titulků, záblesk na každém přechodu, nový prvek nejvýš každých ~2 s
{ const f = "study/02-why-forty.js", spec = require(path.join(KIT, "series", f)), src = fs.readFileSync(path.join(KIT, "series", f), "utf8");
  const refOk = r => { const m = /^([A-Za-z0-9_]+)(?::(\d+))?(\$)?([+-]\d*\.?\d+)?$/.exec(r); return !!m && !!spec.lines[m[1]] && (m[2] == null || !!spec.lines[m[1]].chunks[+m[2]]); };
  const kinds = ["pop", "ding", "click", "impact", "shimmer", "riser", "bass", "metal", "flash", "type", "mouth", "swoosh", "bell"];
  const h = spec.lines.hook, ev = spec.style.punch.length + spec.sfx.length, dur = Object.values(spec.lines).reduce((q, l) => q + l.say.split(/\s+/).length, 0) / 2.8;
  ok(`[${f}] háček „This“ silný, zoomy a zvuky na existující titulky, záblesk na přechodech, pořád se něco děje`,
    /^This /.test(h.say) && h.punch >= 6 && h.voice && h.voice.stability <= 0.3 && h.voice.style >= 0.7 && spec.sfx.some(e => e.at === "hook:0" && e.kind === "bass") &&
    spec.style.punch.every(refOk) && spec.sfx.every(e => refOk(e.at) && kinds.includes(e.kind)) && spec.typing === true && spec.style.push > 1 &&
    /flashFX\(t, ACT\[id\]\.start/.test(src) && dur / ev < 2, `${ev} událostí na asi ${dur.toFixed(0)} s`);
  // render 29. 11. hlásil přetečení: karta s křivkou a nadpis na konci přesáhly obraz při největším zoomu (1,2 × push × punch 1,07)
  const rs = fs.readFileSync(path.join(KIT, "series/ride.js"), "utf8"), cx = /function cubeCard[\s\S]*?const X0 = (\d+), X1 = (\d+)/.exec(rs), zm = 1.2 * spec.style.push * 1.07;
  const ot = { tsize: +((/title: 'Before you push harder', tsize: (\d+)/.exec(src) || [])[1] || 0) };
  ok(`[${f}] karta s křivkou i nadpis na konci se vejdou do obrazu i při největším zoomu`, !!cx && 540 - (540 - +cx[1]) * zm >= 10 && 540 + (+cx[2] - 540) * zm <= 1070 &&
    !/txt\('WATTS', PX0 - /.test(rs) && ot.tsize && ot.tsize <= 52, cx ? `X0 ${cx[1]}, X1 ${cx[2]}, zoom ${zm.toFixed(2)}` : "cubeCard nenalezena");
  // autor 29. 11.: „This“ má být delší a výraznější → varianta „Thiis“ (hlas), na obrazovce i v titulcích dál „This“
  const th = (spec.variants || {}).thiis;
  ok(`[${f}] varianta „Thiis“: delší první slovo jen v hlase, titulky stejné jako háček, zbytek věty beze změny`, !!th && /^Thiis /.test(th.say) &&
    th.say.replace(/^Thiis /, "This ") === h.say && JSON.stringify(th.chunks) === JSON.stringify(h.chunks) && /L\.hook\.chunks\.map\(c => c\.text\)/.test(src));
  ok("oprava hotového videa: fix.sh přerenderuje jen vybrané akty a kontroluje napojení", fs.existsSync(path.join(KIT, "series/fix.sh")) &&
    /fix_ranges\.py/.test(fs.readFileSync(path.join(KIT, "series/fix.sh"), "utf8")) && /NAPOJENÍ/.test(fs.readFileSync(path.join(KIT, "series/fix.sh"), "utf8"))); }
{ const { spawnSync } = require("child_process"), r = spawnSync("python3", [path.join(__dirname, "fix-ranges.py"), path.join(KIT, "tools/fix_ranges.py")], { encoding: "utf8" });
  ok("oprava hotového videa: rozsahy snímků s rezervou 1 s, spojené, neznámý akt odmítnut", r.status === 0, (r.stdout + r.stderr).trim()); }
// oprava 30. 11. 2026: komentář vložený doprostřed jednořádkové funkce zakomentoval její zbytek a motor se nenačetl (náhled spadl);
// motor a skripty prohlížeče musí jít přeložit
{ const bad = ["engine/engine.js", "engine/render.js", "series/ride.js", "series/blocks.js"].filter(f => { try { new vm.Script(fs.readFileSync(path.join(KIT, f), "utf8"), { filename: f }); return false; } catch (e) { return true; } });
  ok("motor a skripty sady jdou přeložit (žádná syntaktická chyba)", bad.length === 0, bad.join(", ")); }
ok("motor a nástroje sady jsou na místě", ["engine/engine.js", "engine/render.js", "engine/index.html", "engine/vendor/gsap.min.js", "engine/vendor/LICENSE-gsap.txt",
  "engine/vendor/three.module.js", "engine/vendor/three.core.js", "engine/vendor/LICENSE-three.txt", "engine/vendor/MarchingCubes.js", "engine/vendor/RoomEnvironment.js", "engine/rider3d.mjs", "engine/three-boot.mjs",
  "engine/models/cyclist.json", "engine/models/cyclist.bin", "engine/models/LICENSE-makehuman-CC0.md", "tools/makehuman-cyclist.py", "tools/kokoro-page.js", "series/ride.js", "tools/tts.py", "tools/align.py", "tools/timeline.py",
  "tools/audio.py", "tools/sheet.py", "tools/physics.py", "sim/lbm.py", "sim/potential.py", "sim/mkmask.js", "build.sh", "SABLONA.md"].every(f => fs.existsSync(path.join(KIT, f))));
// náš hlas: bez trvalého profilu prohlížeče (jeho mezipaměť hlásila chybu „match on Cache“ a hlas se zasekl), zvuk přes bypassCSP
{ const kp = fs.readFileSync(path.join(KIT, "tools/kokoro-page.js"), "utf8");
  ok("náš hlas ve výrobě: prohlížeč bez trvalého profilu a bez podstrkování modelu, CSP stránky se nemění", !/launchPersistentContext|\.route\(/.test(kp) && /bypassCSP: true/.test(kp)); }
ok("stránka motoru načítá 3D jezdce jako modul ze souboru", /<script type="module" src="three-boot\.mjs"><\/script>/.test(fs.readFileSync(path.join(KIT, "engine/index.html"), "utf8")));
ok("stránka motoru nemá skript přímo v HTML", !/<script(?![^>]*\bsrc=)[^>]*>/i.test(fs.readFileSync(path.join(KIT, "engine/index.html"), "utf8")));

// ořez ticha a cvaknutí v hlasu (tools/tts.py). Potřebuje python s numpy (pracovní prostředí sady), jinak se přeskočí.
{
  const { spawnSync } = require("child_process");
  const py = [path.join(KIT, "work/env/bin/python"), "python3"].find(p => spawnSync(p, ["-c", "import numpy"]).status === 0);
  if (py) {
    const r = spawnSync(py, [path.join(__dirname, "tts-trim.py"), path.join(KIT, "tools/tts.py")], { encoding: "utf8" });
    ok("hlas: ořez odstraní ticho i osamocené cvaknutí na konci věty, slova nechá", r.status === 0, (r.stdout + r.stderr).trim());
    const g = spawnSync(py, [path.join(__dirname, "audio-gain.py"), path.join(KIT, "tools/audio.py")], { encoding: "utf8" });
    ok("zvuk: gain u věty zesílí úvod aspoň o 3 dB, špičky nepřerostou ostatní věty, ty zůstanou stejně hlasité", g.status === 0, (g.stdout + g.stderr).trim());
    const pu = spawnSync(py, [path.join(__dirname, "audio-punch.py"), path.join(KIT, "tools/audio.py")], { encoding: "utf8" });
    ok("zvuk: punch zesílí jen první slovo, nové zvuky (bass, metal, flash, mouth, swoosh, bell) a klávesnice u titulků zazní ve svůj čas", pu.status === 0, (pu.stdout + pu.stderr).trim());
    const vt = spawnSync(py, [path.join(__dirname, "variant-timeline.py"), path.join(KIT, "tools/variant_timeline.py")], { encoding: "utf8" });
    ok("varianty pro trial reels: háček se vejde, další věta se posune jen do volného místa, zrychlení nejvýš 1,15×", vt.status === 0, (vt.stdout + vt.stderr).trim());
    const rc = spawnSync(py, [path.join(__dirname, "recut.py"), path.join(KIT, "tools/recut.py")], { encoding: "utf8", timeout: 120000 });
    ok("přestřih hotového videa podle aktů: pořadí, délka na snímek, navazující akty jedním úsekem, neznámý akt odmítnut", rc.status === 0, (rc.stdout + rc.stderr).trim());
    const sv = spawnSync(py, [path.join(__dirname, "silent-video.py"), path.join(KIT, "tools")], { encoding: "utf8" });
    ok("video bez hlasu: ticho dané délky bez znaků ElevenLabs, akty přesně za sebou, časy titulků zadané číslem", sv.status === 0, (sv.stdout + sv.stderr).trim());
    const as = spawnSync(py, [path.join(__dirname, "audio-silent.py"), path.join(KIT, "tools/audio.py")], { encoding: "utf8" });
    ok("zvuk bez hlasu: tick, nadzvukový třesk a průjezd ve svůj čas, vítr s rychlostí sílí, celkem asi −19 dB bez ořezu", as.status === 0, (as.stdout + as.stderr).trim());
    const fx = spawnSync(py, [path.join(__dirname, "audio-sfx.py"), path.join(KIT, "tools/audio.py")], { encoding: "utf8" });
    ok("zvuk: efekty zazní ve svůj čas, rytmus vyplní ticho, ale zůstane aspoň 10 dB pod hlasem a nic se neořízne", fx.status === 0, (fx.stdout + fx.stderr).trim());
  } else console.log("- test ořezu hlasu přeskočen (chybí python s numpy, spusť bash video-kit/build.sh setup)");
}

console.log("");
console.log("Sada na videa – úspěšných: " + passed + ", neúspěšných: " + failed);
process.exit(failed ? 1 : 0);
