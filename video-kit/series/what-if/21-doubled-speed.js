// Video „what if your speed DOUBLED every SECOND“ (autor 30. 11. 2026 podle dvou referencí: MKP Bikes „what if every pedal
// stroke doubled your speed“ a „What if your bike couldn't stop speeding up“). Bez hlasu, jen zvuky (věty jsou "silent").
// 30 km/h se každou sekundu zdvojnásobí (11×, až 61 440 km/h), jedna sekunda trvá ve videu 2,5 s (volba autora).
// Nahoře cyklocomputer (varianta 3): rychlost a watty, které by to stálo (×8 za sekundu); od 960 km/h wattmetr nestačí
// (OVERLOAD), pak MACH, ve vesmíru 0 W (není vzduch). Pod ním srovnání. Kamera střídá pohledy (volba autora): jezdec předjíždí
// auto ve městě, kamion na dálnici, rychlík, rychlovlak, letadlo a nejrychlejší tryskáč, prorazí zvukovou bariéru, vzduch
// před ním žhne, září jako meteor, předjede vesmírnou stanici a uletí od Země. Konec jako MKP: věta, logo, černá karta.
const ride = function (t, a) {
  const ids = ['hook', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 'cta', 'end'], k = ids.indexOf(a.id), lt = t - a.start;
  const T = r => TR(r);
  if (a.id === 'end') { endCardBio(t, { at: a.start, tag: 'Cycling aero · free speed' }); return; }
  const beat = a.id === 'cta' ? 0 : k;                                   // index zdvojení (0 = 30 km/h)
  const io = E.io, cl = clamp;
  // kamera, prostředí, obloha, mlha a vozidla pro každou sekundu; x vozidla = poloha vůči jezdci (záporné = za ním)
  const B = {
    hook: { env: ['country'], cam: [[350, 470, 2000], [0, 330, 0], 40] },
    s1: { env: ['town'], cam: [[-950, 340, 760], [700, 190, -160], 50], props: { carA: { x: 2500 - 1150 * lt, z: -575 } }, lines: 'radial', sl: 0.25, zoom: 0.012 },
    s2: { env: ['highway'], fog: [3000, 22000], cam: [[1300, 190, 1900], [-150, 330, -300], 48], props: { truck: { x: 3000 - 2400 * lt, z: -575 }, carC: { x: 7600 - 2600 * lt, z: -575 } }, lines: 'side', sl: 0.35, dx: 10 },
    s3: { env: ['country', 'rail'], fog: [4000, 24000], cam: [[-1300, 1500, 2300], [700, 100, -1100], 46], props: { express: { x: 4400 * (2.1 - lt), z: -2500 } }, lines: 'side', sl: 0.3, dx: 14 },
    s4: { env: ['country', 'rail'], fog: [4000, 24000], cam: [[2600, 200, 1200], [0, 260, -150], 42], props: { bullet: { x: 7000 - 7000 * lt, z: -2500 } }, lines: 'radial', sl: 0.5, zoom: 0.03, shake: 2 },
    s5: { env: ['country'], fog: [4000, 40000], cam: [[-1300, 110, 1500], [2400, 2000, -3000], 58], props: { plane: { x: 9000 - 4200 * lt, y: 3200, z: -5000, rx: -0.06 } }, lines: 'side', sl: 0.5, dx: 30, shake: 4 },
    s6: { env: ['salt'], fog: [6000, 70000], fogColor: '#ead6c2', cam: [[1700, 360, 2500], [-80, 230, 0], 34], lines: 'radial', sl: 0.6, zoom: 0.04, shake: 6 },
    s7: { env: ['salt'], fog: [6000, 70000], fogColor: '#ead6c2', cam: [[-2200, 750, 1000], [1300, 560, -400], 50], props: { jet: { x: 7600 - 5200 * lt, y: 900, z: -1100 } }, lines: 'radial', sl: 0.7, zoom: 0.05, shake: 8 },
    s8: { env: ['salt'], sky: 'dusk', fog: [5000, 60000], fogColor: '#9a6470', cam: [[1500, 330, 1250], [0, 180, 0], 42], lines: 'radial', sl: 0.8, zoom: 0.06, lc: '#ffb070', shake: 10 },
    s9: { env: ['salt'], sky: 'night', fog: [4000, 50000], fogColor: '#241a40', cam: [[450, 260, 1900], [-120, 190, 0], 44], lines: 'side', sl: 0.9, dx: 90, lc: '#e2c6ff', shake: 12 },
    s10: { env: ['space'], sky: 'space', cam: [[-900, 650, 2000], [600, 150, -200], 68], props: { station: { x: 6200 - 5000 * lt, y: -700, z: -4200, ry: 0.35, s: 0.4 } }, earth: { pos: [0, -460000, 0], spin: 3.0 + 0.035 * lt } },
    s11: { env: ['space'], sky: 'space', cam: [[2000, 300, 900], [0, 140, 0], 50], earth: { pos: [-(420000 + 1100000 * io(cl(lt / 2.5))), -160000, -220000], spin: 0.6 + 0.02 * lt }, lines: 'radial', sl: 0.35, zoom: 0.015 },
    cta: { env: ['country'], cam: [[350, 470, 2000], [0, 360, 0], 40] }
  }[a.id];
  // kamera: na začátku sekundy krátké přiblížení (punch) a pomalé dojíždění; při velké rychlosti se třese
  const fov = B.cam[2] * (1 - 0.07 * Math.exp(-lt * 6) * (k > 0 ? 1 : 0)) * (1 - 0.035 * lt / 2.5), A = B.shake || 0;
  const pos = [B.cam[0][0] + A * Math.sin(t * 53), B.cam[0][1] + A * Math.sin(t * 71 + 1), B.cam[0][2] + 0.5 * A * Math.sin(t * 37 + 2)];
  const VIEW = { cam: { pos, look: B.cam[1], fov }, road: { lanes: [-150], z0: -1000, z1: 700, len: 60000, scenery: 'country' }, worlds: { z0: -1000, z1: 700, rz: 250 },
    riders: { A: { kit: 'purple', z: 250, over: { shortsLen: 0.86 } } } };
  // ujetá vzdálenost (jen pro pohyb krajiny; skutečná rychlost by obraz rozmazala úplně) a šlapání
  const RATE = [900, 1300, 1900, 2750, 4000, 5800, 8400, 12000, 12000, 12000, 12000, 12000][beat], dist = 6000 * k + RATE * lt;
  const crank = t * Math.min(9 + 2.2 * beat, 30), wheel = t * Math.min(RATE, 2600) / 71;
  // efekty: kužel páry a rázová vlna při třesku (s6 v 0,15 s), žár (s8), záře jako meteor (s9)
  const bt = lt - 0.15, fx = {};
  if (a.id === 's6') { fx.cone = cl(bt / 0.06) * (1 - cl((bt - 1.1) / 0.7)); fx.ring = bt >= 0 && bt <= 0.8 ? bt / 0.8 : 0; }
  if (a.id === 's8') Object.assign(fx, { heat: 1, flames: cl(lt / 0.2), sparks: 1, sparkCol: '#ffc27a', glowCol: '#ffd9a8' });
  if (a.id === 's9') Object.assign(fx, { glow: cl(lt / 0.2), heat: 0.55, glowCol: '#e9d2ff', sparks: 1, sparkCol: '#e8d0ff', flames: 0.35 });
  const W = { env: B.env, sky: B.sky, fog: B.fog, fogColor: B.fogColor, props: B.props || {}, fx, earth: B.earth };
  scene3d(VIEW, { dist, t, riders: { A: { x: 0, pose: 2, crank, wheel, t } }, world: W, bgBlur: { dx: B.dx || 0, zoom: B.zoom || 0 } }, null);
  // 2D: rychlostní čáry od úběžníku (bod, kam se kamera dívá), barevný okraj, záblesk při třesku
  const vp = R3.project ? R3.project(B.cam[1][0], B.cam[1][1], B.cam[1][2]) : [540, 905];
  const toS = p => [540 + (p[0] - 540) * ZOOM, 905 + (p[1] - 905) * ZOOM];
  if (B.lines) speedLines(t, { k: B.sl, mode: B.lines, cx: toS(vp)[0], cy: toS(vp)[1], col: B.lc, seed: 7 + k });
  if (a.id === 's8') edgeTint('rgba(255,110,30,0.55)', 0.9);
  if (a.id === 's9') edgeTint('rgba(150,60,255,0.6)', 0.9);
  if (a.id === 's6' && R3.project) { const rp = R3.project(60, 170, 250); shockRing(t, a.start + 0.15, rp[0], rp[1]); flashFX(t, a.start + 0.15); flashFX(t, a.start + 0.26); }
  if (k > 0) flashFX(t, a.start, 0.28);
  // úvod: what if your speed / DOUBLED / every SECOND
  if (a.id === 'hook') hookRows(t, [{ parts: [['what if your speed', 'ink']], size: 64, y: 380, at: T('hook:0') },
    { parts: [['DOUBLED', 'pu']], size: 160, y: 575, at: T('hook:1') }, { parts: [['every ', 'ink'], ['SECOND', 'pu']], size: 96, y: 740, at: T('hook:2') }], T('hook:3') - 0.1);
  // cyklocomputer: rychlost ×2 každou sekundu, watty ×8 (do 480 km/h), pak přetížení, MACH a ve vesmíru 0 W
  const at = [T('hook:3')].concat(ids.slice(1, 12).map(id => ACT[id].start));
  if (a.id !== 'cta') speedComputer(t, { from: T('hook:3'), out: ACT.cta.start - 0.05, at,
    v: [30, 60, 120, 240, 480, 960, 1920, 3840, 7680, 15360, 30720, 61440],
    R: [{ w: 117 }, { w: 771 }, { w: 5830 }, { w: 45965 }, { w: 366364 }, { glitch: true }, { mach: '1.6' }, { mach: '3.1' }, { mach: '6.2' }, { mach: '12' }, { zero: true }, { zero: true }] });
  const CMP = { s1: [['Faster than ', 0], ['cars in town', 1]], s2: [['Motorway speed. ', 0], ['Bye, truck', 1]], s3: [['You pass an ', 0], ['express train', 1]],
    s4: [['Faster than ', 0], ['any passenger train', 1]], s5: [['Faster than a ', 0], ['jet airliner', 1]], s6: [['You broke the ', 0], ['sound barrier', 1]],
    s7: [['Faster than the ', 0], ['fastest jet ever', 1]], s8: [['The air ahead hits ', 0], ['2,000 °C', 1]], s9: [['You glow like a ', 0], ['meteor', 1]],
    s10: [['Faster than the ', 0], ['space station', 1]], s11: [['Earth ', 1], ["can't hold you anymore", 0]] }[a.id];
  if (CMP) compLine(t, a.start + 0.18, a.end - 0.12, CMP, 600);
  // konec jako MKP: věta, velká fialová věta a logo
  if (a.id === 'cta') ctaMKP(t, { at: T('cta:0'), bigAt: T('cta:1'), logoAt: T('cta:2'), y: 300, small: "we can't double your speed every second", big: ['but we can make', 'you more aero'], tag: 'Cycling aero · free speed' });
};
const BEATS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11'];
module.exports = {
  title: 'what-if-doubled-speed',
  about: 'What if your speed doubled every second: 30 km/h ×2 jedenáctkrát (61 440 km/h), bez hlasu, jen zvuky; watty z fyziky do 480 km/h, pak MACH a vesmír; konec jako MKP Bikes s logem a click the link in bio.',
  style: { look: 'golden', lean: 3, grade: { sat: 1.3, con: 1.08 } },
  timing: { lead: 0, gap_line: 0, gap_act: 0, tail: 0 },
  acts: [['hook', 'hook']].concat(BEATS.map(id => [id, id]), [['cta', 'cta'], ['end', 'end']]),
  lines: {
    hook: { silent: 3.0, captions: false, say: 'What if your speed doubled every second', chunks: [['what if your speed', 0.001], ['DOUBLED', 0.6], ['every SECOND', 1.15], ['go', 2.55]] },
    s1: { silent: 2.5, captions: false, say: 'Sixty. Faster than cars in town.', chunks: [['tick', 0.001], ['pass', 2.15]] },
    s2: { silent: 2.5, captions: false, say: 'One twenty. Motorway speed. You pass a truck.', chunks: [['tick', 0.001], ['pass', 1.25], ['car', 2.45]] },
    s3: { silent: 2.5, captions: false, say: 'Two forty. You pass an express train.', chunks: [['tick', 0.001], ['pass', 2.05]] },
    s4: { silent: 2.5, captions: false, say: 'Four eighty. Faster than any passenger train.', chunks: [['tick', 0.001], ['pass', 1.0]] },
    s5: { silent: 2.5, captions: false, say: 'Nine sixty. Faster than a jet airliner.', chunks: [['tick', 0.001], ['pass', 1.9]] },
    s6: { silent: 2.5, captions: false, say: 'Mach one point six. You broke the sound barrier.', chunks: [['tick', 0.001], ['boom', 0.15]] },
    s7: { silent: 2.5, captions: false, say: 'Faster than the fastest jet ever flown.', chunks: [['tick', 0.001], ['pass', 1.46]] },
    s8: { silent: 2.5, captions: false, say: 'The air ahead of you hits two thousand degrees.', chunks: [['tick', 0.001], ['fire', 0.1]] },
    s9: { silent: 2.5, captions: false, say: 'You glow like a meteor.', chunks: [['tick', 0.001], ['glow', 0.1]] },
    s10: { silent: 2.5, captions: false, say: 'Faster than the space station.', chunks: [['tick', 0.001], ['pass', 1.22]] },
    s11: { silent: 2.5, captions: false, say: "Earth can't hold you anymore.", chunks: [['tick', 0.001], ['away', 0.5]] },
    cta: { silent: 4.5, captions: false, say: "We can't double your speed every second but we can make you more aero.", chunks: [['small', 0.25], ['big', 0.95], ['logo', 1.9]] },
    end: { silent: 3.5, captions: false, say: 'Click the link in bio.', chunks: [['logo', 0.1], ['link', 0.55]] }
  },
  // zvuky: tiknutí každou sekundu, průjezdy s Dopplerovým poklesem, troubení vlaku, přetížený wattmetr, nadzvukový třesk,
  // praskání ohně, záře, ve vesmíru ticho s hučením; vítr sílí a zjasňuje s rychlostí
  sfx: [{ at: 'hook:0', kind: 'pop' }, { at: 'hook:1', kind: 'impact' }, { at: 'hook:1', kind: 'bass' }, { at: 'hook:2', kind: 'tick' }, { at: 'hook:3', kind: 'pop' }, { at: 's1', kind: 'riser' }]
    .concat(BEATS.map(id => ({ at: id + ':0', kind: 'tick' })), [
      { at: 's1:1', kind: 'pass', hz: 150, roar: 0.3, d: 1.2 },
      { at: 's2:1', kind: 'pass', hz: 85, roar: 0.5, d: 1.4 }, { at: 's2:2', kind: 'pass', hz: 160, roar: 0.4, d: 1.0, g: 0.14 },
      { at: 's3:1', kind: 'horn' }, { at: 's3:1+0.1', kind: 'pass', hz: 70, roar: 0.8, d: 2.0 },
      { at: 's4:1', kind: 'pass', hz: 120, roar: 1.0, d: 1.6 },
      { at: 's5:0+0.12', kind: 'glitch' }, { at: 's5:1', kind: 'pass', hz: 60, roar: 1.0, d: 2.2, g: 0.26 },
      { at: 's6:1', kind: 'boom' }, { at: 's6:1', kind: 'flash' },
      { at: 's7:1', kind: 'pass', hz: 50, roar: 1.0, d: 1.8, g: 0.26 },
      { at: 's8:1', kind: 'crackle', d: 2.3 },
      { at: 's9:1', kind: 'shimmer' }, { at: 's9:1', kind: 'crackle', d: 2.3, g: 0.08 },
      { at: 's10:0+0.3', kind: 'shimmer', g: 0.04 },
      { at: 's11:0+0.05', kind: 'bass' },
      { at: 'cta:0', kind: 'pop' }, { at: 'cta:1', kind: 'impact' }, { at: 'cta:2', kind: 'bell' },
      { at: 'end:0', kind: 'pop' }, { at: 'end:1', kind: 'click' }, { at: 'end:1', kind: 'shimmer', g: 0.06 }]),
  wind: [{ at: 0, lvl: 0.36, hz: 480 }, { at: 's1', lvl: 0.32, hz: 600 }, { at: 's2', lvl: 0.42, hz: 850 }, { at: 's3', lvl: 0.5, hz: 1150 }, { at: 's4', lvl: 0.6, hz: 1500 },
    { at: 's5', lvl: 0.7, hz: 1900, rum: 0.2 }, { at: 's6', lvl: 0.85, hz: 2300, rum: 0.6 }, { at: 's7', lvl: 0.9, hz: 2700, rum: 0.5 }, { at: 's8', lvl: 1.0, hz: 3100, rum: 0.6 },
    { at: 's10-0.02', lvl: 1.05, hz: 3500, rum: 0.5 }, { at: 's10', lvl: 0.04, hz: 300, drone: 1 }, { at: 'cta-0.02', lvl: 0.04, hz: 300, drone: 1 }, { at: 'cta', lvl: 0.22, hz: 450 },
    { at: 'end', lvl: 0.08, hz: 400 }],
  scenes: Object.fromEntries(['hook'].concat(BEATS, ['cta', 'end']).map(id => [id, { type: 'free', amb: 0, draw: ride }])),
  // čísla: watty z naší fyziky (84 kg s kolem, CdA 0,25 – časovkářská poloha, Crr 0,004, účinnost 97,5 %, 20 °C, rovina,
  // bezvětří); výš než asi 500 km/h už vzorec bez stlačitelnosti vzduchu neplatí, proto video ukáže OVERLOAD a pak MACH
  facts: P => [
    ['Výkon při 30 km/h, W', P.watts(30), 117, 0.6], ['Výkon při 60 km/h, W', P.watts(60), 771, 0.6], ['Výkon při 120 km/h, W', P.watts(120), 5830, 0.6],
    ['Výkon při 240 km/h, W', P.watts(240), 45965, 0.6], ['Výkon při 480 km/h, W', P.watts(480), 366364, 0.6],
    ['Mach při 1 920 km/h (zvuk 343,2 m/s při 20 °C)', 1920 / 3.6 / 343.2, 1.6, 0.06], ['Mach při 3 840 km/h', 3840 / 3.6 / 343.2, 3.1, 0.06],
    ['Mach při 7 680 km/h', 7680 / 3.6 / 343.2, 6.2, 0.06], ['Mach při 15 360 km/h', 15360 / 3.6 / 343.2, 12, 0.5],
    ['Teplota zabrzděného vzduchu před jezdcem při 7 680 km/h, °C (ideální plyn; se skutečnými vlastnostmi vzduchu asi 1 980 °C)', 293.15 * (1 + 0.2 * Math.pow(7680 / 3.6 / 343.2, 2)) - 273.15, 2000, 350],
    ['1 920 km/h je nad rychlostí zvuku (1 235,5 km/h při 20 °C)', 1920 > 343.2 * 3.6 ? 1 : 0, 1, 0],
    ['960 km/h je víc než cestovní rychlost dopravního letadla (asi 850–930 km/h)', 960 > 930 ? 1 : 0, 1, 0],
    ['480 km/h je víc než nejrychlejší vlak v provozu (Shanghai Maglev, 431 km/h)', 480 > 431 ? 1 : 0, 1, 0],
    ['3 840 km/h je víc než rekord SR-71 (3 529,6 km/h, 1976)', 3840 > 3529.6 ? 1 : 0, 1, 0],
    ['30 720 km/h je víc než ISS (asi 27 600 km/h)', 30720 > 27600 ? 1 : 0, 1, 0],
    ['61 440 km/h je víc než úniková rychlost Země (11,2 km/s = 40 270 km/h)', 61440 > 11.186 * 3600 ? 1 : 0, 1, 0]
  ],
  sources: 'ISS asi 27 600 km/h (NASA); úniková rychlost Země 11,2 km/s; SR-71 rychlostní rekord 3 529,6 km/h (28. 7. 1976); Shanghai Maglev 431 km/h; cestovní rychlost dopravních letadel asi 850–930 km/h; rychlost zvuku 343,2 m/s při 20 °C; teplota zabrzděného vzduchu z energie proudu (tabulky entalpie vzduchu)'
};
