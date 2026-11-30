// Světy pro video „What if your speed DOUBLED every SECOND“ (autor 30. 11. 2026): prostředí, která se přepínají po aktech
// (město, dálnice, koleje, solná pláň, vesmír se Zemí), vozidla, která jezdec předjíždí, a efekty rychlosti (kužel páry při
// nadzvukovém třesku, plameny, žhnoucí vzduch, záře jako meteor). Všechno je z jednoduchých tvarů ve stylu naší krajiny.
// Měřítko jako u jezdce: 1 m ≈ 210 jednotek (kolo má poloměr 71). Jezdec stojí v počátku a jede ve směru +x; svět ujíždí
// o vzdálenost dist (stejně jako silnice a krajina v rider3d.mjs). Kamera z boku se dívá od +z.
import * as THREE from './vendor/three.module.js';

const U = 210, LX = 24000;
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const std = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const glowM = (c, k = 1.4) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.4 });
const box = (w, h, d, m, x = 0, y = h / 2, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
const cylX = (r1, r2, len, m, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), m); c.rotation.z = -Math.PI / 2; return c; };   // osa podél +x (r1 vpředu)
const G = (...m) => { const g = new THREE.Group(); m.forEach(x => g.add(x)); return g; };
// profil v rovině (x, y) vytažený do šířky d napříč silnicí (osa z), střed v z = 0
const prof = (pts, d, m) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2); return new THREE.Mesh(geo, m); };
// tvar křídla v rovině (x, z) s tloušťkou h (osa y)
const wing = (pts, h, m) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))); const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, -h / 2, 0); return new THREE.Mesh(geo, m); };
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 8; return t; };
const shadows = g => { g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return g; };
const layer = (g, n) => { g.traverse(c => c.layers.set(n)); return g; };

