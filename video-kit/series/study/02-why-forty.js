// Video „Proč neudržíš 40 km/h“ (autor 29. 11. 2026): předělávka reference Peakfy do našeho formátu (realistický jezdec v krajině,
// naše barvy, vlastní text, čísla z modelu fyziky) se zásadami re-hookingu z reference o „moderním příběhu“: začít naplno,
// každých 6–9 s nový vrchol (kontrast, šokující číslo, otevřená smyčka „oprava tě nestojí ani watt“), pořád se něco děje –
// pomalé přiblížení v každém aktu, rychlý zoom na klíčová slova, nový štítek nebo karta zhruba každou vteřinu, záblesk na přechodech.
// Zvuky podle třetí reference (syntetizované): háček = basový úder, odhalení = kovový riser, přechod = záblesk/závěrka,
// titulky = klávesnice, vyskočení textu = „mouth pop“, zoom = velké šustnutí, výzva = zvonek. První slovo háčku „This“ hlasitěji
// a výrazněji (punch +7 dB, nižší stabilita hlasu).
const PUNCH = ['hook:0', 'hook:2', 'promise:2', 'price:2', 'price:4', 'price:6', 'air:1', 'air:3', 'cube:5', 'cube:9', 'sunday:3', 'sunday:5',
  'pro:3', 'pro:6', 'fold:2', 'fold:5', 'trick:3', 'trick:5', 'outro:2', 'outro:6'];
