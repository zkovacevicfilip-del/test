'use strict';
// Jeden soubor se zadáním („promptem“) každého videa z video-kit pro novou konverzaci s Claudem (autor 4. 12. 2026):
// Claude si k nim stáhne čísla z Instagramu (konektor Metricool), spáruje je s videi a posoudí, co funguje a co ne.
//   node video-kit/tools/prompty.js [výstup.md] [--out <složka s hotovými mp4>]
// Bez --out se bere video-kit/work/out (necommituje se); když chybí, délky a data renderu v souboru nebudou.
// Videa s mp4 jsou v hlavní části, zadání bez mp4 (nikdy nevyrenderovaná, tedy nejspíš ne na profilu) jen v příloze.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const KIT = path.join(__dirname, '..');

// čísla, která autor poslal ze statistik Instagramu (screenshoty; zveřejněná už v docs/idealni-zakaznik.md, oddíl 8)
const KNOWN = {
  'tips-vo2max': 'Stav 29. 11. 2026 (screenshoty autora): 35 059 zhlédnutí (asi 25× nad normálem účtu), míra přeskočení 40,8 %, ' +
    'polovina lidí odešla během 5s úvodu, dokoukáno v průměru 49 % délky, uložení 4,2 %, sdílení 1,8 %, 0 komentářů, 300 nových sledujících. Nejúspěšnější reel účtu.',
  'study-why-forty': 'Stav 30. 11. 2026, zveřejněno jako zkušební reel (trial) ve verzi „Thiis“ (screenshoty autora): 2 521 zhlédnutí, ' +
    'první 3 s vydrželo 68 % (nejlepší úvod účtu), dokoukáno v průměru 29 % délky (nejdelší průměrná doba sledování účtu), uložení 0,5 %, sdílení 0,1 %, 3 noví sledující.',
  'study-why-forty-short': 'Zveřejněno 30. 11. 2026 jako zkušební reel (trial), čísla zatím nemáme.'
};
const SERIES = { 'what-if': 'What if (otázka „What if…?“ a výpočet)', tips: 'Tipy (3 tipy, „number 3 is the most important“)',
  study: 'Studie a vysvětlení', ride: 'Jízda (realistický 3D jezdec, srovnání)', examples: 'První videa (16. 11. 2026, 2D grafika)' };