// ---------- vozidla (předek ve směru +x, střed na zemi) ----------
function car(color) {
  const body = std(color, 0.3, 0.55), glass = std('#18202a', 0.12, 0.7), tyre = std('#141414', 0.9), rim = std('#c4c7cc', 0.3, 0.85);
  const lamp = glowM('#fff3cf', 1.6), tail = glowM('#ff2a1f', 1.4), g = new THREE.Group();
  g.add(box(900, 140, 380, body, 0, 125, 0));
  g.add(prof([[-330, 0], [230, 0], [110, 125], [-250, 125]], 350, glass)).children.at(-1).position.y = 195;
  g.add(prof([[-250, 0], [110, 0], [100, 14], [-240, 14]], 356, body)).children.at(-1).position.y = 318;
  for (const [x, z] of [[300, 175], [300, -175], [-290, 175], [-290, -175]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 52, 22), tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 70, z); g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 54, 16), rim); h.rotation.x = Math.PI / 2; h.position.set(x, 70, z); g.add(h); }
  for (const z of [120, -120]) { g.add(box(10, 30, 80, lamp, 452, 150, z)); g.add(box(10, 30, 90, tail, -452, 160, z)); }
  return shadows(g);
}
function truck() {
  const white = std('#ecebe6', 0.45, 0.2), grey = std('#5d6168', 0.6, 0.3), glass = std('#18202a', 0.12, 0.7), tyre = std('#141414', 0.9), g = new THREE.Group();
  g.add(box(2800, 620, 540, white, -500, 190 + 310, 0));                       // návěs
  g.add(box(2800, 40, 546, std('#8b3dff', 0.5), -500, 330, 0));               // pruh
  g.add(box(520, 560, 520, std('#d9dbe0', 0.35, 0.3), 1200, 150 + 280, 0));    // kabina
  g.add(box(12, 220, 440, glass, 1462, 560, 0));
  g.add(box(3400, 70, 500, grey, -250, 120, 0));
  for (const x of [1250, 200, -1300, -1550, -1800]) for (const z of [230, -230]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(95, 95, 70, 22), tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 95, z); g.add(w); }
  return shadows(g);
}
// vlak: kind 'express' (lokomotiva a vagony, modrobílý) nebo 'bullet' (rychlovlak s dlouhým nosem)
function train(kind) {
  const bullet = kind === 'bullet', W = 600, H = 760, CL = bullet ? 5200 : 5000, GAP = 120, n = 5;
  const body = std(bullet ? '#f1f2f4' : '#2a5db0', 0.35, 0.25), band = std('#1a2230', 0.15, 0.6), stripe = std(bullet ? '#3b6fd8' : '#f2f2ee', 0.4), dark = std('#2b2d31', 0.8), g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const x = -i * (CL + GAP), car = new THREE.Group(); car.position.x = x; g.add(car);
    car.add(box(CL, H, W, body, 0, 130 + H / 2, 0));
    // střecha: půlválec podél vozu (osa x), zploštělý na 28 % výšky
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, CL, 24, 1, false, 0, Math.PI), body); roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.28, 1, 1); roof.position.set(0, 130 + H, 0); car.add(roof);
    car.add(box(CL - 500, 170, W + 6, band, 0, 130 + H * 0.66, 0));
    car.add(box(CL, 46, W + 6, stripe, 0, 130 + H * 0.36, 0));
    for (const bx of [CL / 2 - 700, -CL / 2 + 700]) car.add(box(900, 120, W - 80, dark, bx, 80, 0));
  }
  // čelo: rychlovlak má dlouhý zaoblený nos (rotační tvar), lokomotiva šikmé čelo s okny
  if (bullet) {
    // nos: profil čtvrtelipsy (plný průřez u vozu, špička 2600 dál), rotační tvar kolem osy x, výška zmenšená na H
    const NL = 2600, pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector2(Math.max(1, Math.sqrt(1 - u * u) * 0.5 * W), u * NL)); }
    const nose = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshStandardMaterial({ color: '#f1f2f4', roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }));
    nose.rotation.z = -Math.PI / 2; nose.scale.set(H / W, 1, 1); nose.position.set(CL / 2, 130 + H / 2, 0); g.add(nose);
    const win = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), band); win.scale.set(800, 130, 230); win.position.set(CL / 2 + 650, 130 + H * 0.8, 0); g.add(win);
    const st2 = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), stripe); st2.scale.set(1500, 40, 0.5 * W + 4); st2.position.set(CL / 2 + 300, 130 + H * 0.36, 0); g.add(st2);
  } else {
    g.add(prof([[0, 0], [380, 0], [380, H * 0.45], [120, H], [0, H]], W, body)).children.at(-1).position.set(CL / 2, 130, 0);
    g.add(prof([[0, 0], [250, 0], [12, 330], [0, 330]], W + 8, band)).children.at(-1).position.set(CL / 2 + 120, 130 + H * 0.56, 0);
  }
  g.userData.len = n * (CL + GAP);
  return shadows(g);
}
function airliner() {
  const white = std('#f3f4f6', 0.35, 0.2), grey = std('#b9bec7', 0.4, 0.5), dark = std('#1d2430', 0.2, 0.6), pu = std('#8b3dff', 0.45), g = new THREE.Group();
  const L = 7600, R = 410;
  g.add(cylX(R, R, L, white, 32));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white); nose.rotation.z = -Math.PI / 2; nose.scale.set(1, 2.1, 1); nose.position.x = L / 2; g.add(nose);
  const tailc = new THREE.Mesh(new THREE.ConeGeometry(R, 2300, 32), white); tailc.rotation.z = Math.PI / 2; tailc.position.set(-L / 2 - 1150, 120, 0); tailc.scale.set(1, 1, 1); g.add(tailc);
  g.add(box(L - 1200, 70, 2 * R + 8, dark, 100, 140, 0));                    // řada oken
  g.add(box(L, 60, 2 * R + 6, pu, 0, -120, 0));                              // pruh
  for (const s of [1, -1]) {
    g.add(wing([[900, 0], [-700, 0], [-1700, 3600 * s], [-1200, 3600 * s]], 90, grey)).children.at(-1).position.y = -200;
    g.add(wing([[-L / 2 - 900, 0], [-L / 2 - 1500, 0], [-L / 2 - 2300, 1400 * s], [-L / 2 - 1950, 1400 * s]], 50, grey)).children.at(-1).position.y = 160;
    const eng = cylX(260, 230, 1000, std('#d8dbe0', 0.3, 0.5), 24); eng.position.set(800, -470, 1200 * s); g.add(eng);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(230, 24), dark); fan.rotation.y = Math.PI / 2; fan.position.set(1302, -470, 1200 * s); g.add(fan);
  }
  g.add(prof([[0, 0], [-1300, 0], [-2100, 1900], [-1700, 1900]], 60, pu)).children.at(-1).position.set(-L / 2 - 200, 250, 0);
  return shadows(g);
}
// nejrychlejší tryskáč: dlouhé tmavé tělo, delta křídla, dva motory s modrooranžovým plamenem
function jet() {
  const black = std('#1b1d22', 0.35, 0.5), g = new THREE.Group(), L = 5600;
  g.add(cylX(150, 230, L * 0.62, black, 24));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(150, 2200, 24), black); nose.rotation.z = -Math.PI / 2; nose.position.x = L * 0.31 + 1100; g.add(nose);
  for (const s of [1, -1]) {
    g.add(wing([[1600, 0], [-1700, 0], [-1900, 1750 * s], [-1100, 1750 * s]], 60, black));
    const eng = cylX(170, 190, 2700, black, 20); eng.position.set(-600, 0, 900 * s); g.add(eng);
    const fin = prof([[0, 0], [-700, 0], [-1100, 900], [-800, 900]], 40, black); fin.position.set(-1200, 150, 900 * s); fin.rotation.x = -0.25 * s; g.add(fin);
    for (const [r, len, col] of [[70, 1500, '#ffe3a0'], [120, 1000, '#ff8a3c']]) { const fl = new THREE.Mesh(new THREE.ConeGeometry(r, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); fl.rotation.z = Math.PI / 2; fl.position.set(-1950 - len / 2, 0, 900 * s); fl.userData.flame = true; g.add(fl); }
  }
  return shadows(g);
}
function station() {
  const metal = std('#c9ccd2', 0.4, 0.7), gold = std('#c9a54a', 0.35, 0.8), panelT = tex(256, 128, (c, w, h) => { c.fillStyle = '#14234a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3d5aa8'; c.lineWidth = 2; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const panel = new THREE.MeshStandardMaterial({ map: panelT, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), g = new THREE.Group();
  g.add(box(220, 220, 9000, metal, 0, 0, 0));
  for (const z of [-3900, -2700, 2700, 3900]) for (const y of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1000, 2600), panel); p.position.set(0, y * 1500, z); g.add(p); }
  for (const [x, len] of [[0, 2600], [1600, 1200]]) { const m = cylX(260, 260, len, gold, 24); m.position.set(x - len / 2 + 1300, 0, 0); g.add(m); }
  return g;
}

// ---------- prostředí ----------
// město: chodník, obrubník, řada domů se sedlovou střechou a okny, lampy (vzdálená strana i za kamerou)
function town(o) {
  const g = new THREE.Group(), moving = [], z0 = o.z0, z1 = o.z1;
  const walk = std('#b9b4aa', 0.95); g.add(box(LX * 2, 14, 700, walk, 0, 7, z0 - 350)); g.add(box(LX * 2, 14, 700, walk, 0, 7, z1 + 350));
  const facade = c => tex(256, 256, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const wx = 26 + i * 78, wy = 34 + j * 104; x.fillStyle = '#e9e5dc'; x.fillRect(wx - 5, wy - 5, 58, 74); x.fillStyle = '#2a3646'; x.fillRect(wx, wy, 48, 64); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(wx, wy, 48, 10); } x.fillStyle = '#5a3d2b'; x.fillRect(104, 196, 48, 60); });
  const cols = ['#e8d8b8', '#d9b9a0', '#c9d6dc', '#e6c7c2', '#d6ddc0', '#f0e6d2'], roofM = [std('#8f3b2c', 0.85), std('#5b4a46', 0.85), std('#6f3326', 0.85)];
  for (let side = 0; side < 2; side++) for (let i = 0; i < 9; i++) {
    const w = 1900 + rnd() * 500, d = 1700, h = 1300 + rnd() * 900, ft = facade(cols[(i + side) % cols.length]), wall = std(cols[(i + side) % cols.length], 0.9);
    const fm = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }), mats = [wall, wall, wall, wall, side ? wall : fm, side ? fm : wall];
    const hb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); hb.position.y = h / 2;
    const roof = prof([[-d / 2 - 60, 0], [d / 2 + 60, 0], [0, 700 + rnd() * 300]], w + 80, roofM[i % 3]); roof.rotation.y = Math.PI / 2; roof.position.y = h;
    const house = G(hb, roof); house.position.z = side ? z1 + 700 + d / 2 : z0 - 700 - d / 2; house.userData.x0 = i * (LX / 9) + rnd() * 150; g.add(shadows(house)); moving.push(house);
  }
  const pole = std('#3c3f44', 0.5, 0.6), lampM = glowM('#fff1c9', 1.2);
  for (let i = 0; i < 16; i++) for (const z of [z0 - 120, z1 + 120]) { const l = G(new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 1100, 10), pole), box(160, 30, 50, lampM, 60, 1100, 0)); l.children[0].position.y = 550; l.userData.x0 = i * (LX / 16); l.position.z = z; g.add(shadows(l)); moving.push(l); }
  return { group: g, moving };
}
// dálnice: protisměr za svodidlem z betonu, další pruhy, svodidla a portály s cedulemi
function highway(o) {
  const g = new THREE.Group(), moving = [], z0 = o.z0, z1 = o.z1, ZA = z0 - 2600, ZB = z0 - 300;
  const asph = std('#45484d', 0.95); g.add(box(LX * 2, 4, ZB - ZA, asph, 0, 1, (ZA + ZB) / 2));
  const white = std('#d8d8d2', 0.7), dashes = [];
  for (const z of [ZA + 860, ZA + 1720]) for (let i = 0; i < 60; i++) { const d = box(600, 3, 26, white, 0, 3.5, z); d.userData.x0 = i * (LX / 60); g.add(d); moving.push(d); }
  for (const z of [ZA + 40, ZB - 40]) g.add(box(LX * 2, 3, 22, white, 0, 3.5, z));
  g.add(box(LX * 2, 170, 90, std('#c9c6bd', 0.9), 0, 85, z0 - 150));                 // betonové svodidlo uprostřed
  const rail = std('#c9ccd1', 0.35, 0.8); g.add(box(LX * 2, 60, 12, rail, 0, 150, z1 + 140)); g.add(box(LX * 2, 60, 12, rail, 0, 150, ZA - 140));
  const post = std('#9aa0a8', 0.5); for (let i = 0; i < 70; i++) for (const z of [z1 + 146, ZA - 146]) { const p = box(18, 170, 18, post, 0, 85, z); p.userData.x0 = i * (LX / 70); g.add(p); moving.push(p); }
  const signT = tex(512, 128, (c, w, h) => { c.fillStyle = '#1f6a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#fff'; c.font = '700 54px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('FASTER  →', w / 2, 86); });
  const sign = new THREE.MeshStandardMaterial({ map: signT, roughness: 0.6, emissive: '#ffffff', emissiveMap: signT, emissiveIntensity: 0.15 });
  for (let i = 0; i < 2; i++) { const gt = G(box(40, 1500, 40, post, 0, 750, ZA - 100), box(40, 1500, 40, post, 0, 750, z1 + 250), box(40, 60, z1 + 350 - ZA, post, 0, 1500, (z1 + 150 + ZA) / 2), new THREE.Mesh(new THREE.BoxGeometry(20, 420, 1680), [sign, sign, sign, sign, sign, sign]));
    gt.children[3].position.set(0, 1260, ZA + 1300); gt.userData.x0 = i * (LX / 2) + 4000; g.add(shadows(gt)); moving.push(gt); }
  return { group: g, moving };
}
// koleje za silnicí: štěrkové lože s pražci (textura ujíždí), kolejnice a sloupy trakčního vedení
function rail(o) {
  const g = new THREE.Group(), moving = [], zr = o.zr;
  const bed = tex(512, 256, (c, w, h) => { c.fillStyle = '#7d776d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = ['#5f5a52', '#9a948a', '#6e685f', '#8a8478'][i % 4]; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); } c.fillStyle = '#4a3a2c'; for (let x = 8; x < w; x += 64) c.fillRect(x, 40, 26, h - 80); }, [LX * 2 / 1300, 1]);
  const bm = new THREE.MeshStandardMaterial({ map: bed, roughness: 1 }); const b = box(LX * 2, 30, 1500, bm, 0, 15, zr); g.add(b);
  const steel = std('#cfd3d8', 0.25, 0.9); for (const dz of [-150, 150]) g.add(box(LX * 2, 22, 16, steel, 0, 41, zr + dz));
  const pole = std('#6a6f76', 0.6, 0.5);
  for (let i = 0; i < 9; i++) { const p = G(box(34, 1650, 34, pole, 0, 825, zr - 650), box(30, 30, 700, pole, 0, 1560, zr - 320)); p.userData.x0 = i * (LX / 9); g.add(shadows(p)); moving.push(p); }
  g.add(box(LX * 2, 6, 6, std('#2b2d31', 0.6), 0, 1540, zr));
  return { group: g, moving, bed };
}
// solná pláň: bílá rovina s prasklinami do šestiúhelníků až k obzoru a nízké hory v oparu
function salt() {
  const g = new THREE.Group();
  const t = tex(512, 512, (c, w, h) => { c.fillStyle = '#efece4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${170 + rnd() * 60},${165 + rnd() * 60},${150 + rnd() * 60},0.18)`; c.fillRect(rnd() * w, rnd() * h, 3, 3); }
    c.strokeStyle = 'rgba(160,150,135,0.38)'; c.lineWidth = 2.5; const s = 64, hgt = s * Math.sqrt(3) / 2;
    for (let r = -1; r < h / hgt + 1; r++) for (let q = -1; q < w / (s * 1.5) + 1; q++) { const cx = q * s * 1.5, cy = r * hgt * 2 + (q % 2 ? hgt : 0); c.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3, jx = (rnd() - 0.5) * 14, jy = (rnd() - 0.5) * 14; c.lineTo(cx + Math.cos(a) * s + jx, cy + Math.sin(a) * s + jy); } c.stroke(); } }, [48, 80]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LX * 4, 160000), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1, 0); ground.receiveShadow = true; g.add(ground);
  const mm = [std('#8c7a90', 1), std('#7a6c86', 1), std('#9a8a9c', 1)];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(6000 + rnd() * 6000, 2600 + rnd() * 3400, 6 + (i % 3)), mm[i % 3]); m.position.set(-60000 + i * 8000 + rnd() * 3000, 0, -34000 - rnd() * 12000); m.userData.far = true; g.add(m); }
  return { group: g, moving: [], tex: t };
}
// vesmír: Země (oceány, pevniny, led a mraky z šumu), atmosféra jako modrá záře na okraji, hvězdy
function noise2(seed0) {
  const P = new Uint8Array(512); for (let i = 0; i < 256; i++) P[i] = i; let s = seed0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const fade = t => t * t * (3 - 2 * t), h = (x, y) => P[(P[x & 255] + y) & 511] / 255;
  const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = fade(x - xi), yf = fade(y - yi); return (h(xi, yi) * (1 - xf) + h(xi + 1, yi) * xf) * (1 - yf) + (h(xi, yi + 1) * (1 - xf) + h(xi + 1, yi + 1) * xf) * yf; };
  return (x, y, oct = 5) => { let a = 0, f = 1, w = 0.5, t = 0; for (let k = 0; k < oct; k++) { a += v(x * f, y * f) * w; t += w; f *= 2; w *= 0.5; } return a / t; };
}
function earthTex() {
  const W = 2048, H = 1024, n0 = noise2(91), m0 = noise2(17), n = (x, y, o) => n0(x / 2, y / 2, o), m = (x, y, o) => m0(x / 2, y / 2, o);
  return tex(W, H, (c) => { const img = c.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lat = Math.abs(y / H - 0.5) * 2, e = n(x / 90, y / 90) + 0.12 * (m(x / 30, y / 30) - 0.5) - 0.06 * lat, i = (y * W + x) * 4;
      let r, g, b;
      if (lat > 0.86) { r = 236; g = 240; b = 246; }
      else if (e > 0.53) { const k = Math.min(1, (e - 0.53) * 6), dry = m(x / 60 + 9, y / 60) > 0.55 && lat < 0.5; r = dry ? 196 - 40 * k : 74 + 40 * k; g = dry ? 170 - 40 * k : 112 + 30 * k; b = dry ? 120 - 30 * k : 58 + 10 * k; }
      else { const k = Math.min(1, (0.53 - e) * 4); r = 22 - 10 * k; g = 78 - 30 * k; b = 150 - 30 * k; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
    c.putImageData(img, 0, 0); });
}
function cloudTex() {
  const W = 1024, H = 512, n = noise2(33);
  return tex(W, H, (c) => { const img = c.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = n(x / 40, y / 28, 5), a = Math.max(0, Math.min(1, (v - 0.52) * 4)), i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 235; }
    c.putImageData(img, 0, 0); });
}
const glowMat = (col, pow, k, side) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: side || THREE.FrontSide,
  uniforms: { c: { value: new THREE.Color(col) }, p: { value: pow }, k: { value: k } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 c; uniform float p; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), p); gl_FragColor = vec4(c * f * k, f * k); }' });
