// Právní stránky: ochrana proti vložení do cizí stránky, režim vložení, tlačítko tisku a jazyk.
(function () {
  if (window.top !== window.self) {
    document.documentElement.classList.add("framed");
    try { window.top.location.replace(window.self.location.href); } catch (e) { }
  }
  if (/[?&]embed=1/.test(location.search)) document.documentElement.classList.add("embed-html");
  // Jazyk: ?lang=cs|en, jinak jazyk zvolený na začátku (wattif.jazyk); čeština pro cs, jinak angličtina.
  var PARY = { podminky: "terms", soukromi: "privacy", terms: "podminky", privacy: "soukromi" };
  var stranka = location.pathname.split("/").pop().replace(/\.html$/, "");
  var druha = PARY[stranka];
  if (druha) {
    var m = /[?&]lang=([a-z-]+)/i.exec(location.search), volba = m ? m[1] : null;
    if (!volba) { try { volba = localStorage.getItem("wattif.jazyk"); } catch (e) { } }
    if (volba) {
      var chce = /^cs\b/i.test(volba) ? "cs" : "en";
      if (chce !== document.documentElement.lang) location.replace(druha + (/\.html$/.test(location.pathname) ? ".html" : "") + location.search + location.hash);
    }
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (document.documentElement.classList.contains("embed-html")) document.body.classList.add("embed");
    document.querySelectorAll("[data-print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });
  });
})();