const ride = function (t, a) {
  const T = r => TR(r);
  // kamera: z boku; u aktu fold zepředu blíž a níž (jako u videa o časovce)
  const cam = window.CAM || {}, front = clamp(((cam.o || 0) - 0.3) / 0.6), k = lerp(1, 0.55, front), Lk = [0, lerp(175, 210, front), lerp(-60, 40, front)];
  const VIEW = { cam: { pos: [Lk[0] + 300 * k, lerp(380, 300, front), Lk[2] + 1310 * k], look: Lk, fov: 40 }, road: { lanes: [-260], z0: -700, z1: 900, len: 40000, scenery: 'country' },
    riders: { A: { kit: 'purple', z: 60, over: { shortsLen: 0.86, gripIn: 0.22 } } } };
  // poloha: na začátku vzpřímeně (silniční pozice, ruce na základním řídítku); fold = složí se na nástavce, trick = zpět a pak
  // pokrčené lokty na základním řídítku. Úchop se přepíná jen ve vzpřímené poloze (poloha 0), takže ruce neskočí.
  const tF = T('fold:2'), tB = T('trick:0'), tE = T('trick:3');
  const pAero = tw(t, tF, 1.0, E.io) * (1 - tw(t, tB, 0.8, E.io)), pElb = 0.55 * tw(t, tE, 0.9, E.io);
  const base = t < tF || t >= tB + 0.8, pose = base ? pElb : pAero;
  // úsilí (kadence, rychlost proudnic): u „Push to forty“ víc
  const eff = x => 0.45 + 0.4 * tw(x, T('sunday:3'), 1.2, E.io) * (1 - tw(x, T('pro:0'), 1.0, E.io));
  let dist = 0, crank = 0; for (let x = 0; x < t; x += 0.05) { const dt = Math.min(0.05, t - x), h = eff(x); dist += lerp(420, 660, h) * dt; crank += lerp(8.2, 11.4, h) * dt; }
  const st = { dist, riders: { A: { x: 0, pose, grip: base ? 'base' : undefined, crank, wheel: dist / 71 } },
    sil: { id: 'A', k: front * tw(t, tF - 0.2, 0.5) * (1 - tw(t, tB - 0.4, 0.4)), ghost: { pose: 0, grip: 'base' } } };
  scene3d(VIEW, st, () => air3d('A', t, lerp(760, 960, eff(t)), lerp(1, 0.4, clamp(pose)), pose, 0.95 * (1 - front)));
  const tag = (s, at, out, c, size) => tag3d('A', pose, s, t, at, out, { c, size });
  // (čísla 30 a 40 km/h ukazuje karta; štítky nad helmou by pod ní zajížděly)
  tag('AIR', T('air:1'), T('cube:0') - 0.4, 'pu', 44);
  const H = L.hook.chunks.map(c => c.text);
  classicUI(t, a, {
    hook: { line: 'hook', cy: 520, items: [{ mark: [['THIS ', 'pu'], [H[0].replace(/^This /, ''), 'ink']], i: 0, size: 96 }, { t: H[1], i: 1, size: 54 }, { t: H[2], i: 2, big: true, size: 130 }, { t: H[3], i: 3, size: 54 }] },
    heads: {
      air: [{ at: 'air:0', title: "It's not your legs", big: "It's the AIR", bigAt: 'air:1', out: 'air:2-0.3' }],
      outro: [{ at: 'outro:5', title: 'Before you push harder', tsize: 50, big: 'Get lower', bigAt: 'outro:6' }]
    }
  });
  const y0 = 380, end = id => ACT[id].end - 0.2;
  // háček: otevřená smyčka (re-hook)
  chipPop(t, T('promise:2'), end('hook'), 'THE FIX: 0 WATTS', 540, 800, 'pu', 34);
  // cena rychlosti
  dataCard(t, { v: 2, fmt: 'watt', title: 'POWER ON A FLAT ROAD', from: T('price:0'), to: end('price'),
    items: [{ name: '30 KM/H', head: 'The price of speed', value: 142, at: T('price:0'), grow: T('price:2') }, { name: '40 KM/H', head: 'The price of speed', value: 309, at: T('price:3'), grow: T('price:4') }] });
  chipPop(t, T('price:5'), end('price'), '+33% SPEED', 360, 760, null, 30); chipPop(t, T('price:6'), end('price'), '×2.2 POWER', 720, 760, 'pu', 30);
  // kam jdou watty
  splitCard(t, { y0, from: T('air:2') - 0.2, to: end('air'), title: 'WHERE YOUR WATTS GO AT 30 KM/H', air: 0.80, at: T('air:3'), sub: '4 of every 5 watts push air' });
  // rychlost na třetí
  cubeCard(t, { y0, from: T('cube:0'), to: end('cube'), at: [T('cube:7'), T('cube:8'), T('cube:9')], curveAt: T('cube:2'), cda: 0.32,
    pts: [[30, '142 W', T('cube:3')], [40, '309 W', T('cube:5')]] });
  // nedělní jízda: cyklocomputer
  computerCard(t, { y0, from: T('sunday:0'), to: end('sunday'), at: T('sunday:3'), v: [30, 40], w: [142, 309], air: [0.80, 0.88], barAt: T('sunday:4'), label: 'OF EVERY 10 WATTS' });
  // profík: Vuelta 2022, 10. etapa (30,9 km, 33:18, ~55,7 km/h) a kolik by to stálo v naší silniční pozici
  chipPop(t, T('pro:0'), T('pro:4') - 0.2, 'VUELTA 2022 · STAGE 10 TT', 540, 330, null, 28); chipPop(t, T('pro:1'), T('pro:4') - 0.2, '30.9 KM · 33:18', 540, 400, null, 28);
  resultCard(t, { y0: 450, at: T('pro:3'), out: T('pro:4') - 0.2, value: 55.7, fmt: 'kmh', label: 'AVERAGE SPEED · KM/H', sub: 'for more than half an hour', src: 'LA VUELTA 2022 · OFFICIAL RESULT' });
  resultCard(t, { y0, at: T('pro:6'), out: end('pro'), value: 784, fmt: 'W', label: 'YOUR ROAD POSITION AT 56 KM/H', sub: 'nearly 800 watts', src: 'AERO MODEL · CdA 0.32' });
  // složit se: pohled zepředu, vyšrafovaná ušetřená plocha
  resultCard(t, { y0: 300, at: T('fold:5'), out: end('fold'), value: 31, fmt: 'pctm', label: 'TIME TRIAL POSITION', sub: 'less air than on the hoods', src: 'TYPICAL CdA 0.32 → 0.22' });
  // trik na silničním kole
  mistakeCard(t, { y0, title: 'Steal it on your road bike', from: T('trick:0') + 0.3, to: end('trick'), out: T('trick:5'),
    wrong: { label: 'Straight arms, chest up', at: T('trick:1') }, fix: { label: 'Hoods · elbows bent · forearms flat', at: T('trick:2') } });
  resultCard(t, { y0, at: T('trick:5'), out: end('trick'), value: 34, fmt: 'w', label: 'BACK AT 40 KM/H', sub: 'without any extra training', src: 'AERO MODEL · CdA 0.32 → 0.28' });
  // závěr: posledních 10 km/h stojí víc než prvních 30
  dataCard(t, { v: 2, fmt: 'watt', title: 'WATTS NEEDED', from: T('outro:2'), to: T('outro:5') - 0.1,
    items: [{ name: 'FIRST 30', head: 'The last 10 cost more', value: 142, at: T('outro:2'), grow: T('outro:4') }, { name: 'LAST 10', head: 'The last 10 cost more', value: 166, at: T('outro:2') + 0.3, grow: T('outro:2') + 0.3 }] });
  ctaCards(t, { share: T('cta:0') - 0.15, pick: T('cta:1') + 0.1, tap: T('cta:2') + 0.15, follow: T('cta:4'), ftap: T('cta:5') });
  // záblesk na každém přechodu mezi akty
  for (const id of ['price', 'air', 'cube', 'sunday', 'pro', 'fold', 'trick', 'outro', 'cta']) flashFX(t, ACT[id].start + 0.25);
};
module.exports = {
  title: 'study-why-forty',
  about: 'Proč neudržíš 40 km/h na rovině (předělávka reference Peakfy, vlastní text): 30 km/h stojí asi 142 W, 40 km/h asi 309 W, 4 z 5 wattů jde do vzduchu, výkon roste s rychlostí na třetí, Evenepoel jel časovku 55,7 km/h (v silniční pozici by to stálo asi 784 W), časovkářská pozice má o 31 % menší odpor, pokrčené lokty na silničním kole vrátí 34 W.',
  style: { look: 'golden', ui: 'classic', camera: 'orbit', lean: 1, grade: { sat: 1.5, con: 1.12 }, orbit: [0, 0.25, -0.2, 0.15, -0.25, 0.3, 1.2, 0.2, -0.15, 0], orbitDur: 2.2, push: 1.05, punch: PUNCH, words: { v: 2 } },
  // „Thiis“ (autor 29. 11. 2026): delší a výraznější první slovo, „This“ trvá asi 0,3 s místo 0,12 s; titulky dál „This“.
  // Video: bash video-kit/series/variant.sh video-kit/series/study/02-why-forty.js thiis (přerenderuje jen úvod)
  variants: {
    thiis: { say: "Thiis is why you can't hold forty kilometers per hour on a flat road.", chunks: [['This is why', 'THIS'], ["you can't hold", 'YOU'], ['40 km/h', 'FORTY'], ['on a flat road.', 'ON']] }
  },
  acts: [['hook', 'hook', 'promise'], ['price', 'price'], ['air', 'air'], ['cube', 'cube'], ['sunday', 'sunday'], ['pro', 'pro'], ['fold', 'fold'], ['trick', 'trick'], ['outro', 'outro'], ['cta', 'cta']],
  lines: {
    hook: { say: "This is why you can't hold forty kilometers per hour on a flat road.", captions: false, gain: 4, punch: 7, voice: { stability: 0.2, style: 0.85 },
      chunks: [['This is why', 'THIS'], ["you can't hold", 'YOU'], ['40 km/h', 'FORTY'], ['on a flat road.', 'ON']] },
    promise: { say: "And the fix won't cost you a single watt.", gain: 2,
      chunks: [['And the fix', 'AND'], ["won't cost you", "WON'T|WONT|WON"], ['a single watt.', 'A']] },
    price: { say: 'At thirty, you need about one hundred forty watts. At forty, over three hundred. A third faster, but more than double the power.',
      chunks: [['At 30,', 'AT'], ['you need about', 'YOU'], ['140 watts.', 'ONE|HUNDRED'], ['At 40,', 'AT'], ['over 300.', 'OVER'], ['A third faster,', 'A'], ['but more than double', 'BUT'], ['the power.', 'THE']] },
    air: { say: "It's not your legs. It's the air. Even at thirty, four of every five watts already go into pushing air aside.",
      chunks: [["It's not your legs.", "IT'S|ITS|IT"], ["It's the air.", "IT'S|ITS|IT"], ['Even at 30,', 'EVEN'], ['4 of every 5 watts', 'FOUR'], ['already go into', 'ALREADY'], ['pushing air aside.', 'PUSHING']] },
    cube: { say: 'And air gets expensive fast. Go faster, and you hit more air every second, and you hit it harder. So the power grows with speed, times speed, times speed.',
      chunks: [['And air gets', 'AND'], ['expensive fast.', 'EXPENSIVE'], ['Go faster,', 'GO'], ['and you hit more air', 'AND'], ['every second,', 'EVERY'], ['and you hit it harder.', 'AND'], ['So the power grows', 'SO'], ['with speed,', 'WITH'], ['times speed,', 'TIMES|TIME'], ['times speed.', 'TIMES|TIME']] },
    sunday: { say: 'Picture your Sunday ride. Thirty feels easy. Push to forty, and almost nine of every ten watts just shove air out of the way.',
      chunks: [['Picture your', 'PICTURE'], ['Sunday ride.', 'SUNDAY'], ['30 feels easy.', 'THIRTY'], ['Push to 40,', 'PUSH'], ['and almost 9', 'AND'], ['of every 10 watts', 'OF'], ['just shove air', 'JUST'], ['out of the way.', 'OUT']] },
    pro: { say: 'Remco Evenepoel won a thirty kilometer time trial at almost fifty-six kilometers per hour. In your road position, that speed would cost nearly eight hundred watts.',
      chunks: [['Remco Evenepoel', 'REMCO|RAMCO|REMKO|RIMCO|REMCOS|RENCO'], ['won a 30 km', 'WON|ONE|WANT'], ['time trial', 'TIME'], ['at almost 56 km/h.', 'AT'], ['In your road position,', 'IN'], ['that speed would cost', 'THAT'], ['nearly 800 watts.', 'NEARLY']] },
    fold: { say: "Time trialists don't just push harder. They fold. Low and narrow, they face almost a third less air.",
      chunks: [['Time trialists', 'TIME'], ["don't just push harder.", "DON'T|DONT|DON"], ['They fold.', 'THEY'], ['Low and narrow,', 'LOW'], ['they face almost', 'THEY'], ['a third less air.', 'A']] },
    trick: { say: 'You can steal that on your road bike. Hands on the hoods, elbows bent, forearms flat: more than thirty watts back at forty.',
      chunks: [['You can steal that', 'YOU'], ['on your road bike.', 'ON'], ['Hands on the hoods,', 'HANDS'], ['elbows bent,', 'ELBOWS'], ['forearms flat:', 'FOREARMS|FOREARM'], ['more than 30 watts', 'MORE'], ['back at 40.', 'BACK']] },
    outro: { say: "So forty isn't hard because of your legs. The last ten cost more watts than the first thirty. Before you push harder, get lower.",
      chunks: [["So 40 isn't hard", 'SO'], ['because of your legs.', 'BECAUSE'], ['The last 10 cost', 'THE'], ['more watts than', 'MORE'], ['the first 30.', 'THE'], ['Before you push harder,', 'BEFORE'], ['get lower.', 'GET']] },
    cta: { say: 'Send this to the friend who says just pedal harder. And follow for more free speed.',
      chunks: ['Send this', 'to the friend', 'who says just', 'pedal harder.', ['And follow', 'AND'], 'for more free speed.'] }
  },
  // zvuky: háček basový úder, odhalení kovový riser, přechody záblesk, vyskočení textu „mouth“, zoom šustnutí, výzva zvonek
  sfx: [{ at: 'hook:0', kind: 'bass' }, { at: 'hook:2', kind: 'mouth' }, { at: 'promise:2', kind: 'mouth' },
    ...['price', 'air', 'cube', 'sunday', 'pro', 'fold', 'trick', 'outro'].map(id => ({ at: id + ':0-0.05', kind: 'flash' })),
    { at: 'price:2', kind: 'ding' }, { at: 'price:4', kind: 'ding' }, { at: 'price:5', kind: 'mouth' }, { at: 'price:6', kind: 'mouth' },
    { at: 'air:1', kind: 'bass' }, { at: 'air:3', kind: 'shimmer' },
    { at: 'cube:7', kind: 'mouth' }, { at: 'cube:8', kind: 'mouth' }, { at: 'cube:9', kind: 'impact' },
    { at: 'sunday:3', kind: 'metal' }, { at: 'sunday:4', kind: 'shimmer' },
    { at: 'pro:0', kind: 'mouth' }, { at: 'pro:1', kind: 'mouth' }, { at: 'pro:3', kind: 'ding' }, { at: 'pro:6', kind: 'metal' }, { at: 'pro:6', kind: 'bass' },
    { at: 'fold:2', kind: 'shimmer' }, { at: 'fold:5', kind: 'ding' },
    { at: 'trick:1', kind: 'click' }, { at: 'trick:2', kind: 'mouth' }, { at: 'trick:5', kind: 'ding' },
    { at: 'outro:2', kind: 'mouth' }, { at: 'outro:4', kind: 'ding' }, { at: 'outro:6', kind: 'bass' },
    ...PUNCH.filter(r => !/^hook:0$/.test(r)).map(r => ({ at: r, kind: 'swoosh' })),
    { at: 'cta:0-0.15', kind: 'mouth' }, { at: 'cta:1+0.1', kind: 'click' }, { at: 'cta:2+0.15', kind: 'click' }, { at: 'cta:4', kind: 'mouth' }, { at: 'cta:5', kind: 'bell' }],
  typing: true,
  bed: 1,
  scenes: Object.fromEntries(['hook', 'price', 'air', 'cube', 'sunday', 'pro', 'fold', 'trick', 'outro', 'cta'].map(id => [id, { type: 'free', amb: 0.12, draw: ride }])),
  facts: P => {
    const w = (v, c) => P.watts(v, { cda: c || 0.32 });
    return [
      ['30 km/h na silničním kole (CdA 0,32), W', w(30), 142, 1],
      ['40 km/h, W', w(40), 309, 1],
      ['poměr výkonu 40 / 30', w(40) / w(30), 2.2, 0.05],
      ['podíl vzduchu při 30 km/h, %', P.airShare(30, { cda: 0.32 }) * 100, 80, 1],
      ['podíl vzduchu při 40 km/h, % (ve videu „almost 9 of every 10“)', P.airShare(40, { cda: 0.32 }) * 100, 88, 1],
      ['55,7 km/h v silniční pozici (CdA 0,32), W', w(55.7), 784, 2],
      ['časovkářská pozice (CdA 0,32 → 0,22), méně odporu, %', (1 - 0.22 / 0.32) * 100, 31, 0.5],
      ['pokrčené lokty na silničním kole (CdA 0,32 → 0,28) při 40 km/h, ušetřeno W', w(40) - w(40, 0.28), 34, 1],
      ['posledních 10 km/h (30 → 40), W', w(40) - w(30), 166, 1]
    ];
  },
  sources: 'Model fyziky sady (84 kg s kolem, rovina, bezvětří, Crr 0,004, 20 °C). CdA: silniční kolo, ruce na madlech, rovné paže 0,32; pokrčené lokty a vodorovná předloktí 0,28; časovkářská pozice 0,22 (typické hodnoty z tunelu a měření v terénu). Evenepoel: Vuelta 2022, 10. etapa, časovka Elche–Alicante 30,9 km za 33:18, průměr asi 55,7 km/h (Cyclingnews, Soudal Quick-Step). Formát a téma podle reference Peakfy, text vlastní.'
};