function space() {
  const g = new THREE.Group(), R = 400000;
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.85, metalness: 0 }));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.006, 96, 64), new THREE.MeshStandardMaterial({ map: cloudTex(), transparent: true, depthWrite: false, roughness: 1 }));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 96, 64), glowMat('#5fa8ff', 3.0, 1.6, THREE.BackSide));
  const planet = G(earth, clouds, atmo); g.add(planet);
  const sp = [], sc = []; for (let i = 0; i < 2600; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 2.2e6; sp.push(Math.sqrt(1 - u * u) * Math.cos(a) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(a) * r); const b = 0.55 + rnd() * 0.45; sc.push(b, b, b * (0.9 + rnd() * 0.1)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, fog: false })); g.add(stars);
  return { group: g, moving: [], planet, earth, clouds, stars, R };
}

// ---------- efekty u jezdce (vrstva 0, kreslí se s jezdcem) ----------
function gradTex(stops, w = 8, h = 256, vertical = true) { return tex(vertical ? w : h, vertical ? h : w, (c, W, H) => { const gr = vertical ? c.createLinearGradient(0, 0, 0, H) : c.createLinearGradient(0, 0, W, 0); stops.forEach(([o, col]) => gr.addColorStop(o, col)); c.fillStyle = gr; c.fillRect(0, 0, W, H); }); }
function radialTex(inner, outer) { return tex(256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); }); }
function effects() {
  const g = new THREE.Group();
  // kužel páry (nadzvukový třesk): komolý kužel kolem jezdce, užší vpředu, kde se pára tvoří (nejhustší), dozadu se rozšiřuje
  // a řídne; průhlednost je šum v pruzích, ať to vypadá jako kondenzovaná pára
  const vap = tex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#d0d0d0'); gr.addColorStop(1, '#000000'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, l = 20 + rnd() * 90, v = 120 + rnd() * 135; c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 2 + rnd() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); } });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(95, 430, 560, 64, 8, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, alphaMap: vap }));
  cone.rotation.z = -Math.PI / 2; cone.position.set(-60, 175, 0); g.add(cone);
  // rázová vlna: kroužek, který se rychle rozšíří
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); ring.rotation.y = Math.PI / 2; ring.position.set(60, 175, 0); g.add(ring);
  // žhnoucí vzduch před jezdcem (oranžová) a záře jako meteor (fialovobílá), plameny od kol, jiskry
  const bow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,236,200,1)', 'rgba(255,120,30,0)'), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); bow.position.set(170, 170, 0); bow.scale.set(520, 620, 1); g.add(bow);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), glowMat('#b56bff', 1.6, 0, THREE.FrontSide)); shell.scale.set(330, 230, 200); shell.position.set(10, 170, 0); g.add(shell);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(230, 2600, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#c58cff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    alphaMap: gradTex([[0, '#fff'], [0.35, '#777'], [1, '#000']]) })); tail.rotation.z = -Math.PI / 2; tail.position.set(-1250, 170, 0); g.add(tail);
  const flameM = ['#fff0b8', '#ffa23a', '#ff4a18'].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const flames = []; for (const [x, y] of [[-104, 16], [106, 16], [-104, 120], [-40, 230]]) for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(30 + k * 16, 220 + k * 150, 14, 1, true), flameM[k]); f.rotation.z = Math.PI / 2; f.position.set(x - 110 - k * 75, y + k * 6, (k - 1) * 10); f.userData = { x, k }; g.add(f); flames.push(f); }
  const heat = new THREE.PointLight('#ff7a2a', 0, 900, 1.4); heat.position.set(260, 180, 120); heat.layers.enableAll(); g.add(heat);
  const N = 260, pp = new Float32Array(N * 3), seeds = []; for (let i = 0; i < N; i++) seeds.push([rnd(), rnd(), rnd()]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffd49a', size: 6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(sparks);
  return { group: g, cone, ring, bow, shell, tail, flames, flameM, heat, sparks, seeds, pp };
}

