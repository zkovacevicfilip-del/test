// Podklad pro test „přemalování“ v ComfyUI (LTX-2 + hloubka, 29. 11. 2026): jen jezdec a krajina, bez textů a karet,
// kamera ho za 3 s pomalu obkrouží z boku šikmo dopředu.
const ride = function (t, a) {
  const o = lerp(-0.15, 0.55, E.io(clamp(t / 3))), Lk = [0, 175, -60], dx = 300, dz = 1310, co = Math.cos(o), so = Math.sin(o);
  const VIEW = { cam: { pos: [Lk[0] + dx * co + dz * so, 380, Lk[2] - dx * so + dz * co], look: Lk, fov: 40 }, road: { lanes: [-260], z0: -700, z1: 900, len: 40000, scenery: 'country' },
    riders: { A: { kit: 'purple', z: 60, over: { shortsLen: 0.86, gripIn: 0.22 } } } };
  const dist = t * 560;
  scene3d(VIEW, { dist, riders: { A: { x: 0, pose: 1, crank: t * 9.4, wheel: dist / 71 } } });
};
module.exports = {
  title: 'ltx-source',
  style: { look: 'golden', grade: { sat: 1.5, con: 1.12 }, lean: 3 },
  acts: [['hook', 'hook']],
  lines: { hook: { say: 'A rider holds a low aero position on a quiet country road at golden hour, pedaling smoothly.', captions: false, chunks: [['A rider holds', 'A'], 'a low aero position', 'on a quiet country road.'] } },
  scenes: { hook: { type: 'free', amb: 0, draw: ride } }
};
