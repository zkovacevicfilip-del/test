// Vykreslí průhledný PNG s logem wattIF a heslem na konec náhledu aplikace (1080×1920). Písmo Unbounded/Inter z video-kit/work/fonts.
//   node overlay.js <výstup.png> [heslo]
const path = require("path"), fs = require("fs"), { chromium } = require("playwright");
(async () => {
  const out = process.argv[2], tag = process.argv[3] || "Find your free speed", R = path.join(__dirname, "..", "..");
  const font = f => "data:font/woff2;base64," + fs.readFileSync(path.join(R, "work/fonts", f)).toString("base64");
  const logo = fs.readFileSync(path.join(R, "..", "icons/wattif.svg"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
  const html = `<!doctype html><meta charset="utf-8"><style>
    @font-face{font-family:U;src:url(${font("unbounded-latin-700-normal.woff2")})} @font-face{font-family:I;src:url(${font("inter-latin-800-normal.woff2")})}
    html,body{margin:0;width:1080px;height:1920px;background:transparent}
    .g{position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,13,15,0) 45%,rgba(12,13,15,.72) 72%,rgba(12,13,15,.88))}
    .c{position:absolute;left:0;right:0;bottom:330px;text-align:center}
    .c svg{width:620px;height:auto;filter:drop-shadow(0 6px 24px rgba(0,0,0,.6))}
    .t{margin-top:38px;font:800 60px I;color:#E4E3DE;letter-spacing:-.5px;text-shadow:0 4px 18px rgba(0,0,0,.6)}
    .t b{color:#8B3DFF}</style><div class="g"></div><div class="c">${logo}<div class="t">${tag.replace(/(free speed)/i, "<b>$1</b>")}</div></div>`;
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, omitBackground: true }); await br.close();
})();