// ---------- správce světů: viditelnost prostředí, poloha vozidel a efekty podle stavu v čase ----------
// s = { env: ['country', 'town', …], dist, sky: 'day'|'dusk'|'night'|'space', fog: [near, far], props: { id: { x, y, z, ry, s } },
//       fx: { cone, ring, heat, flames, glow, sparks, sparkCol }, earth: { pos: [x, y, z], spin, cloud }, t }
export function makeWorlds(st, base, o = {}) {
  const z0 = o.z0 ?? -700, z1 = o.z1 ?? 900, scene = st.scene, root = new THREE.Group(); st.world.add(root);
  const envs = { town: town({ z0, z1 }), highway: highway({ z0, z1 }), rail: rail({ zr: z0 - 1500 }), salt: salt(), space: space() };
  for (const k in envs) { layer(envs[k].group, 2); envs[k].group.visible = false; root.add(envs[k].group); }
  const props = { carA: car('#c8322d'), carB: car('#f2f2ee'), carC: car('#2f6fd6'), carD: car('#1f2124'), truck: truck(), express: train('express'), bullet: train('bullet'), plane: airliner(), jet: jet(), station: station() };
  for (const k in props) { layer(props[k], 2); props[k].visible = false; root.add(props[k]); }
  const fx = effects(); layer(fx.group, 0); fx.heat.layers.enableAll(); fx.group.position.z = o.rz || 0; root.add(fx.group);
  // tráva pod městem a dálnicí (krajina „country“ má vlastní)
  const grassT = tex(256, 256, (c, w, h) => { c.fillStyle = '#5b7a33'; c.fillRect(0, 0, w, h); for (let i = 0; i < 7000; i++) { c.fillStyle = ['#4d6a2b', '#6b8a3d', '#56732f', '#7a9446'][i % 4]; c.fillRect(rnd() * w, rnd() * h, 2, 2 + rnd() * 3); } }, [60, 100]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LX * 4, 160000), new THREE.MeshStandardMaterial({ map: grassT, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -3; ground.receiveShadow = true; ground.layers.set(2); root.add(ground);
  const skies = { day: st.sky, dusk: skyTex(['#1b2350', '#6a3f7a', '#e08a5a']), night: skyTex(['#05060d', '#17123a', '#3a1f55']), space: skyTex(['#000000', '#02030a', '#05060d']) };
  const fog0 = scene.fog, cam0 = st.cam.far, fogC0 = fog0 ? fog0.color.clone() : null;
  function skyTex(cols) { const c = document.createElement('canvas'); c.width = 8; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, cols[0]); gr.addColorStop(0.62, cols[1]); gr.addColorStop(1, cols[2]); g.fillStyle = gr; g.fillRect(0, 0, 8, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  return {
    envs, props, fx,
    update(s) {
      const env = s.env || ['country'], dist = s.dist || 0, inSpace = env.includes('space');
      if (base.road) base.road.group.visible = !inSpace && !env.includes('noroad');
      if (base.env) base.env.group.visible = env.includes('country');
      for (const k in envs) { const e = envs[k]; e.group.visible = env.includes(k); if (!e.group.visible) continue;
        for (const m of e.moving) m.position.x = ((m.userData.x0 - dist) % LX + LX) % LX - LX / 2;
        if (e.bed) e.bed.offset.x = (dist / 1300) % 1; if (e.tex) e.tex.offset.x = (dist / 2000) % 1; }
      ground.visible = !inSpace && !env.includes('country') && !env.includes('salt'); if (ground.visible) grassT.offset.x = (dist / 1600) % 1;
      // obloha, mlha a dohled kamery
      st.sky = skies[s.sky || (inSpace ? 'space' : 'day')] || skies.day;
      scene.fog = inSpace ? null : fog0; if (fog0 && !inSpace) { fog0.near = (s.fog || [3000, 14000])[0]; fog0.far = (s.fog || [3000, 14000])[1]; if (s.fogColor) fog0.color.set(s.fogColor); else fog0.color.copy(fogC0); }
      const far = inSpace ? 5e6 : env.includes('salt') ? 200000 : cam0; if (st.cam.far !== far) { st.cam.far = far; st.cam.updateProjectionMatrix(); }
      // vozidla: viditelná jen ta, která stav zmiňuje
      for (const k in props) { const p = s.props && s.props[k]; props[k].visible = !!p; if (!p) continue; props[k].position.set(p.x || 0, p.y || 0, p.z || 0); props[k].rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); props[k].scale.setScalar(p.s || 1);
        props[k].traverse(c => { if (c.userData && c.userData.flame) c.scale.set(1, 0.8 + 0.3 * Math.sin((s.t || 0) * 40 + c.position.z), 1); }); }
      // Země
      const sp = envs.space; if (inSpace && s.earth) { sp.planet.position.set(...s.earth.pos); sp.earth.rotation.set(Math.PI / 2, s.earth.spin || 0, 0); sp.clouds.rotation.set(Math.PI / 2, (s.earth.spin || 0) * 1.25 + 0.2, 0); sp.planet.scale.setScalar(s.earth.s || 1); }
      // efekty
      const f = s.fx || {}, t = s.t || 0;
      fx.cone.material.opacity = Math.min(1, 1.1 * (f.cone || 0)); const cs = 0.85 + 0.25 * (f.cone || 0) + 0.04 * Math.sin(t * 50); fx.cone.scale.set(cs, 1, cs);
      fx.ring.material.opacity = 0;
      fx.bow.material.opacity = Math.min(1, f.heat || 0); fx.bow.material.color.set(f.glowCol || '#ffffff'); const hb = 1 + 0.06 * Math.sin(t * 37); fx.bow.scale.set(520 * hb, 620 * hb, 1);
      fx.heat.intensity = 9000 * (f.heat || 0);
      fx.shell.material.uniforms.k.value = 1.8 * (f.glow || 0); fx.tail.material.opacity = 0.75 * (f.glow || 0);
      fx.flameM.forEach((m, j) => { m.opacity = (f.flames || 0) * [0.95, 0.7, 0.5][j]; }); for (const m of fx.flames) { const w = 0.75 + 0.35 * Math.sin(t * 31 + m.userData.x * 0.1 + m.userData.k * 2.1) + 0.15 * Math.sin(t * 73 + m.userData.k); m.scale.set(1, w, 1); }
      const pp = fx.pp, a = f.sparks || 0; fx.sparks.material.opacity = a; if (f.sparkCol) fx.sparks.material.color.set(f.sparkCol);
      if (a > 0) { fx.seeds.forEach((q, i) => { const L = 3200, x = ((q[0] * L - t * 5200 * (0.6 + q[2])) % L + L) % L; pp[i * 3] = 120 - x; pp[i * 3 + 1] = 40 + q[1] * 300; pp[i * 3 + 2] = (q[2] - 0.5) * 380; }); fx.sparks.geometry.attributes.position.needsUpdate = true; }
    }
  };
}