const chunkText = c => Array.isArray(c) ? String(c[0]) : String(c);
// komentář na začátku souboru (popis videa vlastními slovy), bez 'use strict'
function headComment(src) {
  const out = [];
  for (const l of src.split('\n')) {
    if (/^'use strict'/.test(l)) continue;
    if (!/^\s*\/\//.test(l)) break;
    out.push(l.replace(/^\s*\/\/\s?/, ''));
  }
  return out.join(' ').replace(/^SCÉNY krátkého videa /, '').replace(/\s+/g, ' ').trim();
}
// texty na obrazovce (nadpisy, karty, popisky) z kódu scén
function screenTexts(src, spoken) {
  const seen = new Set(), out = [];
  const re = /\b(t|title|label|sub|big|head|show|name|src|tag)\s*:\s*(['"])((?:\\.|(?!\2).){2,90})\2/g;
  const calls = /\b(?:chipPop|tag)\([^'"]*(['"])((?:\\.|(?!\1).){3,60})\1/g;
  let m;
  while ((m = re.exec(src))) add(m[3]);
  while ((m = calls.exec(src))) add(m[2]);
  function add(s) {
    s = s.replace(/\\'/g, "'").replace(/\\"/g, '"').trim();
    if (!/[A-Za-z0-9]/.test(s) || /^[a-z]+$/.test(s) && s.length < 9 || /^(pu|ink|muted|base|purple|country)$/.test(s)) return;
    if (/^[a-z]+:\d/.test(s) || /\.(js|mjs|mp4|png)$/.test(s) || /^[a-z0-9]+(-[a-z0-9]+)+$/.test(s)) return;   // časové značky, soubory a názvy videí nejsou text
    if (spoken.has(s.toLowerCase()) || seen.has(s)) return;
    seen.add(s); out.push(s);
  }
  return out;
}
function probe(file) {
  try {
    const d = cp.execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();
    return +(+d).toFixed(1);
  } catch (e) { return null; }
}
const day = f => fs.statSync(f).mtime.toISOString().slice(0, 10);
// poslední změna zadání v gitu (když je novější než render, text ve videu se může lišit)
function changed(rel) {
  try { return cp.execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], { cwd: path.join(KIT, '..'), encoding: 'utf8' }).trim() || null; } catch (e) { return null; }
}

function collect(outDir) {
  const vids = [];
  const mp4s = outDir && fs.existsSync(outDir) ? fs.readdirSync(outDir).filter(f => f.endsWith('.mp4')) : [];
  const add = (v) => {
    const main = path.join(outDir || '', v.title + '.mp4');
    v.mp4 = mp4s.includes(v.title + '.mp4') ? { dur: probe(main), day: day(main) } : null;
    vids.push(v);
  };
  for (const ser of ['what-if', 'tips', 'study', 'ride']) {
    const dir = path.join(KIT, 'series', ser);
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) {
      const file = path.join(dir, f), src = fs.readFileSync(file, 'utf8'), spec = require(file);
      add({ ser, file: 'video-kit/series/' + ser + '/' + f, title: spec.title, about: spec.about || '', head: headComment(src), src,
        acts: spec.acts.map(a => ({ id: a[0], lines: a.slice(1) })), lines: spec.lines, variants: spec.variants || {},
        style: spec.style || {}, sfx: spec.sfx || [], bed: spec.bed, silent: Object.values(spec.lines).every(l => l.silent),
        scenes: Object.values(spec.scenes || {}).map(s => s.type) });
    }
  }
  const ex = path.join(KIT, 'examples');
  for (const d of fs.readdirSync(ex).sort()) {
    const js = path.join(ex, d, 'script.json'); if (!fs.existsSync(js)) continue;
    const s = JSON.parse(fs.readFileSync(js, 'utf8')), sc = fs.readFileSync(path.join(ex, d, 'scenes.js'), 'utf8');
    const body = sc.split('// ---------- popis tohoto videa ----------')[1] || sc;
    add({ ser: 'examples', file: 'video-kit/examples/' + d, title: s.title, about: '', head: headComment(sc), src: body,
      acts: s.acts, lines: s.lines, variants: {}, style: {}, sfx: s.sfx || [], bed: s.bed, silent: false, scenes: [] });
  }
  // další verze téhož videa (varianty úvodu, přestřihy, zvuk bez rytmu): <název>-<přípona>.mp4, pokud to není jiné video
  const titles = new Set(vids.map(v => v.title));
  for (const v of vids) v.more = mp4s.filter(f => f.startsWith(v.title + '-') && !titles.has(f.slice(0, -4))).map(f => f.slice(v.title.length + 1, -4));
  return vids;
}

function styleLine(v) {
  const s = v.style, bits = [];
  if (s.look) bits.push('vzhled ' + s.look);
  if (s.ui) bits.push('nápisy ' + s.ui);
  if (s.camera) bits.push('kamera ' + s.camera);
  if (s.calm) bits.push('klidné animace (calm ' + s.calm + ')');
  if (s.words) bits.push('titulky po slovech');
  if (v.silent) bits.push('BEZ HLASU, jen zvuky a text');
  else bits.push('hlas Liam (ElevenLabs, anglicky)');
  if (v.bed) bits.push('jemný rytmus pod hlasem');
  if (v.sfx.length) bits.push(v.sfx.length + ' zvukových efektů (' + [...new Set(v.sfx.map(x => x.kind))].join(', ') + ')');
  const types = [...new Set(v.scenes.filter(Boolean))];
  if (types.length) bits.push('typy scén: ' + types.join(', '));
  return bits.join('; ');
}
function lineText(L) {
  return L.chunks ? L.chunks.map(chunkText).join(' ') : L.say;
}

function render(vids) {
  const done = vids.filter(v => v.mp4), todo = vids.filter(v => !v.mp4);
  const o = [];
  o.push('# Videa wattIF: zadání ke každému reelu (pro rozbor s daty z Instagramu)', '');
  o.push('Vygenerováno ' + new Date().toISOString().slice(0, 10) + ' skriptem `video-kit/tools/prompty.js` z repozitáře zkovacevicfilip-del/test. ' +
    'Instagram účet: **_wattif** (aplikace wattIF: aero pozice na časovkářském kole). Videa jsou anglicky, autor píše česky.', '');
  o.push('## Pokyny pro Clauda', '');
  o.push('1. **Stáhni čísla z Metricoolu** (konektor Metricool, síť instagram, konektor reels) za období od 2026-11-16 do dneška: datum a čas, text popisku, odkaz, ' +
    'délka videa, zhlédnutí (views), dosah (reach), míra přeskočení (reelsSkipRate), retence (retention), průměrná doba sledování (averageWatchTime), ' +
    'uložení, sdílení, komentáře, lajky, reposty. Nepoužívej pole označená „Deprecated“. Když Metricool vrátí prázdno, data se teprve synchronizují: ' +
    'požádej autora o screenshoty statistik a nic si nedomýšlej.');
  o.push('2. **Spáruj reely s videi níže** podle délky (±0,5 s), data (reel vyšel po datu renderu) a textu (první věta videa bývá i v popisku). ' +
    'Každé video má i „další verze“ (jiný úvod pro zkušební reely, přestřihy), ty mají jinou délku. Co nejde spárovat jistě, označ a zeptej se autora.');
  o.push('3. **Posuď, co funguje a co ne**, vždy s čísly: série (what-if, tipy, studie, jízda), typ úvodu (otázka, číslo v první větě, „THIS is why“), ' +
    'délka, hlas nebo jen zvuky, typ grafiky (karty s tréninkem, grafy, srovnání), téma (aero proti tréninku), výzva na konci. ' +
    'U každého závěru se ptej „proč?“, dokud nedojdeš k příčině, kterou jde ověřit dalším videem.');
  o.push('4. **Buď kritický a poctivý:** závěr z méně než 5 reelů je odhad, ne zjištění. Zkušební reely (trial) dostávají jiné publikum (neukazují se sledujícím), ' +
    'srovnávej je zvlášť. Netvrď nic, co v datech není.');
  o.push('5. **Na konci navrhni 3 další videa** (téma, první věta, délka, formát), každé s tím, které zjištění z dat ověřuje.', '');
  o.push('**Co víme z dřívějška** (pravidla z rozborů, zatím odhady, video-kit/SABLONA.md oddíl 18): trénink jako kartička k uložení (konkrétní čísla na obrazovce) se ukládá; ' +
    'číslo patří do první věty a úvod má být co nejkratší; na konec patří otázka pro komentáře. Ukládá se hotový recept, ne vysvětlení. ' +
    'Cílový zákazník: časovkáři a triatlonisti, 30–55 let, kupují vybavení, ale pozici neměří (docs/idealni-zakaznik.md).', '');
  o.push('**Přehled:** ' + done.length + ' vyrenderovaných videí (kandidáti na reely na profilu), ' + todo.length + ' zadání bez renderu v příloze.', '');
  for (const ser of ['tips', 'study', 'ride', 'what-if', 'examples']) {
    const list = done.filter(v => v.ser === ser); if (!list.length) continue;
    o.push('## ' + SERIES[ser], '');
    for (const v of list) {
      const spoken = new Set();
      o.push('### ' + v.title, '');
      o.push('- **Soubor:** `' + v.title + '.mp4`, délka ' + (v.mp4.dur != null ? String(v.mp4.dur).replace('.', ',') + ' s' : 'neznámá') +
        ', vyrenderováno ' + v.mp4.day + '; zadání `' + v.file + '`');
      const ch = changed(v.file);
      if (ch && ch > v.mp4.day) o.push('- **Pozor:** zadání se po renderu upravovalo (' + ch + '), text ve zveřejněném videu se může mírně lišit (někdy jde jen o přidané varianty úvodu).');
      if (v.about) o.push('- **O čem:** ' + v.about);
      if (v.head) o.push('- **Záměr a reference:** ' + v.head);
      o.push('- **Forma:** ' + styleLine(v));
      if (KNOWN[v.title]) o.push('- **Známé výsledky:** ' + KNOWN[v.title]);
      o.push('- **Text videa po částech** (co zní a je vidět v titulcích):');
      for (const a of v.acts) for (const id of a.lines) {
        const L = v.lines[id]; if (!L) continue;
        const t = lineText(L); spoken.add(t.toLowerCase()); (L.chunks || []).forEach(c => spoken.add(chunkText(c).toLowerCase()));
        o.push('  - ' + a.id + (L.silent ? ' (bez hlasu, ' + L.silent + ' s)' : '') + ': ' + t);
      }
      const vk = Object.keys(v.variants);
      if (vk.length) {
        o.push('- **Varianty úvodu** (pro zkušební reely):');
        for (const k of vk) o.push('  - ' + k + ': ' + (v.variants[k].chunks ? v.variants[k].chunks.map(chunkText).join(' ') : v.variants[k].say));
      }
      const scr = screenTexts(v.src, spoken);
      if (scr.length) o.push('- **Nápisy a karty na obrazovce:** ' + scr.map(s => '„' + s + '“').join(', '));
      if (v.more.length) o.push('- **Další verze (mp4):** ' + v.more.join(', '));
      o.push('');
    }
  }
  o.push('## Příloha: zadání bez renderu (nejspíš nejsou na profilu)', '');
  for (const v of todo) {
    const h = v.lines[(v.acts[0] || { lines: [] }).lines[0]];
    o.push('- `' + v.title + '` (' + v.file + '): ' + (h ? lineText(h) : ''));
  }
  o.push('');
  return o.join('\n');
}

module.exports = { collect, render, screenTexts, headComment };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf('--out');
  const outDir = i >= 0 ? a.splice(i, 2)[1] : path.join(KIT, 'work', 'out');
  const md = render(collect(outDir));
  if (a[0]) { fs.writeFileSync(a[0], md); console.log('zapsáno ' + a[0] + ' (' + Math.round(md.length / 1024) + ' kB)'); } else process.stdout.write(md);
}
