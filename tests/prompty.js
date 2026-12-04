'use strict';
// Test souboru se zadáním všech videí pro novou konverzaci (video-kit/tools/prompty.js, autor 4. 12. 2026).
// Zkušební složka s mp4: tips-vo2max (2 s) a jeho varianta result, study-why-forty a study-why-forty-short (samostatné video,
// ne varianta). Hlídá: vyrenderovaná videa v hlavní části s délkou, textem a variantami, ostatní zadání v příloze,
// každé zadání ze series/ (kromě styl-test) a examples/ je v souboru, video bez hlasu je označené, žádný e-mail.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const P = require('../video-kit/tools/prompty.js');
const bad = [], d = fs.mkdtempSync(path.join(os.tmpdir(), 'prompty-'));
const mk = (n, s) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=64x112:r=10:d=${s}`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(d, n + '.mp4')]);
mk('tips-vo2max', 2); mk('tips-vo2max-result', 2); mk('study-why-forty', 1); mk('study-why-forty-short', 1); mk('what-if-doubled-speed', 1);
const vids = P.collect(d), md = P.render(vids);
const sec = t => { const i = md.indexOf('### ' + t + '\n'); return i < 0 ? '' : md.slice(i, md.indexOf('\n### ', i + 4) > 0 ? md.indexOf('\n### ', i + 4) : md.indexOf('\n## ', i + 4)); };
const appendix = md.slice(md.indexOf('## Příloha'));
const vo2 = sec('tips-vo2max');
if (!/délka 2 s/.test(vo2)) bad.push('VO2: chybí délka 2 s');
if (!vo2.includes('3 interval sessions that raise your VO2 max')) bad.push('VO2: chybí text úvodu');
if (!/result: \+8\.7% VO2 max in 10 weeks/.test(vo2)) bad.push('VO2: chybí varianta úvodu result');
if (!/Další verze \(mp4\):\*\* result/.test(vo2)) bad.push('VO2: chybí další verze result');
if (!/35 059 zhlédnutí/.test(vo2)) bad.push('VO2: chybí známé výsledky');
if (!/„20 S ALL OUT“/.test(vo2)) bad.push('VO2: chybí nápisy z karet');
if (/„tips-vo2max“/.test(vo2)) bad.push('VO2: název souboru mezi nápisy');
if (/Další verze \(mp4\):\*\*[^\n]*short/.test(sec('study-why-forty'))) bad.push('why-forty-short brané jako varianta why-forty');
if (!sec('study-why-forty-short')) bad.push('why-forty-short chybí v hlavní části');
if (!/BEZ HLASU/.test(sec('what-if-doubled-speed'))) bad.push('video bez hlasu není označené');
if (sec('ride-descent') || !appendix.includes('`ride-descent`')) bad.push('nevyrenderované video není jen v příloze');
for (const ser of ['what-if', 'tips', 'study', 'ride']) for (const f of fs.readdirSync(path.join(__dirname, '../video-kit/series', ser)).filter(f => f.endsWith('.js'))) {
  const t = require(path.join(__dirname, '../video-kit/series', ser, f)).title;
  if (!md.includes('`' + t + '`') && !md.includes('### ' + t + '\n')) bad.push('chybí ' + t);
}
for (const e of fs.readdirSync(path.join(__dirname, '../video-kit/examples'))) if (!md.includes(e)) bad.push('chybí ' + e);
if (/styl-\d/.test(appendix)) bad.push('stylové zkoušky v příloze');
if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(md)) bad.push('v souboru je e-mail');
if (vids.length < 40) bad.push('málo zadání: ' + vids.length);
// hlavička souboru (popis videa) bez 'use strict' a nápisy bez barev a časových značek
const h = P.headComment("'use strict';\n// SCÉNY krátkého videa „X“. A\n// B\nconst a = 1; // C");
if (h !== '„X“. A B') bad.push('hlavička: ' + h);
const s = P.screenTexts("{ t: 'Hello', c: 'pu', label: 'BIG ONE', at: 'one:2', title: 'tips-x-y', big: 'pu' }; chipPop(t, 1, 'FIX: 0 W', 3)", new Set(['hello']));
if (s.join('|') !== 'BIG ONE|FIX: 0 W') bad.push('nápisy: ' + s.join('|'));
fs.rmSync(d, { recursive: true, force: true });
console.log(bad.length ? 'Prompty videí: ' + bad.join('; ') : 'Prompty videí OK (' + vids.length + ' zadání)'); process.exit(bad.length ? 1 : 0);
