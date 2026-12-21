// Odkaz z nové aplikace (wattcounts.app/nova/) rovnou do části současné aplikace:
// #hist (Moje pozice), #aero-calc, #aero-area, #aero-pow, #aero-cda (části Aero a výkon).
// Přepnutí dělají tlačítka v aero.js, tady se na ně jen klepne. aero.js je modul, doběhne před DOMContentLoaded.
(() => {
  const otevri = () => {
    const m = /^#(hist|aero)(?:-(calc|area|pow|cda))?$/.exec(location.hash); if (!m) return;
    const horni = document.querySelector('#topnav [data-top="' + m[1] + '"]'); if (horni) horni.click();
    const cast = m[2] && document.querySelector('#aTabs [data-a="' + m[2] + '"]'); if (cast) cast.click();
  };
  document.addEventListener("DOMContentLoaded", otevri);
  window.addEventListener("hashchange", otevri);
})();
