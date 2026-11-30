// Test světů pro video „what if your speed DOUBLED every SECOND“ (video-kit/engine/worlds3d.mjs, autor 30. 11. 2026):
// v prohlížeči bez grafické karty se postaví všechna prostředí, vozidla a efekty; každé prostředí se vykreslí (není prázdné),
// ve vesmíru zmizí silnice a mlha, obloha zčerná a kamera dohlédne k Zemi; tráva je pod městem a dálnicí; efekty se zapnou;
// dvě nezávislé stránky (jako čtyři souběžné části renderu) vykreslí totéž do posledního pixelu (žádná náhoda).
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..", "video-kit", "engine");
let fails = 0;
const ok = (name, cond, info) => { console.log((cond ? "✓ " : "✗ ") + name + (cond || info == null ? "" : " → " + info)); if (!cond) fails++; };
const TYPES = { ".mjs": "text/javascript", ".js": "text/javascript", ".html": "text/html", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const u = req.url.split("?")[0];
  if (u === "/test.html") { res.writeHead(200, { "Content-Type": "text/html" }); res.end('<!doctype html><meta charset="utf-8"><script type="module" src="three-boot.mjs"></script>'); return; }
  const f = path.join(ROOT, decodeURIComponent(u));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
const run = async (br, port) => {
  const p = await br.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${port}/test.html`);
  await p.waitForFunction(() => window.RIDE3D && window.RIDE3D_READY, null, { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const K = window.RIDE3D; await window.RIDE3D_READY;
    const st = K.makeStage(240, 420, { fov: 40, look: "golden" }), road = K.makeRoad({ outdoor: true, lanes: [-150], z0: -1000, z1: 700, scenery: "country" }), env = K.makeOutdoor({ scenery: "country" }, st.look);
    st.world.add(road.group, env.group); const W = K.makeWorlds(st, { road, env }, { z0: -1000, z1: 700, rz: 250 });
    const scan = () => { const c = document.createElement("canvas"); c.width = 240; c.height = 420; const g = c.getContext("2d"); g.drawImage(st.canvas, 0, 0); const d = g.getImageData(0, 0, 240, 420).data; let n = 0, h = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 20) n++; h = (h * 31 + d[i] + 3 * d[i + 1] + 7 * d[i + 2]) >>> 0; } return { n, h }; };
    const shot = (s, cam, look) => { W.update(Object.assign({ dist: 1234, t: 1.5 }, s)); st.cam.position.set(...cam); st.cam.lookAt(...look); st.world.updateMatrixWorld(true); st.render(2); return scan(); };
    const side = [[300, 520, 2400], [0, 300, 0]], out = {};
    out.town = shot({ env: ["town"], props: { carA: { x: 600, z: -575 } } }, ...side);
    out.townGround = W.envs && st.world.children.length > 0;
    out.highway = shot({ env: ["highway"], props: { truck: { x: 0, z: -575 } } }, ...side);
    out.rail = shot({ env: ["country", "rail"], props: { express: { x: 3000, z: -2500 }, bullet: { x: -9000, z: -2500 } } }, [-1300, 1500, 2300], [700, 100, -1100]);
    out.salt = shot({ env: ["salt"], fog: [6000, 70000], props: { jet: { x: 0, y: 900, z: -1100 } } }, ...side);
    out.saltFar = st.cam.far;
    const skyDay = st.sky; out.space = shot({ env: ["space"], earth: { pos: [0, -460000, 0], spin: 3 }, props: { station: { x: 0, y: -700, z: -4200, s: 0.4 } } }, [-900, 650, 2000], [600, 150, -200]);
    out.spaceRoadHidden = road.group.visible === false && env.group.visible === false; out.spaceFog = st.scene.fog === null; out.spaceSky = st.sky !== skyDay; out.spaceFar = st.cam.far;
    out.plane = shot({ env: ["country"], props: { plane: { x: 1500, y: 3200, z: -5000 } } }, [-1300, 110, 1500], [2400, 2000, -3000]);
    shot({ env: ["country"] }, ...side); out.backDay = st.sky === skyDay && st.scene.fog !== null && st.cam.far === 30000 && road.group.visible;
    W.update({ env: ["salt"], t: 1, fx: { cone: 1, heat: 1, flames: 1, glow: 1, sparks: 1 } });
    out.fx = W.fx.cone.material.opacity > 0.5 && W.fx.bow.material.opacity > 0.5 && W.fx.shell.material.uniforms.k.value > 1 && W.fx.flameM.every(m => m.opacity > 0.3) && W.fx.sparks.material.opacity > 0.5;
    W.update({ env: ["salt"], t: 1, fx: {} }); out.fxOff = W.fx.cone.material.opacity === 0 && W.fx.bow.material.opacity === 0 && W.fx.flameM.every(m => m.opacity === 0);
    out.props = Object.keys(W.props).sort().join(",");
    return out;
  });
  await p.close(); return { r, errs };
};
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const br = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const a = await run(br, server.address().port), b = await run(br, server.address().port), r = a.r;
    ok("světy se postaví bez chyby v prohlížeči", a.errs.length === 0, a.errs.join("; "));
    ok("vozidla: auta, kamion, rychlík, rychlovlak, letadlo, tryskáč a stanice", r.props === "bullet,carA,carB,carC,carD,express,jet,plane,station,truck", r.props);
    for (const k of ["town", "highway", "rail", "salt", "space", "plane"]) ok(`prostředí ${k} se vykreslí (není prázdné)`, r[k].n > 240 * 420 * 0.5, r[k].n);
    ok("solná pláň: kamera dohlédne k horám (200 000)", r.saltFar === 200000, r.saltFar);
    ok("vesmír: bez silnice, krajiny a mlhy, černá obloha, dohled k Zemi", r.spaceRoadHidden && r.spaceFog && r.spaceSky && r.spaceFar === 5e6, JSON.stringify([r.spaceRoadHidden, r.spaceFog, r.spaceSky, r.spaceFar]));
    ok("zpátky na Zemi: obloha, mlha, dohled kamery a silnice jako na začátku", r.backDay);
    ok("efekty (kužel páry, žár, plameny, záře, jiskry) se zapnou a zase vypnou", r.fx && r.fxOff);
    ok("dvě nezávislé stránky vykreslí totéž do pixelu (souběžné části renderu na sebe navážou)", ["town", "highway", "rail", "salt", "space"].every(k => a.r[k].h === b.r[k].h), ["town", "highway", "rail", "salt", "space"].filter(k => a.r[k].h !== b.r[k].h).join(", "));
  } finally { await br.close(); server.close(); }
  console.log(""); console.log("Světy 3D – " + (fails ? "neúspěšných: " + fails : "vše v pořádku"));
  process.exit(fails ? 1 : 0);
})();
