// Současná aplikace (test výkonu, CdA z jízdy, Moje pozice, mobilita) pro jezdce, který má v nové aplikaci jiný jazyk
// než češtinu nebo slovenštinu: texty na obrazovce se nahrazují anglickými ze slovníku preklad-en.js.
// Kód, výpočty ani uložená data se nemění. Spouští se v hlavičce, takže čeština neproblikne.
(() => {
  let jazyk = null; try { jazyk = sessionStorage.getItem("wattif.jazyk") || localStorage.getItem("wattif.jazyk"); } catch (e) { }
  if (!jazyk || /^(cs|sk)$/.test(jazyk)) return;
  document.documentElement.lang = "en";
  document.write('<script src="preklad-en.js?v=1"><\/script>');

  const ATRIBUTY = ["placeholder", "title", "aria-label", "alt"], pamet = new Map();
  let vzory = null;
  const priprav = () => { // texty s hodnotami {0}: nejdřív ty, které mají nejvíc pevného textu
    const delka = k => k.replace(/\{\d+\}/g, "").length;
    vzory = Object.keys(window.wattifPreklad).filter(k => /\{\d+\}/.test(k)).sort((a, b) => delka(b) - delka(a)).map(k => ({
      pevne: k.split(/\{\d+\}/), re: new RegExp("^" + k.split(/\{\d+\}/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\s\\S]*?)") + "$"),
      cisla: k.match(/\{\d+\}/g), en: window.wattifPreklad[k]
    }));
  };
  // Anglicky celý text, nebo null, když ho slovník nezná
  const najdi = s => {
    if (Object.hasOwn(window.wattifPreklad, s)) return window.wattifPreklad[s];
    for (const v of vzory) {
      const m = v.pevne.every(p => s.includes(p)) && v.re.exec(s); if (!m) continue;
      return v.en.replace(/\{\d+\}/g, c => preloz(m[v.cisla.indexOf(c) + 1]));
    }
    for (const [delic, spoj] of [[/^- /, "- "], [/ ?· ?/, " · "], [/(?<=[.!?:…]) (?=\p{Lu})/u, " "], [": ", ": "], [", ", ", "]]) { // víc údajů nebo vět v jednom textu
      const casti = s.split(delic); if (casti.length > 1) return casti.map(preloz).join(spoj).trim();
    }
    return null;
  };
  const MESICE = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const cisla = s => s.replace(/(\d),(?=\d)/g, "$1.").replace(/(\d)\s%/g, "$1%").replace(/(\d{1,2})\.\s(\d{1,2})\.\s(\d{4})/g, (c, d, m, r) => d + " " + MESICE[m - 1] + " " + r);
  function preloz(text) {
    const s = text.replace(/\s+/g, " ").trim(); if (!/\p{L}/u.test(s)) return cisla(text);
    if (!pamet.has(s)) {
      if (pamet.size > 5000) pamet.clear();
      const velke = s[0].toUpperCase() + s.slice(1), jako = velke !== s && window.wattifPreklad[velke]; // „čelní plocha“ uvnitř věty
      pamet.set(s, najdi(s) ?? (jako ? jako[0].toLowerCase() + jako.slice(1) : null));
    }
    const en = pamet.get(s);
    return cisla(en === null ? text : /^\s*/.exec(text)[0] + en + /\s*$/.exec(text)[0]);
  }
  const uzel = n => {
    if (n.nodeType === 3) { if (n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) return; const t = preloz(n.data); if (t !== n.data) n.data = t; return; }
    if (n.nodeType !== 1) return;
    for (const a of ATRIBUTY) if (n.hasAttribute(a)) atribut(n, a);
    n.childNodes.forEach(uzel);
  };
  const atribut = (n, a) => { const h = n.getAttribute(a); if (h === null) return; const t = preloz(h); if (t !== h) n.setAttribute(a, t); };

  new MutationObserver(zmeny => {
    if (!window.wattifPreklad) return; if (!vzory) { priprav(); uzel(document.documentElement); return; }
    for (const z of zmeny) if (z.type === "attributes") atribut(z.target, z.attributeName); else if (z.type === "characterData") uzel(z.target); else z.addedNodes.forEach(uzel);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTY });

  // Hotové texty ke zkopírování (jen ke čtení) a otázka před smazáním nejsou v textu stránky
  const hodnota = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  Object.defineProperty(HTMLTextAreaElement.prototype, "value", { ...hodnota, set(v) { hodnota.set.call(this, this.readOnly && vzory ? String(v).split("\n").map(preloz).join("\n") : v); } });
  const otazka = window.confirm; window.confirm = t => otazka.call(window, vzory ? preloz(String(t)) : t);
})();
