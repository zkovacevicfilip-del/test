// Zkrácená verze „THIS is why you can't hold 40 km/h“ (autor 30. 11. 2026 po rozboru /post-mortem a přestřihu „rada dřív“):
// rada (trik s lokty) už kolem 20. s, asi 38 s místo 72 s. Proti přestřihu: místo skoku plynulý přechod, každá část jinde
// (venkov, dálnice, solná pláň, město, koleje), klidnější obraz (bez rychlých přiblížení a záblesků, karty pomaleji a bez
// odskoku: style.calm). Věty jsou stejné jako v 02-why-forty.js (úvod „Thiis“), hlas se bere z hotového videa (nic se nenamlouvá).
const B = require('./02-why-forty.js');
const ride = function (t, a) {
  const T = r => TR(r), ids = ['hook', 'air', 'fold', 'trick', 'outro', 'cta'], k = ids.indexOf(a.id);
  // místo podle části: venkov → dálnice (vzduch) → solná pláň (časovkáři) → město (silnička) → venkov s tratí (závěr)
  const PLACE = { hook: ['country'], air: ['highway'], fold: ['salt'], trick: ['town'], outro: ['country', 'rail'], cta: ['country', 'rail'] };
  const FOG = { air: [3000, 22000], fold: [6000, 70000], outro: [4000, 24000], cta: [4000, 24000] };
  // přechod mezi místy (volba autora): 'orbit' = průlet kamery s rozmazáním uprostřed, 'fade' = prolnutí, 'dip' = zatmění
  const TRANS = 'orbit';
  const cam = window.CAM || {}, front = clamp(((cam.o || 0) - 0.3) / 0.6), kk = lerp(1, 0.55, front), Lk = [0, lerp(175, 210, front), lerp(-60, 40, front)];
  const VIEW = { cam: { pos: [Lk[0] + 300 * kk, lerp(380, 300, front), Lk[2] + 1310 * kk], look: Lk, fov: 40 }, road: { lanes: [-260], z0: -700, z1: 900, len: 60000, scenery: 'country' },
    worlds: { z0: -700, z1: 900, rz: 60 }, riders: { A: { kit: 'purple', z: 60, over: { shortsLen: 0.86, gripIn: 0.22 } } } };
  // poloha jako v dlouhé verzi: vzpřímeně, u „They fold“ na nástavce, u triku zpět a pokrčené lokty
  const tF = T('fold:2'), tB = T('trick:0'), tE = T('trick:3');
  const pAero = tw(t, tF, 1.0, E.io) * (1 - tw(t, tB, 0.8, E.io)), pElb = 0.55 * tw(t, tE, 0.9, E.io);
  const base = t < tF || t >= tB + 0.8, pose = base ? pElb : pAero;
  const dist = 520 * t, crank = 9.4 * t;
  const st = (id) => ({ dist, t, riders: { A: { x: 0, pose, grip: base ? 'base' : undefined, crank, wheel: dist / 71 } },
    sil: { id: 'A', k: front * tw(t, tF - 0.2, 0.5) * (1 - tw(t, tB - 0.4, 0.4)), ghost: { pose: 0, grip: 'base' } },
    world: { env: PLACE[id], fog: FOG[id], fogColor: id === 'fold' ? '#ead6c2' : undefined, props: id === 'outro' || id === 'cta' ? { express: { x: 9000 - 1400 * (t - ACT.outro.start), z: -2200 } } : {} } });
  // průlet: rozmazání pozadí nejsilnější přesně na hranici částí (tam se místo vymění), kamera se mezitím plynule otáčí (style.orbit)
  const edge = Math.min(k > 0 ? Math.abs(t - a.start) : 9, k < ids.length - 1 ? Math.abs(a.end - t) : 9);
  const blur = TRANS === 'orbit' ? 260 * Math.exp(-Math.pow(edge / 0.28, 2)) : 0;
  const draw3d = (id, alpha) => { ctx.save(); ctx.globalAlpha *= alpha; const s = st(id); s.bgBlur = { dx: blur };
    scene3d(VIEW, s, () => air3d('A', t, 820, lerp(1, 0.4, clamp(pose)), pose, 0.95 * (1 - front))); ctx.restore(); };
  const fadeU = k > 0 ? clamp((t - a.start) / 0.7) : 1;
  if (TRANS === 'fade' && fadeU < 1) { draw3d(ids[k - 1], 1); draw3d(a.id, E.io(fadeU)); } else draw3d(a.id, 1);
  if (TRANS === 'dip') { const d = Math.min(k > 0 ? t - a.start : 9, k < ids.length - 1 ? a.end - t : 9); if (d < 0.35) { ctx.save(); ctx.globalAlpha = 0.9 * (1 - d / 0.35); ctx.fillStyle = '#0b0c0e'; ctx.fillRect(-400, -400, 1900, 2800); ctx.restore(); } }
  const tag = (s, at, out, c, size) => tag3d('A', pose, s, t, at, out, { c, size });
  tag('AIR', T('air:1') + 0.2, ACT.air.end - 0.6, 'pu', 44);
  const H = L.hook.chunks.map(c => c.text);
  classicUI(t, a, {
    hook: { line: 'hook', cy: 520, items: [{ mark: [['THIS ', 'pu'], [H[0].replace(/^This /, ''), 'ink']], i: 0, size: 96 }, { t: H[1], i: 1, size: 54 }, { t: H[2], i: 2, big: true, size: 130 }, { t: H[3], i: 3, size: 54 }] },
    heads: {
      air: [{ at: 'air:0', title: "It's not your legs", big: "It's the AIR", bigAt: 'air:1', out: 'air:2-0.2' }],
      outro: [{ at: 'outro:5', title: 'Before you push harder', tsize: 50, big: 'Get lower', bigAt: 'outro:6' }]
    }
  });
  const y0 = 380, end = id => ACT[id].end - 0.5;
  chipPop(t, T('promise:2'), end('hook'), 'THE FIX: 0 WATTS', 540, 800, 'pu', 34);
  // karty: dřív a déle než v dlouhé verzi, ať se dají v klidu přečíst
  splitCard(t, { y0, from: T('air:2') - 0.3, to: ACT.air.end, out: end('air'), title: 'WHERE YOUR WATTS GO AT 30 KM/H', air: 0.80, at: T('air:2') + 0.2, sub: '4 of every 5 watts push air' });
  resultCard(t, { y0: 300, at: T('fold:3'), out: end('fold'), value: 31, fmt: 'pctm', label: 'TIME TRIAL POSITION', sub: 'less air than on the hoods', src: 'TYPICAL CdA 0.32 → 0.22' });
  mistakeCard(t, { y0, title: 'Steal it on your road bike', from: T('trick:0') + 0.2, to: ACT.trick.end, out: T('trick:5') - 0.2,
    wrong: { label: 'Straight arms, chest up', at: T('trick:1') }, fix: { label: 'Hoods · elbows bent · forearms flat', at: T('trick:2') } });
  resultCard(t, { y0, at: T('trick:5'), out: end('trick'), value: 34, fmt: 'w', label: 'BACK AT 40 KM/H', sub: 'without any extra training', src: 'AERO MODEL · CdA 0.32 → 0.28' });
  dataCard(t, { v: 2, fmt: 'watt', title: 'WATTS NEEDED', from: T('outro:1'), to: T('outro:5') - 0.3,
    items: [{ name: 'FIRST 30', head: 'The last 10 cost more', value: 142, at: T('outro:1'), grow: T('outro:3') }, { name: 'LAST 10', head: 'The last 10 cost more', value: 166, at: T('outro:2'), grow: T('outro:2') + 0.4 }] });
  ctaCards(t, { share: T('cta:0') - 0.15, pick: T('cta:1') + 0.1, tap: T('cta:2') + 0.15, follow: T('cta:4'), ftap: T('cta:5') });
};
const pick = ks => Object.fromEntries(ks.map(k => [k, B.lines[k]]));
module.exports = {
  title: 'study-why-forty-short',
  about: 'Zkrácená verze (asi 38 s): úvod, vzduch, poloha časovkáře, trik s lokty (+34 W), get lower, výzva; každá část jinde, plynulé přechody, klidnější animace.',
  style: { look: 'golden', ui: 'classic', camera: 'orbit', lean: 1, grade: { sat: 1.5, con: 1.12 }, orbit: [0, 0.3, 1.2, 0.2, -0.2, 0], orbitDur: 1.6, push: 1.02, words: { v: 2 }, calm: 1.6 },
  acts: [['hook', 'hook', 'promise'], ['air', 'air'], ['fold', 'fold'], ['trick', 'trick'], ['outro', 'outro'], ['cta', 'cta']],
  lines: Object.assign(pick(['hook', 'promise', 'air', 'fold', 'trick', 'outro', 'cta']), { hook: Object.assign({}, B.lines.hook, B.variants.thiis) }),
  // zvuky: bez záblesků a šustnutí u přiblížení; jemné šustnutí jen při průletu mezi místy
  sfx: [{ at: 'hook:0', kind: 'bass' }, { at: 'hook:2', kind: 'mouth' }, { at: 'promise:2', kind: 'mouth' },
    ...['air', 'fold', 'trick', 'outro'].map(id => ({ at: id + '-0.3', kind: 'swoosh', g: 0.1 })),
    { at: 'air:1', kind: 'bass' }, { at: 'air:3', kind: 'shimmer' },
    { at: 'fold:2', kind: 'shimmer' }, { at: 'fold:3', kind: 'ding' },
    { at: 'trick:1', kind: 'click' }, { at: 'trick:2', kind: 'mouth' }, { at: 'trick:5', kind: 'ding' },
    { at: 'outro:1', kind: 'mouth' }, { at: 'outro:3', kind: 'ding' }, { at: 'outro:6', kind: 'bass' },
    { at: 'cta:0-0.15', kind: 'mouth' }, { at: 'cta:1+0.1', kind: 'click' }, { at: 'cta:2+0.15', kind: 'click' }, { at: 'cta:4', kind: 'mouth' }, { at: 'cta:5', kind: 'bell' }],
  typing: true,
  bed: 1,
  scenes: Object.fromEntries(['hook', 'air', 'fold', 'trick', 'outro', 'cta'].map(id => [id, { type: 'free', amb: 0.12, draw: ride }])),
  facts: P => B.facts(P).filter(f => /30 km\/h na silničním|podíl vzduchu při 30 km\/h, %$|časovkářská|lokty|posledních 10/.test(f[0])),
  sources: B.sources
};
